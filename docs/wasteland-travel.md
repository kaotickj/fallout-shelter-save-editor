# Wasteland travel

Open **Explorers**, choose a resident, and look for **Wasteland travel**. From there you can recall a solo explorer or shorten the remaining time for a resident already returning. Preview the change, apply it, and select **Save vault**. Undo and Redo are available for both changes. Fallout Shelter finishes the return and offers the usual loot collection when it opens the edited save.

The controls support Normal Fallout Shelter 2.7.0 vaults and living solo explorers without a pending encounter, saved quest state, time skip, or conflicting room or queue assignment. Recall is available for explorers without an equipped pet. The game applies a follower bonus during in-game recalls, and an already returning explorer can then use the timer tool because that bonus is part of the saved duration. Offline progress after the last in-game save can reduce the displayed return time further.

## Quest team travel

In **Explorers**, choose any member of a quest team to open **Quest travel**. Enter the whole seconds to leave on the active outbound or return leg, preview the change, and apply it. The edit applies to the entire team. **Undo** restores the previous elapsed time. Select **Save vault** to export.

The outbound editor uses the quest duration supplied by the Normal 2.7.0 game data. The return editor uses the duration stored on the team, including any game-applied return bonus. Each operation changes one elapsed counter and preserves the team roster, gear, quest progress, resources, and loot. Fallout Shelter handles arrival at the quest, starts the encounter when you choose it, and handles collection when the team returns.

Supported trips have one to three living team members and a quest in the verified catalog. The editor blocks active quest scenes, teams that have already arrived, and ambiguous rosters. The catalog covers 732 visible, positive-duration questline, standalone, clue, daily, and weekly quests. Surprise encounters, tutorial quests, and time-limited events are outside its scope.

## Saved fields

The Steam 2.7.0 `WastelandTeam` prefab in `level255` (path ID 589, build 25639016) sets `m_returnTimeReduction` to 2. `RecallToVault` calls `SetupReturnTimeAndDuration`, which resets `elapsedReturningTime`, divides the saved exploration seconds by that divisor at single precision, and switches `status` to `ReturningToVault`. The editor reuses that formula and state transition for the supported no-pet case.

For an existing return, `GetLeftReturningTime` subtracts `elapsedReturningTime` from `returnTripDuration`. `IsTripTimeDone` checks the saved duration against the whole elapsed seconds. The editor advances only `elapsedReturningTime` to leave the requested whole seconds until native arrival. The saved duration, equipped pet, expedition logs, health, and carried items retain their imported values. On reload the game schedules its own return notification and `WastelandRunning` checks for arrivals.

For an outbound quest, the game loads the total duration from the quest definition and subtracts `elapsedTimeAliveExploring`. The catalog was extracted from the 53 `ThumpNailQuestData` assets in `resources.assets` in installed Steam build 25639016. It stores the native quest IDs and each duration's `m_timeToReach` minutes converted to seconds. Shortening the trip advances the team's elapsed counter without changing the quest or its duration.

`tests/wasteland-travel.test.js` verifies the native field changes and blocked states. `tests/wasteland-travel.browser.test.js` compares both actual encrypted Chromium exports to the expected exact snapshots and checks preview, Undo, Redo, reimport, and the quest guard.
`tests/quest-travel.test.js` and `tests/quest-travel.browser.test.js` cover both quest travel legs and the encrypted browser exports.

## Offline Steam verification

### Solo explorers

Both synthetic Chromium exports loaded in isolated Fallout Shelter 2.7.0, Steam build 25639016, through the installed Proton 11.0 runtime. Recall kept the explorer in `ReturningToVault` with the same 3,600.5-second duration while native elapsed time advanced from zero to 11 seconds at explicit Save and 16 seconds at clean Save and Exit. The three-second export reached `ReturnedToVault` at 3,601 elapsed seconds and kept that state through explicit Save and clean Save and Exit. The same explorer, Toy Car, and 17 carried Caps were present at each checkpoint. Each scenario covered one game session through Save and Exit.

### Quest teams

The game first saved a synthetic Normal vault with both teams. Each browser edit left three seconds on its selected travel leg. Independent decryption verified that each edit changed just the matching team's elapsed counter. The combined export produced these results on the same build.

| Quest and leg | Offline result |
| --- | --- |
| Live Dead Drop outbound | The team reached the quest and remained ready to start. |
| The De-Buggers return | The team returned to the vault with its Toy Car, 17 carried Caps, and saved return duration of 1,800.5 seconds. |

Both results persisted through explicit Save, clean Save and Exit, a fresh-process reload of the exit save, and a second Save and Exit. Team identities, quest outcomes, and quest seeds were preserved.

A separate **The Path of Paula Plumbkin** export used a three-dweller team. The editor left three seconds of outbound travel. The team reached the quest with all three original members and the same carried Caps through explicit Save and clean Save and Exit in one game session.
