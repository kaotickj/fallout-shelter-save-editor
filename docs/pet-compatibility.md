# Pet instance compatibility (Issue #2)

The previous dropdown assigned only `dweller.equippedPet.id`, which could create an incomplete record or replace an existing ID without changing its bonus metadata. The reported crash is consistent with this defect; it has not been reproduced in the game engine.

The replacement creates a complete legendary Sphynx (Bastet) instance with ID sphynx_l, type Pet, both assignment flags false, and extraData containing uniqueName Bastet, bonus FasterWastelandReturnSpeed, bonusValue 4. Creation requires an empty slot on a living adult dweller. Existing complete pets are not overwritten. Explicitly confirmed repair reconstructs incomplete Sphynx records; other incomplete slots may be explicitly removed. Unequip moves the complete instance to vault.inventory.items and deletes the optional equippedPet property. Unsupported inventory formats are refused.

## Evidence

- [Fallout Shelter 2.5.0 pet catalog](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata/pets.json), entry sphynx_l, establishes the exact ID, name, bonus and fixed value.
- [Reference save](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/baseline/Vault2.sav), decrypted using the existing editor, reports version 2.4.1 and contains complete equipped pet records with assignment flags and extraData fields. No reference save content is copied.
- [Reference equipment operations](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/src/domain/ops/dwellerOps.ts) document inventory and absent-slot representation. The implementation is independently written.

## Limits

Only Sphynx creation/repair is supported. Structural completeness is not comprehensive game-version validation; existing unknown complete pets are preserved. Keep a backup and verify exported saves in the intended game version. Browser tests validate serialization, not game-engine behavior.
