# Missions and clock utilities

Implemented independently for the AngularJS editor. Functional reference: [FSSE](https://robot9706.github.io/FSSE/). Schema references: [pinned objective operations](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/src/domain/quests/objectiveOps.ts), [quest completion schema and variant semantics](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/src/domain/quests/questCompletion.ts), [task clock documentation](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/src/domain/ops/timerOps.ts), and [quest data](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata/quests.json). Only identity/title/type/dependency/repeatability facts are bundled from the 1,039-record extraction. Legacy preset and a decrypted 2.4.1 reference save were inspected for field shapes; no reference save is copied.

- Complete an existing objective by setting its completion and requirement flags. Reset clears its saved requirement progress and preserves slot count, ID, escalation, and lottery. The game reconstructs requirements when loading the reset save.
- Use **Quest paths** to browse questlines, prerequisites, and follow-ups and see which steps are recorded as completed. Search the completion ledger to replay an eligible non-repeatable questline step. Replay removes equivalent difficulty variants together. Later completed quests, unknown catalog IDs or dependencies, and references outside the ledger block the edit.
- Diagnose a future last-save date. Correct only timeMgr.timeSaveDate to the device's current time if the creation date is valid and the offset exceeds 60 seconds. Existing numeric .NET ticks have JavaScript precision limits. No general repair of frozen/rebased clocks, expired timers or quests. Back up first.

## Edit an objective counter

Choose **Edit progress** beside a supported objective in **Missions**. Enter a whole number from zero to the displayed goal, preview the change, and apply it as one Undo step. Setting progress to the goal also sets the objective's saved completion flags. Collect its reward in the game.

Progress editing covers 245 single-requirement ordinary objectives in Normal Fallout Shelter 2.7.0 saves. The counter, requirement ID, base goal, and escalation limits come from the installed Steam build 25639016 objective prefabs and requirement readers. The editor preserves the slot, objective ID, difficulty, objective lottery, and existing rewards. Unsupported counters, failed requirements, and objectives already marked complete are filtered out. [Objective catalog](../js/objective-catalog.js)

The regression suite uses synthetic saves to check exact encrypted exports, preserved counters and metadata, Undo and Redo, and mobile and desktop layouts. The same Chromium export loaded in a disposable Normal vault on offline Steam build 25639016. The level-up objective retained 4 of 5 and the caps objective retained its completion status at 200 of 200 through saving, cold reload, and a second save. The vault's Caps balance stayed the same.

## Replace an unfinished daily objective

Choose **Replace** beside an eligible objective in **Missions**. Pick an objective, preview its goal, and apply. Undo restores the original objective and its progress.

Replacement supports the 245 cataloged counters in Normal 2.7.0 vaults past the initial tutorial with an existing daily objective schedule. All three slots must contain known ordinary objectives. The editor checks the original tier, the game-defined population range and requirement conflicts with either other slot. Claim completed objectives in game before replacing them.

The selected slot retains its escalation level and lottery. The new objective starts with fresh requirements and the game computes its normal reward. The other slots, discard schedule, shuffle bags, inventory and currency are preserved. [Objective catalog](../js/objective-catalog.js)

Unit and Chromium coverage exercises eligibility, an exact encrypted export, Undo and Redo, and reimport in the browser using synthetic data.

Seasonal companion data has a separate [Seasonal tab and workflow](seasonal-tools.md). Its challenge status and guarded seasonal exports are independent of these ordinary objective and quest-history controls. Claiming a seasonal challenge does not directly activate or complete an expedition.

Active-quest editing and broader clock repairs require their own save and game checks.
