# Editing sessions, history and original files

**Status: implemented.** This guide describes the editing-session implementation. It does not describe every published native version or extend the game-acceptance scope of existing operations.

The editing-session foundation adds optional vault undo/redo and change review, exact original-file downloads and recovery from an original-files bundle. **Save vault** downloads the latest current valid state in one click, with no confirmation or required review step. The exact-number handling used by the save codec remains in place.

## What belongs to a session

An imported vault starts a new editing session. The editor retains its imported original and tracks supported changes to the working vault. **Undo** and **Redo** apply to this working vault; **Changes & backups** compares it with the imported state.

Successfully importing a replacement vault or companion file, or explicitly clearing a companion, starts fresh vault history for the resulting file set. Importing an original-files recovery bundle also starts a fresh context. Rejected file replacements preserve the last accepted originals and vault history. A new file selection invalidates a seasonal preview immediately, including when the selected file is later rejected.

Seasonal companion files are imported separately. Their originals remain immutable, and a prepared seasonal edit is a separate copy. Vault history does not turn seasonal progress, claims or rewards into ordinary vault fields.

## Edit and save

1. Close the game and retain a separate backup of the files you intend to edit.
2. Import the vault and any matching seasonal companion files you need.
3. Make the supported edits. **Undo**, **Redo** and **Changes & backups** are available when you want them.
4. Choose **Save vault** to download the latest current vault directly. Existing validation and encrypted-output checks run before the file is handed to the browser or native export flow. Seasonal exports remain in their separate workflow.
5. Install the chosen file using the normal workflow for the same game edition and profile, then verify the result in game.

Undo and redo operate inside the editor. They do not reverse a downloaded file, replace a game save on disk, undo an in-game action or reconcile a cloud save. Downloading a file does not install it into the game.

**Changes & backups** provides an optional comparison with the imported original. Choose **Review current changes** whenever you want to refresh it. Saving always uses the current vault, including edits made after viewing that comparison and the state reached through undo or redo.

The inherited numeric controls keep incomplete or invalid values in the input while you type. Leaving the input restores the last valid number, and saving exports that value.

The comparison distinguishes actual saved changes from display-only values. Saving, history and review retain supported precision-sensitive numeric tokens and unknown fields. The limits in [save serialization](../COMPATIBILITY.md#serialization) still apply; this is not unrestricted arbitrary-precision JSON editing.

The table shows up to 500 changed values and abbreviates long values. **Download complete change report** includes all changed values with their full text and exact numeric tokens. Saved arrays are compared by position; the review does not guess that a removed and added entry represents the same actor or item.

History keeps up to 100 states, including the current state, within a 32 MB snapshot budget. Older states are removed when either limit requires it; one large current state can itself exceed that budget. The imported original is retained separately. Repeated edits in one focused field can form one undo step, while bulk actions form their own steps. Keyboard shortcuts work outside text, number and selection controls: Ctrl/Cmd+Z for undo, Ctrl/Cmd+Shift+Z for redo, and Ctrl+Y for redo.

## Original files and recovery

There are three separate recovery actions:

| Action | Result | History behavior |
| --- | --- | --- |
| Download an imported original | Download the exact file originally selected, without applying current edits. | The working vault and its history stay as they are. |
| Restore the imported vault state | Replace the working vault with its imported state inside the current session. | This restoration participates in vault history. Undo can return to the preceding state while it remains within the history budget. |
| Import an original-files recovery bundle | Recover the original files recorded in that bundle as a new input context. | Start fresh history and discard previews that depended on the previous inputs. |

**Download recovery bundle** creates `fsse-original-backup.json`, containing the original imported files needed to reopen that set of inputs. It is an originals backup, not an export of current edits or a saved undo history. Keep edited exports separately when you want to retain those changes.

Use **Open a recovery bundle (.json)** to recover it. Every included file is checked before replacing the active file set. A rejected bundle leaves the accepted inputs, originals and vault history intact; its selection still discards stale seasonal preparation. A successful recovery clears any previously loaded file role that is absent from the bundle, resets the vault export filename, and starts fresh history.

Only files actually imported can be included. A bundle does not discover other game files, retrieve Steam Cloud data, capture the game installation or guarantee that separately selected files came from the same game session. Use a coherent set of matching vault and companion files when the operation requires one.

Individual imports and the complete recovery bundle have a 30 MB limit. Encoding files into the bundle adds overhead, so a set of individually accepted files may be too large for one bundle. Their exact original downloads remain available individually.

An exact original download preserves the imported file bytes. This differs from restoring the vault in memory and exporting it again: a new export goes through the editor's supported serialization and encryption path, whose compatibility limits still apply.

## Advanced JSON editing

With a vault open, choose **Tools → Edit vault JSON**. The draft starts with the current working vault, including edits already made in other tabs. **Preview JSON changes** validates the draft using the same vault structure checks as file import and lists up to 500 changed paths with their current and draft values. The comparison uses saved field values and exact numeric tokens. Unknown fields carry through to the preview and export.

Choose **Apply JSON changes** to copy the draft to the working vault as one undoable edit. **Save vault** always exports the working vault. If the vault changes elsewhere, use **Reset JSON draft** to start from the new state. **Discard and close** clears the draft, and importing another vault closes the editor.

The draft uses the 30 MB input limit and the same Undo retention limits as other bulk edits. The preview checks the editor's import format. Game-specific rules and dependencies remain the responsibility of the person editing raw fields.

Browser tests verified invalid-draft handling, exact encrypted downloads, stale previews and Undo/Redo. A browser download with a single Caps edit from 1,030 to 12,345 loaded in a disposable offline Normal vault on Steam 2.7.0 build 25639016. The new balance persisted through Save & Exit, a fresh launch and a second save. The seven residents and the room layout and rosters matched the baseline.

## Seasonal preparation stays separate

The [Seasonal workflow](seasonal-tools.md) continues to read immutable companion inputs and prepare a separate, narrowly validated output. It has its own prepare, inspect, download and discard steps.

Selecting a replacement vault, companion file or recovery bundle invalidates a prepared seasonal export tied to the old inputs. Preparation and export remain blocked while an associated file is loading. Prepare again using the current matching set after the read finishes. The toolbar's vault export remains a `.sav` export; it does not silently include a seasonal edit or modify `spd.dat` or `nvf.dat`.

Discarding a seasonal preparation leaves the imported companion files intact. Vault undo/redo does not claim seasonal rewards or edit the imported seasonal profile.

## Local data and lifetime

Save contents, original-file snapshots and editing history stay in memory while the editor is open, plus files you explicitly choose to download. This feature does not autosave those contents to browser storage or upload them.

Closing or reloading the editor can discard the in-memory session. Download originals or the recovery bundle when you need to reopen them later, and export edited files when you need to retain your changes. Existing interface preferences are separate from save contents and history.

The recovery bundle contains save data. Treat it as part of your own backup set. Native application exports and browser downloads use their respective file flows; neither is an automatic restore into the game.

## Validation scope

Node regressions cover the history engine, exact change comparison, original-file containers and native export transport. The browser regression exercises actual file inputs and downloads, precise values through edit/undo/redo/restore, original BOM and line-ending bytes, rejected imports, recovery boundaries, stale seasonal previews and complete reports larger than the on-screen table. The original editing-session run results are recorded with [PR #22](https://github.com/kaotickj/fallout-shelter-save-editor/pull/22). Direct-save regressions must also verify one-click export without opening review, export after a later edit, and export of the current undo/redo state.

Run the focused browser regression with `node tests/editing-session.browser.test.js` in the configured browser-test environment. Focused Node regressions are `node tests/edit-history.test.js`, `node tests/backup-files.test.js` and `node tests/edit-session.test.js`.

These editor checks do not qualify every possible game mutation. The [compatibility record](../COMPATIBILITY.md) remains the source for operation-specific game acceptance and limitations. Additional room, actor, quest, timer or seasonal edits still require their own validation.
