# Releasing

The store deployment files and their configuration are documented in [Store deployment](STORE_DEPLOYMENT.md).

- [Cut a release](#cut-a-release)
- [Store deployment](#store-deployment)
  - [Chrome Web Store](#chrome-web-store)
- [Store configuration](#store-configuration)
- [Local store commands](#local-store-commands)
- [Failure playbook](#failure-playbook)

## Cut a release

Use the manual `Please release` workflow for the normal path:

```sh
gh workflow run please-release.yml -f version=X.Y.Z
```

The requested version must be a stable `X.Y.Z` newer than `package.json`.
Release Please creates or updates a release PR that changes `package.json` and
`CHANGELOG.md`. Merging that PR is the release approval: `release.yml` runs the
full checks, builds the archives, creates `vX.Y.Z`, and publishes the GitHub
Release. Nothing is sent to a browser store. Use `-f mode=validate` to check a
version without creating a branch or PR.

With the built-in `GITHUB_TOKEN`, GitHub asks a maintainer to select
**Approve workflows to run** on the release PR. Then wait for its required
`check` before merging. An optional `RELEASE_PLEASE_TOKEN` (GitHub App token or
PAT) lets GitHub start PR CI without that approval; no extra token is required
for the default flow. A separate manual CI run does not replace approval of
the PR workflow. See [GitHub workflow triggers](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

The release workflow reuses
the same CI workflow and publishes its verified artifacts without rebuilding.

The manual version-and-tag fallback remains available:

1. Bump `version` in `package.json` (semantic `X.Y.Z`) in a normal pull
   request and merge it to `master`.
2. Tag the merged commit and push the tag:

   ```sh
   git tag vX.Y.Z && git push origin vX.Y.Z
   ```

3. `.github/workflows/release.yml` rejects a tag that does not match
   `package.json`, is not reachable from `master`, or already has a release,
   then runs the reusable CI, builds the extension, verifies the manifest
   versions, and publishes a GitHub Release with:
   - `no-more-ago-<version>-chrome.zip`, `no-more-ago-<version>-firefox.zip`, and
     `no-more-ago-<version>-edge.zip`, the store-ready archives
   - `no-more-ago-<version>-source.zip`, the tagged repository state
   - `SHA256SUMS.txt`, GNU `sha256sum` lines with the bare asset names

Release notes are a fixed sentence followed by the notes GitHub generates from
the pull requests merged since the previous tag. Edit them afterwards with
`gh release edit vX.Y.Z --notes` when needed.

Running `release.yml` by hand from the Actions tab (or
`gh workflow run release.yml`) is a dry run: it builds and verifies everything
and uploads workflow artifacts, but publishes nothing.

`gh release create` uploads the assets to a draft and publishes it last; a
failed upload deletes the draft again, so a failed run normally leaves no
release behind and can simply be re-run. If a draft survives a cancelled run,
delete it with `gh release delete vX.Y.Z --yes` before re-running.

## Store deployment

Nothing is sent to a store automatically. Chrome, Edge, and Firefox each
have a manual workflow that takes an already published GitHub Release. The
Mac App Store upload archives the released source instead; see
[Mac App Store](APP_STORE.md).

```sh
gh workflow run deploy-chrome-store.yml -f tag=vX.Y.Z
gh workflow run deploy-edge-addons.yml -f tag=vX.Y.Z
gh workflow run deploy-firefox-amo.yml -f tag=vX.Y.Z
```

The `tag` input is optional; blank deploys the latest published release. The
`mode` input defaults to `submit`; `validate` resolves and verifies the
release without touching the store, which is the way to test the workflow.

Every deploy workflow first refuses tags that do not match `vX.Y.Z`, draft and
pre-release releases, release commits that are not reachable from `master`,
and a tagged `package.json` version that differs from the tag. That check is
`scripts/deploy/resolve.ts`, shared by all four stores.

The Chrome, Edge, and Firefox workflows run it through
`scripts/deploy/cli.ts`, which then downloads the release assets, never a
fresh rebuild, verifies their SHA-256 checksums against `SHA256SUMS.txt`, and
checks the manifest inside the archive: exactly one root `manifest.json`,
manifest version 3, the release version, and the background format of the
target browser. Only then does the store-specific part start. The Mac App
Store workflow runs the same check through
`scripts/deploy/mac-app-store-cli.ts` and then builds the app from the tag. The validation code and
its tests live in `scripts/deploy` and `tests/deploy`; the repository specifics
live in `scripts/deploy/constants.ts`.

### Chrome Web Store

`deploy-chrome-store.yml` uploads the archive through Chrome Web Store API v2
with the `go-webext` version pinned by `GO_WEBEXT_VERSION` in the workflow,
refuses to continue unless the store confirms the upload of that exact version
(`Upload State: SUCCEEDED`), submits the draft for review, and writes store
status to the job summary. With the default `publish_policy=auto`, Google
publishes the approved version to 100%. A successful `submit` reports
whether Google returned pending review, staged, or published. A `validate`
run only verifies the release archive. Verify public availability separately.

Choose `publish_policy=staged` to publish the approved version yourself in the
Chrome Web Store Developer Dashboard within 30 days of approval. If the
staged version expires back to draft, re-run the workflow with the same tag
to submit it for review again. The store status covers published and submitted state. View
draft processing in the Developer Dashboard.

## Store configuration

The complete Chrome, Edge, and Firefox configuration matrix is in
[Store deployment](STORE_DEPLOYMENT.md#github-configuration).

The Chrome-specific bootstrap details follow.

The store item must exist before any deployment: the API cannot create the
listing. One-time setup:

1. Create the item in the Chrome Web Store Developer Dashboard by uploading any
   release archive by hand, complete the listing, privacy, and distribution
   tabs there, and leave the item as an unsubmitted draft.
2. Copy the item ID from the Developer Dashboard item URL into the
   `CHROME_APP_ID` repository variable.
3. Add the variables and secrets below.
4. Run `deploy-chrome-store.yml` once with `mode: validate`, then with
   `mode: submit`.

Configure these in the GitHub repository under **Settings → Secrets and
variables → Actions**. Workflows reference them by name only; no value is ever
committed.

| Kind | Name | Description |
| --- | --- | --- |
| Variable | `CHROME_APP_ID` | Item ID from the Developer Dashboard item URL. Specific to this extension. |
| Variable | `CHROME_PUBLISHER_ID` | Publisher ID from the Developer Dashboard account page. |
| Secret | `CHROME_CLIENT_ID` | OAuth 2.0 client ID of the Google Cloud project with the Chrome Web Store API enabled. |
| Secret | `CHROME_CLIENT_SECRET` | Secret of that OAuth client. |
| Secret | `CHROME_REFRESH_TOKEN` | Refresh token granted for the `https://www.googleapis.com/auth/chromewebstore` scope. |

The publisher ID and the three secrets belong to the Google account. Their
source of truth is the 1Password item `chrome-web-store-api`, whose notes hold
the rotation steps. Push a value to the repository without printing it:

```sh
op read op://VAULT_NAME/chrome-web-store-api/CHROME_REFRESH_TOKEN | gh secret set CHROME_REFRESH_TOKEN
```

Replace `VAULT_NAME` with the vault holding the shared item.

Always capture a value before piping it into `gh secret set`: a failed `op`
command otherwise stores an empty secret without any error.

## Local store commands

The deploy workflows are the normal path. For a local fallback, install Go and
`go-webext` (`go install github.com/adguardteam/go-webext@v0.4.2`), copy
`1password.env.example` to `.env.1password` (gitignored) with the vault name
filled in, and resolve the credentials for one command with `op run`:

| Command | Result |
| --- | --- |
| `op run --env-file=.env.1password -- make chrome_status` | Print the published and submitted state of the store item. |
| `op run --env-file=.env.1password -- make chrome_update` | Build the release archive and upload it as the store draft. |
| `op run --env-file=.env.1password -- make chrome_publish` | Submit the draft for review with deferred publishing. |

Without 1Password, a `.env` filled in from `.env.example` works the same way;
`go-webext` reads it itself. Never commit either file.

## Failure playbook

- **`invalid_client`:** `CHROME_CLIENT_ID` or `CHROME_CLIENT_SECRET` is wrong;
  the refresh token is fine. Google no longer shows an existing client secret:
  add a new secret to the same OAuth client in the Google Cloud Console,
  store it in `chrome-web-store-api`, push it to the repository, and re-run.
- **`invalid_grant`:** the refresh token is dead and nothing was uploaded.
  Mint a new one for the existing OAuth client in the
  [OAuth Playground](https://developers.google.com/oauthplayground) with
  "Use your own OAuth credentials" and the
  `https://www.googleapis.com/auth/chromewebstore` scope, store it in
  `chrome-web-store-api`, push it to the repository, and re-run. The OAuth
  consent screen must be **In production**; refresh tokens issued while it is
  in **Testing** expire after seven days.
- **`deleted_client`:** the OAuth client itself is gone. Create a new Web
  application client in the Google Cloud project with
  `https://developers.google.com/oauthplayground` as an authorized redirect
  URI, then store the new client ID and secret and mint a new refresh token.
- **A 5xx from the token endpoint:** transient on Google's side; re-run.
- **Upload did not reach `SUCCEEDED`:** the store is still processing the
  draft. Wait, then re-run with the same tag; re-uploading the same version
  replaces the draft.
- **Submission failed after a successful upload:** the draft is still in
  place. Re-run with the same tag; the re-upload replaces it and the
  submission is repeated.
- **Upload rejected because the version is already published:** ship a new
  version.
- **Upload rejected because a submission is pending review:** the store
  refuses every package upload in that state regardless of version. Wait for
  the verdict or cancel the review in the Developer Dashboard, then re-run.
- **Upload rejected because an approved submission is staged:** publish the
  staged version in the Developer Dashboard, or let the 30-day expiry return
  it to a draft, then re-run.
- **Review rejected:** no workflow signal exists; the verdict arrives by
  e-mail. Address the feedback and ship a new version.

## CI and branch protection

CI runs for pull requests, master pushes, and manual dispatch, and is reusable
by `Release`. Lint, type checking, tests, packaging, and applicable locale,
E2E, or platform checks appear as separate jobs. `check` aggregates their
results and fails if any required job fails or is cancelled.

All jobs have explicit timeouts and use the pinned package manager with the
pnpm cache. Release candidates and failure diagnostics are retained for 14
days. The common package action verifies actual ZIP integrity, version,
background entry points, icons, and presence of source locale catalogs; it
does not re-review translations or require byte identity with source JSON.

Master requires a pull request, resolved review conversations, and the green
`check` against an up-to-date branch. No second-person approval is required.
Force pushes and deleting master are disabled. Feature branches can be deleted
after merge.

## Deploy one store or all three

Run **Deploy stores**, select `chrome`, `firefox`, `edge`, or `all`, choose a
release tag (blank selects the latest stable release once), and choose
`validate` or `submit`. Every selected store must pass validation before any
submission begins. Submission results and moderation remain independent;
successful submissions are not rolled back if another store later fails.

```sh
gh workflow run deploy-stores.yml -f target=all -f tag=vX.Y.Z -f mode=submit
```

The individual store workflows remain available, including Edge upload-only
and Firefox status. To defer Chrome publishing for either the `chrome` or
`all` target, set `chrome_publish_policy=staged`.
