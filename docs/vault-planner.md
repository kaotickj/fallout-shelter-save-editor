# Vault planner prototype

Open **Vault planner** without loading a game file. Place an elevator next to the
fixed entrance at floor 1, column 10. To reach a lower floor, add another elevator
directly below. Use the room selector or map to select pieces, edit their
position or level, or merge adjacent rooms of the same type and level. The map
scrolls independently on small screens. The form provides a keyboard path
without needing to navigate the map.

The draft rejects overlaps, out-of-bounds rooms and invalid merge sizes.
Disconnected pieces are flagged but can be retained in a draft. The room set
and footprints are limited to this prototype, not a complete game rulebook.
The plan has its own undo history and does not modify a loaded vault. **Download
plan** writes a JSON blueprint you can open again in this prototype. It contains
only layout records, not player data or a game save. It does not read FSSE
.plan files. No network is required to create, edit, import or export a plan
after the editor has loaded.

## Playable export is deliberately not enabled

The next implementation should load a reviewed, sanitized Normal-mode starter
bundled at application boot. Use the documented fresh 2.7.0 Normal specimen
locally as the structural control if its receipt and tutorial state qualify.
Do not publish raw game saves or player data. Establish an unchanged game
load/save/restart before using the template as a generator input.

Treat the planner IDs as draft identifiers, not game room IDs. Derive game
room records and allocate IDs against the qualified control; reconcile
construction and capacity, entrance and elevator reachability, and resident
and robot references before any playable export. Compare one isolated room
mutation to a game-created counterpart before allowing a full draft to
compile. Parse the original bundled template text anew with the exact save
codec; do not copy it through ordinary JavaScript JSON serialization. Preserve
the one-click encrypted export after validation and verify offline no-upload
behavior. Qualify Survival and Experimental separately.

Design reference: robot9706's published FSSE Windows planner separates a
room-only blueprint from the encrypted save. This prototype is independently
implemented and borrows no FSSE binary code, art, or room data.
