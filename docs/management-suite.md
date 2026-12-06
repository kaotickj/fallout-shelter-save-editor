# Overseer management suite

Independently implemented for the existing AngularJS editor. Functional reference: [FSSE](https://robot9706.github.io/FSSE/) and its [game data](https://robot9706.github.io/FSSE/game_data.html). Catalog facts sourced from [Fallout Shelter 2.5.0 extraction](https://github.com/dneverson/fallout-shelter-save-editor/tree/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata). Save semantics checked against [reference save](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/baseline/Vault2.sav) and [documented domain operations](https://github.com/dneverson/fallout-shelter-save-editor/tree/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/src/domain/ops). No external implementation or artwork copied.

## Implemented

- 254 weapons and 215 outfits in equipment selectors, preserving legacy entries; 22 junk types. Fist is excluded from inventory grants.
- Add and set item counts, remove specific stored instances, preserve metadata on retained items.
- 105 named resident definitions, excluding four actor-like entries without valid outfits; custom normal/rare/legendary residents. New residents use unique IDs and join the existing entrance queue, capped at 10; vault population cap 200.
- Duplicate appearance and SPECIAL without duplicating family, equipment, tasks, identity or assignment. Creates a new level-one resident.
- Search, sort and filter residents, 139 extracted hair/face options, face-mask removal.
- Append missing Survival Guide entries without altering existing entries or recipe unlocks.
- CSV statistics export with formula-injection mitigation and live save-health checks.

Individual level increases on Steam 2.7.0 use the same XP and eligibility checks as batch level increases. The level is applied when you leave the input. Older save formats retain their level field workflow.

## Selected inventory items

In **Inventory**, filter the stored-item list and check individual weapons,
outfits, junk or pets. **Select shown items** adds the filtered results to the
selection. Review **Preview inventory removal**, then apply it as one Undo
step. Identical items retain separate selections and the other stored records
keep their original values and order.

**Export shown inventory CSV** downloads one row per instance in the filtered list. Each row includes the item's storage slot, saved ID, type, catalog name when available, and stored pet details. Clear the filter to export the entire inventory.

Choose a solo explorer in **Explorers**, or use **View expedition inventory**
from that dweller's record. In **Carried inventory**, add catalog weapons,
outfits or junk and select specific carried items to remove. The preview
checks the game's 100-slot limit and applies the change as one Undo step.
This editor supports Normal 2.7.0 expeditions and protects recipe items,
Ultracite, and assigned gear. Quest and robot expeditions are excluded.

On offline Steam build 25639016, a Chromium export removed two selected vault
items while preserving the other three, all seven dwellers and the room
layouts. A solo explorer export removed one Alarm Clock and added two Toy
Cars while preserving the explorer, the remaining carried item and vault
storage. Both exports passed explicit saves, cold reload and a second save.

## Save health

Open **Management → Save health** to inspect the working vault. The report identifies duplicate IDs, duplicate room or expedition membership and missing references in room rosters, the entrance queue, expeditions, training, nurseries and supported task fields. Each finding identifies its field with a JSON pointer.

Save health refreshes as the working vault changes. Undo, Redo and reimport refresh the report as well. Unavailable checks are listed separately. The report reads the vault in place and lets **Save vault** export the current data as usual.

Normal Fallout Shelter 2.7.0 vaults without an active incident can preview three repairs. Each preview lists the affected field and ID.

- Remove missing dweller and robot IDs from room rosters when the corresponding registry is complete.
- Remove repeated dweller IDs within a single living or deceased room roster, keeping the first entry.
- Clear a dweller or robot's remembered room when that room is absent from the vault.

Each repair is one undoable edit. Conflicting room assignments, missing tasks and incomplete registries remain advisory.

## Selected dweller batch editing

The registry's **Location** filter uses room membership, the entrance queue
and saved expedition state. The same filter applies to individual and batch
views. The location display reads the current save without changing it.

Open **Dwellers → Batch edit** and select living adult residents in the vault. **Select visible** adds eligible residents matching the current filters. Fill in the fields to change, review each resident in **Preview batch edit**, and apply the batch. **Undo** restores the entire batch in one step.

- Enter a surname to replace the selected residents' surnames.
- Raise eligible residents to a target level up to 50. The editor writes the target level and its minimum experience from the Steam 2.7.0 character level table. The game applies the health increase on load. Collect pending level-ups and experience in the game first.
- Replace equipped outfits and weapons directly. Replaced gear is discarded and existing equipment objective flags are preserved. Outfit choices use the Steam 2.7.0 model availability for each gender.

Levels and equipment require a 2.7.0 save. Eligibility checks exclude residents at the entrance, on expeditions, in transit out of the vault, deceased, or still growing up. An incompatible choice blocks the batch before any change is applied.

The browser download for a disposable Experimental Vault 4 contained exactly the requested edits and their XP update for two residents. In the isolated offline Steam 2.7.0 build 25639016, both residents kept the surname, level, outfit and weapon after an explicit save, clean exit, reopen and second save. All 22 control residents retained those four fields. The game applied the expected max-health increase for the new level.

### Gear loadouts

In **Dwellers → Batch edit**, choose an outfit, a weapon, or both. Enter a name under **Gear loadouts** and click **Save loadout**. Later, choose the saved name and click **Use loadout** to fill the gear fields. A loadout with one item keeps each dweller's current gear in the other slot.

Select the dwellers and run **Preview batch edit** before applying the batch. Resident eligibility and equipment compatibility checks apply to loaded gear. Your browser stores the loadout name and gear IDs, so you can reuse it after reopening the editor or opening a different vault in that browser. Use **Delete loadout** to remove the selected preset.

A saved Wasteland Gear and Hunting Rifle loadout changed exactly four gear IDs for two selected dwellers in the browser download. Both dwellers kept the gear after explicit save, quit, reopen and a second save in the disposable offline Steam 2.7.0 vault (build 25639016). The 22 controls kept their gear, and all residents kept their names and levels.

### Equipment favorites

Search by name or saved item ID in the individual or batch gear picker. Choose gear and use **Favorite outfit** or **Favorite weapon** to toggle its favorite status. Favorites appear first in both pickers. **Favorites only** narrows the list and keeps the current selection available. Favorite IDs belong to your browser and carry over when you open a different vault.

## Admit waiting dwellers to a room

Open **Vault → Dweller placement → Admit to room** and select the recruits. **Choose a room** sends the selection to one destination. **Match by SPECIAL** finds the highest combined base SPECIAL score across available destinations for the selected group. Matching uses the base stats shown beside each recruit.

| Base SPECIAL | Rooms |
| --- | --- |
| Strength | Power Generator, Nuclear Reactor |
| Perception | Water Treatment, Water Purification |
| Endurance | Nuka-Cola Bottler |
| Intelligence | Medbay, Science Lab |
| Agility | Diner, Garden |

Use **Preview admission** to review each assignment and **Apply admission** to stage the change. **Save vault** downloads the playable save. One **Undo** restores the full admission. The existing **Accept eligible dwellers on reload** button is still available in the same panel.

Room admission supports living adult recruits in Normal saves from Steam 2.7.0. The listed rooms must be powered and idle or working. Merged rooms and upgrades are supported. The editor checks open worker slots and the total population allowed by Living Quarters. An active incident or insufficient capacity blocks the transaction. Wasteland returnees and recruits with pets need to be admitted in the game.

Browser tests decrypted the downloads and verified that only the selected entrance entries and the destination room rosters changed. In the disposable offline Steam vault on build 25639016, SPECIAL matching placed three recruits in Power, Diner and Water. The rooms produced Energy, Food and Water, and four other recruits remained outside. A separate manual export filled both slots of a Power Generator and left five recruits outside. Both exports retained their assignments through an explicit save, clean exit, cold reopen and second save.

### Move dwellers between rooms

Under **Vault → Dweller placement**, choose **Move dwellers between rooms**. Select residents and an existing destination with open worker slots. **Preview move** shows each current room and destination. **Apply move** updates the room rosters in one Undo step. Use **Save vault** to download the edited save.

This tool supports living adults assigned to powered production rooms in Normal Fallout Shelter 2.7.0 saves. It uses the same production rooms and slot counts as entrance admission. A saved happiness effect for working in the right room limits the dweller to destinations using the same SPECIAL stat. Pet, partnership, expedition, training, and other linked states can require moving the dweller in game.

The browser download changed exactly two room rosters in a game-saved Normal vault. In offline Steam build 25639016, the sole Power Generator worker moved to Water Treatment. The game cleared the old production task, kept the generator's stored Energy, and produced Water in the destination. The assignment, a Diner worker and five waiting recruits persisted through saving, quitting, reopening and saving again.

## Auto-staff open rooms

Open **Vault → Dweller placement → Auto-staff rooms**. Choose one room or all eligible rooms, then preview the placements. Auto-staffing fills as many openings as capacity allows, maximizes the combined base SPECIAL score, and prefers existing unassigned residents when scores tie. It uses powered production and medical rooms in Normal 2.7.0 saves. Waiting recruits require a free population place. Assigned workers, travelers, children and dwellers with linked activity or pet states stay in place.

**Apply staffing** records the placements and any admissions as one undoable edit. Use **Save vault** to download the encrypted vault.

## Limits and next work

Custom rarity presets set SPECIAL to editor-defined values, not simulated loot rolls. Hidden named characters require confirmation. Other management operations have separate game-engine validation and version limits. Full quest/objective editing, time-glitch repair and comprehensive dependency repair require separate validation.
