# Fallout Shelter Save Editor Changelog

A chronological history of functional additions, changes, fixes and removals, beginning with the original source, followed by the upstream enhancements and the independently maintained Kaotick Jay edition.

This history is reconstructed from public Git commit records, merged pull requests, repository documentation and published release assets. Dates are UTC commit dates unless otherwise noted. Entries record implemented functionality and its validation scope; website styling, artwork, copy, SEO, documentation-only updates, funding links and planned features are excluded. Contributor lineage and sources remain credited. No version numbers are assigned to historical snapshots that did not have verified release tags.

## Project lineage and attribution

- **MobileSam:** [original shelter-editor repository](https://github.com/MobileSam/shelter-editor), first public commit August 28, 2015.
- **Devon Schneider / proEndreeper:** contributed the separation of the encryption and file-saving libraries in 2015. The merge records identify the pull-request branch as proEndreeper/master; the commit author is Devon Schneider.
- **Uncertified-Robot:** added presets, pet-box support and faster loading in late 2015; these changes are preserved in rakion99's repository history.
- **rakion99:** [upstream shelter-editor repository](https://github.com/rakion99/shelter-editor), expanded the original editor and maintained its later feature set. Historical commits also carry the account name **anycraft**; this log preserves the recorded attribution without assuming the accounts represent the same person.
- **TheCreatorJames / TotalTechGeek:** the July 2016 upstream merge commit identifies the source branch as TheCreatorJames/gh-pages, while the current [upstream PR #8](https://github.com/rakion99/shelter-editor/pull/8) and associated commit records identify TotalTechGeek. Those records document dweller color editing, pregnancy support, bulk dweller actions and input fixes. This is historical upstream attribution, not evidence of participation in the 2024 or 2026 Kaotick Jay development.
- **Kaotick Jay (kaotickj):** [current Fallout Shelter Save Editor repository](https://github.com/kaotickj/fallout-shelter-save-editor), established December 8, 2024. Responsible for the documented changes in this edition.

The original editor and downstream contributions remain credited. Game-data references used for the 2026 catalog work are documented separately in the relevant technical guides. Attribution does not imply ownership of Fallout Shelter, an official Bethesda affiliation, or authorship of third-party libraries.

## 2015-08-28 | Original editor (MobileSam)

### Added

- Initial browser-based Fallout Shelter save editor, using the original `shelter.html` interface.
- Vault name and resource editing, including caps, lunchboxes, Mr. Handies, food, energy, water, Stimpaks and RadAway.
- Dweller identity, gender, happiness, health, radiation and SPECIAL editing.
- Client-side save-processing foundation and bundled interface libraries.

Sources: [initial commit](https://github.com/MobileSam/shelter-editor/commit/7c6d2a119ab4), [initial README](https://github.com/MobileSam/shelter-editor/commit/a6e0e19457e7).

## 2015-08-29 to 2015-10-01 | Original editor improvements

### Added

- File selection as an alternative to the existing import interaction (August 29).
- Mobile support (August 30).
- Maximum-stat action for dwellers (August 31).

### Changed

- Split AES encryption and FileSaver functionality from the main controller into separate JavaScript files (September 30); merged October 1.

Sources: [file selection](https://github.com/MobileSam/shelter-editor/commit/e92b8bf096a3), [mobile support](https://github.com/MobileSam/shelter-editor/commit/1dcc246aaa75), [maximum stats](https://github.com/MobileSam/shelter-editor/commit/b95f90a22068), [library separation](https://github.com/MobileSam/shelter-editor/commit/7e240bcf8e1a), [merged contribution](https://github.com/MobileSam/shelter-editor/commit/c415cf1179ff).

## 2015-11-07 to 2015-12-18 | Uncertified-Robot enhancements

These commits are preserved in rakion99's upstream history and were integrated through [upstream PR #1](https://github.com/rakion99/shelter-editor/pull/1) in July 2016.

### Added

- Save presets (November 7).
- Pet-box support (December 17).

### Changed

- Enforced happiness bounds of 0 to 100.
- Improved preset handling.
- Accelerated save loading.

Sources: [presets](https://github.com/rakion99/shelter-editor/commit/1d85e583ca51), [happiness bounds](https://github.com/rakion99/shelter-editor/commit/a7693b9d7a60), [pet boxes](https://github.com/rakion99/shelter-editor/commit/de14f55d4eba), [loading performance](https://github.com/rakion99/shelter-editor/commit/b2b813be1061), [preset handling](https://github.com/rakion99/shelter-editor/commit/963834bc5ea4), [upstream integration](https://github.com/rakion99/shelter-editor/commit/70a4d60ab931).

## 2016-07-14 to 2016-07-19 | rakion99 upstream expansion

### Added

- Nuka-Cola Quantum resources and dweller level editing.
- Starter packs and a standalone save decryptor.
- Vault mode and theme editing.
- Maximum-health controls and rock removal.
- Bulk SPECIAL and happiness actions.
- Room and recipe unlocking, skin and hair color editing.

Sources: [Quantum and level](https://github.com/rakion99/shelter-editor/commit/c9446468ae88), [starter packs](https://github.com/rakion99/shelter-editor/commit/92706b39802f), [decryptor](https://github.com/rakion99/shelter-editor/commit/69b0c2d10710), [vault mode and theme](https://github.com/rakion99/shelter-editor/commit/ee139168e2f7), [maximum health](https://github.com/rakion99/shelter-editor/commit/16cb8835967e), [rock removal](https://github.com/rakion99/shelter-editor/commit/a6cc251a5335), [bulk stats](https://github.com/rakion99/shelter-editor/commit/c0d3fb4f44f8), [bulk happiness, unlocks and colors](https://github.com/rakion99/shelter-editor/commit/91fdcfca6fd1).

## 2016-07-22 to 2016-07-28 | TheCreatorJames / TotalTechGeek contribution

### Added

- Interactive dweller color selection.
- Pregnancy editing and pregnancy-related fixes.
- Heal-all-dwellers action and restored bulk dweller controls.

### Fixed

- Dweller name handling.
- Vault name application.
- Minimum and maximum limits for numeric fields, including automatic correction of empty numeric inputs.

### Removed

- Presets were removed by a subsequent upstream commit on July 28 after attempts to restore them.

Sources: [merged upstream PR #8](https://github.com/rakion99/shelter-editor/pull/8), [merge naming TheCreatorJames](https://github.com/rakion99/shelter-editor/commit/7da123dd6903), [historical credits](https://github.com/rakion99/shelter-editor/commit/dc179036cc7d), [color editing](https://github.com/rakion99/shelter-editor/commit/700f945e6411), [pregnancy support](https://github.com/rakion99/shelter-editor/commit/2eba0ade3bd3), [pregnancy fix](https://github.com/rakion99/shelter-editor/commit/ed244e6f76f5), [healing](https://github.com/rakion99/shelter-editor/commit/07ff20c33102), [bulk actions](https://github.com/rakion99/shelter-editor/commit/8fd2682772f4), [name fix](https://github.com/rakion99/shelter-editor/commit/ef484e9f34a6), [name fix follow-up](https://github.com/rakion99/shelter-editor/commit/8597ea1c5879), [numeric bounds](https://github.com/rakion99/shelter-editor/commit/e3fcc534eb4a), [vault names](https://github.com/rakion99/shelter-editor/commit/2f7c7fd3d2be), [numeric input correction](https://github.com/rakion99/shelter-editor/commit/5e8f6795e7b2), [preset removal](https://github.com/rakion99/shelter-editor/commit/bf2c0782f835).

## 2016-12-02 to 2017-07-13 | Upstream availability and vault utilities

### Changed

- Historical commits record an editor withdrawal in December 2016 and restoration in March 2017.

### Added

- Clear emergencies across rooms.
- Waiting-dweller management.
- Theme unlocking.
- Wasteland expedition enhancements.

Sources: [withdrawal](https://github.com/rakion99/shelter-editor/commit/13b1c995069e), [restoration](https://github.com/rakion99/shelter-editor/commit/52c8d1b638ba), [clear emergencies](https://github.com/rakion99/shelter-editor/commit/4852184a5b50), [waiting dwellers](https://github.com/rakion99/shelter-editor/commit/fa4fc2e20815), [theme unlocks](https://github.com/rakion99/shelter-editor/commit/783611dbb491), [wasteland](https://github.com/rakion99/shelter-editor/commit/239e3fe82de5).

## 2019-06-04 | Upstream equipment and actor editing

### Added

- Outfit color and equipped-item editing.
- Expanded weapon and outfit definitions.
- Others tab to edit the names, health and death status of pets and Mr. Handies.
- Confirmation/status popups for vault actions.

Sources: [outfit color](https://github.com/rakion99/shelter-editor/commit/4b1cd1252cba), [equipped items](https://github.com/rakion99/shelter-editor/commit/5ded67dc224d), [weapons](https://github.com/rakion99/shelter-editor/commit/a80bc1903de3), [outfits](https://github.com/rakion99/shelter-editor/commit/cfa523f60201), [actor editing and other changes](https://github.com/rakion99/shelter-editor/commit/4f15aca7f259).

The above June 2019 snapshot is the latest commit in the upstream gh-pages history inspected for this changelog.

## 2024-12-08 to 2024-12-09 | Kaotick Jay edition established

### Added

- Initial import of the earlier editor into the current repository. The original commit retains the upstream credits and its existing vault, dweller, equipment and utility controls.

### Changed

- Established the current GitHub Pages project.

Sources: [initial commit](https://github.com/kaotickj/fallout-shelter-save-editor/commit/ba59fb4bc884), [editor page](https://github.com/kaotickj/fallout-shelter-save-editor/commit/f6622235bda2), [decryptor](https://github.com/kaotickj/fallout-shelter-save-editor/commit/3824715b7e7d).

The current repository begins with its own initial import rather than the upstream commit graph; earlier history is linked above, not attributed to the new repository's owner.

## 2026-12-01 | Recipe preservation and refreshable catalog

### Fixed

- Unlock All Recipes no longer replaces the saved recipe array. Existing IDs, including unknown newer-game IDs, remain in place.
- Legacy saves without a recipe field are handled, and invalid formats are refused.

### Added

- Expanded the known equipment recipe catalog from 301 to 381 entries using a pinned Fallout Shelter 2.5.0 extraction.
- Legacy catalog option and versioned refresh tooling for upstream exports, local exports and AssetRipper prefab data.
- Automated weekly/manual update checks with append-only guards and reviewable pull requests.
- Recipe regression tests.

Sources: [PR #4](https://github.com/kaotickj/fallout-shelter-save-editor/pull/4), [PR #5](https://github.com/kaotickj/fallout-shelter-save-editor/pull/5), [issue #1](https://github.com/kaotickj/fallout-shelter-save-editor/issues/1), [recipe catalog documentation](docs/recipe-catalog.md).

## 2026-12-01 | Save controls and loading behavior

### Changed

- Added persistent open/export controls and navigation between editor tools.
- Improved reopening behavior and state reset.

### Added

- Chromium regression checks at desktop and mobile widths using encrypted synthetic save import and export.

Source: [PR #6](https://github.com/kaotickj/fallout-shelter-save-editor/pull/6).

## 2026-12-01 | Safe pet management

### Fixed

- Replaced incomplete ID-only pet assignment with complete pet instances and valid bonus metadata, addressing the reported Sphynx crash.
- Added repair and removal paths for malformed pet records without overwriting complete existing pets.

### Added

- 130 verified pet definitions with legal bonus ranges.
- Equip, add to storage, unequip to storage, repair and invalid-record removal actions.
- Catalog regression tests and encrypted browser round-trip coverage.

Sources: [PR #7](https://github.com/kaotickj/fallout-shelter-save-editor/pull/7), [issue #2](https://github.com/kaotickj/fallout-shelter-save-editor/issues/2), [pet compatibility documentation](docs/pet-compatibility.md).

## 2026-12-01 | Overseer Management Suite and save conversion

### Added

- Inventory item grants, counts and specific-instance removal.
- Expanded equipment catalogs (254 weapons, 215 outfits and 22 junk types), retaining legacy entries.
- Creation from 105 named resident definitions and custom normal, rare and legendary resident presets.
- Safe dweller duplication, search, filtering, sorting and appearance controls.
- Survival Guide collection completion, CSV export and read-only room/entrance reference auditing.
- Integrated encrypted SAV/JSON conversion and utility navigation that preserve the active vault; legacy utility URLs redirect into the editor.

### Fixed

- Authenticated upstream recipe discovery to address a GitHub API HTTP 403 without forwarding credentials to raw content hosts.

### Validation

- Regression and browser checks cover catalog operations, resident creation, navigation and save conversion.

Sources: [PR #8](https://github.com/kaotickj/fallout-shelter-save-editor/pull/8), [management suite](docs/management-suite.md), [terminal utilities](docs/terminal-ui.md).

## 2026-12-01 | Keyboard and accessibility controls

### Added

- Keyboard-accessible file selection, focus management, accessible action labels, live status and contrast preferences.
- Sampled automated axe-core checks alongside browser testing.

### Scope

- These improvements target WCAG 2.2 AA; full compliance or ADA certification is not claimed.

Sources: [PR #10](https://github.com/kaotickj/fallout-shelter-save-editor/pull/10), [accessibility statement](ACCESSIBILITY.md).

## 2026-12-01 | Native platform packaging

### Added

- Windows x64 NSIS installer and Linux x64 Debian and portable archive packages using a sandboxed Electron wrapper.
- Universal Android APK for Android 8.0 and later with a restricted local WebView and native document import/export.
- Shared offline runtime staging, GitHub Actions builds, SHA-256 manifests, desktop launch smoke tests and Android signature/asset inspection.

### Fixed

- Linux package homepage and maintainer metadata.
- Android SDK installation and obsolete SDK tools dependency.

Sources: [PR #9](https://github.com/kaotickj/fallout-shelter-save-editor/pull/9), [native build documentation](docs/native-builds.md), [successful merged-main build](https://github.com/kaotickj/fallout-shelter-save-editor/actions/runs/46760379935).

## 2026-12-01 | v0.1.0 Native Preview

**First verified published version of the Kaotick Jay native edition.**

Published December 1, 2026, at 22:53:39 UTC as a GitHub pre-release. This package version is not a renumbering of the 2015–2019 upstream work.

### Published assets

- Windows x64 installer (.exe).
- Linux x64 Debian package (.deb).
- Linux x64 portable archive (.tar.gz).
- Android universal debug-signed APK.
- SHA256SUMS.txt for all four packages.

The release bundles the merged management suite, save conversion and accessibility controls. Original build checksums were verified before publication.

Sources: [v0.1.0 release](https://github.com/kaotickj/fallout-shelter-save-editor/releases/tag/v0.1.0), [release source commit](https://github.com/kaotickj/fallout-shelter-save-editor/commit/8d4ec9c4f0e765e927c946888d7b7c6986dcc48d), [main build](https://github.com/kaotickj/fallout-shelter-save-editor/actions/runs/46760379935), [publication workflow](https://github.com/kaotickj/fallout-shelter-save-editor/actions/runs/46764387542).

### Known limitations

- Windows installer is unsigned; the Android preview uses debug signing.
- Physical Android device and actual Fallout Shelter game compatibility are not independently verified.
- Current catalog coverage beyond the pinned game-data version is not guaranteed.
- Full quest/objective editing, time-glitch repair, comprehensive dependency repair and vault layout planning are not included in the validated management suite.
- Keep original save backups.

## 2026-12-03 | Android release signing

### Added

- Production Android signing workflow using owner-configured repository signing credentials.

### Release scope

- This workflow does not replace the debug-signed v0.1.0 preview APK. No production-signed APK release was published by this change.

Source: [PR #11](https://github.com/kaotickj/fallout-shelter-save-editor/pull/11).

## 2026-12-03 | About tab and local changelog

### Added

- In-terminal About tab displaying the complete local `CHANGELOG.md`, including historical contributor credits and source links.
- The same local archive is bundled in native builds, with no third-party Markdown service.

Source: [PR #12](https://github.com/kaotickj/fallout-shelter-save-editor/pull/12).

## 2026-12-03 | Missions and vault-clock tools

### Added

- Missions tab with objective completion and reset, searchable completed-quest history and guarded replay.
- Pinned 1,039-entry quest catalog.
- Diagnostics and correction for a last-save timestamp set in the future.

### Validation scope

- Browser and platform build checks passed before merge. Actual game behavior and broader timer repair remain unverified.

Sources: [PR #13](https://github.com/kaotickj/fallout-shelter-save-editor/pull/13), [mission tools](docs/mission-tools.md).

## 2026-12-03 | Precision-preserving save compatibility

### Fixed

- Preserve numeric precision during save import/export and terminal SAV/JSON conversion.
- Import lunchbox data without rewriting the saved records; guard edits to ordinary box types.

### Added

- Read-only game-version and Experimental vault identification.

Sources: [PR #14](https://github.com/kaotickj/fallout-shelter-save-editor/pull/14), [compatibility specification](https://github.com/kaotickj/fallout-shelter-save-editor/blob/main/COMPATIBILITY.md).

## 2026-12-03 | Sound playback and accessible terminal controls

Merged and deployed to GitHub Pages on December 3, 2026.

### Added

- Optional sound playback for power, selection, control adjustments, tab changes, save export and errors.
- Sound toggle, volume adjustment and an effects toggle, with preferences stored only on the current device.
- Read-only loaded-vault resource summary.

### Changed

- Sound starts muted for new visitors and requires a user interaction before playback. Muting or hiding the page stops audio; returning to the page does not start it automatically.
- Reduced-motion and increased-contrast preferences suppress screen effects. Forced-color mode uses system colors.
- Display settings support keyboard navigation, close on Escape and return focus to their control. Mobile import status stays visible, and text respects browser font-size preferences.
- Sounds are bundled for offline desktop and Android use. Packaged asset checks verify their bytes, and desktop smoke tests retrieve WAV resources through the local application protocol.

### Verified

- Browser checks passed at 320, 390 and 1440 pixels, including encrypted save round trips, sampled accessibility checks, sound playback, preference persistence, reduced motion and preservation of loaded-vault edits while changing terminal settings.
- Windows x64, Linux x64 and Android universal APK builds passed their packaging checks. The public website was also checked after deployment for controls and keyboard behavior.
- Existing save-compatibility and emergency-clear regression suites passed. Browser and packaging checks do not establish additional game-engine compatibility.

Sources: [PR #16](https://github.com/kaotickj/fallout-shelter-save-editor/pull/16), [merged commit](https://github.com/kaotickj/fallout-shelter-save-editor/commit/f8b48e7d3e745879ad3f4a1825a6a4be9726c3f0), [browser validation](https://github.com/kaotickj/fallout-shelter-save-editor/actions/runs/47197889776), [native builds](https://github.com/kaotickj/fallout-shelter-save-editor/actions/runs/47197889708), [successful Pages deployment](https://github.com/kaotickj/fallout-shelter-save-editor/actions/runs/47198448668), [interface controls](docs/terminal-ui.md), [audio behavior and resources](docs/pipboy-audio.md).

## 2026-12-03 | Two-station Pip-Boy radio

### Added

- Radio tab available with or without a loaded vault, with Goodneighbor Blues as the first/default station and Plague Radio as the second.
- Explicit Play/Stop control, independent radio volume and station selection. Playback continues while switching editor tabs, and changing station during playback retunes the stream.
- Device-local station and volume preferences without autoplay, plus visible connection, buffering and error states. Stop disconnects the stream, and cancelled requests cannot restart it.
- Browser regression coverage using intercepted audio fixtures for actual media decoding, retuning, cancellation, retry, silent preferences, mobile accessibility and encrypted save preservation.

### Changed

- The editor now includes optional online radio. Save editing and interface sound effects remain local; live radio requires an internet connection.
- Desktop and Android wrappers permit the two exact HTTPS station streams as media. Android requests internet access for radio; other remote content and navigation remain restricted.

Sources: [PR #18](https://github.com/kaotickj/fallout-shelter-save-editor/pull/18), [radio behavior and integration](docs/radio.md), [native build documentation](docs/native-builds.md).

## 2026-12-03 | Seasonal companion tools

### Added

- Seasonal tab with separate local imports for spd.dat and nvf.dat, a searchable 32-challenge catalog, saved progress and pending/claimed status, and per-vault pass reward records.
- Read-only diagnostics for four seasonal arrival events and their 16 quest steps, keeping event prerequisites separate from challenge progress.
- Two guarded Sell Junk adjustments from zero to 49 or 50 for the supported Steam season. Export creates spd-edited.dat and checks the encrypted round trip against exactly one intended counter change.
- Desktop and Android support for encrypted seasonal .dat exports, with targeted native transport and synthetic browser regression tests.

### Compatibility

- Preserves timestamps and unrelated data, leaves reward claims to the game, and treats transient timed progress as unavailable from the save.
- Both Sell Junk files exported by the web interface passed controlled game load, completion, save and restart checks on Steam build 25639016, game 2.7.0, Experimental Vault4, season Enclave_26_10. A separate in-game claim persisted after restart. Other seasonal writes, quest resets and native game round trips remain outside this qualification.

Sources: [PR #21](https://github.com/kaotickj/fallout-shelter-save-editor/pull/21), [seasonal tools and validation scope](docs/seasonal-tools.md).

## Native release status

As of December 3, 2026, the latest published native release remains [v0.1.0 Native Preview](https://github.com/kaotickj/fallout-shelter-save-editor/releases/tag/v0.1.0), published December 1, 2026. The dated December 3 entries above record merged development, and the web interface changes are deployed to GitHub Pages. Those changes are not included in the existing v0.1.0 download assets; a successful native build does not publish a new release automatically.

## Historical sources and maintenance

- [MobileSam original commit history](https://github.com/MobileSam/shelter-editor/commits/master/): 11 commits inspected.
- [rakion99 upstream commit history](https://github.com/rakion99/shelter-editor/commits/gh-pages/): 71 commits inspected, including the original shared history.
- [Kaotick Jay main history](https://github.com/kaotickj/fallout-shelter-save-editor/commits/main/): 76 commits inspected through the v0.1.0 source commit.
- [Current releases](https://github.com/kaotickj/fallout-shelter-save-editor/releases) and [merged pull requests](https://github.com/kaotickj/fallout-shelter-save-editor/pulls?q=is%3Apr+is%3Amerged).
- External technical references for the newer catalog work: [FSSE](https://robot9706.github.io/FSSE/) (functional reference) and the [pinned 2.5.0 game-data extraction](https://github.com/dneverson/fallout-shelter-save-editor/tree/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata). See the technical guides for detailed provenance.

For future entries, record the date, version when released, functional additions/changes/fixes/removals, contributor attribution, source PR or commit, and relevant validation limitations. Exclude website styling, artwork, copy, SEO, documentation-only updates, funding links and planned work. Historical gaps should remain explicit; do not invent changes or assign retrospective release numbers.


## 2026-12-03 | Editing history, review and original-file recovery

### Added

- Vault undo/redo with exact-number snapshots, grouped field edits and bounded history. Restore the imported vault as an undoable action.
- A **Changes & backups** tab showing exact saved differences before export, with a complete downloadable change report for larger edits.
- Byte-exact original-file downloads and a versioned recovery bundle for the imported vault, seasonal profile and season flags. Bundles contain originals, not edited working files or history.
- Recovery-bundle validation before replacing the session, with rejection of unsupported records, malformed vault references, unsafe filenames and oversized inputs.

### Changed

- **Save vault** now opens the change review; **Download reviewed vault** exports the reviewed snapshot. Further edits invalidate the review. Encrypted output is decrypted and compared before download.
- Source imports establish fresh history contexts. Superseded reads cannot overwrite later imports, and rejected companion replacements retain the last accepted original and vault history.
- Vault import accepts compatible encrypted saves, JSON and backup copies. Android original-file transport preserves binary bytes, including a UTF-8 BOM and line endings.
- Session data remains in memory with no save-content autosave or upload. Existing seasonal prepare/discard behavior and operation-specific game qualification remain unchanged.

See [editing sessions](docs/editing-session.md) and [compatibility](COMPATIBILITY.md) for workflow and verification limits.

## 2026-12-04 | Restore one-click Save vault

### Fixed

- Restored **Save vault** to a one-click download of the latest current vault, without an in-editor confirmation or required change review. This corrects the two-step save behavior introduced by the December 3 editing-session change.
- Saving includes the latest edits and the current undo/redo state, even when an optional change report has not been refreshed.
- **Undo**, **Redo** and **Changes & backups** remain optional. Export keeps exact-number serialization, encrypted-output verification, local original-file recovery and the existing native file flow. Seasonal companion preparation and downloads remain separate.

See [editing sessions](docs/editing-session.md) for the corrected workflow. This save-flow fix does not expand any operation's game-acceptance scope.

## 2026-12-04 | Native project website navigation

### Changed

- Desktop and Android wrappers open the exact Plagued Mods, Goodneighbor Blues and Plague Radio HTTPS homepages in an external browser, preserving the editor session. Voice Studio uses the existing GitHub destination rule.
- Remote page loading inside the editor remains restricted, with existing media rules unchanged. Regression checks cover external navigation and preserved vault data; Android link launching has not been tested on a physical device.

Source: [PR #26](https://github.com/kaotickj/fallout-shelter-save-editor/pull/26).

## 2026-12-04 | Four additional seasonal challenge exports

### Added

- Guarded progress exports for Build Rooms (9 to 29 or 30), Upgrade Rooms (2 to 4 or 5), Level Up Dwellers (3 to 99 or 100), and Scrap Weapons or Outfits (0 to 49 or 50), alongside the existing Sell Junk actions.
- Challenge selection with operation-specific compatibility checks, action guidance and previews. Changing the selection clears the prepared export and context confirmation.
- Exact single-counter export verification for each operation, preserving all other seasonal values and the loaded vault. Reward claims remain in game.

### Validation

- Both browser-exported adjustments for each new challenge passed controlled game load, pending completion, explicit save and fresh-process reload on Steam build 25639016, game 2.7.0, Experimental Vault4, season Enclave_26_10. The one-action trials completed after one corresponding gameplay action; no new reward claims were performed.
- These operations require the tested initial counters and increment zero. Other starting values, builds, seasons and native-device game round trips remain outside the added qualification.

See [seasonal tools](docs/seasonal-tools.md) and [additional acceptance results](COMPATIBILITY.md#additional-seasonal-companion-exports-2026-12-04).

## 2026-12-04 | Selected Mr. Handy deletion

### Added

- Actor inspection and deletion previews for ordinary, living, room-assigned Mr. Handies with empty equipment in the supported 2.7.0 registry. Apply removes one actor and one confirmed room membership as a single undoable action.
- Exact snapshot checks and history-capacity preflight. A stale preview or failed replacement cannot record a partial deletion or silently discard the required undo state.
- Guards for queued, traveling, transit, destroyed, payload-carrying, special-variant and ambiguous-reference states, plus legacy or mixed actor registries.
- Actor IDs alongside names, inspection of unnamed actors, and an explicit unopened Mr. Handy box count distinct from actor deletion.

### Fixed

- Removed empty expedition rows created when resident-only teams were projected into the robot list.

### Validation

- The actual browser export passed independent exact-number comparison, game load, explicit save and fresh-process persistence for an ordinary assigned robot in Experimental Vault4, Steam build 25639016, game 2.7.0, season Enclave_26_10.
- The integrated one-click Save path reproduces that accepted encrypted output. Other actors, residents, retained values, allocators, global cycles and companion data remain unchanged by the editor.
- An already-queued robot could be assigned to the freed floor through save and clean exit. Other modes, native-device game acceptance, fresh allocation and capacity limits remain outside the qualification.

Source: [PR #23](https://github.com/kaotickj/fallout-shelter-save-editor/pull/23). See [Mr. Handy tools](docs/mr-handy-tools.md) for the exact supported states and evidence scope.
