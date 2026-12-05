/* Selected Mr. Handy edits. Preview data is separate from the working vault;
 * only the root session transaction may install the prepared result. */
app.controller("handyController", function ($scope) {
  "use strict";
  var prepared = null, previousSelection = null, disposed = false, snapshotProblem = "", lastAppliedSnapshot = null;
  var state = $scope.handy = {
    inspection: null, preview: null,
    floorMove: {open: false, destinations: [], roomId: null, preview: null, issue: ""},
    status: "[READY] Select a Mr. Handy to inspect its saved record."
  };
  Object.defineProperties(state, {
    canPrepare: {enumerable: true, get: function () {
      var index = selectedIndex(), inspection = state.inspection;
      return !!(index >= 0 && inspection && inspection.selected && inspection.eligible &&
        inspection.actor && inspection.actor.index === index && !snapshotProblem && !sessionProblem());
    }},
    canApply: {enumerable: true, get: function () { return !!(prepared && state.preview && state.canPrepare); }},
    canApplyFloorMove: {enumerable: true, get: function () {
      return !!(prepared && state.floorMove.preview && prepared.roomId === state.floorMove.roomId && !sessionProblem());
    }}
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
    if ($scope.session && $scope.session.error) return "Correct or undo the invalid vault edit before preparing a change.";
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
    var hadPreview = !!prepared || !!state.preview || !!state.floorMove.preview;
    prepared = null; state.preview = null; state.floorMove.preview = null;
    if (message && hadPreview) state.status = message;
  }
  function clearAppliedStatus(message) {
    if (lastAppliedSnapshot === null) return;
    lastAppliedSnapshot = null;
    if (/^\[(DELETED|MOVED)\]/.test(state.status)) state.status = message;
  }
  function refreshFloors() {
    var floor = state.floorMove;
    if (!floor.open) return;
    try {
      var result = handyOps.inspectFloorMove($scope.save, selectedIndex());
      floor.destinations = result.destinations;
      var issue = result.report.issues[0];
      floor.issue = issue ? issue.message : floor.destinations.length ? "" : "No other connected floor has space for this Mr. Handy.";
    } catch (error) {
      floor.destinations = [];
      floor.issue = error.message || String(error);
    }
    if (!floor.destinations.some(function (room) { return room.roomId === floor.roomId; })) floor.roomId = null;
  }
  function matchesPreview(plan, exact) {
    return selectedIndex() === plan.index && $scope.other === plan.selected && exact === plan.before && contextKey() === plan.context;
  }
  function refresh(reason) {
    if (disposed) return;
    var selectionChanged = previousSelection !== $scope.other;
    previousSelection = $scope.other;
    if (selectionChanged) {
      state.floorMove.open = false;
      state.floorMove.roomId = null;
    }
    state.inspection = inspect();
    refreshFloors();
    var problem = sessionProblem(), exact = null;
    snapshotProblem = "";
    try { exact = snapshot(); } catch (error) { problem = snapshotProblem = error.message || String(error); }
    if (lastAppliedSnapshot !== null && exact !== lastAppliedSnapshot)
      clearAppliedStatus("[UPDATED] The vault changed. Select an actor to inspect its current state.");
    if (prepared && (problem || !matchesPreview(prepared, exact)))
      invalidate("[STALE] The selected actor or vault changed. Prepare a new preview.");
    if (reason === "selection" && selectionChanged && !prepared) {
      if (!state.inspection.selected) state.status = "[READY] Select a Mr. Handy to inspect its saved record.";
      else if (!state.inspection.eligible) state.status = "[BLOCKED] " + (state.inspection.issues[0] ? state.inspection.issues[0].message : "This actor does not support deletion.");
      else state.status = "[READY] Choose an action for this Mr. Handy.";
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
      state.floorMove.open = false;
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
      if (!matchesPreview(prepared, snapshot()))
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

  state.toggleFloorMove = function () {
    invalidate();
    state.floorMove.open = !state.floorMove.open;
    state.floorMove.roomId = null;
    if (state.floorMove.open) {
      refreshFloors();
      state.status = "[READY] Choose a destination floor for this Mr. Handy.";
    } else state.status = "[READY] Select an action for this Mr. Handy.";
  };
  state.changeFloor = function () {
    invalidate("[STALE] The destination changed. Preview the floor move again.");
  };
  state.prepareFloorMove = function () {
    try {
      lastAppliedSnapshot = null;
      invalidate();
      var problem = sessionProblem(), index = selectedIndex(), floor = state.floorMove;
      if (problem) throw Error(problem);
      if (!floor.open || index < 0 || floor.roomId === null) throw Error("Select a Mr. Handy and a destination floor.");
      var before = snapshot(), actor = $scope.other, context = contextKey();
      var plan = handyOps.prepareFloorMove($scope.save, index, floor.roomId);
      var candidate = {before:before, after:plan.after, index:index, selected:actor, context:context,
        roomId:floor.roomId, label:actorLabel(plan.actor)};
      if (plan.before !== before || !matchesPreview(candidate, snapshot()) || typeof plan.after !== "string" || plan.after === before)
        throw Error("The floor move could not be previewed. Check the current vault and destination.");
      prepared = candidate;
      floor.preview = {label:candidate.label, source:plan.source, destination:plan.destination};
      state.status = "[PREVIEW] Review the current and destination floors.";
      return true;
    } catch (error) { return blocked(error); }
  };
  state.applyFloorMove = function () {
    try {
      var problem = sessionProblem();
      if (problem) throw Error(problem);
      if (!state.canApplyFloorMove || !matchesPreview(prepared, snapshot()))
        throw Error("Preview the current floor move before applying it.");
      var before = prepared.before, after = prepared.after, label = prepared.label;
      var floorLabel = state.floorMove.preview.destination.label;
      $scope.sessionApplyTransaction(before, after, "Move " + label + " to " + floorLabel);
      invalidate(); refresh("applied");
      lastAppliedSnapshot = after;
      state.status = "[MOVED] " + label + " moved to " + floorLabel + ". Save vault to export or Undo to restore the previous floor.";
      focusStatus();
      return true;
    } catch (error) { return blocked(error); }
  };

  $scope.$watch(sourceKey, function () { refresh("save"); });
  $scope.$watch("other", function () { refresh("selection"); });
  $scope.$watch(contextKey, function (value, previous) {
    if (value !== previous) {
      clearAppliedStatus("[UPDATED] The loaded files changed. Select an actor to inspect the current vault.");
      invalidate("[STALE] The loaded file context changed. Prepare a new preview.");
    }
    refresh("context");
  });
  $scope.$watch("session.loading", function (loading) {
    if (loading) invalidate("[STALE] Files are loading. Prepare a new preview after they finish.");
    refresh("loading");
  });
  $scope.$watch("session.error", function () { refresh("error"); });
  $scope.$on("session:input-start", function () {
    clearAppliedStatus("[UPDATED] A new file was selected. Inspect the current vault after it loads.");
    invalidate("[STALE] A new file was selected. Prepare a new preview after it loads.");
    refresh("input");
  });
  $scope.$on("$destroy", function () { disposed = true; invalidate(); });
  refresh("initial");
});
