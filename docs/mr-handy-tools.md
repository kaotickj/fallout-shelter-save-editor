# Mr. Handy tools

**Status: implemented, with controlled game acceptance for the tested ordinary robot in Experimental Vault4.** The actual browser download from commit `2b92241fcc8488d83146564ad9729df2a9e0ca1e` passed load, explicit save, clean exit and fresh-process persistence on Steam build 25639016, game 2.7.0, season `Enclave_26_10`, using Proton 11.0. Browser and native CI results are tracked in [PR #23](https://github.com/kaotickj/fallout-shelter-save-editor/pull/23/checks).

The operation targets one existing ordinary Mr. Handy in the **Others** section. Unopened Mr. Handy boxes remain a separate supply count. Deleting an actor must not consume a box, grant a replacement, refund resources, or change another actor.

## Move a Mr. Handy to another floor

Open **Others**, select a standard Mr. Handy, and choose **Move to floor**. The destination list shows reachable floors with an eligible room and a free robot slot. **Preview floor move** shows the current and destination floors. **Apply floor move** records a single Undo step. Choose **Save vault** to export.

The move supports living, assigned, empty standard Mr. Handies in Normal Fallout Shelter 2.7.0 vaults. The game permits one robot per floor. Eligible destinations must have a route through existing elevators and connected rooms. The editor updates the robot's saved room and the two room rosters. It keeps other saved actor values, resources, and tasks.

An encrypted browser export from a game-saved Normal vault moved a standard Mr. Handy from Power on floor 1 to Diner on floor 2. The assignment persisted through two offline launches, explicit saves and clean exits on Steam build 25639016. The robot's health, collection setting and equipment stayed intact, along with the room layout, resident assignments and six waiting dwellers.

## Supported candidate

The first implementation accepts only a narrowly defined saved state. Every condition must pass before a deletion can be prepared or applied.

| Check | Required state |
| --- | --- |
| Save version | Root `appVersion`, compared after trimming surrounding whitespace, is `2.7.0`. Preserve the original stored value. |
| Actor registry | The supported modern `dwellers.actors` registry is present and `dwellers.mrHandys` is absent. A legacy or mixed registry blocks deletion. |
| Actor identity | Exactly one existing actor has the selected actor ID; the selected record still belongs to the current vault. |
| Ordinary variant | `characterType` is `2`, `actorDataId` is explicitly `null`, and `MrHandyVariantID` is `MrHandy`. |
| Health | `death` is `false`; health is a finite positive number. |
| Actor shape | The expected ordinary-robot fields are present with supported types; additional actor fields are blocked. |
| Equipment | All resource and bonus quantities are numeric zero. Inventory, carried residents, carried robots, quest clues and collected-theme lists are empty. |
| Room assignment | Exactly one room membership references the actor. Its `savedRoom` matches that room's unique `deserializeID`. |
| Other placement | No waiting-queue, expedition-team or transit relationship refers to the actor; `willGoToWasteland` is `false`. |
| Current preview | The selected actor and exact vault state still match the prepared preview. |
| Undo capacity | The session can retain the before and after states needed to undo this deletion. |

The ordinary actor shape consists of `characterType`, `actorDataId`, `serializeId`, `name`, `canCollect`, `willGoToWasteland`, `equipment`, `health`, `death`, `savedRoom` and `MrHandyVariantID`. A `FollowedID` field is not part of this supported shape. The save does not provide an actor-level `assignedFloor` or `currentState` in this shape; the operation must not invent either field or infer a complete runtime AI state from room membership.

Empty equipment means zero values in `equipment.storage.resources` and `equipment.storage.bonus`, and empty arrays at these paths:

- `equipment.inventory.items`
- `equipment.dwellers`
- `equipment.mrHandyList`
- `equipment.questClues`
- `equipment.collectedThemes.themeList`

These checks identify the supported saved structure. Game acceptance remains limited to the Experimental Vault4 context above. Its stored `VaultMode` is `Normal`, which does not establish acceptance in a conventional Normal vault. Conventional Normal and Survival vaults, other builds and native-device game round trips need separate qualification.

## Blocked cases

Other game versions, SnipSnip and other variants, other character types, dead robots, robots carrying anything, waiting arrivals, expedition participants, transit states, missing or duplicate assignments, ambiguous identities and unfamiliar actor structures remain blocked. A supported identity does not override an unsupported location or relationship. The game can load the legacy `dwellers.mrHandys` registry alongside modern actors, so any presence of that field is blocked instead of assuming identity uniqueness across registries.

Actor and resident ID namespaces can contain the same numeric values. The operation must follow typed actor relationships and must never remove every matching number from the save. A matching task ID, resident ID or counter value is not an actor-ownership relationship.

Do not remove unfamiliar fields or edit a robot into the supported shape to bypass a block. The reason for a block identifies a missing rule or unsupported state that needs its own implementation and evidence.

## User workflow

1. Open the vault. The editing-session controls retain its imported original and can download an original-files recovery bundle.
2. Open **Others** and select one existing ordinary Mr. Handy. Check the displayed actor and room before proceeding. An unopened box is not a selectable actor.
3. Prepare the deletion preview. Review the selected actor, its room membership and the stated removal. A blocked candidate must explain which condition failed and leave the vault unchanged.
4. Apply the preview once. The operation removes one actor record and its one confirmed room reference together as a single vault edit.
5. Use **Undo** to restore the complete previous state, or **Redo** to reapply the same deletion. If the session cannot retain an undo state within its history limits, the deletion remains blocked.
6. Choose **Save vault** to download the current edited `.sav` immediately. Change review is optional. Applying a deletion changes only the in-memory working vault; it does not replace the game's files.

A new selection, another vault edit, undo/redo, source replacement or recovery must make an outdated preview unusable. Prepare a new preview against the current state when needed.

The focused preview describes the actor and reference being removed. The full change report compares arrays by position, so removing an element can also make later positions appear changed. This does not authorize changes to those later actors; their complete records and order must be preserved by the operation.

See [editing sessions](editing-session.md) for original-file downloads, recovery, change review and the memory-only history limits.

## Exact change and preservation contract

The proposed edit removes exactly:

- One selected record from `dwellers.actors`.
- One reference from the matching room's `mrHandyList`.

Every other saved value must remain exact. In particular, retain all other actors and their order; residents and their references; other room data; waiting records; expedition data; tasks; `dwellers.mrhId` and `dwellers.id`; `vault.wasteland.mrHandyCycles`; resource balances; unopened boxes and their parallel metadata; objectives; vault-local seasonal data; and unknown fields. The operation does not edit `spd.dat` or `nvf.dat`.

This version does not repair dangling references, renumber actors, reset allocation counters, remove tasks or change global robot-cycle bookkeeping. Unsupported relationships block deletion rather than triggering speculative cleanup.

Preparation and export must use the exact-number save codec. Ordinary JSON cloning must not replace it. Applying the prepared change must be atomic: any failed validation, stale snapshot or history-capacity check leaves the working vault unchanged and does not record a deletion.

## Verification status

The game result is tied to the pinned browser implementation above. The integrated helper adds only a rejection for the legacy registry; its accepted modern-save mutation is unchanged. Independent replay through the integrated helper and direct Save controller reproduced the game-tested encrypted download byte for byte, with exact Undo/Redo and original-file preservation.

| Evidence required for this operation | Current result |
| --- | --- |
| Synthetic operation tests: supported removal, identity collisions, unsupported shapes and preservation | Passed locally: `tests/handy-ops.test.js` |
| Preview/apply tests: stale selections, changed vaults, atomic failure and history-capacity rejection | Passed locally: `tests/handy-controller.test.js`, `tests/edit-session.test.js` |
| Undo/redo and original-restoration tests with exact numeric and unknown data | Passed locally: history and session suites |
| Actual browser file input, selected deletion and immediate encrypted download | `tests/handy.browser.test.js`; current result in [PR checks](https://github.com/kaotickj/fallout-shelter-save-editor/pull/23/checks) |
| Independent decoded comparison of the actual downloaded result | Independent Node AES and exact expected-snapshot comparison in the browser suite |
| Browser regression and applicable native packaging/export checks | Web UI and native build jobs in [PR checks](https://github.com/kaotickj/fallout-shelter-save-editor/pull/23/checks) |
| Controlled game load, explicit save and fresh-process restart | Passed for the pinned browser download in the tested Experimental Vault4 context |
| Legacy actor-registry rejection | Empty, populated, duplicate and malformed registry forms are blocked without mutation; a mixed-registry case is covered through the browser |

An in-memory check against a supplied private `2.7.0` specimen also accepted its ordinary assigned candidates, blocked waiting and special actors, and matched independently constructed actor/room removals exactly. Exact undo/redo and an independent AES round trip passed. Original specimen bytes were unchanged and no edited specimen was written. This establishes preservation for that saved structure, not game acceptance.

The later private acceptance bundle includes the actual encrypted browser output and game-saved snapshots. Independent decryption confirmed only the selected actor and room membership were removed, with every retained value, number token and ordering preserved. The edited primary survived the first game save and a fresh-process save; other robot assignments and resident equipment remained intact. An untouched control showed the same resident-allocator normalization as the edited branch, while the actor allocator remained unchanged in both. Game clocks and normal gameplay changes are distinguished from editor mutations.

An optional follow-up assigned an already-queued Mr. Handy to the freed floor and saved through clean exit. That trial did not include another fresh-process reload. Fresh actor allocation, capacity limits and actual production harvesting were not tested. The queued robot's new saved-room fields do not independently qualify that newly assigned record for deletion.

The managed browser preview was also exercised using a synthetic preset: ordinary selection, exact two-removal preview, apply, status focus, Undo restoration and a blocked waiting robot. That manual preview complements the actual-file browser regression; it is not a game test.

## Controlled game acceptance

Qualification must follow the [release gates](../COMPATIBILITY.md#release-gates). Keep private game data and research artifacts outside the repository; publish only normalized findings and the scope of the result.

1. **Pin the test context.** Record the exact editor commit and served build, game build and version, platform, vault mode and the supported actor state being tested. Retain an immutable before-save and identify the selected actor privately. Another editor's deletion behavior is not evidence for this implementation.
2. **Use the real interface.** Load the before-save through the editor, select the actor in Others, prepare and apply the deletion, and use **Save vault** to retain the actual downloaded `.sav`. Exercise undo and redo before the final export. Change review is optional. Record whether any step was blocked or required a retry.
3. **Verify the downloaded file independently.** Decrypt it and compare exact values with the before-save. Confirm removal of only the selected actor and its one room reference. Confirm preservation of every other actor, resident, assignment, task, allocator, global cycle, box entry, resource value and seasonal record. Precision-sensitive numeric tokens must remain intact. A separately generated file is not a substitute for the UI download.
4. **Load the edited copy in the game.** Confirm the correct vault opens without a repair or load failure; the selected robot is absent; other robots and residents remain present; and room access, remaining robot assignments and ordinary production still work. Check for a phantom or duplicate robot and unexpected box, inventory or reward changes.
5. **Save, exit and restart.** Explicitly save in the game, close the process, start a fresh process and reload the same vault. Confirm that the deletion persists and that the remaining actor and room relationships still work. Retain the resulting game-saved file for comparison.
6. **Separate game changes from editor changes.** Game saves can advance clocks, tasks and ordinary gameplay counters. Record those expected changes separately and investigate unexplained actor, reference, inventory or seasonal changes. Do not describe a played and resaved vault as byte-identical to the editor output.
7. **Record the narrow result.** Report pass/fail for load, actor absence, unaffected relationships, explicit save and fresh-process reload. Record the tested commit, game build, vault mode, platform, operation and remaining limitations. A passed ordinary assigned-robot test does not qualify queued, traveling or dead actors, actors carrying equipment, other variants, other vault modes, other versions, native game round trips or cloud synchronization.

The recorded load, deletion, save and fresh-process persistence checks passed for the Experimental-vault candidate. Apply the full acceptance process before extending qualification to another actor state or vault mode. See the [development roadmap](development-roadmap.md#2-delete-mr-handies-and-complete-actor-controls) for the broader actor workstream.
