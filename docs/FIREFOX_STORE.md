# Firefox Add-ons Submission

This document records the first No More Ago submission to Firefox Add-ons
(AMO) and the materials used for its product page.

## Current status

AMO add-on `no-more-ago`, version 0.1.0, was submitted for review on
2026-09-11 from commit `89f63e2`. The submission was subsequently approved
and is publicly available from Firefox Add-ons.

- Product page: https://addons.mozilla.org/firefox/addon/no-more-ago/
- Version record:
  https://addons.mozilla.org/developers/addon/no-more-ago/versions/6479158
- Extension archive SHA-256:
  `380ec401ea3ebb5ddd6bed464913f2d5e2ebd543365a10c374d9e8f48e1d8006`
- Source archive SHA-256:
  `902ac75b95bf6511283f92b5a91c3b22e335127198f4db7d0f7d5039fdd5d8d9`

The submitted source archive reproduced the extension archive byte for byte
when built with the documented commands. Review notes are in
[AMO_REVIEW.md](AMO_REVIEW.md).

Version 0.1.1 was released on 2026-09-15 and is the current public version
(file `5032635`, SHA-256
`41bc3810493d438977859fb9a0559932e1ebee591522c79273d9b3cebeb407ea`).
Version 0.1.0 remains listed as an older version.

## Public verification — September 15, 2026

The anonymous AMO API reports add-on ID `3070516`, version record `6479158`,
and public file `5023325` for version 0.1.0. The downloaded XPI has SHA-256
`1fb8a023dc2308274a4977b4210c2ebef12625d81534187b0a52a5714c917961`,
matching the API response.

The public XPI contains the expected Gecko ID
`no-more-ago@maximtop.dev`, minimum Firefox version 140.0, all 40 locale
catalogs, and Mozilla signature files under `META-INF/`. A clean build from the
recorded submit commit `89f63e2` reproduced the recorded unsigned Firefox ZIP
SHA-256 `380ec401ea3ebb5ddd6bed464913f2d5e2ebd543365a10c374d9e8f48e1d8006`.
Of the 54 non-signature files in the public XPI, 53 are byte-identical to the
rebuilt ZIP. The remaining file, `manifest.json`, differs only because its final
newline is absent from the public XPI.

A fresh `git archive` from `89f63e2` also reproduced the recorded source ZIP
SHA-256 `902ac75b95bf6511283f92b5a91c3b22e335127198f4db7d0f7d5039fdd5d8d9`.
There is currently no Git tag or GitHub Release for v0.1.0, so these checks
establish the association through the recorded submission commit and hashes,
not through a published GitHub Release asset.

## Product page

The product page uses the name and summary from the packaged locale catalogs
and the detailed descriptions in `assets/store-listings/`. The public
descriptions matched those files on 2027-01-01, except that the Persian page has
no zero-width non-joiners.

The screenshot is the English "See the actual date." picture that the Chrome
listing also showed on that date. It is not in the repository. The screenshots
and promotional tiles in `assets/store/chrome/` are the Chrome Web Store set and
have not been uploaded to Firefox Add-ons.

- Category: Appearance
- Homepage: https://github.com/maximtop/no-more-ago
- Support: https://github.com/maximtop/no-more-ago/issues
- License: All Rights Reserved
- Media: one custom icon (`src/assets/icons/icon-128.png`) and one 1280x800
  screenshot
- Support email: omitted from the public listing

The privacy policy and reviewer notes disclose the limited anonymous Bluesky
AppView requests and the Firefox data categories declared by the manifest.

## Locales

The Firefox package ships all 40 UI locale catalogs:

```text
ar bg bn ca cs da de el en es es_419 fa fi fil fr he hi hr hu id it
ja ko ms nb nl pl pt_BR pt_PT ro ru sk sr sv th tr uk vi zh_CN zh_TW
```

On 2027-01-01 the public product page had descriptions in 30 AMO locales:

```text
cs de el en-US es-ES es-MX fa fi fr he hr hu it ja ko nb-NO nl pl
pt-BR pt-PT ro ru sk sr sv-SE tr uk vi zh-CN zh-TW
```

The `es-MX` page uses `es_419.txt`. These 10 packaged UI locales have no
separate AMO product page:

```text
ar bg bn ca da fil hi id ms th
```

Those catalogs remain included in the extension and are selected by Firefox
at runtime. The limitation applies only to the AMO product-page description.

## Native verification — September 15, 2026

Native verification is **partial**. The signed AMO version 0.1.0 was installed
and enabled in Firefox 155.0.1 with access to all websites enabled and private
window access disabled.

On GitHub, commit `9b1b6d6` changed from `1 hour ago` to `2026-09-15 17:10`
with the custom `yyyy-MM-dd HH:mm` format and UTC time zone. Turning the global
switch off and on restored and reapplied the timestamp without a page reload.
Adding and removing `github.com` from Excluded sites did the same. The custom
format and UTC setting remained selected after reloading the options page.

Hacker News did not pass in 0.1.0. Relative timestamps remained unchanged.
Diagnostics recorded an adapter match followed by 30 `invalid-timestamp` skips
and zero transformed timestamps. The live timestamp source was
`2026-09-15T12:31:10`, which has no explicit time-zone designator and is
therefore rejected by the adapter's `EXPLICIT_ISO_ZONE` validation rule.
Version 0.1.1 fixes this by treating Hacker News titles as UTC. Keep upload,
review approval, public availability, and runtime verification as separate
release states.

## Hacker News re-test in 0.1.1 — September 29, 2026

Passed. The public AMO 0.1.1 XPI was installed in Firefox 156.0.1 with a
fresh profile and access to all websites, and `https://news.ycombinator.com/`
was loaded. All 30 story timestamps were replaced and none stayed relative.
A title of `2026-09-29T11:14:45` was shown as `Sep 29, 2026, 2:14 PM` in the
UTC+3 test machine's time zone, so the unzoned value is read as UTC.

## Official references

- [Data collection consent](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/)
- [Source-code submission](https://extensionworkshop.com/documentation/publish/source-code-submission/)
- [Firefox manifest settings](https://developer.mozilla.org/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings)
