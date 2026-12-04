# Seasonal companion tools

The Seasonal tab reads `spd.dat` independently of the vault editor. It includes the 32 challenges, four quest chains and free/premium reward definitions for `Enclave_26_10`. Open the matching vault for quest diagnostics, and add `nvf.dat` for the limited progress operation.

Files are processed locally. Imported companion files are kept unchanged in memory. Preparing an edit creates a separate copy, and downloading does not install that copy into the game. The toolbar's **Save vault** button exports only the vault `.sav`.

## Reading progress

1. Open **Seasonal**, then select **spd.dat** under Seasonal progress.
2. Optionally select **nvf.dat** under Season flags and open the matching vault with **Open save**.
3. Use **Challenges**, **Quest diagnostics**, or **Pass rewards**. Search challenges by name, ID or requirement, or filter by status.

The reader distinguishes **Claimed**, **Ready to claim**, and saved progress. Pending and claimed list membership takes priority over component counters. On a fresh game process, a completed challenge's component counter can return to zero while its pending or claimed record remains valid.

The power-within-one-minute challenge has no saved rolling accumulator. Its target and recorded status can be shown, but its current live progress cannot be reconstructed. Unsupported seasons and inconsistent records are shown as unknown or diagnostic information, not joined silently to the known season.

Pass rewards are identified by season, free/premium track and required rank. Their claim lists contain vault-slot values (0 through 3 for Vault1 through Vault4). Rank, challenge claims and pass reward delivery are different records. The viewer does not verify purchases or grant items.

## Limited Sell Junk adjustment

The initial write operation changes only:

```text
allSeasonChallenges[objectiveID=Enclave_SellJunk]
  .requirements[requirementID=r1].currentItems
```

Two destinations are supported from an initial count of zero:

- **Leave one junk sale remaining:** prepare 49 of 50. Sell one junk item after loading the game.
- **Set progress to the completion target:** prepare 50 of 50. The game evaluates completion on a fresh load.

The operation requires matching supported season identifiers in the vault, seasonal profile and season flags; profile schema 2; a save reporting game version 2.7.0; the complete set of 32 known challenge records; a unique supported objective and requirement; increment zero; false initial satisfaction/completion flags; and no pending or claimed record for Sell Junk. Inconsistent or unfamiliar structures block export. The operation does not alter completion flags, list membership, rank, tokens, purchases, quest records or timestamps.

Game behavior was tested on Steam build **25639016**, game **2.7.0**, **Experimental Vault4**, season **Enclave_26_10**, with the game closed and an isolated offline profile. A version string in a save is not proof of the installed Steam build. A filename is not proof of the actual slot. The interface reports these as tested conditions and asks the user to confirm the installation and file-copy context.

Export uses the existing exact-number serializer, encrypts a separate copy, decrypts it again and compares it against the independently expected single-counter change. Unknown fields and precision-sensitive integers remain intact. The filename is **spd-edited.dat** to keep it distinct from the original.

### Install and verify

1. Close the game, pause Steam Cloud, and preserve a complete original set of the matching vault, `spd.dat`, `nvf.dat` and existing backups after Save & Exit.
2. Load copies into the editor and confirm the tested context. Prepare one supported adjustment.
3. Download `spd-edited.dat`, rename the downloaded copy to `spd.dat`, and place it in the matching disposable profile for validation.
4. Start a fresh game process. For 49, sell exactly one junk item; for 50, inspect the pending challenge before taking a qualifying action.
5. Save in game. Claim the challenge in game when ready, then Save & Exit and start a fresh process to verify persistence.

Immediate disk reads can precede the game's save. Use a later explicit save and a fresh process to check results. A five-token award at rank 2 can advance to rank 3 with zero tokens left over.

This is not a live-save or cloud-merge tool. It preserves embedded timestamps rather than inflating them. Restore a coherent original set if a test fails.

## Quest diagnostics

Challenge-card unlock days and arrival-event unlock days differ. A card's progress does not activate an expedition. The reader shows authored event timing, prerequisites and the vault's recorded event, completion and expedition information.

Arrival delays begin when the game initializes an event timer. Availability also depends on population, the Overseer's Office or prior quest, tutorial state, season validity and other game conditions. A saved record alone does not establish live eligibility.

The first implementation does not reset events or activate quests. Event claims can deliver dwellers, pets and currency; resetting their fields alone would not reverse those deliveries or reconcile running expeditions.

## Catalog and validation scope

The minimal factual catalog is derived from owner-provided Fallout Shelter 2.7.0 game-data findings. Labels are readable English descriptions, not a claim to reproduce exact game localization. No original game assets, decompiled source, private saves or research communications are included. Fallout Shelter and its game content belong to their respective owners.

Files downloaded using both Sell Junk actions in the web interface passed controlled game load, completion, save and fresh-process reload checks in the tested Steam build, Experimental Vault4 and season described above. A separate game-managed challenge claim also persisted after restart. The accepted application commit is recorded in [COMPATIBILITY.md](../COMPATIBILITY.md#seasonal-companion-implementation-2026-12-03).

Synthetic operation, encryption, browser and native packaging checks passed separately. Game acceptance of native-wrapper exports, other challenge edits, builds, seasons, cloud convergence and event resets remains outside this qualification.

Run the operation regressions with `node tests/season-ops.test.js`, native export transport checks with `node tests/native-export.test.js`, and the Playwright integration test with `node tests/season.browser.test.js`. The browser test uses synthetic data only.
