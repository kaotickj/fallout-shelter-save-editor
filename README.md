# Fallout Shelter Save Editor

**[Open the free Fallout Shelter Save Editor online](https://kaotickj.github.io/fallout-shelter-save-editor/)**

Advanced Fallout Shelter save editing, with detailed vault management, dedicated mission and seasonal tools, and original-file recovery. This unofficial, open-source editor works with compatible PC and mobile saves in your browser. Manage resources, dwellers, equipment, pets and crafting recipes; revisit vault edits with undo/redo and exact change reports; then save the current vault in one click. No installation or account is required for the website. Save contents are processed locally and are not uploaded to a server.

For save conversion, use the [Fallout Shelter save decryptor and encryptor](https://kaotickj.github.io/fallout-shelter-save-editor/?view=decryptor).

## Features

- Save the current vault in one click, optionally undo/redo edits or inspect exact changes, download untouched original files, and restore originals from a recovery bundle. See [editing sessions and backups](docs/editing-session.md).
- Preserve supported original numeric values and unknown fields through editing, history and export. Encrypted-output verification checks the serialized current vault; see the [save serialization limits](COMPATIBILITY.md#serialization).
- Edit vault JSON in a local draft, preview exact field changes, and apply them as one undoable edit. See [advanced JSON editing](docs/editing-session.md#advanced-json-editing).
- Modify vault resources such as caps, food, water and power.
- Edit dweller identity, health, happiness and S.P.E.C.I.A.L. attributes.
- Find dwellers by saved location, including room assignments, entrance arrivals and expedition states.
- Preview and apply one undoable batch of surname, level, outfit and weapon changes to selected dwellers. See [batch editing and supported saves](docs/management-suite.md#selected-dweller-batch-editing).
- Save and reuse named outfit and weapon combinations in the batch editor. [Gear loadouts](docs/management-suite.md#gear-loadouts)
- Search outfits and weapons by name or ID and share browser-local favorites between individual and batch editing. [Equipment favorites](docs/management-suite.md#equipment-favorites)
- Assign waiting recruits, move eligible workers, or auto-staff open production and medical rooms by SPECIAL. [Dweller placement](docs/management-suite.md#auto-staff-open-rooms)
- Open **Family tree** to follow recorded relationships, shorten active pregnancy and grow-up timers, or restore the imported timer for one dweller. [Family timers](docs/family-timers.md)
- Manage inventory and equipment, preserve existing recipe unlocks, and use guarded pet-management tools.
- Set remaining work for an active craft or SPECIAL training session in **Management**. [Crafting and training timers](docs/activity-timers.md)
- Export filtered inventory to CSV, preview removal of specific stored items, and edit supported solo explorers' carried gear and junk. [Inventory tools](docs/management-suite.md#selected-inventory-items)
- Recall eligible solo explorers, shorten solo returns, and shorten outbound or return travel for supported active quest teams. [Wasteland travel](docs/wasteland-travel.md)
- Rename individual stored or equipped pets and adjust their bonus within the game's legal range. [Pet customization](docs/pet-compatibility.md#customize-an-existing-pet)
- Delete an eligible ordinary, living and empty Mr. Handy with its one confirmed room assignment as a single undoable edit. See [supported states and game-validation scope](docs/mr-handy-tools.md).
- Preview and move an eligible Mr. Handy to another connected floor. [Mr. Handy floor assignment](docs/mr-handy-tools.md#move-a-mr-handy-to-another-floor)
- Design playable new Normal or Survival vaults with production, medical, support and SPECIAL training rooms, crafting workshops, Barbershop, Decoration Workshop, Radio Studio, and the Overseer's Office. Assign starting dwellers to work rooms or leave them waiting at the entrance. [Vault Planner guide](docs/vault-planner.md#download-a-playable-vault)
- Remove rocks, unlock rooms, complete saved theme recipes, and prepare room-emergency clearing for the next game load.
- Build 26 standard room types in existing Normal, Survival, and supported seasonal vaults. Move, merge, upgrade or remove eligible training rooms, production rooms, Medbays, Science Labs, Storage, Living Quarters and Radio Studios. Move, upgrade or remove eligible Barbershops, the Overseer's Office, and Weapon, Outfit and Theme Workshops. Move or remove level-one Decoration Workshops. [Existing vault room edits](docs/vault-planner.md#build-merge-or-remove-rooms-in-an-existing-vault) · [Survival](docs/vault-planner.md#existing-survival-vaults) · [Seasonal](docs/vault-planner.md#standard-rooms-in-seasonal-vaults)
- Build both Ultracite rooms in supported Ultracite Fever saves. Move, upgrade or remove an idle Ultracite Weapon Workshop, or upgrade an idle Ultracite Mine. [Seasonal Ultracite rooms](docs/vault-planner.md#seasonal-ultracite-builds)
- Edit supported daily objective counters or replace eligible objectives at the same tier. Follow quest prerequisites, replay eligible completed quests and correct a future last-save timestamp. [Mission tools](docs/mission-tools.md)
- View the reward schedule, shorten the next eligible daily Vault Report, and check seasonal Spin to Win availability. [Daily rewards](docs/daily-rewards.md)
- Check saved links in **Management → Save health** and preview repairs for missing roster IDs, repeated entries and missing remembered rooms. [Save health and repairs](docs/management-suite.md#save-health)
- Inspect Enclave and Ultracite Fever companion files, challenge progress, and pass reward claims. Qualified saves support guarded adjustments for **Build rooms**, **Upgrade rooms**, **Level up dwellers**, **Scrap weapons or outfits**, and **Sell Junk**. The Ultracite Fever rerun also supports **Successful rushes**, **Stop incidents**, **Have baby dwellers**, **Raise dweller Endurance**, and **Raise SPECIAL stats**. Enclave includes quest diagnostics. [Seasonal tool guide](docs/seasonal-tools.md)
- Prepare earned Free, Premium and Prestige rewards for a matching Ultracite Fever rerun Vault 4. Premium claims require an existing matching pass. The paired download contains the vault reward and its per-slot claim. [Pass reward exports and verification](docs/seasonal-tools.md#ultracite-fever-pass-reward-exports)
- Import and export compatible encrypted saves; game-version and platform compatibility vary. See the [save compatibility record](COMPATIBILITY.md).
- Pip-Boy Radio tab with Goodneighbor Blues and Plague Radio, play/stop, station selection and independent volume.

## Radio and offline use

Open the [Radio tab](https://kaotickj.github.io/fallout-shelter-save-editor/?view=radio), select **Goodneighbor Blues** or **Plague Radio**, and press **Play radio**. Goodneighbor Blues is the first/default station. Playback continues while you use other editor tabs; **Stop radio** disconnects the live stream. Changing station during playback retunes immediately.

Once the web page and its assets have loaded, save editing, artwork and interface sound effects run locally without an internet connection. Reopening the website offline depends on the browser cache; the website is not an installed offline application. Native builds bundle the editor assets for offline use.

Live radio requires an internet connection and contacts the selected station only after you start playback. Station and radio volume preferences are remembered on the device, but playback never starts automatically when reopening the editor. See [radio behavior and integration](docs/radio.md).

## Website and native versions

The deployed website follows the `main` branch. As of December 4, 2026, the latest published release remains [v0.1.0 Native Preview](https://github.com/kaotickj/fallout-shelter-save-editor/releases/tag/v0.1.0), published December 1. Its historical packages predate the later features and restored licensing notices described here. Corrected native packages are available from newer [Actions builds](https://github.com/kaotickj/fallout-shelter-save-editor/actions/workflows/native-builds.yml), separately from published releases; see [native builds](docs/native-builds.md) and the [changelog](CHANGELOG.md).

## Requirements

- **Web browser:** A current browser with JavaScript and local file selection/download support. Automated browser coverage currently uses Chromium; it does not qualify every browser or device.
- **Save file:** An accessible copy of a compatible *Fallout Shelter* `.sav` file and a separate backup of the original.
- **Access to restore the file:** The editor opens a file you select; it does not retrieve saves from a protected application directory or cloud account. PC, Proton, Android and iOS save locations and permitted transfer methods depend on the game edition and operating system. ADB, desktop backup tools and mobile file managers do not provide universal access to game saves.

## Usage

### Step 1: Open the Web App

Navigate to the web app hosted on GitHub Pages:
[https://kaotickj.github.io/fallout-shelter-save-editor](https://kaotickj.github.io/fallout-shelter-save-editor)

### Step 2: Open Your Local Save File

1. Close the game and make a separate backup of the save you intend to edit.
2. Copy that save to a location your browser or native file picker can read.
3. Click **Open save** or **Choose save file** and select the local `.sav` copy. Compatible vault JSON and `.bkp` copies also work. This imports the file into the editor without uploading it.
4. Open **Changes & backups** to download the retained original or a recovery bundle. The bundle contains original inputs, not your edited working save or undo history.

### Step 3: Edit Your Save File

Once the save file is loaded into the app:

- **Vault Resources**: Adjust the amount of caps, food, water, and power.
- **Supplies**: Adjust supported unopened lunchbox, pet-carrier, starter-pack and Mr. Handy box quantities when the save structure is verified. Legacy count-only saves support ordinary lunch boxes. Special deck associations and unknown structures remain locked. Nuka-Cola Quantum is a separate resource field.
- **Dwellers**: Modify dweller stats such as health, happiness, and strength.
- **Facilities**: Remove rocks, unlock rooms, complete the parts for saved theme recipes, or prepare emergency-clearing changes that apply when the exported save is loaded in the game. Finish crafting themes in Fallout Shelter.
- **Items**: Manage stored weapons, outfits and other supported inventory entries, equip dwellers, and add missing crafting recipe unlocks.

### Step 4: Save Your Changes

After making changes:

- Click **Save vault** to download the latest current vault in one click, with no confirmation or required review step. Saving includes any edits made since you last viewed the change report.
- **Undo**, **Redo** and **Changes & backups** are optional tools for revisiting edits and inspecting changes. **Restore imported vault** returns to the original imported state as an undoable change.
- Keep a separate backup of the original before replacing any game files.

Session history stays in memory and is bounded to 100 states and a 32 MB snapshot budget. Closing or reloading the editor clears it. Importing a replacement source or recovery bundle starts a new history context; the recovery bundle preserves the original bytes of the included vault and seasonal files.

### Step 5: Load the Edited Save File in Your Game

Restore the exported file to the save location used by the same game edition and profile, using a transfer method that your platform permits. Mobile restoration can require access that a browser file picker alone does not provide. Load the vault in Fallout Shelter and verify the result before discarding any backup.

Pet companions: the catalog contains 130 definitions with supported bonus ranges. Creation, equipment, storage and repair behavior have documented limits; see [pet compatibility](docs/pet-compatibility.md) before editing a newer or seasonal vault.

Seasonal progress: open **Seasonal** and load `spd.dat` for saved challenges and pass claims or `nvf.dat` to inspect its season identity. Qualified challenge adjustments download `spd-edited.dat`. **Save vault** exports the `.sav`. [Companion-file workflow](docs/seasonal-tools.md)

## Limitations

- Coverage is defined by each tool's supported data and validation evidence. The [development roadmap](docs/development-roadmap.md) tracks the remaining work. [Selected Mr. Handy deletion](docs/mr-handy-tools.md) has controlled game acceptance for the tested ordinary assigned robot in Experimental Vault4; its guide defines the supported candidate, blocked states and remaining qualification limits.
- Save extraction and restoration are separate from editing. Support for one save specimen or operation does not establish compatibility with every release, platform or seasonal vault.
- File imports and complete recovery bundles have a 30 MB limit. Base64 and container overhead count toward the bundle limit, so large originals may need individual downloads.
- Unlock All Recipes uses a refreshable weapon/outfit catalog (initially 381 IDs from Fallout Shelter 2.5.0), with a Legacy option (301 IDs). Both preserve existing unlocks. The [recipe catalog guide](docs/recipe-catalog.md) explains automatic upstream checks, local game-data extraction, and compatibility limits.

To run the recipe regression tests locally, use `node tests/unlock-recipes.test.js` and `node tests/refresh-recipe-catalog.test.js` (no dependencies required).

## Accessibility

The terminal interface is being improved toward WCAG 2.2 AA. See the [accessibility statement and testing scope](ACCESSIBILITY.md) and report barriers through [GitHub Issues](https://github.com/kaotickj/fallout-shelter-save-editor/issues).

## Project history

Read the complete [changelog and contributor attribution](CHANGELOG.md), starting with the original editor in August 2015. The [About tab](https://kaotickj.github.io/fallout-shelter-save-editor/?view=about) displays this same document inside the terminal.

## Our resources

Our projects bring together modding, voice production and music for the wasteland. Find them in the editor's [Tools section](https://kaotickj.github.io/fallout-shelter-save-editor/?view=tools):

- [Plague's Voice Studio](https://github.com/kaotickj/plagues-voice-studio): local AI voice production for mod dialogue, narration and radio voiceovers, with source, setup guides and releases.
- [Plagued Mods](https://plagued-mods.com/): our Fallout 4 workshop, original mods, building plans, tutorials and modder resources.
- [Goodneighbor Blues](https://goodneighborblues.com/): original blues, a music catalog and free live radio.
- [Plague Radio](https://metalfixradio.com/): original heavy metal and Commonwealth broadcasts with Mister The Plague.

Website links open separately from the editor. Both radio stations are also available through the optional Radio tab.

## Contributing

Contributions are welcome! If you'd like to add features or report bugs, please submit issues or pull requests via GitHub.

For metadata, canonicals, sitemap maintenance and public verification, see the [search and sharing maintenance guide](docs/seo.md).

## License

The modified editor is licensed under the **GNU Affero General Public License v3 or later (AGPL-3.0-or-later)**, preserving the terms of the inherited rakion99 editor. See [LICENSE](LICENSE) for the full terms and [NOTICE.md](NOTICE.md) for provenance, modification notices and corresponding-source instructions.

The earlier MobileSam editor retains its [original MIT copyright and permission notice](LICENSES/MobileSam-MIT.txt). Separately licensed libraries, fonts and other components retain their own terms, documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [LICENSES](LICENSES/). The editor's license does not grant rights to Bethesda game content or trademarks.

The About tab includes locally readable licenses and attribution. Native builds bundle the same notices; their download artifacts also include matching source and build information. Source is available in this repository without submitting changes to an upstream project.

## Disclaimer and Justification 

> ### Disclaimer on Cheating in Games

> While the ability to modify or manipulate game data, such as through save file editors or cheats, can provide temporary advantages or fun diversions, it's important to acknowledge the negative impact such practices can have on the gaming experience. Cheating can diminish the sense of accomplishment and challenge that games are designed to provide. When players bypass challenges or use cheats to achieve success, it undermines the core of the game’s design - skill development, strategic thinking, and the reward of progress earned through effort.

> Furthermore, cheating can lead to a disrupted multiplayer environment. When players use cheats in online games, it creates an uneven playing field, ruining the experience for others who are playing legitimately. This can lead to frustration, reduced enjoyment, and ultimately the loss of a healthy, competitive gaming community. It also encourages unethical behavior, which may be reflected in the broader online gaming culture.

> It is recommended that players engage with games in the spirit in which they were designed, respecting the balance and integrity that make games enjoyable for all players. Using cheats or save editors in single-player contexts may be a personal choice, but it should be done with full awareness of the impact it may have on the overall gaming experience. When playing multiplayer games, however, cheating is strongly discouraged and may violate game terms of service, leading to penalties such as account bans.

> In summary, cheating may offer a fleeting sense of accomplishment but ultimately harms the enjoyment and longevity of the gaming experience for both the individual and the broader community. We encourage players to embrace challenges and experience games as they were intended to be played.

> ### Why did we write this if cheating is so bad?

> Pay-to-play and pay-to-win game models have become increasingly prevalent, but they undermine the core principles of fair competition and player engagement. These models typically lock essential content, features, or advantages behind a paywall, allowing players who can afford to spend money to progress faster or access exclusive benefits. This creates an imbalance in the game, where players who cannot afford to spend money are at a disadvantage, often diminishing their enjoyment and sense of accomplishment.
> 
> The pay-to-win model especially fosters an environment where monetary investment, rather than skill or strategy, determines success. This leads to a situation where players who might be skilled or dedicated but lack financial resources are unfairly excluded from competitive play. Moreover, such practices can encourage players to focus more on microtransactions rather than meaningful gameplay, ultimately detracting from the long-term enjoyment and value of the game. In the worst cases, this results in a "pay-to-play" experience, where games no longer serve as a fair platform for all players but as profit-driven ventures that alienate the player base.
> 
> Many players and critics argue that these models exploit consumers, especially younger audiences, by encouraging them to spend money on in-game purchases that offer little long-term value or satisfaction. Games should focus on rewarding player skill, effort, and strategy rather than incentivizing financial expenditure. The rise of pay-to-win games can also contribute to a broader culture of monetization over player experience, leading to frustration and disengagement.
 
