# Development roadmap

The goal is to make this the most useful and dependable Fallout Shelter save editor available: capable day-to-day editing, practical repairs, clear previews, and evidence that the exported result works in the intended game version. The project has grown beyond maintenance of the original editor. New work should strengthen the management tools, repairs, seasonal support and native applications already here, while adding the remaining useful capabilities found in other editors.

This is a development plan, not a list of released features or a claim of complete compatibility. [COMPATIBILITY.md](../COMPATIBILITY.md) records what has actually been checked. Website changes and published native downloads can have different feature sets; see [native builds](native-builds.md).

## Current strengths to preserve

- **Exact save handling:** the shared codec preserves supported original numeric tokens, including large game timestamps, and unknown fields. Existing schema guards reject operations that cannot preserve the surrounding data. See [serialization limits](../COMPATIBILITY.md#serialization).
- **Vault and resident management:** resources, supported supply counts, equipment, inventory, resident creation and appearance, filters, statistics, and reference diagnostics. See the [management suite](management-suite.md).
- **Pet management and repair:** supported creation, equipment, storage transfers, and catalog-based repair, with explicit restrictions for unfamiliar records. See [pet compatibility](pet-compatibility.md).
- **Recipe preservation:** append missing known unlocks without removing existing entries, with refreshable catalogs and a legacy option. See [recipe catalogs](recipe-catalog.md).
- **Guarded mission and clock tools:** existing objective controls, dependency-aware replay of eligible completed quest tips, and a narrow future last-save timestamp correction. See [mission tools](mission-tools.md).
- **Emergency recovery:** prepare room-state changes for the next game load while retaining the game's emergency and task bookkeeping. The observed game result and its limits are recorded in [compatibility](../COMPATIBILITY.md#emergency-clearing-implementation-decision).
- **Seasonal inspection and guarded exports** include challenge, reward and quest diagnostics. Enclave and the Ultracite Fever rerun share five game-tested challenge edits. The rerun also supports Successful rushes, Stop incidents, Have baby dwellers, Raise dweller Endurance, and Raise SPECIAL stats. It supports paired Free reward exports and editor-tested Premium and Prestige exports for existing pass owners. [Seasonal tools](seasonal-tools.md)
- **A usable application around the edits:** the terminal interface, local file processing, converter, native packaging, accessibility work and optional radio remain part of the product.

## Priorities

Priority indicates the proposed order of substantial work. Catalog maintenance, accessibility, regression fixes and compatibility checks continue alongside it. A higher number is not permission to bypass a prerequisite or a release gate.

| Priority | Workstream | Status | Intended result |
| --- | --- | --- | --- |
| 1 | Editing-session foundation | **Implemented** | One-click saving, precision-preserving optional undo/redo and change review, original-file downloads, an original-files recovery bundle, and undoable restoration of the imported vault. See [editing sessions](editing-session.md). |
| 2 | Selected actors, pets and carried inventory | **In progress** | Standard Mr. Handy deletion and floor reassignment have controlled game acceptance. Pet customization and selected inventory operations are implemented, including carried loot for eligible solo explorers. |
| 3 | Room planning and assignments | **In progress** | The planner exports playable new Normal and Survival vaults and edits rooms in existing vaults. Dweller placement can fill eligible open work slots by SPECIAL. |
| 4 | Targeted diagnosis, repairs and timers | **In progress** | Save health offers bounded room link repairs. Crafting, training and family timers are editable. The editor can recall eligible solo explorers, shorten their return trips and shorten the next daily Vault Report. |
| 5 | Objectives and quest workflows | **In progress** | Supported daily objective counters can be edited, eligible objectives replaced at the same tier, and known quest prerequisites inspected. Active quests, loot delivery and event changes remain planned. |
| 6 | Relationship and editing tools | **In progress** | Family Tree inspection, imported family timer restoration, location filters, batch editing, gear loadouts and favorites, and advanced JSON editing are implemented. Localization remains planned. |
| 7 | Broader seasonal coverage | Planned | Additional season catalogs and read-only diagnostics first; then separately validated progress operations and any supported claim, rank, reward or event workflows. |
| Ongoing | Catalogs, native releases and usability | Ongoing | Current game-data coverage, explicit platform/build support, reproducible native releases, accessible controls, clear errors and regression coverage. |

### 1. Editing-session foundation

Every later destructive operation needs a reliable way to inspect and undo its changes. The implementation now covers vault edit history, optional review against the imported state, exact original-file recovery, and clear session boundaries when a replacement file is imported. **Save vault** directly downloads the latest current valid state; history and change review must not add a confirmation or review requirement to normal saving. Browser and native CI covered the editing-session foundation; see [PR #22](https://github.com/kaotickj/fallout-shelter-save-editor/pull/22) for those run results. Its presence does not extend any operation's game-acceptance scope.

Seasonal companion imports remain immutable. The existing prepare, inspect, download and discard workflow remains separate from vault undo/redo. Importing a replacement file or recovery bundle must invalidate any seasonal preview tied to the previous inputs.

Completion requires actual file-input and download coverage, preservation of precision-sensitive and unknown data through history operations, and checks that native export transport preserves the intended bytes. A history implementation must not quietly replace the exact save codec with ordinary JSON cloning.

### 2. Delete Mr. Handies and complete actor controls

**Selected Mr. Handy deletion is implemented and game-qualified for the tested ordinary assigned robot in Experimental Vault4.** The operation accepts a living, empty standard Mr. Handy in the supported 2.7.0 actor registry. Preview, one-step Undo/Redo, exact encrypted export, game load, explicit save and fresh-process reload passed. See [the deletion guide](mr-handy-tools.md) for the checks and precise scope. Other actor states and conventional Normal/Survival vaults require separate qualification.

The operation targets selected existing Mr. Handy actors. Unopened Mr. Handy boxes remain a separate supply count in the interface and data model.

The actor inspector also supports moving a standard assigned Mr. Handy to another connected floor in a Normal 2.7.0 vault. [Floor reassignment and game validation](mr-handy-tools.md#move-a-mr-handy-to-another-floor)

Any expansion of deletion support must continue to:

1. Identify the selected actor unambiguously and enumerate its floor, room, expedition, task and other saved references.
2. Build a preview of the actor removal and every required reference change. Preserve unrelated actors, their assignments, unopened boxes and unknown data.
3. Clean up the supported floor, room, expedition, task and reference records together. Reject ambiguous identities, undocumented relationships or unsupported states instead of guessing.
4. Apply the approved change as one undoable vault edit, with an exact review of the resulting save changes.
5. Cover supported states through operation tests, real web import/export tests and native file-transport tests. Include blocked ambiguous cases and undo/redo restoration.
6. Obtain controlled game load, save and fresh-process reload evidence for each advertised actor state and game version before describing it as qualified.

The same workstream should distinguish stored pets, equipped pets and dweller-carried items; preserve instance metadata; and constrain pet bonus edits to supported effects and values. Existing pet creation and transfer tools should remain available.

### 3. Room layout and assignments

Affected room rosters and destination capacity are checked before selected residents move between powered production rooms. Waiting recruits can also be admitted directly to those rooms or matched by SPECIAL. Auto-staffing fills available worker slots using unassigned residents and eligible waiting recruits. [Dweller placement](management-suite.md#auto-staff-open-rooms)

A layout editor must understand more than room coordinates. Build, move, merge, remove and upgrade actions need consistent room identity, occupied cells, entrances and elevators, connectivity, merge rules, capacity, resident assignments and robot assignments. Planning and diagnostics can ship before mutations. Every mutation needs a clear preview and an undoable operation.

### 4. Repairs and timers

Expand diagnosis into named, bounded repairs: orphaned actors, duplicated or dangling assignments, inconsistent counters and supported task dependencies. Keep the existing emergency-clearing behavior and narrow clock fix unless new evidence supports a different operation.

Timer tools should distinguish changing a timestamp from completing the activity it represents. Production, training, crafting, pregnancy and expeditions can involve rewards, state transitions and multiple records. A generic time shift is not a substitute for understanding those transitions. Each repair or timer operation needs its own supported shapes, preservation checks and game acceptance scope.

Supported solo explorers can be recalled or have an active return trip shortened. Active quest teams can shorten their outbound or return legs. The next daily Vault Report can be brought forward when the current report and its rewards are settled. [Wasteland travel](wasteland-travel.md) · [Daily rewards](daily-rewards.md)

### 5. Objectives and quests

Extend the current existing-slot and completed-ledger tools with searchable alternatives, supported progress fields and a prerequisite graph. Treat objective replacement, escalation, reward selection, active expedition changes, completion and loot delivery as distinct operations. Preserve unknown quest variants and prevent a replay or reset from silently duplicating rewards or breaking a dependent step.

### 6. Relationships and editing experience

Open **Family tree** after importing a vault and select a dweller. Each branch uses the saved direct parent and the two grandparent slots for that parent. Children are inferred from direct parent references among current residents. Current and last recorded partners are listed separately, and both can point to the same resident.

The editor matches named-dweller ancestry IDs through the catalog checked against Steam 2.7.0. Missing residents, duplicate matches and invalid references have separate indicators. The view describes the relationships recorded in the imported file. Breeding eligibility and relationship edits are outside its scope.

Use **Dwellers → Batch edit** to select residents and preview surname, level, outfit and weapon changes as one undoable edit. [Batch editing details](management-suite.md#selected-dweller-batch-editing)

Save and reuse named gear combinations in the batch editor. Individual and batch gear selectors share browser-local favorites and support name and ID search. The advanced JSON editor retains exact numeric tokens, validates drafts, previews saved changes and applies them through vault history. [Equipment favorites](management-suite.md#equipment-favorites) · [Advanced JSON editing](editing-session.md#advanced-json-editing)

### 7. Seasonal expansion

Keep season identity, profile schema, vault slot, catalog version and runtime qualification explicit. Broader catalogs in another editor do not establish compatibility with the current season. More reader coverage can be useful before more write operations are justified.

Challenge progress, pending completion, challenge claims, pass rank, purchases, reward delivery and event/quest progression are different records. Do not turn a counter edit into an implicit claim or grant. Each new writer must define the exact intended changes, preserve unrelated values, and pass controlled load, save and restart checks. Native game round trips and cloud behavior require separate evidence from a successful web export.

## Definition of done

- The interface explains what the operation changes and why unsupported input is blocked.
- The change can be inspected through optional review and, for vault operations, recovered through undo and exact original-file downloads. Normal **Save vault** remains a one-click export of the current valid state.
- Synthetic regressions exercise meaningful failure cases and preserve unrelated fields and exact numeric values.
- The actual web import/edit/export path and applicable native packaging or file transport checks pass.
- Game qualification follows the [release gates](../COMPATIBILITY.md#release-gates), with the tested build, save type, operation and remaining limits recorded.
- Documentation distinguishes implemented, automatically tested and game-qualified behavior. Private saves and research artifacts stay out of the repository.

## Feature-audit references

This backlog is informed by source and documentation review, not a promise to copy another editor's implementation or to reproduce every historical feature.

- [robot9706 FSSE](https://robot9706.github.io/FSSE/) and its [game-data documentation](https://robot9706.github.io/FSSE/game_data.html).
- [dneverson editor source at the reviewed commit](https://github.com/dneverson/fallout-shelter-save-editor/tree/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e), including room operations, family selectors, timer and repair operations, quest controls, seasonal operations and editing history. Its bundled metadata identifies game version 2.5.0; feature breadth is not current-game qualification.
- [EzakiHaku's enhanced editor at the reviewed commit](https://github.com/EzakiHaku/Shelter-editor-enhanced/tree/f157d66178b0227cb53d2df3fd985a9093c0589f), particularly selected-dweller batch operations and bilingual, favorite-aware equipment selection.
