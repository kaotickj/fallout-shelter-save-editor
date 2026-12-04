# Vault Planner and New Vault

Open **Vault planner** to design a layout independently of any open save.
Coordinates begin at 1 and floors increase downward. Use the **Selected room**
list or the map to choose a room, then move, upgrade, merge, or remove it.
Placement and selection scroll the map to show the room. **Undo plan edit**
restores prior layouts.

**Download plan** exports a layout-only JSON blueprint. Open it through
**Open plan JSON** or drop it onto the planner. Blueprints can contain
disconnected rooms, merged rooms, upgrades and Storage rooms. They are
independent of the playable export rules and are incompatible with the original
FSSE .plan format.

The map shows rocks and reserved terrain from the Normal starter. Rooms marked
with an exclamation point block playable export. Select a room in the warning
list to locate it on the map. You can still edit, import, and download a
blueprint with warnings.

## Download a playable Normal vault

1. Select **Load starter layout** under **New Vault**. Keep its elevators at
   column 10 on floors 1–3.
2. Add connected elevators, Living quarters, Power generators, Diners and
   Water treatment rooms. Playable exports support size-one, level-one rooms.
   On the same floor, separate neighboring rooms of the same type, except
   elevators. Avoid rocks and the reserved area to the left of the entrance.
3. Enter a three-digit vault number and select one of the Normal slots 1–3.
   **Download playable vault** produces the encrypted save for that slot.
   Back up the matching game slot and close the game before replacing it.

A generated save starts with the main tutorial finished, seven synthetic
dwellers waiting at the entrance, and the starter resources. The game computes
room capacity from the rooms when it loads the vault. Rooms are prebuilt
without adding quest rewards or progress. The generator preserves
starter terrain, uses game room IDs independent of blueprint IDs, and parses
the sanitized bundled template anew with the exact save codec on each export.
The starter contains synthetic names, blank device metadata, and rebased
timestamps. It excludes serialized random state and profile companion files.

Blueprint and playable vault downloads work offline after the editor has loaded. Export keeps
the current editing session separate from the new save. The playable scope is
Fallout Shelter 2.7.0 Normal mode. Survival, Experimental, larger or upgraded
rooms, and editing the layout of an existing vault require separate
qualification.

Offline Steam acceptance used build 25639016 through Proton. The actual browser
download added a Power generator, Living quarters, a Diner, Water treatment and
one elevator. It loaded as the primary in Normal slot 3 without a fallback.
An explicit save, clean exit, fresh-process reload, and second save retained
every room placement and ID and all seven waiting dwellers. The isolated profile
showed the same Season Concluded prompt with both the original control and the
generated save. Dismissing it kept the reward unclaimed.
