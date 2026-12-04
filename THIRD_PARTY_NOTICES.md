# Third-party notices

The editor's inherited application licenses and contributor attribution are in
[NOTICE.md](NOTICE.md). The components below retain their own notices and terms.
The application license does not replace these grants or grant rights in game
trademarks, third-party artwork, or streamed music.

## Bundled browser components

Versions in this table come from the bundled source headers unless stated
otherwise. Full license texts are included locally so the notices remain
available in offline packages.

| Component and bundled files | Attribution and terms | Included notice |
| --- | --- | --- |
| AngularJS 1.4.4, `js/angular.min.js` | Copyright 2010-2015 Google, Inc.; MIT | [AngularJS MIT](LICENSES/AngularJS-1.4.4-MIT.txt) |
| jQuery 2.1.4, `js/jquery-2.1.4.min.js` | jQuery Foundation and other contributors; MIT. The bundled header retains its 2005, 2015 notice; the upstream 2.1.4 license file carries its 2014 notice. | [jQuery MIT](LICENSES/jQuery-2.1.4-MIT.txt) |
| Bootstrap 3.3.5, `js/bootstrap.js`, `js/bootstrap.min.js`, `js/npm.js`, and `css/bootstrap*` | Copyright 2011-2015 Twitter, Inc.; MIT | [Bootstrap MIT](LICENSES/Bootstrap-3.3.5-MIT.txt) |
| normalize.css 3.0.3, included in Bootstrap CSS | Nicolas Gallagher and Jonathan Neal; MIT | [normalize.css MIT](LICENSES/normalize.css-3.0.3-MIT.txt) |
| FileSaver.js, `js/FileSaver.js` | Eli Grey; MIT/X11. The inherited copy does not retain a version identifier; the historical upstream license is preserved. | [FileSaver MIT/X11](LICENSES/FileSaver-MIT.txt) |
| Stanford JavaScript Crypto Library (SJCL), `js/aes.js` and the embedded SJCL portion of `js/DeEn.js` | Copyright 2009-2015 Emily Stark, Mike Hamburg and Dan Boneh at Stanford University. This distribution uses the BSD 2-Clause option of SJCL's dual license. The inherited subset does not retain a version identifier. This component notice does not reclassify the application-specific glue in `js/DeEn.js`. | [SJCL license and notices](LICENSES/SJCL.txt) |
| jscolor 2.0.4, `js/jscolor.js` | Jan Odvarko; the bundled header offers GPLv3 for open-source use. This project uses that GPLv3 option. | [GNU GPL v3](LICENSES/GPL-3.0.txt) |
| JSON2, `js/json2.min.js` | Douglas Crockford's JSON-js project; public-domain declaration and no-warranty notice. The inherited minified copy does not retain a version identifier. | [JSON2 public-domain notice](LICENSES/JSON2-Public-Domain.txt) |

The full GPL text is retained for jscolor and the independently licensed terminal
audio described below. This does not change the application's AGPL declaration.

### Sources of the preserved notices

- [AngularJS v1.4.4 LICENSE](https://github.com/angular/angular.js/blob/v1.4.4/LICENSE).
- [jQuery 2.1.4 MIT-LICENSE.txt](https://github.com/jquery/jquery/blob/2.1.4/MIT-LICENSE.txt).
- [Bootstrap v3.3.5 LICENSE](https://github.com/twbs/bootstrap/blob/v3.3.5/LICENSE).
- [normalize.css 3.0.3 LICENSE.md](https://github.com/necolas/normalize.css/blob/3.0.3/LICENSE.md).
- [FileSaver historical MIT/X11 notice](https://github.com/eligrey/FileSaver.js/blob/9d69e4b27334464fc6b3d68fe0dab2b1eda2df50/LICENSE.md). This is a notice source, not a claim that the inherited file exactly matches that revision.
- [SJCL 1.0.8 LICENSE.txt](https://github.com/bitwiseshiftleft/sjcl/blob/1.0.8/LICENSE.txt). The complete upstream dual-license notice is retained, with its BSD option selected here; this reference does not identify the version of the inherited subset.
- jscolor's original GPLv3 grant remains at the top of [the bundled source](js/jscolor.js).
- [JSON2 public-domain declaration](https://github.com/douglascrockford/JSON-js/blob/04768c45a73fa390d2e856f8958690535ed8588f/json2.js). The included text preserves the declaration and disclaimer from that historical source.

## Fonts

**Glyphicons Halflings:** the `fonts/glyphicons-halflings-regular.*` files are the
font set supplied with Bootstrap. The TTF identifies version 1.009 and
`Copyright © 2014 by Jan Kovarik. All rights reserved.` Its bytes match the
[Bootstrap 3.3.5 distribution](https://github.com/twbs/bootstrap/tree/v3.3.5/fonts).
Bootstrap's [versioned distribution documentation](https://github.com/twbs/bootstrap/blob/v3.3.5/docs/_includes/components/glyphicons.html)
records the creator's permission to make the Halflings set available with
Bootstrap free of cost and requests a link back to [Glyphicons](https://glyphicons.com/).
This permission concerns the Bootstrap-bundled Halflings set, not other Glyphicons
products.

**Vault CRT:** `css/terminal-font.css` contains generated outlines built by
`scripts/build-terminal-font.js` from public-domain VGA bitmap glyphs. Attribution
is retained for Daniel Hepper, Marcel Sondaar and IBM. See the
[public-domain source notice](LICENSES/font8x8-Public-Domain.txt) and the
[font8x8 source](https://github.com/dhepper/font8x8/blob/master/font8x8_basic.h).
The generator records source blob `125cf165c93f0bcf954d570aa6e3c84d9b6bacf4`.

## Native runtime components

The desktop build declares Electron 45.5.0. Electron's own MIT notice is included
as [Electron-MIT.txt](LICENSES/Electron-MIT.txt), copied from its
[versioned source](https://github.com/electron/electron/blob/v45.5.0/LICENSE).
Electron also redistributes Chromium and other components with separate notices;
their license files supplied in the Electron runtime must remain with that
runtime. This document does not replace those notices.

The Android build declares AndroidX WebKit 1.12.1, published by the Android Open
Source Project under Apache License 2.0. Its
[published module metadata](https://dl.google.com/dl/android/maven2/androidx/webkit/webkit/1.12.1/webkit-1.12.1.pom)
identifies that license. A complete copy is included as
[Apache-2.0.txt](LICENSES/Apache-2.0.txt), from the
[Apache Software Foundation](https://www.apache.org/licenses/LICENSE-2.0.txt).
Native dependency notices remain applicable to the corresponding components.

## Project artwork, audio and game material

The six `assets/audio/*.wav` interface effects are generated by
`scripts/generate-terminal-audio.py` without sampled game audio. Their existing
GPLv3 grant is preserved in [the audio documentation](https://github.com/kaotickj/fallout-shelter-save-editor/blob/main/docs/pipboy-audio.md) and
[GPL-3.0.txt](LICENSES/GPL-3.0.txt).

The generated `assets/images/vault-technician.webp` and
`assets/images/wasteland-vault.webp` illustrations have a separate
[production and provenance record](https://github.com/kaotickj/fallout-shelter-save-editor/blob/main/docs/pipboy-art-prompts.md). They are project
contributions, subject to the recorded terms to the extent copyright applies.

Inherited `bg.png`, `favicon.ico`, and `fallout-shelter-save-editor.png` were
present in the initial repository import. Their independent redistribution
permissions have not been established by this notice. Fallout, Fallout Shelter,
Pip-Boy and Bethesda names or game material remain subject to their respective
owners' rights. The historical upstream website also displayed a Creative
Commons BY-NC-SA notice with an unclear scope; it is not treated here as a blanket
license for the application or for Bethesda material.

Optional live radio streams are not bundled software or audio assets. Their
music and broadcast content retain the rights and terms of the stations and
other applicable rights holders.
