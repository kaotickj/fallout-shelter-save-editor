# Recipe catalog: discovery and provenance

The original 301 recipe IDs are unchanged. The initial expanded catalog adds 80 IDs (62 weapons and 18 outfits), for 244 weapons and 137 outfits, or 381 equipment recipes. The editor loads the committed generated catalog locally; it never contacts an external service when opening or editing a save. Both expanded and legacy modes preserve existing unlocked IDs.

## Initial source

Derry Everson's [Fallout Shelter Save Editor](https://github.com/dneverson/fallout-shelter-save-editor), commit [9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e](https://github.com/dneverson/fallout-shelter-save-editor/tree/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e), July 18, 2026. Its [metadata](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata/meta.json) reports game version 2.5.0, extracted July 17, 2026.

The [recipe list](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata/unlockables.json) contains 403 IDs. Intersecting it with [weapons](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata/weapons.json) and [outfits](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/public/gamedata/outfits.json) excludes 22 non-equipment entries. All 301 existing IDs are present. The [extraction methodology](https://github.com/dneverson/fallout-shelter-save-editor/blob/9d41e84dd96bc66c6b8bc793c0aecb52ff6a939e/scripts/build-gamedata/build-unlockables.mjs) identifies item IDs from craftability and initially-available flags. Only factual game-data identifiers are used; no upstream source code or artwork is copied. Game data and trademarks belong to their respective owners.

## Discover recipes after game updates

With Node.js 20 or newer:

- `node scripts/refresh-recipe-catalog.js --upstream` resolves the upstream main commit and downloads only the four JSON data files at that exact revision. No third-party code is executed.
- `node scripts/refresh-recipe-catalog.js --local /path/to/gamedata` accepts local meta.json, unlockables.json, weapons.json and outfits.json exports.
- `node scripts/refresh-recipe-catalog.js --prefab /path/to/GameParameters.prefab 2.7.0` accepts a text prefab extracted from your own updated game installation with AssetRipper, using its actual game version instead of the example. This parser expects the documented Unity text record format; test against the actual updated game assets before relying on it. Binary game assets and encrypted saves are not supported as catalog sources.

The updater validates the game version, counts (for JSON exports), ID syntax, uniqueness, and continued presence of every previously supported ID. It refuses downgrades or incomplete/removal-bearing snapshots, requiring manual review rather than silently deleting recipes. It appends only missing IDs and records the source commit or local SHA-256 evidence. A repeated identical refresh is a no-op. The generated JS is bundled with the editor.

The weekly GitHub Actions workflow checks upstream data on Mondays at 08:23 UTC; it can also be run manually. It runs regression tests and proposes a PR only when the generated catalog changes. It does not automatically merge. The repository must permit Actions to create PRs. If upstream stops publishing exports, use local extraction instead; the workflow cannot discover unpublished recipe data by reading patch notes.

## Validation and limitations

Run `node tests/refresh-recipe-catalog.test.js` and `node tests/unlock-recipes.test.js`. Review generated changes, test a backed-up save on the intended game version and platform, and merge only after review. Some seasonal recipes may require special workshops or vault types. The initial catalog reflects 2.5.0, not a claim of complete 2.7.0 coverage. The Legacy option retains the original 301 IDs for older versions. The catalog cannot restore recipes lost in already overwritten saves without a backup, nor guarantee that every listed recipe can be used in every vault.
