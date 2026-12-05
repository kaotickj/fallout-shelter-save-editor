app.controller("vaultRoomMoveController", function ($scope, $element, $timeout) {
  "use strict";

  let prepared = null;
  let appliedSave = null;
  const state = $scope.roomMove = {
    report: null, roomId: null, selected: null, floor: null, column: null,
    preview: null, error: "", status: ""
  };

  state.position = room => "Floor " + (room.row + 1) + ", column " + (room.col + 1);
  state.gridStyle = (item, width) => ({
    "grid-row": String(item.row + 1),
    "grid-column": (item.col + 1) + " / span " + width
  });

  function clearPreview(message) {
    if (prepared && message) state.status = message;
    prepared = null;
    state.preview = null;
  }

  function select(id, resetCoordinates) {
    state.selected = state.report?.rooms.find(room => room.id === id) || null;
    state.roomId = state.selected?.id ?? null;
    if (resetCoordinates || !state.selected) {
      state.floor = state.selected ? state.selected.row + 1 : null;
      state.column = state.selected ? state.selected.col + 1 : null;
    }
  }

  function refresh() {
    const previous = state.selected;
    const wasUnavailable = state.report === null;
    try {
      state.report = vaultRoomMove.inspect($scope.save);
      if (wasUnavailable) state.error = "";
      for (const room of state.report.rooms) {
        room.description = room.label + " · " + state.position(room) + " · level " + room.level + " / size " + room.size;
      }
    } catch (error) {
      state.report = null;
      state.error = error.message;
    }
    select(state.roomId, false);
    if (state.selected && (!previous || state.selected.row !== previous.row || state.selected.col !== previous.col))
      select(state.roomId, true);
  }

  function ensureReady() {
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
    if (!state.selected?.movable) throw Error("Select a room that can be moved.");
  }

  state.changed = function () {
    state.error = "";
    state.status = "";
    clearPreview("The selection or destination changed. Preview the move again.");
  };

  state.select = function (id, reveal) {
    state.changed();
    select(id, true);
    if (reveal && state.selected) {
      $timeout(function () {
        const room = $element[0].querySelector('[data-existing-room="' + state.selected?.id + '"]');
        if (room && room.getClientRects().length) room.scrollIntoView({block:"nearest", inline:"nearest"});
      }, 0, false);
    }
  };

  state.review = function () {
    clearPreview();
    state.error = "";
    state.status = "";
    try {
      ensureReady();
      const result = vaultRoomMove.prepare($scope.save, state.roomId, state.floor - 1, state.column - 1);
      prepared = {before:result.before, after:result.after, id:state.roomId, floor:state.floor, column:state.column};
      state.preview = {source:result.source, destination:result.destination};
    } catch (error) {
      state.error = error.message;
    }
  };

  state.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.id !== state.roomId || prepared.floor !== state.floor || prepared.column !== state.column)
        throw Error("Preview the current room move before applying it.");
      $scope.sessionApplyTransaction(prepared.before, prepared.after, "Move " + state.preview.source.label);
      appliedSave = $scope.save;
      clearPreview();
      state.error = "";
      state.status = "Room move applied. Save vault to export or Undo to restore the previous location.";
    } catch (error) {
      clearPreview();
      state.status = "";
      state.error = error.message;
    }
  };

  $scope.$watchGroup(["save", "session.index", "section"], function () {
    if (appliedSave && appliedSave !== $scope.save) {
      appliedSave = null;
      state.status = "";
    }
    if ($scope.section === "planner") refresh();
  });
  $scope.$watch(function () {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (current) {
    if (prepared && current !== prepared.before) clearPreview("The vault changed. Preview the move again.");
  });
  $scope.$on("session:input-start", function () {
    clearPreview("A file is loading. Preview the move again after it loads.");
  });
  $scope.$on("vault:imported", function () {
    clearPreview();
    appliedSave = null;
    state.error = "";
    state.status = "";
    select(null, true);
  });
});
