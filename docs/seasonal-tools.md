# Seasonal companion tools

The Seasonal tab reads `spd.dat` independently of the vault editor. It includes the 32 challenges, four quest chains and free/premium reward definitions for `Enclave_26_10`. Open the matching vault for quest diagnostics, and add `nvf.dat` for the limited progress operation.

Files are processed locally. Imported companion files are kept unchanged in memory. Preparing an edit creates a separate copy, and downloading does not install that copy into the game. The toolbar's **Save vault** button exports only the vault `.sav`.

## Reading progress

1. Open **Seasonal**, then select **spd.dat** under Seasonal progress.
2. Optionally select **nvf.dat** under Season flags and open the matching vault with **Open save**.
3. Use **Challenges**, **Quest diagnostics**, or **Pass rewards**. Search challenges by name, ID or requirement, or filter by status.

The reader distinguishes **Claimed**, **Ready to claim**, and saved progress. Pending and claimed list membership takes priority over component counters. On a fresh game process, a completed challenge's component counter can return to zero while its pending or claimed record remains valid.

The power-within-one-minute challenge has no saved rolling accumulator. Its target and recorded status can be shown, but its current live progress cannot be reconstructed. Unsupported seasons and inconsistent records are shown as unknown or diagnostic information, not joined silently to the known season.

Pass rewards are identified by season, free/premium track and required rank. Their claim lists contain vault-slot values (0 through 3 for Vault1 through Vault4). The recorded-claims column lists every slot. The **Claimed** status applies to the slot identified by the imported vault filename. With a renamed file or no vault open, the recorded slot list is still available. Rank, challenge claims and pass reward delivery are different records. The viewer does not verify purchases or grant items.

## Guarded challenge adjustments

In **Challenges**, choose the challenge to adjust and confirm the tested context. Each export changes the selected challenge's existing `r1` counter and keeps the imported vault and companions intact.

| Challenge | Saved counter | Tested starting value | One action remaining | Completion target |
| --- | --- | --- | --- | --- |
| Sell Junk | `currentItems` | 0 | 49, then sell one junk item | 50 |
| Build rooms | `acceptedRoom` | 9 | 29, then build one eligible standalone room | 30 |
| Upgrade rooms | `acceptedRoom` | 2 | 4, then upgrade one room from level 1 to 2 | 5 |
| Level up dwellers | `currentDwellers` | 3 | 99, then collect one available in-vault level | 100 |
| Scrap weapons or outfits | `currentNumberItems` | 0 | 49, then scrap one weapon or outfit with storage space available | 50 |

Each operation requires the listed exact starting value, matching season identifiers in all three inputs, schema 2, game version 2.7.0, the recognized challenge and requirement shape, increment zero, false satisfaction and completion flags, and absence from both status lists. The other profile values, including timestamps and reward bookkeeping, go through the exact-number serializer. Export encrypts a separate copy, decrypts it, and verifies the expected single change.

The profile must contain all 32 unique known challenge records. Unknown or inconsistent identities block editing. Exports do not alter completion flags, pending or claimed lists, rank, tokens, purchases, quest records or timestamps. The game evaluates the prepared counter and handles reward claims.

The tested context is Steam build **25639016**, **Experimental Vault4**, and **Enclave_26_10**, with the game closed at export and an isolated offline profile for acceptance. Confirm the installed build, challenge availability, and file-copy context in the editor. Changing the selected challenge or one of the imported files clears the preview and confirmation.

### Install and verify

1. Close the game, pause Steam Cloud, and preserve a complete original set of the matching vault, `spd.dat`, `nvf.dat` and existing backups after Save & Exit.
2. Load copies into the editor and confirm the tested context. Prepare one supported adjustment.
3. Download `spd-edited.dat`, rename the downloaded copy to `spd.dat`, and place it in the matching disposable profile for validation.
4. Start a fresh game process. For a one-action adjustment, follow the action listed for the selected card. At the target, check the pending challenge before taking any qualifying action.
5. Save in game. Claim the challenge in game when ready, then Save & Exit and start a fresh process to verify persistence.

Immediate disk reads can precede the game's save. Use a later explicit save and a fresh process to check results. A five-token award at rank 2 can advance to rank 3 with zero tokens left over.

This is not a live-save or cloud-merge tool. It preserves embedded timestamps rather than inflating them. Restore a coherent original set if a test fails.

## Quest diagnostics

Challenge-card unlock days and arrival-event unlock days differ. A card's progress does not activate an expedition. The reader shows authored event timing, prerequisites and the vault's recorded event, completion and expedition information.

Arrival delays begin when the game initializes an event timer. Availability also depends on population, the Overseer's Office or prior quest, tutorial state, season validity and other game conditions. A saved record alone does not establish live eligibility.

The first implementation does not reset events or activate quests. Event claims can deliver dwellers, pets and currency; resetting their fields alone would not reverse those deliveries or reconcile running expeditions.

## Catalog and validation scope

The minimal factual catalog is derived from owner-provided Fallout Shelter 2.7.0 game-data findings. Labels are readable English descriptions, not a claim to reproduce exact game localization. No original game assets, decompiled source, private saves or research communications are included. Fallout Shelter and its game content belong to their respective owners.

Files downloaded using both Sell Junk actions in the web interface passed controlled game load, completion, save and fresh-process reload checks in the tested Steam build, Experimental Vault4 and season described above. A separate game-managed challenge claim also persisted after restart. The accepted application commit is recorded in [COMPATIBILITY.md](../COMPATIBILITY.md#seasonal-companion-implementation-2026-12-03). Both web adjustments for each of the four added challenges also passed controlled download, game load, completion, save and fresh-process reload checks. See [the additional acceptance results](../COMPATIBILITY.md#additional-seasonal-companion-exports-2026-12-04).

Synthetic operation, encryption, browser and native packaging checks passed separately. Game acceptance of native-wrapper exports, other challenge edits, builds, seasons, cloud convergence and event resets remains outside this qualification.

Run the operation regressions with `node tests/season-ops.test.js`, native export transport checks with `node tests/native-export.test.js`, and the Playwright integration test with `node tests/season.browser.test.js`. The browser test uses synthetic data only.
