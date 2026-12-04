/* Selected Mr. Handy removal. Preview data is separate from the working vault;
 * only the root session transaction may install the prepared result. */
app.controller("handyController", function ($scope) {
  "use strict";
  var prepared = null, previousSelection = null, disposed = false, snapshotProblem = "", lastAppliedSnapshot = null;
  var state = $scope.handy = {
    inspection: null, preview: null,
    status: "[READY] Select a Mr. Handy to inspect its saved record."
  };
  Object.defineProperties(state, {
    canPrepare: {enumerable: true, get: function () {
      var index = selectedIndex(), inspection = state.inspection;
      return !!(index >= 0 && inspection && inspection.selected && inspection.eligible &&
        inspection.actor && inspection.actor.index === index && !snapshotProblem && !sessionProblem());
    }},
    canApply: {enumerable: true, get: function () { return !!(prepared && state.preview && state.canPrepare); }}
  });

  function selectedIndex() {
    var actors = $scope.save && $scope.save.dwellers && $scope.save.dwellers.actors;
    return Array.isArray(actors) ? actors.indexOf($scope.other) : -1;
  }
  function snapshot() {
    if (typeof saveJSON === "undefined") throw Error("The exact save reader is unavailable.");
    return saveJSON.stringify($scope.save);
  }
  function sourceKey() {
    try { return snapshot(); }
    catch (error) { return "!invalid:" + (error.message || String(error)); }
  }
  function contextKey() {
    var files = $scope.session && $scope.session.files;
    return JSON.stringify(Array.isArray(files) ? files.map(function (file) { return [file.role, file.name]; }) : []);
  }
  function sessionProblem() {
    if (disposed) return "This actor inspector is no longer active.";
    if ($scope.session && $scope.session.loading) return "Wait for the selected files to finish loading.";
    if ($scope.session && $scope.session.error) return "Correct or undo the invalid vault edit before preparing deletion.";
    if (typeof $scope.sessionApplyTransaction !== "function") return "Undoable vault transactions are unavailable.";
    return "";
  }
  function emptyInspection(message) {
    return {selected: false, eligible: false, actor: null, state: "", room: null,
      issues: message ? [{code: "unavailable", message: message, path: ""}] : [], references: []};
  }
  function inspect() {
    var index = selectedIndex();
    if (index < 0) return emptyInspection();
    if (typeof handyOps === "undefined" || typeof handyOps.inspect !== "function")
      return emptyInspection("Mr. Handy deletion tools are unavailable.");
    try { return handyOps.inspect($scope.save, index); }
    catch (error) { return emptyInspection(error.message || String(error)); }
  }
  function invalidate(message) {
    var hadPreview = !!prepared || !!state.preview;
    prepared = null; state.preview = null;
    if (message && hadPreview) state.status = message;
  }
  function clearAppliedStatus(message) {
    if (lastAppliedSnapshot === null) return;
    lastAppliedSnapshot = null;
    if (state.status.indexOf("[DELETED]") === 0) state.status = message;
  }
  function refresh(reason) {
    if (disposed) return;
    var selectionChanged = previousSelection !== $scope.other;
    previousSelection = $scope.other;
    state.inspection = inspect();
    var problem = sessionProblem(), exact = null;
    snapshotProblem = "";
    try { exact = snapshot(); } catch (error) { problem = snapshotProblem = error.message || String(error); }
    if (lastAppliedSnapshot !== null && exact !== lastAppliedSnapshot)
      clearAppliedStatus("[UPDATED] The vault changed. Select an actor to inspect its current state.");
    if (prepared && (problem || selectedIndex() !== prepared.index || $scope.other !== prepared.selected || exact !== prepared.before || contextKey() !== prepared.context))
      invalidate("[STALE] The selected actor or vault changed. Prepare a new deletion preview.");
    if (reason === "selection" && selectionChanged && !prepared) {
      if (!state.inspection.selected) state.status = "[READY] Select a Mr. Handy to inspect its saved record.";
      else if (!state.inspection.eligible) state.status = "[BLOCKED] " + (state.inspection.issues[0] ? state.inspection.issues[0].message : "This actor does not support deletion.");
      else state.status = "[READY] Review this Mr. Handy's deletion before applying it.";
    }
  }
  function blocked(error) {
    lastAppliedSnapshot = null;
    invalidate(); refresh();
    state.status = "[BLOCKED] " + (error.message || String(error));
    return false;
  }
  function actorLabel(actor) {
    var name = actor && typeof actor.name === "string" && actor.name ? actor.name : "Mr. Handy";
    return name + " (ID " + actor.id + ")";
  }
  function focusStatus() {
    if (typeof document === "undefined" || typeof document.getElementById !== "function") return;
    var status = document.getElementById("handy-status");
    if (status && typeof status.focus === "function") {
      // A presentation failure must not report an already applied transaction
      // as a failed deletion.
      try { status.focus(); } catch (error) {}
    }
  }
  function previewView(plan) {
    // Copy only presentation fields. No input or form receives a writable copy
    // of the actor record, and no UI object controls the transaction payload.
    var actor = plan.actor, room = plan.room;
    return {
      actor: {index: actor.index, id: actor.id, name: actor.name, variant: actor.variant, health: actor.health},
      state: plan.state,
      room: room ? {index: room.index, id: room.id, row: room.row} : null,
      changes: plan.changes.map(function (change) { return {kind: change.kind, path: change.path, description: change.description}; }),
      counts: {actors: plan.counts.actors, roomReferences: plan.counts.roomReferences}
    };
  }

  state.prepare = function () {
    try {
      lastAppliedSnapshot = null;
      invalidate(); refresh();
      var problem = sessionProblem(), index = selectedIndex();
      if (problem) throw Error(problem);
      if (index < 0) throw Error("Select an actor from the current vault first.");
      if (!state.inspection || !state.inspection.eligible)
        throw Error(state.inspection && state.inspection.issues[0] ? state.inspection.issues[0].message : "This actor does not support deletion.");
      if (typeof handyOps === "undefined" || typeof handyOps.prepareDelete !== "function") throw Error("Mr. Handy deletion tools are unavailable.");
      var before = snapshot(), actor = $scope.other, context = contextKey();
      var plan = handyOps.prepareDelete($scope.save, index);
      if (!plan || plan.before !== before || snapshot() !== before || selectedIndex() !== index || $scope.other !== actor || contextKey() !== context)
        throw Error("The vault changed while the preview was prepared. Prepare a new preview.");
      if (typeof plan.after !== "string" || plan.after === before) throw Error("The deletion plan contains no supported change.");
      var view = previewView(plan);
      prepared = {before: before, after: plan.after, index: index, selected: actor, context: context, label: actorLabel(plan.actor)};
      state.preview = view;
      state.status = "[PREVIEW] " + prepared.label + ". Review the listed removals; the vault has not been changed.";
      return true;
    } catch (error) { return blocked(error); }
  };
  state.apply = function () {
    try {
      var problem = sessionProblem();
      if (problem) throw Error(problem);
      if (!prepared || !state.preview) throw Error("Prepare a deletion preview first.");
      // Recheck synchronously: Angular may not yet have observed a change to
      // the selection, exact-number metadata or another saved reference.
      if (selectedIndex() !== prepared.index || $scope.other !== prepared.selected || snapshot() !== prepared.before || contextKey() !== prepared.context)
        throw Error("The selected actor or vault changed. Prepare a new deletion preview.");
      var label = prepared.label, before = prepared.before, after = prepared.after;
      $scope.sessionApplyTransaction(before, after, "Delete " + label);
      invalidate(); refresh("applied");
      lastAppliedSnapshot = after;
      state.status = "[DELETED] " + label + " removed from the working vault. Undo restores this deletion.";
      focusStatus();
      return true;
    } catch (error) { return blocked(error); }
  };
  state.cancel = function () {
    lastAppliedSnapshot = null;
    invalidate(); refresh();
    state.status = "[CANCELLED] Deletion preview discarded.";
  };

  $scope.$watch(sourceKey, function () { refresh("save"); });
  $scope.$watch("other", function () { refresh("selection"); });
  $scope.$watch(contextKey, function (value, previous) {
    if (value !== previous) {
      clearAppliedStatus("[UPDATED] The loaded files changed. Select an actor to inspect the current vault.");
      invalidate("[STALE] The loaded file context changed. Prepare a new deletion preview.");
    }
    refresh("context");
  });
  $scope.$watch("session.loading", function (loading) {
    if (loading) invalidate("[STALE] Files are loading. Prepare a new deletion preview after they finish.");
    refresh("loading");
  });
  $scope.$watch("session.error", function () { refresh("error"); });
  $scope.$on("session:input-start", function () {
    clearAppliedStatus("[UPDATED] A new file was selected. Inspect the current vault after it loads.");
    invalidate("[STALE] A new file was selected. Prepare a new deletion preview after it loads.");
    refresh("input");
  });
  $scope.$on("$destroy", function () { disposed = true; invalidate(); });
  refresh("initial");
});
