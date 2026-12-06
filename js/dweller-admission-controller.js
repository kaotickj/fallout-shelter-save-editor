app.controller("dwellerAdmissionController", function ($scope, $element, $timeout) {
  "use strict";

  const specialOrder = ["Strength", "Perception", "Endurance", "Intelligence", "Agility"];
  const selected = new Set();
  let prepared = null;
  let appliedSave = null;
  const state = $scope.admission = {
    open: false, moving: false, staffing: false, mode: "room", roomId: null, count: 0, nameQuery: "",
    report: null, preview: null, unavailable: "", error: "", status: ""
  };

  function clearPreview(message) {
    if (prepared && message) state.status = message;
    prepared = null;
    state.preview = null;
  }

  function location(room) {
    return room.name + " (row " + (room.row + 1) + ", column " + (room.col + 1) + ")";
  }

  function refresh() {
    state.report = null;
    state.unavailable = "";
    if (state.open && $scope.fileName) {
      try {
        const inspect = state.staffing ? dwellerAdmission.inspectStaffing :
          state.moving ? dwellerAdmission.inspectMoves : dwellerAdmission.inspect;
        const report = inspect($scope.save);
        const rooms = new Map(report.rooms.map(room => [room.id, room]));
        for (const room of report.rooms) {
          room.label = location(room) + " · " + room.stat + " · " + room.remaining + " open";
        }
        if (state.moving) {
          for (const person of report.people) person.sourceLabel = location(rooms.get(person.roomId));
        }
        const roomStats = new Set(report.rooms.map(room => room.stat));
        report.stats = specialOrder.filter(stat => roomStats.has(stat));
        if (state.staffing) report.eligibleCount = report.people.filter(person => !person.waiting || report.remaining).length;
        state.report = report;
      } catch (error) {
        state.unavailable = error.message;
      }
    }
    const eligible = new Set(state.report?.people.map(person => person.id));
    for (const id of selected) if (!eligible.has(id)) selected.delete(id);
    if (!state.report?.rooms.some(room => room.id === state.roomId)) state.roomId = null;
    state.count = selected.size;
  }

  function reset() {
    clearPreview();
    selected.clear();
    appliedSave = null;
    state.roomId = null;
    state.nameQuery = "";
    state.status = "";
    state.error = "";
    refresh();
  }

  function focus(selector) {
    $timeout(function () {
      const target = $element[0].querySelector(selector);
      if (target && target.getClientRects().length) target.focus();
    }, 0, false);
  }

  function ensureReady() {
    if (!state.open || !$scope.fileName) throw Error("Open a vault and select dwellers.");
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
  }

  state.toggle = function (kind = "admit") {
    const moving = kind === "move";
    const staffing = kind === "staff";
    const toolChanged = state.moving !== moving || state.staffing !== staffing;
    state.open = !state.open || toolChanged;
    if (toolChanged) state.mode = "room";
    state.moving = moving;
    state.staffing = staffing;
    reset();
  };

  state.changed = function () {
    state.error = "";
    state.status = "";
    clearPreview("The selection or destination changed. Preview the assignments again.");
  };

  state.isSelected = id => selected.has(id);
  state.select = function (id) {
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    state.count = selected.size;
    state.changed();
  };

  state.review = function () {
    clearPreview();
    state.error = "";
    state.status = "";
    try {
      ensureReady();
      const ids = Array.from(selected);
      if (state.staffing) prepared = dwellerAdmission.prepareStaffing($scope.save, state.roomId);
      else if (state.moving) prepared = dwellerAdmission.prepareMove($scope.save, ids, state.roomId);
      else prepared = dwellerAdmission.prepare($scope.save, ids, {mode: state.mode, roomId: state.roomId});
      const rooms = new Map(state.report.rooms.map(room => [room.id, room]));
      state.preview = prepared.assignments.map(assignment => ({
        ...assignment, roomLabel: location(rooms.get(assignment.roomId)),
        sourceLabel: state.moving ? location(rooms.get(assignment.fromRoomId)) : ""
      }));
      state.admitted = prepared.admitted;
      focus("#admission-preview-heading");
    } catch (error) {
      clearPreview();
      state.error = error.message;
    }
  };

  state.apply = function () {
    try {
      ensureReady();
      if (!prepared) throw Error("Preview the room assignments before applying them.");
      const count = prepared.assignments.length;
      const label = state.staffing ? "Auto-staff rooms" : state.moving ? "Move dwellers between rooms" : "Admit dwellers to rooms";
      $scope.sessionApplyTransaction(prepared.before, prepared.after, label + " (" + count + ")");
      appliedSave = $scope.save;
      selected.clear();
      state.count = 0;
      clearPreview();
      state.error = "";
      const summary = (state.moving ? "Moved " : "Assigned ") + count + (count === 1 ? " dweller." : " dwellers.");
      const undo = state.moving ? " Undo restores the previous room assignments." :
        " Undo restores the entrance queue and room assignments.";
      state.status = summary + " Save vault to export." + undo;
      focus("#admission-status");
    } catch (error) {
      clearPreview();
      state.status = "";
      state.error = error.message;
    }
  };

  $scope.$watchGroup(["save", "save.dwellerSpawner.dwellersWaiting", "session.index"], function () {
    if (appliedSave && appliedSave !== $scope.save) {
      appliedSave = null;
      state.status = "";
    }
    refresh();
  });
  $scope.$watch("section", function (section) {
    if (section === "vault" && state.open) refresh();
  });
  $scope.$watch(function () {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (value) {
    if (prepared && value !== prepared.before) clearPreview("The vault changed. Preview the assignments again.");
  });
  $scope.$on("session:input-start", function () {
    clearPreview("A file is loading. Preview the assignments after it loads.");
  });
  $scope.$on("vault:imported", reset);
});
