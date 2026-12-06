# Reward schedule

Open **Missions → Reward schedule** to see the next daily report and the number of saved reports and uncollected rewards. The countdown uses the vault's saved game clock. The game applies its normal offline catch-up when it loads the file.

## Normal vaults

In Fallout Shelter 2.7.0, choose a shorter remaining time, preview it, and apply it as one Undo step. The editor adjusts the verified daily report task's start and end to preserve its native 24-hour recurrence. The next report still uses the saved happiness samples and the game's normal rating and reward rules. Existing report history, claim flags, the sample task, currency, and the vault's clocks are preserved.

The edit is available after the initial tutorial when the save has a unique running report task, saved happiness samples, a running sample task, and a consistent game clock. Collect existing report rewards in game first. Early vaults may need to complete their first report before the schedule can move earlier within the saved clock.

## Seasonal vaults

The schedule shows the automatic daily **Spin to Win** chip stored in a 2.7.0 seasonal vault. The game grants it when the saved local-midnight boundary passes and schedules the following chip for the next local midnight. The editor displays this date or readiness and preserves the timestamp.

The editor behavior uses the installed Steam build 25639016 task loader, report manager, and seasonal reward configuration. Synthetic unit and browser tests verify the two edited task fields, unchanged claim history, encrypted exports, Undo and Redo, and reimport.
