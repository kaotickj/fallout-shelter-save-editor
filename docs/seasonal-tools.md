# Seasonal companion tools

The Seasonal tab reads `spd.dat` and `nvf.dat` independently of the vault editor. It includes Enclave (`Enclave_26_10`) challenge, quest and pass definitions and Ultracite Fever challenge and pass definitions. The exact season ID in the selected files determines the catalog and which records can be matched.

Files are processed locally. Imported companion files are kept unchanged in memory. Preparing an edit creates a separate copy, and downloading does not install that copy into the game. The toolbar's **Save vault** button exports only the vault `.sav`.

## Reading progress

1. Open **Seasonal**, then select **spd.dat** under Seasonal progress to see saved challenge progress, rank, tokens and pass claims.
2. Select **nvf.dat** under Season flags to see its season ID and type. A supported flags file on its own shows the catalog. The reader reports a mismatch when the flags and profile refer to different seasons.
3. Open the matching vault for a slot-specific claim badge or Enclave quest diagnostics. Use **Challenges** or **Pass rewards** to switch views. Search challenges by name, ID or requirement, or filter by status.

The reader distinguishes **Claimed**, **Ready to claim**, and saved progress. Pending and claimed list membership takes priority over component counters. On a fresh game process, a completed challenge's component counter can return to zero while its pending or claimed record remains valid.

The power-within-one-minute challenge has no saved rolling accumulator. Its target and recorded status can be shown, but its current live progress cannot be reconstructed. Unsupported seasons and inconsistent records are shown as unknown or diagnostic information, not joined silently to the known season.

Pass rewards are identified by season, free/premium track and required rank. Their claim lists contain vault-slot values (0 through 3 for Vault1 through Vault4). The recorded-claims column lists every slot. The **Claimed** status applies to the slot identified by the imported vault filename. With a renamed file or no vault open, the recorded slot list is still available. Rank, challenge claims and pass reward delivery are different records. [Ultracite Fever pass reward exports](#ultracite-fever-pass-reward-exports)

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
also supports the qualified [Build rooms](#ultracite-fever-build-rooms),
[Upgrade rooms](#ultracite-fever-upgrade-rooms),
[Level up dwellers](#ultracite-fever-level-up-dwellers),
[Scrap weapons or outfits](#ultracite-fever-scrap-weapons-or-outfits),
[Sell Junk](#ultracite-fever-sell-junk),
[Successful rushes](#ultracite-fever-successful-rushes),
[Stop incidents](#ultracite-fever-stop-incidents),
[Have baby dwellers](#ultracite-fever-have-baby-dwellers),
[Raise dweller Endurance](#ultracite-fever-raise-dweller-endurance), and
[Raise SPECIAL stats](#ultracite-fever-raise-special-stats) adjustments.

An offline Steam test on build 25639016 enabled the built-in rerun in a
disposable copy of the game and used a process-local date inside the season.
Chromium imported the game-written companions and matched the Free flag,
rank 1, zero tokens, all 32 challenge records, and the 12 free and 25 premium
reward records. An additional in-game build advanced **Build rooms** from 1
to 2 of 30, which Chromium read from the next game-written profile. The game
had recorded no pass claims, so synthetic profiles covered positive slot
claim badges. Both original companion downloads matched the imported files
byte for byte.

### Ultracite Fever challenges without progress editing

The rerun has ten progress edits and 22 read-only challenges. Explore the
wasteland for 10 hours and Collect Ultracite within one minute have no saved
partial progress counter in `spd.dat`. The other 20 have counters that the
editor can display. The original Ultracite Fever run remains read-only.

| Unlock day | Read-only challenges |
| --- | --- |
| 0 | Build an Ultracite Mine, Assign dwellers to an Ultracite Mine, Equip dwellers with Ultracite weapons, Find the Mysterious Stranger, Collect power |
| 7 | Explore the wasteland for 10 hours, Collect caps in the wasteland, Craft common Ultracite weapons, Kill enemies with Ultracite weapons, Collect Ultracite |
| 14 | Level up dwellers in the wasteland, Kill Scorched in the vault, Craft rare Ultracite weapons, Complete Overseer's Office quests, Craft weapons |
| 21 | Collect Ultracite within one minute, Kill creatures in the wasteland, Perform critical hits on quests, Craft legendary Ultracite weapons, Win battles on quests, Craft legendary outfits, Collect caps |

### Ultracite Fever pass reward exports

In **Seasonal → Pass rewards**, choose an earned reward for Experimental
Vault 4. Use matching `Vault4.sav`, `spd.dat`, and `nvf.dat` from the
`UltraciteFever_27_03` rerun in Fallout Shelter 2.7.0, Steam build 25639016.
The saved rank must meet the selected reward's rank, and its Vault 4 claim
must be available. Use the imported vault without other pending edits.
Premium and Prestige rewards require matching saved pass ownership in the
profile, purchase history, and season flags. The export preserves those
records.

The paired ZIP contains the encrypted vault and profile. Back up the whole
original set, including `nvf.dat` and the game's backup files. Install both
files from the same ZIP with the game closed and Steam Cloud paused. To
prepare another reward from the same vault, open both files from the last
export together with the original `nvf.dat` so the next pair includes the
earlier claim.

The Free track covers regular lunchboxes, Mr. Handy boxes, pet carriers,
Caps, the Burnmaster, the Scarlet Macaw, and both outfits. Storage grants
require space and register the appropriate Survival Guide entry. The
Scarlet Macaw uses the observed native specimen Oscar with 37% Damage
Resistance, so repeated verification produces the same result. The game
can roll a different legal pet when you claim it normally.

Offline Steam build 25639016 was used to compare the nine additional Free
rewards against native claims. The disposable in-season Vault 4 fixture had
its earned rank seeded to 20 and was then saved by the game. Nine successive
Chromium downloads recorded six regular lunchboxes, two Mr. Handy boxes, one
pet carrier, 3,000 Caps, and one each of the Burnmaster, Scarlet Macaw, and
Sturdy Wasteland Gear. Box order, the three equipment and pet discoveries,
and the lifetime collection increments matched the in-game claims. The
editor's final pair showed all nine tiles checked on first load and after
a cold restart. Clicking each tile on both launches and using **Save &
Exit** kept nine boxes, three stored items, 4,030 Caps, and exactly one
Vault 4 claim per reward. Other reward rows and the matching season flags
were preserved.

The Premium and Prestige track covers Stimpaks, boxes, weapons, outfits,
pets, the exterior and workshop themes, and two named waiting dwellers.
Pets use their catalog name and minimum legal bonus for reproducible paired
exports. The two named dwellers arrive at level 20, the low end of the
installed build's legendary starting-level range. A new exterior arrives
crafted, and a new workshop theme arrives as a complete recipe. Finishing
a recipe adds it to the Survival Guide unlock list. Already completed
themes stay as saved.

All 25 Premium and Prestige pairs passed exact comparisons with synthetic
owned-pass fixtures. This includes rejection when ownership records disagree
and when a corresponding Vault 4 claim is already present. Native Steam
testing of Premium and Prestige claims requires a matching owned rerun pass.

### Ultracite Fever rank-2 Free lunchbox

Open matching `Vault4.sav`, `spd.dat`, and Free `nvf.dat` copies saved together
after **Save & Exit** in Fallout Shelter 2.7.0, Steam build 25639016. This
operation supports the unclaimed Free lunchbox from rank 2 in Experimental Vault 4
for `UltraciteFever_27_03`. Use the imported vault without other pending edits.

In **Seasonal → Pass rewards**, confirm the context and choose **Prepare
lunchbox claim**. The preview shows one additional regular unopened lunchbox
and the Vault 4 claim. **Download paired files** produces a ZIP containing
encrypted `Vault4.sav` and `spd.dat`. Each file is checked after encryption
against its intended changes. The editor retains the imported files and
blocks an already recorded Vault 4 claim.

Keep the game closed while installing both files from the same archive and
keep the matching original `nvf.dat`. Back up the entire original set,
including game backup files, before replacing anything. Use a fresh game
process to check the vault's unopened box count and the claimed reward tile.
If a check fails, close the game and restore the complete original set.

A Chromium download from a clean rank-2 baseline loaded on offline Steam
build 25639016. The test enabled the built-in rerun in an isolated game copy
and used a process-local date within the season. Vault 4 showed exactly one
unopened regular lunchbox and the rank-2 Free reward was already checked.
Clicking the reward on the first launch and again after a cold restart
awarded no second box. Both **Save & Exit** checks kept one lunchbox and one
Vault 4 claim. All other reward rows and the original `nvf.dat` matched the
baseline.

### Ultracite Fever rank-3 Free 700 Caps

Use the same Steam build, Experimental Vault 4 and matching rerun files as
the rank-2 lunchbox export. The saved pass rank must be at least 3, and the rank-3 Free
reward must be unclaimed in Vault 4. Open the imported vault without other
pending edits.

In **Seasonal → Pass rewards**, confirm the context and choose **Prepare
700 Caps claim**. The preview shows the new Caps balance and the Vault 4
claim. The export also adds 700 to lifetime Caps collected and synchronizes
the previous balance used by the game's resource statistics. It requires
the full amount to fit exactly in the saved balance and collection total.
Use the in-game claim when you need credit for an eligible Caps objective.

**Download paired files** packages the verified encrypted vault and profile
in `ultracite-free-caps.zip`. Keep the matching original `nvf.dat` and
install both files from the archive together with the game closed.

An in-game claim and the actual Chromium download were tested in separate
copies of the same rank-3 save on offline Steam build 25639016. Both raised
the balance from 1,030 to 1,730 Caps and produced the same saved Caps
statistics and Vault 4 claim. The browser export showed the Free rank-3
reward already checked on first load. Clicking it on first load and again
after a cold restart awarded no second payment. Both **Save & Exit**
checks retained 1,730 Caps and one Vault 4 claim. The other reward rows,
lunchbox count, and original `nvf.dat` matched the baseline.

### Ultracite Fever rank-5 Free RobCo Factory Uniform

Use the same Fallout Shelter 2.7.0 Steam build 25639016 context and matching
Experimental Vault 4 rerun files as the other Free reward exports. The saved
pass rank must be at least 5, the Free uniform reward must be unclaimed in Vault 4,
and storage must have a free slot. Start with the imported vault and its
matching profile and flags from the same **Save & Exit**.

In **Seasonal → Pass rewards**, confirm the context and choose **Prepare
uniform claim**. The preview shows the new number of stored uniforms and
the Vault 4 claim. The export places one regular outfit in storage, adds one
to the lifetime outfit count, and registers the uniform in the Survival Guide
if it is new to that vault.

**Download paired files** packages the verified encrypted vault and profile
in `ultracite-free-uniform.zip`. Install both files from the same archive with
the game closed and keep the matching original `nvf.dat`.

A native claim and the actual Chromium download were tested from separate
copies of the same rank-5 save on offline Steam build 25639016. Both placed
one RobCo Factory Uniform in storage, registered it in the Survival Guide,
and increased the lifetime outfit count by one. Storage usage rose from
0 to 1 of 30 slots. The browser export showed the Free rank-5 reward checked
on first load and after a cold restart. Clicking the tile again on either
launch awarded no second uniform.

## Guarded challenge adjustments

Choose an available adjustment in **Challenges** and confirm the tested context. Each export changes the selected challenge's existing `r1` counter and keeps the imported vault and companions intact.

Each operation requires the listed exact starting value, matching season identifiers in all three inputs, schema 2, game version 2.7.0, the recognized challenge and requirement shape, increment zero, false satisfaction and completion flags, and absence from both status lists. Export encrypts a separate copy, decrypts it, and verifies the expected single change with the exact-number serializer.

The profile must contain all 32 unique known challenge records. Unknown or inconsistent identities block editing. The export preserves completion flags, pending and claimed lists, rank, tokens, purchases, quest records and timestamps. The game evaluates the prepared counter and handles reward claims. Changing the selected challenge or one of the imported files clears the preview and confirmation.

### Enclave

| Challenge | Saved counter | Tested starting value | One action remaining | Completion target |
| --- | --- | --- | --- | --- |
| Sell Junk | `currentItems` | 0 | 49, then sell one junk item | 50 |
| Build rooms | `acceptedRoom` | 9 | 29, then build one eligible standalone room | 30 |
| Upgrade rooms | `acceptedRoom` | 2 | 4, then upgrade one room from level 1 to 2 | 5 |
| Level up dwellers | `currentDwellers` | 3 | 99, then collect one available in-vault level | 100 |
| Scrap weapons or outfits | `currentNumberItems` | 0 | 49, then scrap one weapon or outfit with storage space available | 50 |

The tested context is Steam build **25639016**, **Experimental Vault4**, and **Enclave_26_10**, with the game closed at export and an isolated offline profile for acceptance. Confirm the installed build, challenge availability, and file-copy context in the editor.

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

### Ultracite Fever Upgrade rooms

Select **Upgrade rooms** in the same qualified `UltraciteFever_27_03` rerun
context. The challenge unlocks on day 7 and requires a saved counter of
exactly **2 of 5**. **Leave one room upgrade remaining** sets
`UC_UpgradeRooms` → `r1` → `acceptedRoom` to **4**. Upgrade one eligible room
from level 1 to level 2 in the game. **Set progress to the completion target**
sets the counter to **5**. Check the pending challenge on the next fresh
launch and collect its reward in the game.

Both Chromium exports came from the same game-written 2-of-5 baseline,
created by upgrading a Storage room and a Diner in the disposable vault.
The Steam test enabled the built-in rerun in an isolated game copy and used
a process-local date after the challenge unlocked.

| Downloaded counter | Offline Steam result before claiming |
| --- | --- |
| 4 | Upgrading one Living Quarters from level 1 to level 2 completed the requirement. |
| 5 | The reward was ready to claim on fresh load, with the baseline room levels. |

Each native claim awarded three tokens, advancing the seasonal profile from
rank 1 to rank 2 with zero tokens remaining. Both claims and the expected
room levels persisted through a cold restart and a second **Save & Exit**.
The browser downloads changed only `acceptedRoom` for **Upgrade rooms**.
All three original-file downloads matched the inputs byte for byte.

### Ultracite Fever Level up dwellers

Select **Level up dwellers** in the same qualified `UltraciteFever_27_03`
rerun context. The challenge unlocks on day 14 and requires a saved counter of
exactly **3 of 100**. **Leave one dweller level-up remaining** sets
`UC_LevelUpDwellers` → `r1` → `currentDwellers` to **99**. Collect one
available dweller level in the vault. **Set progress to the completion
target** sets the counter to **100**. Check the pending challenge on the next
fresh launch and collect its reward in the game.

Both Chromium downloads used the same game-written baseline after three
in-vault level-ups. The Steam test enabled the built-in rerun in an isolated
game copy and used a process-local date after the day-14 unlock.

| Downloaded counter | Offline Steam result before claiming |
| --- | --- |
| 99 | Collecting the fourth dweller's level brought the challenge to 100 and made the reward claimable. |
| 100 | The reward was claimable on fresh load. The fourth dweller's level was still available to collect. |

Each native claim awarded eight tokens, advancing the seasonal profile
from rank 1 to rank 3 with zero tokens remaining. Both claims persisted
through a cold restart and a second **Save & Exit**. The Wasteland level-up
counter stayed at zero in both cases. The downloads changed only
`currentDwellers` for **Level up dwellers**, and all three original-file
downloads matched the inputs byte for byte.

### Ultracite Fever Scrap weapons or outfits

Select **Scrap weapons or outfits** in the same qualified
`UltraciteFever_27_03` rerun context. The challenge unlocks on day 21 and
requires a saved counter of exactly **0 of 25**. **Leave one scrap remaining**
sets `UC_ScrapWeaponsOrOutfits` → `r1` → `currentNumberItems` to **24**.
Scrap one stored weapon or outfit in the game with enough free storage for
the recovered junk. **Set progress to the completion target** sets the
counter to **25**. Check the pending challenge on the next fresh launch and
collect its reward in the game.

Both Chromium downloads used the same game-written 0-of-25 baseline. The
Steam test enabled the built-in rerun in an isolated game copy and used a
process-local date after the day-21 unlock.

| Downloaded counter | Offline Steam result before claiming |
| --- | --- |
| 24 | Scrapping one Rusty .32 Pistol brought the challenge to 25 and made the reward claimable. The stored outfit remained in the vault. |
| 25 | The reward was claimable on fresh load, with both stored items intact. |

Each native claim awarded three tokens and advanced the seasonal profile from
rank 1 to rank 2. Both claims persisted through a cold restart and a second
**Save & Exit**. The downloads changed only `currentNumberItems` for **Scrap
weapons or outfits**. All three original-file downloads matched the inputs
byte for byte.

### Ultracite Fever Sell Junk

Select **Sell Junk** in the same qualified `UltraciteFever_27_03` rerun
context. The challenge unlocks on day 14 and requires a saved counter of
exactly **0 of 50**. **Leave one junk sale remaining** sets
`UC_SellJunk` → `r1` → `currentItems` to **49**. Sell one stored junk item in
the game. **Set progress to the completion target** sets the counter to
**50**. Check the pending challenge on the next fresh launch and collect its
reward in the game.

Both Chromium downloads used the same game-written 0-of-50 baseline. The
Steam test enabled the built-in rerun in an isolated game copy and used a
process-local date after the day-14 unlock.

| Downloaded counter | Offline Steam result before claiming |
| --- | --- |
| 49 | Selling one Alarm Clock for two Caps brought the challenge to 50 and made the reward claimable. The Toy Car stayed in storage. |
| 50 | The reward was claimable on fresh load, with both junk items intact. |

Each native claim awarded three tokens and advanced the seasonal profile from
rank 1 to rank 2. Both claims persisted through a cold restart and a second
**Save & Exit**. The downloads changed only `currentItems` for **Sell Junk**,
and all three original-file downloads matched the inputs byte for byte.

### Ultracite Fever Successful rushes

Select **Complete successful rushes** in the qualified `UltraciteFever_27_03`
rerun. The day-0 challenge requires a saved counter of **0 of 8**. Prepare
**7 of 8** to leave one successful rush, or **8 of 8** to reach the target.

Both Chromium downloads used the same game-written Experimental Vault 4
baseline on offline Steam build 25639016. At 7 of 8, one successful Power
Plant rush made the reward available. At 8 of 8, it was available on fresh
load. Each in-game claim awarded five tokens. Both claims persisted after
Save & Exit, a cold restart and a second save. The downloads changed only
`UC_SuccessfulRushes` → `r1` → `rushCount`.

### Ultracite Fever Stop incidents

Select **Stop incidents** in the `UltraciteFever_27_03` rerun. This
challenge unlocks on day 7. The editor requires a saved counter of **0 of
20** and `failedRequirement: false`. Prepare **19 of 20** to
leave one incident, or **20 of 20** to reach the completion target. The
export changes only `UC_StopIncidents` → `r1` → `currentIncidents`.

At 19 of 20, resolve a real vault incident without an objective multiplier
pet so the game records one incident. Use a fresh game process for either
export and collect the challenge reward in the game.

The native control used a disposable Experimental Vault 4 on offline Steam
build 25639016. The game wrote the initial 0 of 20 profile in the active
rerun. Staffed dwellers put out a fire caused by a failed Power Generator
rush, and the next save recorded 1 of 20 with no change to the claim or
tokens.

Both Chromium downloads used that same game-written baseline and were
installed in separate offline copies. At **19 of 20**, the reward stayed
unavailable until dwellers extinguished a fire from a failed rush. At
**20 of 20**, the game showed the reward as claimable on first load.
Each claim awarded eight tokens and advanced the test profile from rank 1
to rank 3. Both claims survived a cold restart, and clicking either tile
again awarded nothing. The game reset the raw counter to zero on reload
while retaining the claimed status and the single claim in its ledger.

### Ultracite Fever Have baby dwellers

Select **Have baby dwellers** in the `UltraciteFever_27_03` rerun. The
day-0 challenge requires a saved counter of **0 of 12**. Prepare **11 of
12** to leave one birth, or **12 of 12** to reach the completion target.
The export changes only `UC_BabyDwellers` → `r1` → `currentBabies`.

At 11 of 12, tap the ready birth icon and finish the newborn dialog in a
vault with room for the child. Use a mother with no pet that multiplies
births or objective progress. The game records the birth when it creates
the child. Collect the challenge reward in the game.

The offline Steam test used a disposable Experimental Vault 4 on build
25639016. The fixture started with an active pregnancy and a shortened
timer. The game processed the timer and wrote the birth-ready baseline with
the challenge still at 0 of 12. In a separate control, tapping the birth
icon and confirming the name created one child. The next save recorded 1
of 12 without changing the claim or token balance.

Both Chromium downloads used that baseline. At **11 of 12**, the reward
became claimable after confirming the name of one newborn. At **12 of
12**, the reward was claimable on first load and the vault still had a
pending birth. Each claim awarded eight tokens and advanced the profile
from rank 1 to rank 3. Both claims survived a cold restart. Clicking the
claimed tile again awarded nothing, and the vaults still had one newborn
and zero newborns, respectively. The reload reset the temporary counter to
zero while preserving the single claim in each profile.

### Ultracite Fever Raise dweller Endurance

Select **Raise dweller Endurance** in the `UltraciteFever_27_03` rerun.
This challenge unlocks on day 7. The editor requires **0 of 12**, the saved
`Endurance` qualifier, and an empty list of credited dwellers. Prepare
**11 of 12** to leave one level remaining, or **12 of 12** to reach the
completion target. The export changes only `UC_RaiseDwellerEndurance` →
`r1` → `currentSpecialLevels`.

At 11 of 12, collect one finished Endurance training level in a Fitness
Room. Use a dweller who has yet to earn credit for this challenge and has
no objective multiplier pet. The game records the dweller when the level
is collected. Collect the challenge reward in the game.

The offline Steam test used a disposable Experimental Vault 4 on build
25639016. The fixture started with one trainee near the Endurance 2
threshold. A native Fitness Room tick raised Endurance from 1 to 2 and
made the training badge available. The game saved that baseline with the
challenge still at 0 of 12 and an empty dweller history. In a separate
unedited control, collecting the badge advanced the counter to 1 of 12
and saved one credited dweller.

In the **11 of 12** Chromium export, collecting that badge advanced the
challenge to 12 of 12 and added the trainee to the saved history. The
broader Raise SPECIAL stats counter stayed at zero. The **12 of 12**
export made the reward claimable on first load and left the training badge
available. Each claim awarded eight tokens and advanced the test profile
from rank 1 to rank 3. Both claims survived a cold restart, and clicking
the claimed tiles again awarded nothing. The game reset the progress
counter and dweller history on reload while retaining the single claim
in each profile.

### Ultracite Fever Raise SPECIAL stats

Select **Raise SPECIAL stats** in the `UltraciteFever_27_03` rerun. This
challenge unlocks on day 14. The editor requires **0 of 30**, the saved
`None` qualifier for any SPECIAL stat, and an empty list of credited
dwellers. Prepare **29 of 30** to leave one level or **30 of 30** to reach
the completion target. The export changes only `UC_RaiseSpecialStat` →
`r1` → `currentSpecialLevels`.

At 29 of 30, collect a finished training level from a dweller who has yet
to earn credit for this challenge and has no objective multiplier pet. The
game credits a dweller once across all seven SPECIAL stats. Collect the
challenge reward in the game.

The offline Steam test used a disposable Experimental Vault 4 on build
25639016 on day 17 of the rerun. One Gym trainee started just below
Strength 2. The game raised the stat and saved the ready badge with the
challenge at 0 of 30 and an empty dweller history. An unedited control
advanced the challenge to 1 of 30 when the badge was collected. It saved
one credited dweller and kept the separate Endurance challenge at zero.
Both Chromium downloads used the same baseline.

At **29 of 30**, collecting one Strength level made the reward claimable
and saved one credited dweller. The pending reward could still be claimed
after saving and reopening the game. Endurance stayed at zero. At **30 of
30**, the reward was claimable on first load. Claiming it left the pending
Strength badge, dweller stats, and Endurance challenge unchanged. Each
claim awarded eight tokens and advanced the profile from rank 1 to rank
3. Both claims survived a cold restart, and a repeat click awarded
nothing. On reload, the game reset the general challenge counter and
dweller history while keeping the single claim in each profile.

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
