# Compatibility and qualification

This specification distinguishes serialization support, automated editor tests, and actual game acceptance. It is not a claim of complete game compatibility.

## Observed schemas

The private owner-provided baseline comprises three established 1.13.13 vaults; one established 2.7.0 vault; and fresh 2.7.0 Normal, Survival, and Experimental vaults. Five encrypted seasonal companion specimens and one Steam Cloud metadata specimen accompany these controls. No original save content, account identifiers, or screenshots are included in this repository.

The observed root `appVersion` contains leading whitespace and must be preserved. `vault.VaultMode` distinguishes Normal and Survival. An Experimental vault can retain Normal mode with a nonempty root `seasonId`. Do not convert Experimental mode with the ordinary mode selector. Unknown fields and values must not be normalized merely because they are unfamiliar.

The established 2.7.0 control contains 738 parallel `vault.LunchBoxesByType` and `vault.LunchBoxDeckNames` entries. Other seasonal fields include `vault.SeasonPassLunchboxClaims`. Import now reads box counts without reconstructing the arrays. Legacy edits retain order and alter only the selected type, subject to count consistency. The later Experimental 2.7.0 specimen establishes ordinary deck associations for types 1, 2 and 3; the established Normal specimen establishes type 0. Ordinary box edits in observed 2.7.0 saves now preserve the parallel type/deck arrays and update the count together. Only correctly aligned arrays containing types 0–3 and deck name `Normal` qualify. Special decks, unknown types, unknown deck-bearing versions and inconsistent structures remain locked. No seasonal rewards, claims, purchases or entitlements are synthesized.

## Serialization

The local codec retains original numeric tokens in object-associated metadata, including .NET tick integers beyond JavaScript safe integer range. The existing Angular editor continues to use ordinary numbers; exact timestamp operations use the explicit integer API. Both import/export and the terminal converter use the codec. Unsupported duplicate keys, extreme numeric ranges, excessive nesting, non-finite numbers and new unsafe integer edits fail closed. A precision-sensitive numeric array must not be structurally edited. Numeric values with indistinguishable rounded representations cannot be reliably changed through an ordinary number binding; such fields require a dedicated exact edit operation. This is not an arbitrary-precision editor for all possible JSON inputs. Unknown fields are preserved; generated Angular identity markers are omitted. Byte-identical output is demonstrated for the observed compact saves, not promised for arbitrary whitespace or property ordering.

## Evidence ledger

| Evidence | Scope | Result |
| --- | --- | --- |
| Private serializer qualification, 2026-12-03 | Seven vaults and five encrypted companions, exact committed codec, independent AES implementation | 12/12 byte-identical encrypted no-op round trips |
| Independent arbitrary-precision JSON comparison | All twelve encrypted specimens | 12/12 unchanged semantic values |
| Isolated caps increment | All seven vaults, codec and independent encryption | 7/7 exact unrelated JSON preservation |
| Synthetic controller and codec tests | Non-mutating import, box guards, legacy ordering, precision and exact clock repair | Passed in JS test harness |
| Real browser regression | Synthetic current-format save through upload, export and caps edit | Passed in Chromium CI before merge |
| Owner-reported game acceptance | Experimental 2.7.0, previously deployed editor | Modified vault loaded successfully; owner reports adding 3,000 caps, 100 Nuka-Cola Quantums, a weapon, lunchboxes, starter packs and pet carriers, all present in-game. Screenshot shows collection counter 122 and caps 3,340; Quantum counter displays 0 in that screenshot, so the Quantum result remains owner-reported rather than screenshot-confirmed. Box opening, reward delivery, subsequent save/reload and preservation of parallel deck associations remain unverified. |

The private serializer tests use an independently implemented AES-256-CBC wrapper, not the browser UI. Companion-file results establish codec compatibility, not a supported seasonal editor. Browser and Android, Windows, and Linux native build checks passed before merge. In-game acceptance of the revised editor remains pending. The user-reported Experimental vault edits are not tests of this new branch. The later game-saved Experimental specimen confirms ordinary deck associations and persistence of 100 Quantums. The synchronized editor implementation passed browser CI; in-game qualification of this implementation remains pending.

## Pet and resident follow-up

Owner initially reported a direct pet-equipping failure in the deployed Experimental vault editor, then explicitly corrected that report: equipping pets does work. Direct pet equipping is therefore owner-reported successful for Experimental 2.7.0 in the deployed editor. The established 2.7.0 control contains 13 equipped pets with the same `equippedPet` record shape as the editor generates; the fresh Experimental control contains none, and the progressed Experimental specimen contains one. The original failure report is superseded; no unresolved pet-equipping defect is established by that report. The Experimental baseline has five waiting arrivals. The editor now blocks equipping waiting residents, exposes the reason, and supports moving a compatible stored pet instance into an empty admitted adult slot. Synthetic tests pass; in-game acceptance remains pending.

Dweller creation already existed in Management. An Add dwellers shortcut now exposes it directly from Dweller registry, and the arrival template matches observed 2.7.0 records by omitting the legacy equipment container and including `wasTemporarilyAssigned:false`. Admission must occur in-game; queue and population limits remain in place. Owner confirmed named dweller creation in the deployed editor. An independently decrypted subsequent in-game Experimental 2.7.0 save (revision 36) confirms the new level-one Rare ClericMale, ID 11, and its matching waiting-queue entry. Population increased from 10 to 11. The manager ID counter was reset by the game to 0; new allocations must continue to consider existing resident IDs, not rely exclusively on the counter. Admission of the new arrival and later reload remain unverified. This validates the deployed creation operation, not every template or the newly revised editor.

## Progressed Experimental specimen

A subsequent 2.7.0 Experimental save (revision 30, versus revision 6 of the baseline) and two accompanying seasonal files decrypted successfully and passed independent byte-identical encryption round trips. The vault contains 10 dwellers, three waiting arrivals, 100 Quantums, one equipped pet, two stored pets and 70 unopened boxes (two Mr. Handy, 48 pet carriers, 20 starter packs). All 70 deck entries are `Normal`. The equipped British Shorthair uses the existing catalog-compatible HealingBoost value 2 and the observed `equippedPet` structure, with both assignment flags false. Its dweller is not waiting and has no assigned room. The stored Collie and St. Bernard match the existing catalog. The owner subsequently confirmed that direct pet equipping works; the earlier failure report is superseded.

The season identifier is unchanged. The progressed seasonal profile records a completed challenge, progress on a second challenge, a free-reward claim, a changed leaderboard score and a changed Quantum reward value. Season level remains 1 and token count remains 0. Vault-local season event data is unchanged. These observations support a separate read-only seasonal diagnostics model; they do not establish safe editing rules for rewards, claims, or profile progression.

Three new specimens remain private. The new ordinary-box synchronization tests pass in the isolated JS harness; browser and native CI passed; game acceptance of the revised editor remains pending.

## Named dweller creation specimen

The additional Experimental save passed independent AES decryption and byte-identical encryption round-trip testing. Compared with revision 30, revision 36 retains the same season and adds exactly one resident record, with an intact entrance reference. No private save or personal character names are published.

## Additional in-game qualification (2026-12-03)

Owner reports successful Experimental 2.7.0 tests of the following operations after the updated editor was deployed:

| Operation | Result |
| --- | --- |
| Food, water and power reserves | Passed, owner-reported |
| Add and open all four ordinary box types (lunchbox, Mr. Handy, pet carrier, starter pack) | Passed, owner-reported |
| Stimpak and RadAway quantities | Passed, owner-reported |
| Maximize individual dweller SPECIAL | Passed, owner-reported |
| Change individual dweller equipment | Passed, owner-reported |
| Equip pet | Passed, owner-reported |
| Accept all waiting dwellers | Passed, owner-reported |
| Maximize SPECIAL for all dwellers | Passed, owner-reported |

These are functional in-game observations. The precise deployed commit was not independently captured during the tests, and no corresponding post-test save has yet been supplied for these additional operations. Do not infer specific equipment categories, stored-pet transfers, individual arrival admission mechanics, preservation of unrelated data, or successful subsequent save/reload from these reports alone. Earlier pending statements about opening boxes and mass SPECIAL testing are superseded by this report. Remaining qualification includes other vault types, other platforms, and the operations not explicitly tested.

## Experimental revision 51: independent saved-data verification

The owner reported successful rock removal and requested verification of recipe unlocking and maximum happiness. The subsequent private 2.7.0 Experimental save (revision 51, compared to revision 36) decrypts successfully and passes byte-identical AES re-encryption.

| Check | Revision 36 | Revision 51 |
| --- | ---: | ---: |
| Rock records | 87 | 0 |
| Recipe entries | 97 | 389 |
| Distinct recipe IDs | 92 | 382 |
| Dwellers at 100% happiness | 0/11 | 19/19 |
| Population | 11 | 19 |
| Fully maxed SPECIAL dwellers | 10 | 10 |
| StimPacks / RadAway | 100 / 100 | 120 / 120 |

All 97 original recipe entries remain in the same prefix order; 290 distinct additional recipe IDs are present. Duplicate entries increased from five to seven between game-saved specimens; the cause is not established. Unlocking is confirmed, not exhaustive 2.7.0 catalog completeness or actual crafting. Eight newly observed residents and one previously observed resident are not fully maxed in the latest save. This does not invalidate the owner's earlier bulk SPECIAL test because the population and intervening game actions changed.

The current specimen has 19 box-type entries and 19 corresponding Normal deck entries, matching the saved count. There are no duplicate resident IDs, missing room occupant references, or missing waiting-dweller references in the inspected structures. The season identifier is unchanged; vault-local seasonal data has changed during the intervening activity. No claim of total unrelated-data preservation is made because the game was played between snapshots. No original save content has been published.

## Further seasonal progression (2026-12-03)

Two additional private companion specimens passed AES decryption and byte-identical re-encryption. The active-season identifier file is unchanged from the immediately preceding specimen. In the seasonal profile, schema version 2, the active season remains Enclave_26_10, level increases 1 to 2, token count remains zero, maximum rank increases 1 to 2, and the stored leaderboard score increases 110 to 792. This is saved-profile evidence, not verification of remote leaderboard synchronization.

The spin challenge Enclave_SpinToWin1 moved from the completed list into the claimed list; its requirement and completion flag reset. The level-two free reward record acquired a claimed-list entry. Other challenge counters changed: collected water 0 to 96, built rooms 4 to 7, leveled dwellers 0 to 1, upgraded rooms 0 to 1. The recorded Quantum reward value increased 100 to 120, which is not the vault's Quantum balance. Premium flags and purchase history are unchanged. Exactly 19 leaf/array-entry differences (including array lengths) were observed under recursive comparison with the previous profile. No seasonal editing was performed by the editor or this inspection. These findings demonstrate continued local seasonal progression following the owner's vault editing tests, but do not establish safe manipulation of seasonal profile counters or claims. Original files remain private.

## Additional Experimental snapshot: revision 46

The later-uploaded private specimen Vault4(5).sav has an earlier embedded revision (46) and earlier last-save timestamp than revision 51. It must not be treated as a subsequent chronological game state. Independent decryption and byte-identical AES re-encryption passed for both snapshots.

Revision 46 records 20 claimed room unlock IDs, zero pending unlock objectives and three completed active objectives. Two objectives have satisfied requirements; RoomT1 has its completion flag set while its requirement remains unsatisfied. These are saved-state observations, not confirmation that the game accepts all unlocks or objective rewards. Revision 51 has three completed room unlocks, 17 pending unlock objectives and zero claimed unlocks; because the snapshots' editing and game-load provenance is not established, this difference warrants an isolated game test, not a conclusion that room unlocking fails.

The two specimens both contain 19 dwellers at 100% happiness and full health with zero radiation, zero rocks, 382 distinct recipe IDs (identical sets), ten fully maxed SPECIAL dwellers, two equipped pets and seven stored pets. Revision 46 has 18 ordinary starter packs and 18 matching Normal deck entries. No duplicate dweller IDs, dangling room occupant references or dangling dweller entrance references were found. The season ID and vault-local season event data match revision 51. No raw specimen or personal character information is published.

Next qualification: build a newly unlocked room, collect each completed objective reward and confirm new objectives appear, then save and reload. Clarify whether revision 46 was exported directly from the editor or saved by the game before interpreting differences.

## Room unlock acceptance (2026-12-03)

The owner clarified that the revision 46 snapshot resulted from overwriting a newer save, explaining the non-monotonic revision sequence. It is not evidence of an editor defect. Following the room-unlock test, the owner confirmed that all rooms are present and buildable in the Experimental 2.7.0 vault. Room unlocking therefore passes owner-reported in-game functional acceptance, in addition to the saved-state evidence of 20 claimed unlock records. Actual construction of every room type and persistence after another game save/reload have not been separately demonstrated. Objective reward collection and replacement remain pending.

## Experimental revision 57: construction, objective progression and active incident

Independent OpenSSL AES-256-CBC decryption and re-encryption of the private revision 57 specimen returned identical encrypted bytes. Comparison with revision 46 confirms all 20 claimed room unlock records persist and two new room records exist (NukaCola, level 2; Water2). The previous three completed objective IDs (WastelandT1, RushT1, RoomT1) are absent from the new active slots, replaced by WaterTut1, LevelUpT1 and FoodTut1. LevelUpT1 is completed with its requirement satisfied. This demonstrates objective replacement, not an independently isolated reward-balance comparison. Six event theme records remain crafted and claimed; application of an unlocked theme is not demonstrated by this comparison.

The vault has a live emergency record (active true, currentWave 0, cicleTaskId 106); its task exists and is unpaused. The NukaCola room has currentStateName RoomFixed and emergencyDone true. Incident species/type is not established. This specimen is suitable as a before-control for testing emergency clearing, with an independent subsequent load and save. Retain the original unchanged. Population is 22; seven waiting entries are present; no duplicate resident IDs or dangling numeric room occupant references were found. Recipe entries remain 389 (382 distinct). No raw private save data or character names are published.

## Emergency-clear export: revision 57 before/after

Private specimens Vault4(6).sav and Vault4(7).sav both decrypt successfully and independently re-encrypt byte-for-byte. Their versionCount (57) and last-save timestamp match. Recursive comparison with exact decimal values identifies exactly four changed leaves: currentStateName on rooms 31, 32 and 90 changes Working to Idle; on room 103, RoomFixed to Idle. Vault emergencyData is identical, including active=true and cicleTaskId=106; the cycle task remains present and unpaused. Room 103 retains emergencyDone=true. These are the established editor's room-state preparation changes before loading the exported save in the game. The active flag and retained task at this stage do not, by themselves, establish a failure of the reload-based operation. The earlier failure characterization is superseded by the post-load and seasonal evidence below. Both private specimens remain unchanged.

## Emergency-clear follow-up: game-resaved revision 58

The owner loaded the edited revision 57 and resaved in Fallout Shelter. Independent OpenSSL AES-256-CBC decryption and byte-identical re-encryption of revision 58 passed. The embedded last-save timestamp advanced. Vault emergencyData.active is now false, cicleTaskId and emergency-specific consumption fields are absent, task 106 is absent from the active task list, and randomEventTaskId remains 13. Rooms 31, 32 and 90 have returned to Working; room 103 is Working and retains emergencyDone=true. Room 33 has also begun Working. Population remains 22 and seasonId remains Enclave_26_10.

The edited save was accepted and the emergency is cleared in the subsequent game state. The owner confirms that clearing takes effect after loading the edited vault. Working rooms resumed production, and ordinary objectives continued progressing. This is functional acceptance for the observed session; it does not isolate whether the editor's reset caused resolution or whether the incident would have ended naturally. Retaining emergency metadata in the exported save is not an established defect. All specimens remain private and unchanged.

## Seasonal incident progress after reload (2026-12-03)

The owner supplied the seasonal profile spd.dat, season identifier nvf.dat and Vault4.sav. The current vault is byte-identical to the earlier game-resaved revision 58, so its later upload is not evidence of an additional gameplay session. All five inspected season-identifier files are byte-identical and identify the same season. Four earlier profiles and the newly supplied profile contain the seasonal challenge Enclave_StopIncidents, requirement r1.

| Seasonal challenge field | Four earlier profiles | Current profile |
| --- | --- | --- |
| currentIncidents | 0 in each | 1 |
| failedRequirement | false | false |
| satisfied | false | false |
| completed | false | false |
| Listed as completed or claimed | No | No |

This demonstrates one recorded increment of seasonal incident progress during the observed session, with no recorded requirement failure. It is partial progress, not challenge completion or reward claiming. The required target count is absent from the inspected requirement record and is not inferred. The earlier vault-only inspection concerned three ordinary objective slots; it did not cover this separately stored seasonal challenge.

The current profile's saveTime is 402,398 ticks (40.2398 milliseconds under the .NET tick convention) after revision 58's timeSaveDate, consistent with closely aligned save snapshots. The last earlier profile precedes the revision 57 vault by approximately 14 minutes 53 seconds, and the profile-to-profile interval is approximately 22 minutes 28 seconds. There is no seasonal snapshot immediately before the editor action. The increase therefore supports preserved seasonal progress but does not prove whether the editor reset, game reload, or natural incident completion caused it. The stored clocks have no timezone designation; only their relative intervals are used here.

The eight earlier seasonal files and three newly supplied files passed independent AES decrypt/re-encrypt equality and exact editor-codec round trips. Original files remain unchanged and private. No seasonal challenge counter, reward, claim, purchase record or season identity was edited.

## Emergency-clearing implementation decision

Retain the established operation: reset room states to Idle, export, and let Fallout Shelter apply the changes when that save is loaded. The editor does not clear the vault emergency flag, delete cycle tasks or write objective/seasonal completion records. The interface now states the required save-and-reload step. The direct flag/task mutation previously proposed in PR #15 is withdrawn; matching the game's eventual serialized state does not demonstrate equivalent event or quest processing. No game-engine completion mechanism or universal quest-credit guarantee is claimed.

The synthetic browser regression exercises encrypted import, the actual emergency-clearing button and encrypted export. It checks that only room-state values change while emergency/task records, objective and seasonal fields, and exact numeric tokens remain intact. Actual game acceptance remains scoped to the owner's observed 2.7.0 Experimental session. Other incident types, challenge completion and reward claiming require separate evidence.

## Seasonal companion implementation (2026-12-03)

The dedicated Seasonal tab now separates companion import/export from vault editing. It reads the supported season's catalog, progress, pending/claimed lists, pass reward claim slots and vault-local quest records. The first write operation prepares only Sell Junk's existing currentItems counter from zero to 49 or 50, under supported profile and state checks. It preserves all other exact values and verifies encrypted output against the expected one-leaf change.

Controlled game acceptance passed for both Sell Junk files downloaded through the web interface at commit fd28d9a87be37d1974b817b0315e62248a222c77, using Steam build 25639016, game 2.7.0, Experimental Vault4 and season Enclave_26_10. The checks covered game load, completion, explicit save and fresh-process reload. A separate in-game claim and restart preserved claimed status and the resulting rank.

This qualification covers only the two web-interface counter adjustments in the tested isolated offline environment. Browser regressions, native export transport and application builds passed separate automated checks; native game round trips remain unqualified. Other challenge edits, quest-state writes, builds, seasons and cloud convergence remain outside this game-acceptance scope. See [seasonal tools](docs/seasonal-tools.md) for the supported workflow and limitations.

## Editing sessions and original-file recovery (2026-12-03)

The editing-session layer records exact serialized vault states for optional undo/redo and comparison with the imported original. **Save vault** downloads the latest current valid state in one click, without a confirmation or required review step. The optional Changes & backups report does not gate saving. Export retains the exact-number codec and encrypted-output verification. Restoring the imported vault is an undoable action. Replacing an associated source or recovering an originals bundle starts a new history context; replacing a companion does not redefine an already-edited vault as its original.

Original downloads retain the selected file bytes separately from the working object. Recovery bundles contain only the included original files and their roles. Every record and its game-data structure is checked before the loaded files are replaced. Rejected source replacements retain the prior accepted originals and history; pending reads invalidate prepared seasonal exports. Array positions in the change report are compared in order, without inferred actor or item identities.

Automated tests cover exact numeric and unknown-field preservation, history bounds and branching, original-byte transport, restore/undo, malformed-bundle rejection and asynchronous import ordering. Direct-save regressions must verify export of the current state without visiting review, including edits made after viewing an optional comparison and states reached through undo/redo. Browser and native checks exercise the download and packaging paths separately. These are editing-workflow and file-integrity checks. They do not establish additional in-game acceptance for an underlying operation or qualify new game versions, vault types, seasonal writes or native device behavior.

History is memory-only, capped at 100 states within a 32 MB serialized-snapshot budget. The retained original is separate; if one snapshot exceeds the budget it is kept and the interface discloses the limit. The browser's actual memory use is larger than the serialized byte count. Original files and complete recovery bundles are limited to 30 MB; bundle encoding and metadata count toward that limit. No cross-game migration, persistent undo storage or automatic game-file replacement is provided. See [editing sessions](docs/editing-session.md).

## Additional seasonal companion exports (2026-12-04)

The web interface adds Build Rooms (9 → 29 or 30), Upgrade Rooms (2 → 4 or 5), Level Up Dwellers (3 → 99 or 100), and Scrap Weapons or Outfits (0 → 49 or 50). These operations share the Sell Junk context checks, exact starting-state validation, and single-counter verification. Switching cards invalidates the prior preview and confirmation.

Each of the eight downloaded files passed an independent exact one-counter comparison, then loaded in the isolated Steam build 25639016 on game 2.7.0, Experimental Vault4, and Enclave_26_10. The completion-target downloads made their cards pending before a qualifying action. In the four one-action trials, one room build, one room upgrade, one dweller level-up, or one weapon scrap completed the selected objective. Pending status persisted for all eight after explicit save, clean exit, and fresh-process reload. The reopened component counters reset to their defaults. The earlier Sell Junk downloads were reproduced byte for byte.

The local acceptance build started from `b515424679ec2d2a0d6fc9816ca9dccb155c949e`. Its seasonal writer and controller are byte-identical to the integrated implementation (`js/season-ops.js` SHA-256 `b580cf0e9ba80d3184587eb110f998f257ed9b8684c5530b893477a15e25f4ff`; `js/season-controller.js` SHA-256 `d40e9930c992b413c8ee6e7cd14670197127a339cb1076573a2e49172890fd6e`). The supplied asset manifest, browser-download hashes and game-staging hashes were checked for consistency; raw private saves and game execution remain outside repository CI.

No reward was claimed in these eight added trials. This qualifies pending completion at increment zero from the listed starting values, with the existing in-game claim flow. Other initial counters, subsequent increments, native-device game round trips, seasons and builds remain outside this added acceptance scope.

## Selected Mr. Handy deletion (2026-12-04)

The operation removes one ordinary, living and empty Mr. Handy from the supported `2.7.0` modern actor registry and its one confirmed room membership. Preview is read-only; Apply is one undoable action and requires capacity for both exact history states. It preserves other actors, residents sharing numeric IDs, assignments, tasks, allocation counters, global robot cycles, unopened boxes, seasonal data and unrelated exact values. Queued, traveling, transit, destroyed, payload-carrying and special-variant actors remain blocked.

Controlled game acceptance passed for the actual browser download at `2b92241fcc8488d83146564ad9729df2a9e0ca1e`: Steam build 25639016, game 2.7.0, Experimental Vault4 in `Enclave_26_10`, using Proton 11.0. Independent decryption of the supplied before/output pair established exactly two removals and zero changes to retained values or ordering. Game-saved artifacts confirm actor absence after explicit save, clean exit, fresh-process entry and another save/exit, with the other robot assignments and resident equipment preserved. An untouched control explains the same resident-allocator normalization in both branches; the actor allocator stays unchanged.

The integrated helper adds a guard rejecting any `dwellers.mrHandys` legacy registry, including empty or malformed values. The game can load that registry alongside modern actors, so its presence invalidates the operation's identity assumptions. The accepted modern-save removal logic is unchanged. Replaying the accepted input through the integrated helper and direct one-click Save controller reproduced the game-tested encrypted output exactly, including Undo/Redo and original-file recovery.

The root `VaultMode=Normal` in the accepted Experimental save does not qualify conventional Normal vaults. Conventional Normal/Survival modes, other builds, native-device game round trips, fresh robot allocation, capacity limits and actual production harvesting remain unverified. An optional already-queued robot assignment to the freed floor passed through save and clean exit, without an additional fresh-process reload. See [Mr. Handy tools](docs/mr-handy-tools.md) and [PR #23](https://github.com/kaotickj/fallout-shelter-save-editor/pull/23). Private saves, screenshots and research communications remain outside the repository.

## Release gates

1. Private original specimens remain immutable and are not committed.
2. Synthetic regressions cover schema shapes, unknown fields, precision, guarded operations and import/export paths, including one-click saving of the current valid vault without a review requirement.
3. All browser and native build checks must pass.
4. For each advertised operation and vault type, obtain a controlled before/after comparison, successful load in the game, then save and reload in the game.
5. Record results and limitations; do not mark unsupported or untested features as qualified.

## Next work

Obtain before/after seasonal box and pet customization samples; expand schema validation and read-only diagnostics; qualify every existing editing operation on Normal, Survival and Experimental modes. Do not change seasonal claims or purchase metadata. Catalog completeness for 2.7.0 and general timer repair remain unverified.
