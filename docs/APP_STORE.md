# Mac App Store

No More Ago reaches Safari as a macOS app, `No More Ago.app`, with the
extension embedded in it. The Xcode project lives in `safari/macos`; it copies
the WebExtension built by `pnpm dev safari` or `pnpm release safari` into the
extension bundle. Nothing about the WebExtension itself differs from the other
browsers except the manifest variant `src/manifest/safari.json`, which sets
the Safari 17 floor: the first version whose `scripting.executeScript` reports
the frame of each injection result.

The upload workflow only delivers a build to App Store Connect. Selecting the
build for a version, filling in the listing, and submitting it for App Review
stay manual.

- [Set up the Apple account](#set-up-the-apple-account)
- [Configure GitHub](#configure-github)
- [Upload a release](#upload-a-release)
- [Archive and upload locally](#archive-and-upload-locally)
- [Submit for App Review](#submit-for-app-review)
- [Publish after approval](#publish-after-approval)
- [Renew the certificates](#renew-the-certificates)
- [Failure playbook](#failure-playbook)

## Set up the Apple account

Do this in Apple Developer team `WF967PV46P`. The certificates expire after a
year; see [Renew the certificates](#renew-the-certificates).

1. Accept the current agreements in App Store Connect.
2. In Certificates, Identifiers & Profiles, register two explicit App IDs:
    - containing app: `dev.maximtop.no-more-ago.safari`
    - extension: `dev.maximtop.no-more-ago.safari.Extension`
3. Create the macOS app record in App Store Connect with the containing-app
   ID. Use the name `No More Ago`, a permanent SKU such as
   `no-more-ago-safari`, and the Productivity category; the build declares
   `public.app-category.productivity`.
4. Create an Apple Distribution certificate and a Mac Installer Distribution
   certificate. Export each as a PKCS#12 file protected by the same password.
5. Create two Mac App Store provisioning profiles signed by the Apple
   Distribution certificate:
    - `No More Ago Mac App Store` for the containing app
    - `No More Ago Safari Extension Mac App Store` for the extension

   Each name is written in two places that must agree:
   `scripts/safari/config.ts`, which the upload reads, and
   `PROVISIONING_PROFILE_SPECIFIER` in the Release configuration of the
   matching Xcode target, which the archive reads.
6. Create an App Store Connect API key with the App Manager role. Record its
   key ID and issuer ID, and download the `.p8` file.

## Configure GitHub

Create the GitHub environment `mac-app-store` and limit its deployment
branches to `master`; without the limit a run dispatched from any branch
receives the signing secrets. Add required reviewers to it if every upload
should need an explicit approval.

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `MAC_APP_STORE_CERTIFICATE_P12_BASE64` | Apple Distribution `.p12`, base64 |
| Secret | `MAC_APP_STORE_INSTALLER_CERTIFICATE_P12_BASE64` | Mac Installer Distribution `.p12`, base64 |
| Secret | `MAC_APP_STORE_CERTIFICATE_PASSWORD` | Password of both `.p12` files |
| Secret | `APP_STORE_CONNECT_API_KEY_P8_BASE64` | API key `.p8`, base64 |
| Variable | `APP_STORE_CONNECT_API_KEY_ID` | API key ID |
| Variable | `APP_STORE_CONNECT_API_ISSUER_ID` | API key issuer ID |

Encode a file without line breaks and store it without printing it:

```sh
base64 < AuthKey_KEYID.p8 | tr -d '\n' | gh secret set APP_STORE_CONNECT_API_KEY_P8_BASE64 --env mac-app-store
```

Keep the key and certificate files outside the repository. `.gitignore` covers
`*.p8`, `*.p12`, and `*.provisionprofile` as a second line of defense.

## Upload a release

The workflow archives the source of a published GitHub Release with the Xcode
project and `scripts/safari` of that same tag, so the tag must already contain
Safari support. A fix to the Safari build reaches the store with the next
release.

1. Check the release and the configuration without building:

   ```sh
   gh workflow run deploy-mac-app-store.yml -f tag=vX.Y.Z -f mode=validate
   ```

2. Archive, sign, and upload:

   ```sh
   gh workflow run deploy-mac-app-store.yml -f tag=vX.Y.Z
   ```

The `tag` input is optional; blank selects the latest published release. The
`mode` input defaults to `upload`.

The workflow refuses a tag that is not `vX.Y.Z`, a draft or pre-release, a
commit not reachable from `master`, a tagged `package.json` with another
version, a tag without `scripts/safari`, and an incomplete configuration. This
check is `scripts/deploy/mac-app-store.ts`, run from the workflow's own commit.

In `upload` mode it then checks out the tagged commit, builds the WebExtension,
and only after that imports both certificates into a temporary keychain. It
builds a universal `arm64` and `x86_64` archive, for which `xcodebuild`
downloads the two provisioning profiles with the API key, validates the bundle
IDs, versions, sandbox, and team signature, and uploads the build. The build
number is the run number and attempt, for example `57.1`, so a retry gets a
new number. The keychain and key file are removed even when a step fails.

## Archive and upload locally

Run the credential-free check first. It builds and validates an unsigned
universal archive, without the sandbox and signature checks that need a
signature:

```sh
pnpm safari:archive --unsigned
```

A signed archive needs the Apple Distribution and Mac Installer Distribution
certificates in the login keychain, and access to the Apple account for the
provisioning profiles. Either sign in to the account in **Xcode → Settings →
Accounts**, or export the API key variables:

```sh
export APP_STORE_CONNECT_API_KEY_PATH=/absolute/path/AuthKey_KEYID.p8
export APP_STORE_CONNECT_API_KEY_ID=KEYID
export APP_STORE_CONNECT_API_ISSUER_ID=00000000-0000-0000-0000-000000000000
```

Then archive and upload with one build number:

```sh
SAFARI_BUILD_NUMBER=<build> pnpm safari:archive
SAFARI_BUILD_NUMBER=<build> pnpm safari:upload
```

The archive is `dist/safari/store/No More Ago.xcarchive`.

App Store Connect accepts a build only when its number is higher than every
build uploaded before it. Take the latest workflow build number, keep both
components, and add a third: after `57.1` use `57.1.1`, which stays below the
next workflow build, `57.2` or `58.1`. A higher first component, such as
`100`, blocks every workflow upload until run 100.

## Submit for App Review

1. Wait until App Store Connect finishes processing the build.
2. Install it through TestFlight, open **No More Ago**, choose **Open Safari
   Extension Settings**, and enable the extension.
3. Allow it on a site with relative timestamps, such as GitHub, and confirm
   that they become exact dates. Check the popup and Settings.
4. Select the build on the macOS version page and fill in the description,
   keywords, screenshots, support URL, and privacy policy URL. The product and
   privacy pages are listed in the [README](../README.md#installation).
5. Answer App Privacy from [Privacy information](PRIVACY.md): no data is
   collected or tracked. The build declares `ITSAppUsesNonExemptEncryption`
   as `NO`.
6. Add review notes and submit. A starting point:

   > No More Ago replaces relative timestamps such as "3 hours ago" with exact
   > dates on websites. It needs website access because supported timestamps
   > can appear on any site. No account is needed. To try it, enable the
   > extension, allow it on github.com, and open any repository: commit times
   > show exact dates. The only network requests are credential-free lookups
   > of public Bluesky posts at https://public.api.bsky.app.

## Publish after approval

1. If the version was submitted with manual release, choose **Release This
   Version** on its page in App Store Connect.
2. Add the Mac App Store link to the
   [README installation list](../README.md#installation).

## Renew the certificates

Both certificates expire one year after they are created, and a provisioning
profile stops working together with the certificate that signed it.

1. Create a new Apple Distribution certificate and a new Mac Installer
   Distribution certificate, and export each as a PKCS#12 file with one
   password.
2. Edit both provisioning profiles, select the new Apple Distribution
   certificate, and save them under the same names.
3. Replace `MAC_APP_STORE_CERTIFICATE_P12_BASE64`,
   `MAC_APP_STORE_INSTALLER_CERTIFICATE_P12_BASE64`, and
   `MAC_APP_STORE_CERTIFICATE_PASSWORD` in the `mac-app-store` environment.

The API key does not expire. If it is revoked, create a new one and replace
`APP_STORE_CONNECT_API_KEY_P8_BASE64` and both variables.

## Failure playbook

- **`Missing store configuration`:** a secret or variable named in the message
  is absent from the `mac-app-store` environment.
- **`has no scripts/safari`:** the release was tagged before Safari support.
  Upload a later release.
- **`holds no valid Apple Distribution certificate` or `… Mac Installer
  Distribution certificate`:** the `.p12` is of another type, the password is
  wrong, or the certificate expired. See
  [Renew the certificates](#renew-the-certificates).
- **`No profile for team … matching … found`:** `xcodebuild` could not
  download the named profile. It does not exist under that exact name, or
  `xcodebuild` has no access to the account: in the workflow see the next
  entry, locally sign in again or export the API key variables.
- **`Provisioning profile … doesn't include signing certificate`:** the
  profile was signed by an older certificate. Edit it, select the current
  Apple Distribution certificate, and save it under the same name.
- **`Invalid credentials in keychain for …, missing Xcode-Token`:** the local
  Xcode session of that account expired. Sign in again in **Xcode → Settings
  → Accounts**.
- **An authentication error from `xcodebuild`:** the API key was revoked, lost
  the App Manager role, or the team has an unaccepted agreement in App Store
  Connect.
- **The upload is rejected because the bundle version is not higher than the
  previously uploaded one:** a local upload used a higher first component.
  Upload locally with a number above it until the workflow run number passes
  it.
- **The upload is rejected because the version is closed for new builds:** the
  version is already released. Ship a new release.

Apple references:

- [Distributing a Safari web extension](https://developer.apple.com/documentation/safariservices/distributing-your-safari-web-extension)
- [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
