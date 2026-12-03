# Fallout Shelter Save Editor

**[Open the free Fallout Shelter Save Editor online](https://kaotickj.github.io/fallout-shelter-save-editor/)**

An unofficial, open-source Fallout Shelter save editor for compatible PC and mobile .sav files. Edit vault resources, dweller SPECIAL stats, weapons, outfits, pets and crafting recipes in your browser. No installation or account is required. Save contents are processed locally.

For save conversion, use the [Fallout Shelter save decryptor and encryptor](https://kaotickj.github.io/fallout-shelter-save-editor/?view=decryptor).

## Features

- Modify vault resources (caps, food, water, power, etc.).
- Edit dweller stats (health, happiness, strength, etc.).
- Unlock items and outfits.
- Change room layouts and capacities.
- Compatible encrypted saves from PC and mobile editions; access and version compatibility vary.
- Pip-Boy Radio tab with Goodneighbor Blues and Plague Radio, play/stop, station selection and independent volume.

## Radio and offline use

Open the [Radio tab](https://kaotickj.github.io/fallout-shelter-save-editor/?view=radio), select **Goodneighbor Blues** or **Plague Radio**, and press **Play radio**. Goodneighbor Blues is the first/default station. Playback continues while you use other editor tabs; **Stop radio** disconnects the live stream. Changing station during playback retunes immediately.

Save editing, artwork and interface sound effects remain local and available offline. Live radio requires an internet connection and contacts the selected station only after you start playback. Station and radio volume preferences are remembered on the device, but playback never starts automatically when reopening the editor. See [radio behavior and integration](docs/radio.md).

## Requirements

- **Web Browser**: Any modern web browser (Chrome, Firefox, Safari, Edge, etc.).
- **Save File**: A compatible *Fallout Shelter* save file (Android, iOS, or PC).
  - Android: Save files can be extracted via ADB or from the device's storage.
  - iOS: Use iTunes or access files on a jailbroken device.
  - PC: Located in `%LOCALAPPDATA%/Fallout Shelter/` (location varies by edition).

## Usage

### Step 1: Open the Web App

Navigate to the web app hosted on GitHub Pages:
[https://kaotickj.github.io/fallout-shelter-save-editor](https://kaotickj.github.io/fallout-shelter-save-editor)

### Step 2: Upload Your Save File

1. Click **Open save** or **Choose save file**.
2. Select the save file from your device:
   - **Android/iOS**: Extract the save file using the appropriate method (ADB for Android, iTunes for iOS).
   - **PC**: Find your save file in `%LOCALAPPDATA%/Fallout Shelter/` (location varies by edition).

### Step 3: Edit Your Save File

Once the save file is loaded into the app:
- **Vault Resources**: Adjust the amount of caps, food, water, and power.
- **Booster Packs**: Adjust the number of Lunchboxes, Pet Carriers, Starter Packs, NukaCOla Quantums and Mr. Handies.
- **Dwellers**: Modify dweller stats such as health, happiness, and strength.
- **Rooms**: Change or unlock various room types, or adjust room capacities.
- **Items**: Unlock items and outfits for your dwellers.

### Step 4: Save Your Changes

After making changes:
- Click **Save vault** to download the modified save file.
- Keep a separate backup of the original before replacing any game files.

### Step 5: Load the Edited Save File in Your Game

- **Android/iOS**: Transfer the modified save file back to your device using the reverse method you used to extract it.
- **PC**: Place the file back in `%LOCALAPPDATA%/Fallout Shelter/` (location varies by edition).

Pet companions: create any of 130 catalog pets with legal bonus values, equip or add to storage, repair mismatched records, and unequip safely. See [pet compatibility](docs/pet-compatibility.md).

## Limitations

- The web app currently supports basic save file modifications and may not cover every advanced feature of *Fallout Shelter*.
- Due to browser limitations, certain file types or sizes may not be supported for upload.
- Unlock All Recipes uses a refreshable weapon/outfit catalog (initially 381 IDs from Fallout Shelter 2.5.0), with a Legacy option (301 IDs). Both preserve existing unlocks. The [recipe catalog guide](docs/recipe-catalog.md) explains automatic upstream checks, local game-data extraction, and compatibility limits.

To run the recipe regression tests locally, use `node tests/unlock-recipes.test.js` and `node tests/refresh-recipe-catalog.test.js` (no dependencies required).

## Accessibility

The terminal interface is being improved toward WCAG 2.2 AA. See the [accessibility statement and testing scope](ACCESSIBILITY.md) and report barriers through [GitHub Issues](https://github.com/kaotickj/fallout-shelter-save-editor/issues).

## Project history

Read the complete [changelog and contributor attribution](CHANGELOG.md), starting with the original editor in August 2015. The [About tab](https://kaotickj.github.io/fallout-shelter-save-editor/?view=about) displays this same document inside the terminal.

## Contributing

Contributions are welcome! If you'd like to add features or report bugs, please submit issues or pull requests via GitHub.

## License

This project is licensed under the GNU/GPL3 License - see the [LICENSE](LICENSE) file for details.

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
 
