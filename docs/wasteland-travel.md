# Wasteland travel

Open **Explorers**, choose a resident, and look for **Wasteland travel**. From there you can recall a solo explorer or shorten the remaining time for a resident already returning. Preview the change, apply it, and select **Save vault**. Undo and Redo are available for both changes. Fallout Shelter finishes the return and offers the usual loot collection when it opens the edited save.

The controls support Normal Fallout Shelter 2.7.0 vaults and living solo explorers without a pending encounter, saved quest state, time skip, or conflicting room or queue assignment. Recall is available for explorers without an equipped pet. The game applies a follower bonus during in-game recalls, and an already returning explorer can then use the timer tool because that bonus is part of the saved duration. Offline progress after the last in-game save can reduce the displayed return time further.

## Saved fields

The Steam 2.7.0 `WastelandTeam` prefab in `level255` (path ID 589, build 25639016) sets `m_returnTimeReduction` to 2. `RecallToVault` calls `SetupReturnTimeAndDuration`, which resets `elapsedReturningTime`, divides the saved exploration seconds by that divisor at single precision, and switches `status` to `ReturningToVault`. The editor reuses that formula and state transition for the supported no-pet case.

For an existing return, `GetLeftReturningTime` subtracts `elapsedReturningTime` from `returnTripDuration`. `IsTripTimeDone` checks the saved duration against the whole elapsed seconds. The editor advances only `elapsedReturningTime` to leave the requested whole seconds until native arrival. The saved duration, equipped pet, expedition logs, health, and carried items retain their imported values. On reload the game schedules its own return notification and `WastelandRunning` checks for arrivals.

`tests/wasteland-travel.test.js` verifies the native field changes and blocked states. `tests/wasteland-travel.browser.test.js` compares both actual encrypted Chromium exports to the expected exact snapshots and checks preview, Undo, Redo, reimport, and the quest guard.

## Offline Steam verification

Both synthetic Chromium exports loaded in isolated Fallout Shelter 2.7.0, Steam build 25639016, through the installed Proton 11.0 runtime. Recall kept the explorer in `ReturningToVault` with the same 3,600.5-second duration while native elapsed time advanced from zero to 11 seconds at explicit Save and 16 seconds at clean Save and Exit. The three-second export reached `ReturnedToVault` at 3,601 elapsed seconds and kept that state through explicit Save and clean Save and Exit. The same explorer, Toy Car, and 17 carried Caps were present at each checkpoint. Each scenario covered one game session through Save and Exit.
