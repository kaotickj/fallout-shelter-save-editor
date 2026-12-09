# Vault Planner and New Vault

Open **Vault planner** to design a layout independently of any open save.
Coordinates begin at 1 and floors increase downward. Use the **Selected room**
list or the map to choose a room, then move, upgrade, merge, or remove it.
Placement and selection scroll the map to show the room. **Undo plan edit**
restores prior layouts.

**Download plan** exports a layout-only JSON blueprint. Open it through
**Open plan JSON** or drop it onto the planner. Blueprints can contain
disconnected rooms, merged rooms and upgrades. They are independent of the
playable export rules and are incompatible with the original FSSE .plan format.

The map shows rocks and reserved terrain from the Normal starter. Rooms marked
with an exclamation point block playable export. Select a room in the warning
list to locate it on the map. You can still edit, import, and download a
blueprint with warnings.

## Move a room in an existing vault

Open a save, then choose **Vault planner → Edit existing vault**. Select a room
on the map or from **Selected room**, enter the destination floor and column,
and choose **Preview room move**. The map shows the proposed footprint.
**Apply room move** changes the working vault in one Undo step. Choose
**Save vault** to export the playable file. **Blueprint** switches back to the
layout draft.

Existing-vault moves support eligible powered production rooms, Medbays,
Science Labs, SPECIAL training rooms, crafting workshops, Storage and Living
Quarters in Normal, Survival and supported seasonal Fallout Shelter 2.7.0
vaults, including merged and upgraded rooms.
Idle [Barbershops, Decoration Workshops and Radio Studios](#edit-these-rooms-in-an-existing-vault)
and the [Overseer's Office](#edit-the-office-in-an-existing-vault) can also
move, including while unpowered.
The planner checks bounds, rocks, reserved terrain, overlaps and adjacent
rooms that could merge.
The moved room and any previously connected rooms must still have a route to
the entrance.
Active incidents, robot patrols on affected floors and unsupported worker or
task records can block a move.

The export changes only the selected room's floor and column. The room keeps
its ID, size, upgrade level, workers, and saved task and resource records.

In offline Steam build 25639016, the browser export moved a staffed double-width
level-two Power Generator from floor 1, column 11 to floor 2, column 14. Its
location, ID, worker, size, upgrade and active production persisted through two
fresh launches and four explicit saves. Stored Energy increased from 0.52 to
2.45 during the test. The other room placements, residents and five waiting
dwellers matched the control.

## Build, merge or remove rooms in an existing vault

Open **Vault planner → Edit existing vault** and choose an **Action**. The
preview marks the affected footprint. Apply the edit to record one Undo step,
then select **Save vault** to download the encrypted save.

- **Build room** places any of the 26 types supported by New Vault. Choose
  Elevator, Living Quarters, Storage, Power Generator, Diner, Water Treatment,
  Nuclear Reactor, Garden, Water Purification, Nuka-Cola Bottler, Medbay,
  Science Lab, one of the seven [SPECIAL training rooms](#special-training-rooms),
  a [crafting workshop](#crafting-workshops), a [Barbershop, Decoration
  Workshop or Radio Studio](#barbershop-decoration-workshop-and-radio-studio),
  or the [Overseer's Office](#overseers-office). Choose a location and the
  size and level supported by the room type. Each new room receives a new
  room ID.
- **Merge rooms** combines two adjacent, empty rooms of the same supported
  type and at most three units in total. The merged room uses the higher
  upgrade level and keeps the selected room's ID, which is shown in the preview.
- **Remove room** removes an eligible empty room. The planner
  blocks removal if it would cut off another room.

These actions support Normal, [Survival](#existing-survival-vaults) and
[qualified seasonal](#standard-rooms-in-seasonal-vaults) Fallout Shelter 2.7.0
saves and preserve Caps, unlock records and objectives in the export. The
planner checks terrain,
overlaps, connectivity and unintended merges. Merge and removal require idle,
vacant rooms free of active references, uncollected production, training
records and nursery or partnership records. A [crafting workshop](#edit-crafting-workshops-in-an-existing-vault)
must also be free of crafting jobs before removal.
Resolve any vault incident and move robot patrols off the affected floor before
editing.

Offline Steam testing on build 25639016 verified three encrypted browser
exports through in-game saves and fresh-process reloads. A new double-width,
level-two Storage room increased inventory capacity from 10 to 45 slots. Two
adjacent Water Treatment rooms became one double-width, level-two room and
retained the selected room ID. An empty Diner was removed. Each case preserved
the other room placements, the seven dweller records and the six-entry waiting
queue.

Two more browser downloads from the same Steam-saved Normal vault passed
explicit saves, clean exits and fresh-process reloads on offline Steam build
25639016. One added a double-width level-three Nuclear Reactor, a level-two
Garden, a double-width level-two Water Purification room, and a level-one
Nuka-Cola Bottler. The other added a double-width level-two Medbay and a
level-three Science Lab. All room IDs, classes, sizes, levels and positions
persisted. The original dwellers, assignments, inventory and unlock records
also persisted. Some added rooms lost power as the vault's starter reserves
fell.

### Storage and Living Quarters capacity

For moves, merges and removals of Storage or Living Quarters, the preview
shows the applicable capacity before and after the edit and how much is in
use. A move preserves that room's capacity. A merge uses the combined width
and higher level to calculate capacity. The planner blocks an edit that
reduces capacity below the number of stored items or counted dwellers. New
arrivals waiting outside do not use population capacity.

On offline Steam build 25639016, all six encrypted browser exports survived
an in-game save, cold reload and another save. The control had 35 inventory
slots and 18 dweller places.

| Edit | Storage capacity | Living Quarters capacity |
| --- | ---: | ---: |
| Move the level-two room | 35 | 18 |
| Merge the level-one and level-two rooms | 45 | 22 |
| Remove the level-two room | 20 | 8 |

All cases preserved the original dwellers, their assignments and all five
inventory items. Browser tests blocked removal of the level-two Storage room
with 21 stored items and removal of the level-two Living Quarters with nine
counted residents.

## Upgrade a room in an existing vault

Open **Vault planner → Edit existing vault** and choose **Upgrade room**.
Select a room on the map or from the list. **Preview room upgrade** shows
the room's footprint and its current and next levels. **Apply room upgrade**
raises it one level as a single Undo step. Choose **Save vault** to export
the encrypted save.

Standard room upgrades follow the same eligibility rules in each supported
Fallout Shelter 2.7.0 mode. Single and merged rooms can advance to their
room-specific maximum level.
The planner blocks upgrades during active incidents or in unsupported
room and worker states. It also blocks upgrades that would automatically merge
the room with a neighbor.

The export changes only the selected room's level. It preserves the room ID,
size, location, assignments and saved production task, as well as Caps and
objectives. The game uses the new level to calculate capacity and production.

Offline Steam testing on build 25639016 verified three encrypted browser
exports through in-game saves and fresh-process reloads. A staffed double-width
Power Generator and a double-width Living Quarters advanced from level 1 to
level 2. A double-width Storage room advanced from level 2 to level 3. The
Power Generator kept its worker and continued producing Energy. Inventory
capacity rose from 45 to 65 slots and population capacity rose from 18 to 22.
Each test preserved the room IDs, layout, dweller roster and inventory contents.

### Additional production and medical rooms

The editor uses the same layout and save-state checks for Nuclear Reactors,
Gardens, Water Purification rooms, Nuka-Cola Bottlers, Medbays and Science Labs.
Browser tests verify all six types for each action, including exact encrypted
exports, Undo and Redo, and reimport. A working Science Lab retains its dweller,
task and stored production when moved or upgraded. Removal requires a vacant
room with no uncollected production.

The game calculates Stimpak and RadAway storage capacity from room width.
Normal 2.7.0 vaults start with room for five of each. Each unit of Medbay or
Science Lab width adds ten of its respective supply.

Four Chromium downloads from the same game-saved Normal vault passed in-game
saves and fresh-process reloads in offline Steam build 25639016. Each export
applied one action to all six room types.

| Edit | Rooms after reload | Verified result |
| --- | ---: | --- |
| Move | 22 | All six destination footprints persisted with their original room IDs, widths and levels. |
| Merge | 16 | Each combined room retained the selected ID, the higher level and the combined width. |
| Upgrade | 22 | All six rooms advanced from level 2 to level 3 and kept their IDs and footprints. |
| Remove | 16 | All six selected rooms stayed absent. The vault kept its 24 Stimpaks and 19 RadAway with storage capacity reduced to 15 each. |

The browser exports preserved Caps. The game applied a 300-Cap season reward
on the first launch of each isolated test, and the resulting balance persisted
through the reload.

<a id="download-a-playable-normal-vault"></a>

## Download a playable vault

1. Select **Load starter layout** under **New Vault**. Keep its elevators at
   column 10 on floors 1–3.
2. Connect rooms to the entrance with elevators. New Vault supports sizes and
   upgrade levels 1–3 for Living Quarters, Storage, Power Generators, Diners,
   Water Treatment, Nuclear Reactors, Gardens, Water Purification, Nuka-Cola
   Bottlers, Medbays, Science Labs and all seven [SPECIAL training rooms](#special-training-rooms).
   [Crafting workshops](#crafting-workshops) also support levels 1–3 and have
   a fixed size of three. See [Barbershop, Decoration Workshop and Radio
   Studio](#barbershop-decoration-workshop-and-radio-studio) and the
   [Overseer's Office](#overseers-office) for their size and level ranges.
   When neighbors of the same type and level have a combined size of three or
   less, merge them in the plan or separate them before exporting. Avoid rocks
   and the reserved area to the left of the entrance.
3. Under **Starting dweller assignments**, choose a production or consumable
   room for each dweller you want to admit. Each room shows its occupied worker
   slots and the dweller's relevant SPECIAL stat. Living Quarters provide the
   vault capacity required for admission.
4. Choose **Normal** or **Survival** under **Vault mode**, enter a three-digit
   vault number, and choose a save slot from 1 to 3. **Download playable vault**
   produces the encrypted save for that slot.
   Back up the matching game slot and close the game before replacing it.

A generated save starts with the main tutorial finished, seven synthetic
dwellers and the starter resources. Unassigned dwellers wait at the entrance.
The game computes room and inventory capacity and starts work when it loads
the vault. Rooms are prebuilt
without adding quest rewards or progress. The generator preserves
starter terrain, uses game room IDs independent of blueprint IDs, and parses
the sanitized bundled template anew with the exact save codec on each export.
The starter contains synthetic names, blank device metadata, and rebased
timestamps. It excludes serialized random state and profile companion files.

Starting assignments follow moved rooms and transfer to the retained room
when two rooms merge. Removing a room returns its assigned dwellers to the
entrance. **Undo plan edit** restores the previous layout and assignments.
Blueprint JSON contains the layout. Vault mode is an export setting. Loading
a blueprint or starting a fresh plan clears the assignment draft.

Blueprint and playable vault downloads work offline after the editor has loaded. Export keeps
the current editing session separate from the new save. New Vault exports
target Fallout Shelter 2.7.0 in Normal and Survival mode.

Offline Steam acceptance used build 25639016 through Proton. The actual browser
download added a Power generator, Living quarters, a Diner, Water treatment and
one elevator. It loaded as the primary in Normal slot 3 without a fallback.
An explicit save, clean exit, fresh-process reload, and second save retained
every room placement and ID and all seven waiting dwellers. The isolated profile
showed the same Season Concluded prompt with both the original control and the
generated save. Dismissing it kept the reward unclaimed.

Merged and upgraded layouts passed the same offline Steam save and restart
checks in two generated Normal vaults. The browser downloads covered all nine
size-and-level combinations across Living Quarters, Power Generators, Diners
and Water Treatment rooms. A double-width
level-two Power Generator matched the game-built room record apart from its
position and ID. Adjacent rooms with different levels or a combined size above
three persisted as separate rooms.

Storage exports passed offline Steam acceptance on the same build. Two
browser-generated Normal vaults covered all nine Storage size-and-level
combinations. The game reported 135 and 275 inventory slots, compared with
10 in the starter control. Each total and every Storage room's placement,
ID, size and level persisted through saving, quitting, restarting and saving
again.

Two more encrypted browser exports passed the same save and cold-reload
checks on offline Steam build 25639016. One vault retained five assigned
dwellers and two waiting, and the other retained four assigned and three
waiting. Nuclear Reactor produced Energy, Garden produced Food, Water
Purification produced Water, and Nuka-Cola Bottler produced Food and Water.
Medbay produced Stimpaks and Science Lab produced RadAway. Some rooms lost
power as the starter reserves fell. Their assignments persisted.

The Survival Chromium download passed **Save & Exit**, a cold restart, and a
second **Save & Exit** in unmodified offline Steam build 25639016. The game
kept Survival mode and every room's ID, position, size, and level. Five starting
dwellers stayed assigned across the Nuclear Reactor, Garden, Water
Purification, and Nuka-Cola Bottler. The two original waiting dwellers stayed
outside, and the game spawned one additional recruit during the second run.
The staffed rooms produced resources, and the Reactor continued producing
after the restart. The starting Caps balance remained 1,030.

## SPECIAL training rooms

In **New Vault**, add training rooms to the draft before choosing **Download
playable vault**. In **Edit existing vault**, choose **Build room**, then
preview and apply each placement before choosing **Save vault**. Both pickers
show the SPECIAL stat beside the room name, and both support widths and
upgrade levels 1–3.

| SPECIAL stat | Room |
| --- | --- |
| Strength | Weight Room |
| Perception | Armory |
| Endurance | Fitness Room |
| Charisma | Lounge |
| Intelligence | Classroom |
| Agility | Athletics Room |
| Luck | Game Room |

Training rooms start idle and empty. Assign dwellers to train in Fallout
Shelter after loading the exported save.

Two encrypted Chromium downloads passed in-game saves, clean exits and
fresh-process reloads in offline Steam build 25639016. One came from New Vault.
The other added the training rooms to an existing game-saved Normal vault.
Each kept all seven training room IDs, classes, positions, widths and levels,
as well as the control assignment and six waiting dwellers. Some training
rooms lost power as the disposable vaults ran low on Energy.

In a separate in-game check, assigning a dweller to the exported Fitness
Room started Endurance training. The room saved the dweller's training slot
and active task after a cold reload.

### Edit training rooms in an existing vault

**Move room** and **Upgrade room** preserve the room ID, assignments,
and supported training slots, pending completions and tasks in the export.
Upgrading raises the room level by one. For **Merge rooms** and **Remove room**,
finish pending training and vacate the affected rooms in the game first.
A merge keeps the selected room ID and uses the higher room level and
combined width.

Four Chromium downloads from the same game-saved Normal vault passed in-game
saves and fresh-process reloads in offline Steam build 25639016. Each tested
one action across all seven training room types.

| Edit | Rooms after reload | Verified result |
| --- | ---: | --- |
| Move | 25 | All seven rooms retained their IDs, widths, and levels at their new positions. |
| Merge | 18 | All seven merged rooms retained the selected ID, the combined width, and the higher level. |
| Upgrade | 25 | All seven rooms advanced from level 2 to level 3 with their IDs and footprints intact. |
| Remove | 18 | All seven selected rooms stayed absent. |

All original dweller IDs, room assignments, waiting entries, Caps, inventory
and terrain persisted. The game added one waiting dweller on cold reload in
each case. Two training rooms lost power in the upgrade test as the vault used
its Energy.

Two more Chromium downloads moved or upgraded a staffed Fitness Room from a
native save with active Endurance training. Both kept the original trainee,
training slot and task ID through the same save and reload checks. Endurance
training progress increased in both cases.

## Barbershop, Decoration Workshop and Radio Studio

Add these rooms in **New Vault** and choose **Download playable vault**. In a
loaded supported vault, choose **Edit existing vault → Build room**, then preview
and apply the build before choosing **Save vault**.

| Room | Size in room units | Build level |
| --- | ---: | ---: |
| Barbershop | 2 | 1–2 |
| Decoration Workshop | 3 | 1 |
| Radio Studio | 1–3 | 1–3 |

Each room starts empty. Barbershop has no customer, Decoration Workshop has
no queued craft, and Radio Studio has no recruit ready. Assign dwellers and
start activities in Fallout Shelter.

Blueprints can include level 2 and 3 Decoration Workshops. Playable builds
are limited to level 1 on the tested Steam version. Level 3 crashed during
loading in Steam build 25639016 because its wheel-machine animation was
missing. Level 2 has the same missing animation reference in that build.
The level 1 room displays its controls and persists in the save. Its surface
renders magenta. This Steam build ships the room with empty material
references and omits it from the in-game build menu.

Both Chromium exports passed an in-game save and exit, a fresh-process
reload, and another save and exit in offline Steam build 25639016. The
Barbershop was size 2 at level 2 and the Decoration Workshop size 3 at level 1
in both exports. The level 3 Radio Studio was size 3 in New Vault and size 2
in the existing vault. All three rooms retained their positions, IDs,
classes, sizes, levels and idle state. The Decoration Workshop stayed
unpowered during these tests. The tests covered loading and persistence.

### Edit these rooms in an existing vault

Select **Vault planner → Edit existing vault**, choose an action and preview
it. Apply the edit, then choose **Save vault**.

| Room | Supported edits |
| --- | --- |
| Barbershop | Move or remove at either level. Upgrade from level 1 to 2. |
| Decoration Workshop | Move or remove at level 1. |
| Radio Studio | Move, merge, upgrade through level 3, or remove. |

Vacate the room and let it go idle before editing. Finish any Barbershop
customization, collect or cancel any Decoration Workshop craft, and collect
any waiting Radio Studio recruit. The planner checks the layout for each
edit. Merge and removal also check for saved dweller, happiness event and
objective references.

Merge adjacent Radio Studios at the same level and in the same broadcast
mode. Their total size can be at most three units. The merged room keeps
the selected room's ID and broadcast mode.

Four Chromium exports from the same game-saved Normal vault passed **Save &
Exit**, a fresh-process reload, and another **Save & Exit** in offline Steam
build 25639016.

| Edit | Game result after reload |
| --- | --- |
| Move | The Barbershop and Decoration Workshop moved to floor 3. Both Radio Studios moved to floor 4. All four rooms kept their IDs, sizes and levels. |
| Merge | Two single-width level-2 Radio Studios became one double-width level-2 room with the selected ID and broadcast mode. |
| Upgrade | The Barbershop advanced from level 1 to 2 and the selected Radio Studio from level 2 to 3. Their positions, sizes and IDs persisted. |
| Remove | The Barbershop, Decoration Workshop and both Radio Studios stayed absent. |

All four exports preserved the vault's utility rooms, original resident
assignments, waiting queue, Caps, inventory and terrain. Energy and room
power changed during native simulation.

## Overseer's Office

Add the **Overseer's Office** to a New Vault draft or choose **Edit existing
vault → Build room** in a loaded supported vault. The office spans six grid
columns (room size 2). Choose level 1, 2 or 3 for up to one, two or three
concurrent quest teams.

Playable exports allow one office per vault. Blueprints can include several
offices, and the planner flags them when reviewing a playable export. In an
existing vault, the build preserves quest progress, objectives and active
teams in the exported save.

In offline Steam build 25639016, Chromium exports built a level-1 Office in
New Vault and a level-3 Office in a game-saved Normal vault. Both rooms
rendered normally and opened the native Quests pane with the Getting Started
card. Each passed a **Save & Exit**, fresh-process reload, and
second **Save & Exit**, keeping its room ID, level, size and location.
The seven resident records, six-arrival queue, room assignments and inventory
persisted.

### Edit the Office in an existing vault

Use **Move room** to change the Office's floor and column, **Upgrade room** to
raise it by one level up to level 3, or **Remove room** to clear it. Preview
and apply each edit before choosing **Save vault**. The Office keeps its
six-column footprint and room ID after a move or upgrade.

Edit an idle, vacant Office after returning from any open quest scene and
finishing any active quest tutorial. Move and upgrade keep saved quest
teams intact. Before removing the Office, finish outstanding quests and
collect returning teams. Resolve any pending Wasteland quest. The planner
also checks for saved references and keeps the remaining rooms connected
to the entrance.

Three Chromium exports from the same game-saved Normal vault passed **Save
& Exit**, a fresh-process reload, and another **Save & Exit** in offline
Steam build 25639016. The moved Office kept its ID, size and level at floor
3, column 11. The upgraded Office advanced from level 1 to 2 at its original
position. The removed Office stayed absent.

All six readbacks kept the resident records, waiting queue, assignments,
Caps, inventory and terrain. The offline tests used a vault with no
expeditions. Browser tests also verified exact quest-team preservation
during moves and upgrades and the removal guard for an uncollected team.

## Crafting workshops

In **New Vault**, add workshops to the draft and choose **Download playable
vault**. For a loaded supported vault, choose **Edit existing vault → Build room**,
then preview and apply the workshop before exporting with **Save vault**.
Weapon, Outfit, and Theme Workshops each span nine grid columns. The room
picker sets their size to three, and you can choose a build level from 1 to 3.

Workshops start idle with no queued craft or reserved ingredients. Assign
dwellers and choose recipes in Fallout Shelter after loading the export.
See [Seasonal Ultracite builds](#seasonal-ultracite-builds) for the Ultracite
Weapon Workshop.

Four Chromium downloads passed in-game saves, clean exits and fresh-process
reloads in offline Steam build 25639016. Both **New Vault** and **Edit existing
vault** were tested with the same two layouts.

| Test layout | Weapon Workshop | Outfit Workshop | Theme Workshop |
| --- | ---: | ---: | ---: |
| First | Level 3 | Level 2 | Level 1 |
| Second | Level 1 | Level 2 | Level 3 |

Every workshop kept its ID, class, position, width and level. The game saved
each workshop idle with an empty recipe ID, an empty ingredient list and zero
crafting progress. The original room assignments, six waiting dwellers,
terrain and inventory persisted. Workshop power declined as the disposable
vaults ran low on Energy. The browser exports preserved Caps, and the second
pair of game runs recorded a 300-Cap season reward after loading.

### Edit crafting workshops in an existing vault

Use **Move room**, **Upgrade room**, or **Remove room** for Weapon, Outfit,
and Theme Workshops. All three use their fixed nine-column footprint at
every level. A move changes the floor and column. An upgrade raises the room
one level, up to level 3.

A move or upgrade keeps the room ID, workers, recipe, reserved ingredients,
progress, and supported crafting timer in the export. To remove a workshop,
finish and collect the craft or cancel it in-game, then vacate the room.
Preview and apply the edit before choosing **Save vault**.

Three Chromium downloads from the same game-saved Normal vault passed
in-game saves, clean exits and fresh-process reloads in offline Steam build
25639016. Each tested one edit across all three workshop types.

| Edit | Rooms after reload | Verified result |
| --- | ---: | --- |
| Move | 11 | All three workshops kept their IDs, widths, and levels at their new positions. |
| Upgrade | 11 | All three workshops advanced from level 2 to level 3 with their IDs and footprints intact. |
| Remove | 8 | All three selected workshops stayed absent. |

Each case kept the original dwellers, room assignments, six waiting entries,
Caps, inventory, and terrain. Some workshops lost power as the disposable
vaults used their Energy reserves.

Two additional Chromium exports moved and upgraded a staffed Weapon
Workshop. Both exports kept the original working state and timer. In Steam,
the BB Gun craft advanced after each edit. The workshop then lost power,
and the recipe, reserved ingredient, worker and progress persisted in its
idle state through a cold reload.

## Existing Survival vaults

Open an existing Survival save from Fallout Shelter 2.7.0 and choose **Vault
planner → Edit existing vault**. Build, move, merge, upgrade and removal use
the standard room-specific eligibility rules. The planner retains Survival
mode, room assignments, casualty records and the vault's existing inventory.

Storage checks use the 10-slot Survival inventory base plus the capacity of
the remaining storage rooms. Living Quarters edits use the standard
population checks. Resolve active incidents and clear any bodies from a
room before editing it.

Five Chromium exports passed in unmodified offline Steam build 25639016
using a game-written Survival vault. Each test retained Survival mode,
dweller assignments, inventory and quest state.

| Survival test | Result after Save & Exit, cold reload, and second Save & Exit |
| --- | --- |
| Build | A level-1 Overseer's Office, level-2 Outfit Workshop, level-2 Medbay and level-1 Weight Room kept their positions, sizes and levels. |
| Move | Storage and Diner kept their original room IDs and their new positions. |
| Merge | Two Water Treatment rooms became one size-two level-2 room, retaining the selected room's ID. |
| Upgrade | Storage and Living Quarters reached level 2 in place. |
| Remove | Storage and Diner stayed removed. |

## Standard rooms in seasonal vaults

Open an Experimental Fallout Shelter 2.7.0 save from Enclave
(`Enclave_26_10`) or Ultracite Fever (`UltraciteFever` or
`UltraciteFever_27_03`). In **Vault planner → Edit existing vault**, select
**Build room**, **Move room**, **Merge rooms**, **Upgrade room** or **Remove
room**. The [standard-room eligibility rules](#build-merge-or-remove-rooms-in-an-existing-vault)
apply to each room type.

Seasonal vaults start with a base of 20 inventory slots, plus their Storage
rooms. The planner uses that capacity when checking Storage merges and
removal, and checks population capacity for Living Quarters. It keeps the
current season, inventory, objectives and saved progress in the exported
vault. Use the download in its matching seasonal slot while the season is
active.

Ultracite Fever vaults also keep the full footprint of their saved deposits
reserved for mining. Their two specialty rooms follow the rules below.

Six Chromium exports passed **Save & Exit**, a cold reload, and a second
**Save & Exit** in offline Steam build 25639016.

| Seasonal test | Result after reload |
| --- | --- |
| Enclave build | Office L1, Outfit Workshop L2, Medbay L2 and Weight Room L1 persisted. |
| Enclave move | Storage and Diner kept their IDs and levels at their new positions. |
| Enclave merge | Two Water Treatment rooms became one size-2 level-2 room with the selected ID. |
| Enclave upgrade | Storage and Living Quarters advanced to level 2. |
| Enclave remove | Storage and Diner stayed absent. |
| Ultracite Fever build and merge | The four builds and the Water Treatment merge persisted. All four unused deposits survived. |

The Enclave cases used stock game data with a process-local date within the
season. Fever used the disposable activation described below. The native
readbacks retained the original residents, staffing, waiting entries,
inventory and Caps. Game simulation added a waiting arrival in some cases
and reduced room power in others.

## Seasonal Ultracite builds

Open a Fallout Shelter 2.7.0 Experimental save from Ultracite Fever
(`UltraciteFever` or `UltraciteFever_27_03`). Choose **Vault planner → Edit
existing vault** and select **Ultracite Mine** or **Ultracite Weapon
Workshop**. Both rooms span nine grid columns and have levels 1–3.

- Place a Mine on a saved Ultracite deposit. Align the Mine's left edge
  with the deposit's first column. The preview shows the deposit the
  build will use. Applying the build replaces that deposit with the Mine.
- Place a Weapon Workshop on clear terrain. Both rooms need a route to the
  entrance, and the planner checks for rocks, overlap, and robot patrols.

Apply the preview, then choose **Save vault** to download the encrypted
vault. Both rooms start idle. The build preserves Caps, quest and challenge
progress, and seasonal bookkeeping. Use the export in its matching seasonal
slot while that season is active in Fallout Shelter.

Offline Steam build 25639016 saved and cold-reloaded a single Chromium
export containing both rooms in Experimental Vault4. The level-1 Mine at
floor 5, column 11 and the level-3 Workshop at floor 2, column 11 kept their
room IDs, nine-column footprints and idle state. The Mine's deposit stayed
consumed. The season record, other rooms, residents, waiting arrivals,
inventory, rocks and Caps persisted.

The installed offline playlist had Fever inactive. The test enabled the
built-in `UltraciteFever_27_03` flag in a disposable game-data copy and ran
that process on a date within the season. The browser export contained
ordinary vault save data.

### Edit seasonal Ultracite rooms

In the same Ultracite Fever vaults, choose **Move room**, **Upgrade room** or
**Remove room** for an idle, vacant Ultracite Weapon Workshop. Collect or
cancel any craft in Fallout Shelter before editing its workshop.

The Ultracite Mine is permanent and stays on the footprint where it consumed
its deposit. Choose
**Upgrade room** to raise an idle, vacant Mine by one level, up to level 3.
Collect its production before upgrading. The planner checks for active
incidents, tutorial activity, blocked footprints, robot patrols and saved
references where they affect the edit.

Preview and apply the edit, then choose **Save vault**. A move changes only
the room's position. An upgrade changes only its level. Removal checks that
the remaining rooms keep their existing routes to the entrance.

Three Chromium exports from one game-saved Experimental Vault4 passed
**Save & Exit**, a fresh-process reload, and a second **Save & Exit** in
offline Steam build 25639016. The tests used the disposable Fever activation
and process-local date described above.

| Edit | Result after cold reload |
| --- | --- |
| Move | The Workshop moved to floor 3, column 11 and kept its ID, size and level. |
| Upgrade | The Mine and Workshop both advanced from level 1 to 2 at their original positions. |
| Remove | The Workshop stayed absent and the level-1 Mine stayed in place. |

All six native readbacks retained the three unused deposits, the consumed
Mine footprint, resident assignments, waiting queue, rocks, inventory and
Caps. The tests used idle rooms. Browser and unit tests cover the guards
for pending crafts and uncollected production.
