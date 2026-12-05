app.controller("dwellerCarryController", function ($scope, $element, $timeout) {
  "use strict";

  const selected = new Set();
  let prepared = null;
  let applied = null;
  const state = $scope.carry = {
    report: null, unavailable: "", type: "", itemId: "", quantity: 1, selectionCount: 0,
    preview: null, error: "", status: ""
  };

  function clearPreview(message) {
    if (prepared && message) state.status = message;
    prepared = null;
    state.preview = null;
  }

  function resetDraft() {
    selected.clear();
    state.selectionCount = 0;
    state.type = "";
    state.itemId = "";
    state.quantity = 1;
    state.error = "";
    clearPreview();
  }

  function focus(selector) {
    $timeout(function () {
      const target = $element[0].querySelector(selector);
      if (target && target.getClientRects().length) target.focus();
    }, 0, false);
  }

  function currentDwellerId() {
    return $scope.team?.dweller?.serializeId;
  }

  function refresh() {
    state.report = null;
    state.unavailable = "";
    if (!$scope.fileName || currentDwellerId() == null || $scope.section !== "wastelandD") return;
    try {
      state.report = dwellerCarry.inspect($scope.save, currentDwellerId());
    } catch (error) {
      state.unavailable = error.message;
    }
  }

  function ensureReady() {
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
    if (!state.report) throw Error("Select a supported explorer.");
  }

  state.choices = () => $scope.overseerCatalog ? dwellerCarry.choices($scope.overseerCatalog, state.type) : [];

  state.hasSelection = index => selected.has(index);
  state.changed = function () {
    state.status = "";
    state.error = "";
    clearPreview("The selection changed. Preview the inventory again.");
  };
  state.toggle = function (index) {
    if (selected.has(index)) selected.delete(index);
    else selected.add(index);
    state.selectionCount = selected.size;
    state.changed();
  };
  state.changeType = function () {
    state.itemId = "";
    state.changed();
  };

  state.review = function () {
    state.changed();
    try {
      ensureReady();
      const id = currentDwellerId();
      const add = state.type ? {type:state.type, id:state.itemId, quantity:state.quantity} : null;
      const candidate = dwellerCarry.prepare($scope.save, id, {add, remove:[...selected]}, $scope.overseerCatalog);
      const {before, after, ...preview} = candidate;
      prepared = {before, after, id};
      state.preview = preview;
      focus("#carry-preview-heading");
    } catch (error) {
      state.error = error.message;
    }
  };

  state.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.id !== currentDwellerId()) throw Error("Preview the current explorer inventory first.");
      const {before, after, id} = prepared;
      $scope.sessionApplyTransaction(before, after, "Edit carried inventory");
      applied = {save:$scope.save, id};
      const explorer = $scope.wastelandTeams.find(team => team.dweller.serializeId === id);
      if (explorer) $scope.editTeam(explorer);
      resetDraft();
      refresh();
      state.status = "Carried inventory updated. Save vault to export.";
      focus("#carry-status");
    } catch (error) {
      clearPreview();
      state.status = "";
      state.error = error.message;
    }
  };

  $scope.$watchGroup(["save", "team.dweller.serializeId", "section", "fileName"], function () {
    if (!applied || applied.save !== $scope.save || applied.id !== currentDwellerId() || $scope.section !== "wastelandD") {
      resetDraft();
      state.status = "";
      applied = null;
    }
    refresh();
  });
  $scope.$watch(function () {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (value) {
    if (prepared && value !== prepared.before) {
      resetDraft();
      refresh();
      state.status = "The vault changed. Preview the inventory again.";
    }
  });
  $scope.$on("session:input-start", function () { clearPreview("A file is loading. Preview the inventory after it loads."); });
  $scope.$on("vault:imported", function () {
    resetDraft();
    applied = null;
    state.status = "";
    refresh();
  });
});
