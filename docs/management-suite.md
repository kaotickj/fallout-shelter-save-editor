# Overseer management suite

Independently implemented for the existing AngularJS editor. Functional reference: [FSSE](https://robot9706.github.io/FSSE/) and its [game data](https://robot9706.github.io/FSSE/game_data.html). Catalog facts sourced from [Fallout Shelter 2.5.0 extraction](https://github.com/dneverson/fallout-shelter-save-editor/tree/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata). Save semantics checked against [reference save](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/baseline/Vault2.sav) and [documented domain operations](https://github.com/dneverson/fallout-shelter-save-editor/tree/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/src/domain/ops). No external implementation or artwork copied.

## Implemented

- 254 weapons and 215 outfits in equipment selectors, preserving legacy entries; 22 junk types. Fist is excluded from inventory grants.
- Add and set item counts, remove specific stored instances, preserve metadata on retained items.
- 105 named resident definitions, excluding four actor-like entries without valid outfits; custom normal/rare/legendary residents. New residents use unique IDs and join the existing entrance queue, capped at 10; vault population cap 200.
- Duplicate appearance and SPECIAL without duplicating family, equipment, tasks, identity or assignment. Creates a new level-one resident.
- Search, sort and filter residents, 139 extracted hair/face options, face-mask removal.
- Append missing Survival Guide entries without altering existing entries or recipe unlocks.
- CSV statistics export with formula-injection mitigation; read-only room and entrance reference audit.

Individual level increases on Steam 2.7.0 use the same XP and eligibility checks as batch level increases. The level is applied when you leave the input. Older save formats retain their level field workflow.

## Selected dweller batch editing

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

## Limits and next work

Custom rarity presets set SPECIAL to editor-defined values, not simulated loot rolls. Hidden named characters require confirmation. Other management operations have separate game-engine validation and version limits. Full quest/objective editing, time-glitch repair and comprehensive dependency repair require separate validation.
