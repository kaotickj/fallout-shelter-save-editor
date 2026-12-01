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

## Limits and next work

Custom rarity presets set SPECIAL to editor-defined values, not simulated loot rolls. Hidden named characters require confirmation. Game-engine validation and current-version coverage remain unverified. Full quest/objective editing, time-glitch repair, comprehensive dependency repair and vault layout/planning need separate validated implementations. No destructive guessing of undocumented task or quest fields. 
