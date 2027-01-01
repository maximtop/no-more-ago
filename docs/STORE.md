# Chrome Web Store Materials

This document contains the materials and current status of the No More Ago
Chrome listing. Firefox and Edge listings, translated screenshots and video
are outside this package.

## Current listing status

Chrome Web Store item `pcaimklimkjljhmbfkhidealekkiopbd` was first submitted
for review on 2026-09-11 with version 0.1.0 and was published. Version 0.1.1 was
submitted on 2026-11-16 and is the current public version.

The public listing was last updated on 2026-12-30. On 2027-01-01 it showed:

- The descriptions in `assets/store-listings/`, in all 40 locales.
- One localized screenshot per locale, captioned "See the actual date." in
  English, and a small tile and marquee in the same dark design, with
  "2 days ago" struck out next to "14 Nov 2026". These images are not in the
  repository.

On 2027-01-01 the screenshots and promotional tiles in `assets/store/chrome/`
were uploaded to replace those images and submitted for review, with automatic
publication after approval. The localized screenshots were removed in every
locale, so all 40 use the global English set. The uploaded
`screenshot-4-themes.png` is an earlier crop that cuts through a line of text at
the bottom edge. The corrected file in the repository has not been uploaded.

The category is Productivity → Tools; distribution is free, public and available
in all regions. Permission explanations and reviewer test instructions are
saved. The data-use declarations cover personally identifiable information, web
history, user activity and website content.

The accepted 0.1.0 Chrome archive has SHA-256
`5cdc790488a12527db95460edb261b0aba6ef3c092455b5f82cc5c6f2aa02625`.
It was built from the release source with no runtime changes during listing
preparation.

## Use the descriptions

Open `assets/store-listings/<locale>.txt` and paste its full contents into the
Chrome dashboard's detailed-description field. Each file contains the complete
localized description, with no processing required. An image-only update must
leave the descriptions unchanged. The English file is `en.txt`; use `nb.txt` for
Chrome's Norwegian locale `no`. Name and short description come from the
extension manifest's locale messages.
Review translation changes with an independent agent.

## Maintained sources

| Material | Source |
| --- | --- |
| English master and 39 translations | `assets/store-listings/<locale>.txt` |
| Manifest name and summary | `src/_locales/<locale>/messages.json` |
| Locale set and Norwegian alias | `src/shared/i18n/locales.ts` |
| English privacy document | `docs/PRIVACY.md` |
| English support document | `docs/SUPPORT.md` |
| Original icon | `src/assets/icons/icon.svg` |
| Store icon | `src/assets/icons/icon-128.png`, exported by `pnpm icons` |
| English screenshots and promotional tiles | `assets/store/chrome/` |

English defines the product claims. Localized descriptions retain the same
paragraphs and the closing repository link. Product names, domains and other
technical literals stay unchanged. There is no independent copy of privacy
policy prose in each translation. Store content is not shipped in runtime
bundles.

## Chrome field matrix

Verified against official documentation on 2027-01-01 and the live Chrome
dashboard on 2026-09-08.

| Field | Source and handling | Limit or disposition |
| --- | --- | --- |
| Name | Existing manifest message | 75 characters; `No More Ago` unchanged |
| Short description | Existing manifest message | 132 characters; plain text |
| Detailed description | Four paragraphs plus the repository link | 16,000 dashboard maximum; 4,000 project editorial budget |
| Language | Canonical registry plus dashboard mappings | `nb` → `no`; `he` → `iw`; regional separators become hyphens |
| Category | Current dashboard selection | Productivity → Tools |
| Homepage/support/privacy URLs | Links below | Public availability checked separately |
| Icon | Existing brand export | 128×128 PNG |
| Screenshots | Four English images | 1280×800 each; within the allowed 1–5 |
| Small promotional tile | English visual package | 440×280; optional; global, not locale-specific |
| Marquee promotional tile | English visual package | 1400×560; optional; global, not locale-specific |
| Video | Not provided | Optional |
| Search keywords | Not applicable | No Edge/App Store keyword fields |

The 4,000-character long-description budget is an editorial choice. The live
official dashboard displayed a 16,000-character maximum on 2026-09-08; the
retrieved official listing guide does not state that maximum.

Only the store icon and at least one screenshot are mandatory.

## Locale mappings and English images

The description source files use these locale codes:

```text
ar bg bn ca cs da de el en es es_419 fa fi fil fr he hi hr hu id it
ja ko ms nb nl pl pt_BR pt_PT ro ru sk sr sv th tr uk vi zh_CN zh_TW
```

Use `nb.txt` for Chrome's `no` locale and `he.txt` for its `iw` locale. The
dashboard displays regional codes with hyphens, for example `pt-BR` for
`pt_BR.txt` and `es-419` for `es_419.txt`.

Use the English screenshot set and promotional tiles as the global images.

## Ready-to-upload images

Use the finished files in `assets/store/chrome/`. Replace all global screenshots
and both promotional tiles, and upload the screenshots in numeric order. The
store shows localized screenshots before the global ones, so remove those left
from an earlier set.

| File | Purpose | Dimensions |
| --- | --- | --- |
| `screenshot-1-replacement.png` | Before/after timestamp example | 1280×800 |
| `screenshot-2-site-control.png` | Per-site switch in the popup | 1280×800 |
| `screenshot-3-format.png` | Date format and time-zone settings | 1280×800 |
| `screenshot-4-themes.png` | Light and dark settings page | 1280×800 |
| `small-promo-tile.png` | Small promotional tile | 440×280 |
| `marquee.png` | Marquee promotional tile | 1400×560 |

The screenshots and promotional tiles are 24-bit RGB PNGs without alpha.
Captions, Before/After labels, the arrow, date highlights, green outlines and
the large date on the third screenshot are promotional annotations outside the
captured interface. In `screenshot-2-site-control.png` the popup is enlarged and
placed over the page and the header. `screenshot-4-themes.png` joins a light and
a dark capture along a diagonal.

The interface was captured from a Chrome release build of the `v0.1.1` tag in
headless Chromium, with the `en-US` locale and the `Europe/London` time zone.
Pages, people and hostnames are invented. The demo pages were served over HTTPS
because 0.1.1 does not replace standard timestamps on plain HTTP pages.

| Screenshot | Captured viewport | Scale |
| --- | --- | --- |
| 1 | 400×400 page, before and after | 1.6 |
| 2 | 914×458 page and 336 px wide popup | 1.4 and 1.55 |
| 3 | 1049×525 settings page | 1.22 |
| 4 | 1000×500 settings page, light and dark | 1.28 |

The demo pages, the original captures, and the capture and layout sources are
archived outside the repository in `mockup-source.zip`, attached to the
maintainer's Multica issue MT-299.

## Shared links and publication state

- Homepage: https://github.com/maximtop/no-more-ago
- Support: https://github.com/maximtop/no-more-ago/issues
- Privacy: https://github.com/maximtop/no-more-ago/blob/master/docs/PRIVACY.md

The listing uses these links, and the privacy document must stay publicly
readable. All three opened from a signed-out context on 2027-01-01. Package
deployments use the `go-webext` workflow; see
[the release guide](RELEASE.md#store-configuration).

## Chrome privacy and permission copy

These English explanations are saved in the dashboard privacy tab. Choose
actual dashboard declarations according to the implementation and the current
field definitions. Do not blindly mark all data use as absent merely because
there is no telemetry.

### Single purpose

No More Ago replaces supported relative timestamp labels on web pages with
exact, localized dates when trustworthy timestamp data is available. Date
format, time-zone and site controls determine how and where that replacement
runs.

### Host access

The extension reads eligible timestamps on HTTP(S) pages and restores their
original labels when processing is disabled. Universal host access enables
standard timestamp support across websites and the documented specialized
integrations. The top-level site's settings control processing in reachable
frames. It is not used for unrelated browsing-data collection.

### Scripting

The extension registers and injects its timestamp runtime in eligible documents
and reachable frames. It refreshes existing tabs when settings change. A
Facebook-specific bridge reads limited timestamp evidence from selected page
payloads while processing is enabled.

### Storage

Local extension storage holds date/time-zone settings, site lists, appearance,
a recovery copy of settings, and optional bounded diagnostic logs. These are
not uploaded as telemetry.

### Web navigation

Navigation information enumerates reachable HTTP(S) frames so settings changes
can enable, disable or refresh timestamp processing throughout a tab. It is
not used to create a browsing-history database.

### Data use and external requests

Read the [privacy information](PRIVACY.md) before completing declarations.
Bluesky timestamp resolution sends public actor/post identifiers anonymously
to its public AppView API. Site reports open GitHub with user-initiated report
context, which can include the current URL. Diagnostics remain local unless
the user chooses to share an exported file. There is no developer-operated
telemetry endpoint, account requirement, or sale of user data.

## Review status

The submission may receive an in-depth review because it requests broad host
permissions. Check the Developer Dashboard for the current state, and verify
the public listing after every submission before updating this record.

## Official references

- [Manifest name](https://developer.chrome.com/docs/extensions/reference/manifest/name)
- [Manifest description](https://developer.chrome.com/docs/extensions/reference/manifest/description)
- [Supported locales](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales)
- [Listing fields and localization](https://developer.chrome.com/docs/webstore/cws-dashboard-listing/)
- [Supplying images](https://developer.chrome.com/docs/webstore/images/)
- [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy/)
