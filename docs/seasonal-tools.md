# Seasonal companion tools

The Seasonal tab reads `spd.dat` and `nvf.dat` independently of the vault editor. It includes Enclave (`Enclave_26_10`) challenge, quest and pass definitions and Ultracite Fever challenge and pass definitions. The exact season ID in the selected files determines the catalog and which records can be matched.

Files are processed locally. Imported companion files are kept unchanged in memory. Preparing an edit creates a separate copy, and downloading does not install that copy into the game. The toolbar's **Save vault** button exports only the vault `.sav`.

## Reading progress

1. Open **Seasonal**, then select **spd.dat** under Seasonal progress to see saved challenge progress, rank, tokens and pass claims.
2. Select **nvf.dat** under Season flags to see its season ID and type. A supported flags file on its own shows the catalog. The reader reports a mismatch when the flags and profile refer to different seasons.
3. Open the matching vault for a slot-specific claim badge or Enclave quest diagnostics. Use **Challenges** or **Pass rewards** to switch views. Search challenges by name, ID or requirement, or filter by status.

The reader distinguishes **Claimed**, **Ready to claim**, and saved progress. Pending and claimed list membership takes priority over component counters. On a fresh game process, a completed challenge's component counter can return to zero while its pending or claimed record remains valid.

The power-within-one-minute challenge has no saved rolling accumulator. Its target and recorded status can be shown, but its current live progress cannot be reconstructed. Unsupported seasons and inconsistent records are shown as unknown or diagnostic information, not joined silently to the known season.

Pass rewards are identified by season, free/premium track and required rank. Their claim lists contain vault-slot values (0 through 3 for Vault1 through Vault4). The recorded-claims column lists every slot. The **Claimed** status applies to the slot identified by the imported vault filename. With a renamed file or no vault open, the recorded slot list is still available. Rank, challenge claims and pass reward delivery are different records. The viewer does not verify purchases or grant items.

## Ultracite Fever

The original `UltraciteFever` and rerun `UltraciteFever_27_03` have 32
challenges, 12 free-track rewards, and 25 premium-track rewards including
prestige ranks 21–25. They share catalog definitions and keep their saved
progress and claims under separate IDs. For a slot-specific badge, open a
matching Fallout Shelter 2.7.0 vault named `Vault1` through `Vault4`.

The flags viewer shows the saved season ID and pass type. Native type values
are 0 for Free, 1 for Premium, and 2 for Premium Plus. Challenge claims and
the counters stored in `spd.dat` can be inspected with or without the flags.
The rolling Ultracite collection challenge and ten-hour Wasteland activity do
not have partial progress counters in this file. Their saved pending and
claimed states are still shown. The original run is read-only. The rerun
also supports the qualified [Build rooms adjustment](#ultracite-fever-build-rooms).

An offline Steam test on build 25639016 enabled the built-in rerun in a
disposable copy of the game and used a process-local date inside the season.
Chromium imported the game-written companions and matched the Free flag,
rank 1, zero tokens, all 32 challenge records, and the 12 free and 25 premium
reward records. An additional in-game build advanced **Build rooms** from 1
to 2 of 30, which Chromium read from the next game-written profile. The game
had recorded no pass claims, so synthetic profiles covered positive slot
claim badges. Both original companion downloads matched the imported files
byte for byte.

## Guarded challenge adjustments

Choose an available adjustment in **Challenges** and confirm the tested context. Each export changes the selected challenge's existing `r1` counter and keeps the imported vault and companions intact.

### Enclave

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

### Ultracite Fever Build rooms

Use a matching **Experimental Vault4** saved as `Vault4.sav`, schema 2
`spd.dat`, and Free `nvf.dat` for the **`UltraciteFever_27_03`** rerun in
Fallout Shelter 2.7.0, Steam build 25639016. The editor requires the saved
**Build rooms** counter to be exactly **2 of 30**. Choose **Leave one room
build remaining** to set `UC_BuildRooms` → `r1` → `acceptedRoom` to **29**,
or use **Set progress to the completion target** for **30**. At 29, build
one eligible standalone room, such as Storage. At 30, check the pending
challenge on the next fresh launch. Collect the reward in the game.

Both Chromium exports came from the same game-written 2-of-30 baseline
after **Save & Exit**. The Steam test enabled the built-in rerun in an
isolated game copy and used a process-local date within the season.

| Downloaded counter | Offline Steam result before claiming |
| --- | --- |
| 29 | One standalone Power Generator brought the challenge to 30 and made its reward ready to claim. |
| 30 | The reward was ready to claim on fresh load, with the original room count. |

Each in-game claim awarded 12 tokens, advancing the disposable profile from
rank 1 to rank 3 with four tokens remaining. Each claim, rank, and token
balance persisted through a cold restart and another **Save & Exit**. The
browser downloads changed only `acceptedRoom`. All three original-file
downloads matched the inputs byte for byte.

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
