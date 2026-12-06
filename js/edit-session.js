/* Local editing session. Game data always passes through the exact-number codec. */
var editingSession = (function () {
  "use strict";
  var roles = ["vault", "profile", "flags"];
  var titles = {vault: "Vault save", profile: "Seasonal progress", flags: "Season flags"};

  function attach(scope, options) {
    var history = editHistory.create({maxEntries: 100, maxBytes: 32000000});
    var originals = Object.create(null), adapter = null, generation = 0, bundleTicket = 0;
    var pending = null, focusTarget = null, focusSequence = 0;
    var sourceLoading = {vault: false, profile: false, flags: false};
    var state = scope.session = {
      files: [], canUndo: false, canRedo: false, dirty: false, count: 0, revision: 0,
      loading: false, bundleLoading: false, error: "", saveError: "", review: null, reviewCurrent: false,
      status: "[READY] Open a save to start an editing session."
    };

    function hasVault() { return !!(scope.fileName && scope.save && scope.save.vault); }
    function snapshot() { return hasVault() ? {vault: saveJSON.stringify(scope.save)} : {}; }
    function invalidate() { state.reviewCurrent = false; }
    function sync() {
      var s = history.state(), current = history.current();
      state.canUndo = s.canUndo || !!(state.error && current && current.vault);
      state.canRedo = s.canRedo;
      state.count = s.count; state.index = s.index; state.trimmed = s.trimmed;
      state.overBudget = s.overBudget; state.undoLabel = s.undoLabel; state.redoLabel = s.redoLabel;
      state.dirty = !!(originals.vault && current && current.vault !== originals.vault.json);
      state.loading = state.bundleLoading || roles.some(function (role) { return sourceLoading[role]; });
      state.files = roles.filter(function (role) { return !!originals[role]; }).map(function (role) {
        return {role: role, title: titles[role], name: originals[role].record.name};
      });
    }
    function resetHistory(label) {
      var value;
      state.error = ""; state.saveError = "";
      try { value = snapshot(); }
      catch (error) {
        // A companion import can coincide with an incomplete numeric field.
        // Keep recovery to the last valid vault available in the new context.
        state.error = error.message || String(error);
        value = history.current() || {};
      }
      history.reset(value, label || "Imported state");
      state.review = null; pending = null; invalidate(); sync();
    }
    function flush() {
      try {
        var value = snapshot();
        state.error = "";
        if (history.record(value, pending || {label: "Vault edit"})) {
          // The revision also advances when history coalesces consecutive field edits.
          state.revision++;
          invalidate();
        }
        pending = null; sync();
        return value;
      } catch (error) {
        state.error = error.message || String(error);
        invalidate(); sync();
        return null;
      }
    }
    function replace(value) {
      if (!value || !value.vault) return;
      options.replaceVault(saveJSON.parse(value.vault), scope.fileName);
      pending = null; state.error = ""; state.saveError = ""; invalidate(); sync();
    }
    function copyRecord(record) { return {name: record.name, base64: record.base64, text: record.text}; }
    function fail(error) { state.status = "[BLOCKED] " + (error.message || error); }
    function idle() {
      if (state.loading) { fail("Wait for the selected file to finish loading."); return false; }
      return true;
    }

    // Called synchronously when selection starts, before any deferred read can finish.
    scope.sessionSourceStarted = function (role) {
      ++generation; sourceLoading[role] = true; invalidate();
      if (scope.$broadcast) scope.$broadcast("session:input-start", role);
      sync();
    };
    scope.sessionSourceFinished = function (role) { sourceLoading[role] = false; sync(); };
    scope.registerOriginalFile = function (role, record, data) {
      originals[role] = {record: copyRecord(record), json: saveJSON.stringify(data)};
      sourceLoading[role] = false;
      ++generation;
      // Companion changes start a new context but retain the vault's true original.
      resetHistory("Input loaded");
      state.status = "[IMPORTED] " + record.name + ". Original file retained for this session.";
    };
    scope.unregisterOriginalFile = function (role) {
      delete originals[role]; sourceLoading[role] = false; ++generation;
      resetHistory("Input cleared");
    };
    scope.sessionOriginalVaultJSON = function () { return state.loading ? null : originals.vault?.json || null; };
    scope.registerSeasonSession = function (value) { adapter = value; };

    scope.sessionApplyTransaction = function (expectedJSON, nextJSON, label) {
      if (state.loading) throw Error("Wait for the selected file to finish loading.");
      if (!hasVault()) throw Error("Open a vault before applying this change.");
      if (typeof expectedJSON !== "string" || typeof nextJSON !== "string" ||
          typeof label !== "string" || !label.trim()) throw Error("The prepared change is incomplete.");
      var current = snapshot();
      if (current.vault !== expectedJSON) throw Error("The vault changed after this preview. Prepare a new preview.");
      if (nextJSON === expectedJSON) throw Error("The prepared change does not change the vault.");
      // Validate the full candidate before changing the live object or history.
      var next = options.decode(nextJSON, "vault");
      if (saveJSON.stringify(next) !== nextJSON) throw Error("The prepared change is not an exact vault snapshot.");
      var value = {vault:nextJSON}, currentMetadata = pending || {label:"Vault edit"};
      if (!history.canRetainUndo(value, label, current, currentMetadata))
        throw Error("This change needs more Undo space than the 32 MB session limit. The vault has not been changed.");
      try {
        options.replaceVault(next, scope.fileName);
        if (snapshot().vault !== nextJSON) throw Error("The vault did not match the prepared change.");
      } catch (error) {
        // Keep the last valid data if a replacement adapter rejects a candidate.
        options.replaceVault(saveJSON.parse(expectedJSON), scope.fileName);
        throw error;
      }
      history.record(current, currentMetadata);
      history.record(value, {label:label});
      pending = null; focusTarget = null; state.error = ""; state.review = null;
      invalidate(); sync();
      state.status = "[APPLIED] " + label + ". Undo restores the complete previous vault.";
      return true;
    };

    scope.sessionUndo = function () {
      if (!idle()) return;
      var value = flush();
      // An invalid intermediate value must not destroy the last valid snapshot.
      var restored = value ? history.undo() : history.current();
      if (!restored || !restored.vault) return;
      replace(restored);
      state.status = value ? "[UNDO] Previous vault state restored." : "[RECOVERED] Last valid vault state restored.";
    };
    scope.sessionRedo = function () {
      if (!idle() || !flush()) return;
      var restored = history.redo();
      if (restored) { replace(restored); state.status = "[REDO] Vault edit reapplied."; }
    };
    scope.sessionRestore = function () {
      if (!idle() || !originals.vault) return;
      flush();
      var value = {vault: originals.vault.json};
      history.record(value, {label: "Restore imported vault"});
      replace(value);
      state.status = "[RESTORED] Imported vault state restored. " + (history.state().canUndo ?
        "Undo returns to your previous valid edits." : "No earlier state remains within the history budget.");
    };
    scope.sessionReview = function () {
      scope.section = "changes";
      if (!idle()) return;
      var value = flush();
      if (!value || !value.vault || !originals.vault) {
        if (state.error) fail(state.error);
        return;
      }
      try {
        state.review = editHistory.diff(originals.vault.json, value.vault, {limit: 500});
        state.reviewCurrent = true;
        state.status = "[REVIEW READY] " + state.review.total + " changed values compared with the imported vault.";
      } catch (error) { invalidate(); fail(error); }
    };
    scope.sessionExport = function () {
      state.saveError = "";
      if (!idle()) return;
      try {
        var value = snapshot();
        if (!value.vault) throw Error("Open a vault before saving.");
        // Save the latest exact state immediately. Review is an optional view,
        // never an approval step or a source of stale exported data. History
        // bookkeeping stays with the watcher and cannot gate a valid export.
        options.exportVault(saveJSON.parse(value.vault));
        state.status = "[EXPORT READY] Current vault sent to your download destination.";
      } catch (error) { state.saveError = error.message || String(error); fail(error); }
    };
    scope.sessionDownloadOriginal = function (role) {
      if (!idle() || !originals[role]) return;
      try {
        var record = originals[role].record;
        saveAs(backupFiles.blob(record), record.name);
        state.status = "[BACKUP READY] Original " + record.name + " sent to your download destination.";
      } catch (error) { fail(error); }
    };
    scope.sessionDownloadBackup = function () {
      if (!idle()) return;
      try {
        var records = Object.create(null);
        roles.forEach(function (role) { if (originals[role]) records[role] = originals[role].record; });
        saveAs(new Blob([backupFiles.makeBundle(records)], {type: "application/json"}), "fsse-original-backup.json");
        state.status = "[BACKUP READY] Recovery bundle sent to your download destination. It contains original files, not current edits or history.";
      } catch (error) { fail(error); }
    };
    scope.sessionDownloadChanges = function () {
      if (!idle()) return;
      var value = flush();
      if (!value || !value.vault || !originals.vault) return;
      try {
        var diff = editHistory.diff(originals.vault.json, value.vault, {limit: Number.MAX_SAFE_INTEGER});
        var report = {format: "fsse-change-report", version: 1, source: scope.fileName, total: diff.total, changes: diff.rows};
        saveAs(new Blob([JSON.stringify(report, null, 2)], {type: "application/json"}), "fsse-vault-changes.json");
        state.status = "[REPORT READY] Complete change report sent to your download destination.";
      } catch (error) { fail(error); }
    };
    scope.sessionReadBackup = function (file) {
      if (!idle()) return;
      var ticket = ++bundleTicket, stamp = generation;
      state.bundleLoading = true; invalidate(); sync();
      if (scope.$broadcast) scope.$broadcast("session:input-start", "bundle");
      state.status = "[READING] Checking recovery bundle " + file.name + ".";
      backupFiles.read(file, function (error, source) {
        scope.$applyAsync(function () {
          if (ticket !== bundleTicket) return;
          try {
            if (error) throw error;
            if (stamp !== generation) throw Error("Another input changed during this read. Select the recovery bundle again.");
            var records = backupFiles.readBundle(source.text), decoded = Object.create(null), next = Object.create(null);
            // Validate every file before touching the working save, history or originals.
            roles.forEach(function (role) {
              if (!records[role]) return;
              decoded[role] = options.decode(records[role].text, role);
              next[role] = {record: copyRecord(records[role]), json: saveJSON.stringify(decoded[role])};
            });
            if (!adapter && (decoded.profile || decoded.flags)) throw Error("The seasonal file reader is unavailable.");
            options.cancelReads();
            if (adapter) adapter.replace(decoded, records);
            options.replaceVault(decoded.vault || null, records.vault ? records.vault.name : "", true);
            originals = next; ++generation;
            roles.forEach(function (role) { sourceLoading[role] = false; });
            resetHistory("Recovered originals");
            state.status = "[RECOVERED] Original files loaded from the bundle. A new editing session has started.";
          } catch (problem) { fail(problem); }
          state.bundleLoading = false; sync();
        });
      });
    };

    // Capture all existing ng-model and bulk-operation writes, including child controllers.
    scope.$watch(function () {
      if (!hasVault()) return "";
      try { return saveJSON.stringify(scope.save); }
      catch (error) { return "!invalid:" + error.message; }
    }, function () { flush(); });

    function controls(target) { return target && target.closest && target.closest("[data-history-controls]"); }
    function label(target) {
      var text = target.labels && target.labels[0] ? target.labels[0].textContent : target.getAttribute("aria-label");
      return (text || target.getAttribute("placeholder") || "Vault field").replace(/\s+/g, " ").trim().slice(0, 100);
    }
    function focused(event) {
      if (controls(event.target)) return;
      if (focusTarget !== event.target) { focusTarget = event.target; ++focusSequence; }
    }
    function changed(event) {
      if (controls(event.target) || !hasVault() || event.target.type === "file") return;
      if (focusTarget !== event.target) { focusTarget = event.target; ++focusSequence; }
      pending = {label: "Edit " + label(event.target), mergeKey: "field-" + focusSequence};
    }
    function clicked(event) {
      var button = event.target.closest && event.target.closest("button");
      if (!button || controls(button)) return;
      focusTarget = null;
      pending = {label: button.textContent.replace(/\s+/g, " ").trim().slice(0, 100) || "Vault edit"};
    }
    function shortcut(event) {
      var target = event.target;
      if ((!event.ctrlKey && !event.metaKey) || event.altKey ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable || !hasVault()) return;
      var k = event.key.toLowerCase();
      if (k !== "z" && !(k === "y" && event.ctrlKey)) return;
      event.preventDefault();
      scope.$applyAsync(k === "y" || event.shiftKey ? scope.sessionRedo : scope.sessionUndo);
    }
    var listeners = {focusin: focused, input: changed, change: changed, click: clicked, keydown: shortcut};
    if (typeof document !== "undefined" && document.addEventListener) {
      Object.keys(listeners).forEach(function (name) { document.addEventListener(name, listeners[name], true); });
      scope.$on("$destroy", function () {
        Object.keys(listeners).forEach(function (name) { document.removeEventListener(name, listeners[name], true); });
        ++bundleTicket;
      });
    }
    resetHistory("Session started");
  }
  return {attach: attach};
})();
