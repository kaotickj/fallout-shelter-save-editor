app.controller("vaultRoomMoveController", function ($scope, $element, $timeout) {
  "use strict";

  let prepared = null;
  let appliedSave = null;
  const actionLabels = {
    move: {verb:"Move", name:"move"},
    build: {verb:"Build", name:"build"},
    upgrade: {verb:"Upgrade", name:"upgrade"},
    merge: {verb:"Merge", name:"merge"},
    remove: {verb:"Remove", name:"removal"}
  };
  const state = $scope.roomMove = {
    report: null, action: "move", roomId: null, selected: null, otherId: null,
    mergeRooms: [], type: null, buildRoom: null, floor: null, column: null, size: 1, level: 1,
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
    const targets = state.report?.roomEdits?.[state.roomId]?.mergeTargets ?? [];
    state.mergeRooms = state.report?.rooms.filter(room => targets.includes(room.id)) ?? [];
    if (!targets.includes(state.otherId)) state.otherId = null;
    if (state.action !== "build" && (resetCoordinates || !state.selected)) {
      state.floor = state.selected ? state.selected.row + 1 : null;
      state.column = state.selected ? state.selected.col + 1 : null;
    }
  }

  function selectBuildRoom() {
    state.buildRoom = state.report?.buildOptions?.find(room => room.type === state.type) || null;
    if (!state.buildRoom) state.type = null;
  }

  function refresh() {
    const previous = state.selected;
    const wasUnavailable = state.report === null;
    const wasSeasonal = state.report?.seasonal;
    try {
      state.report = vaultRoomMove.inspect($scope.save);
      if (wasUnavailable) state.error = "";
      if (state.report.seasonal && (!wasSeasonal || state.action === "merge")) {
        state.action = "build";
        state.changeAction();
      }
      for (const room of state.report.rooms) {
        room.description = room.label + " · " + state.position(room) + " · level " + room.level + " / size " + room.size;
      }
    } catch (error) {
      state.report = null;
      state.error = error.message;
    }
    select(state.roomId, false);
    selectBuildRoom();
    if (state.selected && (!previous || state.selected.row !== previous.row || state.selected.col !== previous.col))
      select(state.roomId, true);
  }

  state.actionName = () => actionLabels[state.action].name;
  state.canPreview = function () {
    const permissions = state.report?.roomEdits?.[state.roomId];
    if (state.action === "build") return !!state.buildRoom;
    if (state.action === "upgrade") return !!permissions?.canUpgrade;
    if (state.action === "merge") return !!permissions?.canMerge && state.otherId !== null;
    if (state.action === "remove") return !!permissions?.canRemove;
    return !!state.selected?.movable;
  };
  state.eligibilityMessage = function () {
    if (state.action === "move") return state.selected?.reason;
    const permissions = state.report?.roomEdits?.[state.roomId];
    if (state.action === "upgrade") return permissions?.upgradeReason;
    if (state.action === "merge" && permissions && !state.mergeRooms.length)
      return permissions.mergeReason || permissions.editReason || "Select a room with an eligible adjacent merge partner.";
    if (state.action === "remove") return permissions?.editReason || permissions?.removeReason;
  };

  function ensureReady() {
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
    if (!state.canPreview()) throw Error("Choose a room and the required placement options first.");
  }

  state.changed = function () {
    state.error = "";
    state.status = "";
    clearPreview("The room edit changed. Preview it again.");
  };

  state.changeAction = function () {
    state.changed();
    state.otherId = null;
    if (state.action === "build") {
      state.floor = null;
      state.column = null;
    } else select(state.roomId, true);
  };

  state.changeBuildType = function () {
    state.changed();
    selectBuildRoom();
    state.size = state.buildRoom?.minSize ?? 1;
    state.level = 1;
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

  function draftKey() {
    return JSON.stringify([state.action, state.roomId, state.otherId, state.type,
      state.floor, state.column, state.size, state.level]);
  }

  function makePlan() {
    const {save} = $scope;
    const row = state.floor - 1;
    const col = state.column - 1;
    if (state.action === "build") {
      return vaultRoomMove.prepareBuild(save, {type:state.type, row, col, size:state.size, level:state.level});
    }
    if (state.action === "upgrade") return vaultRoomMove.prepareUpgrade(save, state.roomId);
    if (state.action === "merge") return vaultRoomMove.prepareMerge(save, state.roomId, state.otherId);
    if (state.action === "remove") return vaultRoomMove.prepareRemove(save, state.roomId);
    return vaultRoomMove.prepare(save, state.roomId, row, col);
  }

  function previewText({source, destination, other, depositsUsed}) {
    const describe = room => state.position(room) + " · level " + room.level + " / size " + room.size;
    if (state.action === "build") {
      const deposits = depositsUsed ? " · uses " + depositsUsed + " Ultracite " + (depositsUsed === 1 ? "deposit" : "deposits") : "";
      return describe(destination) + deposits;
    }
    if (state.action === "upgrade") return state.position(source) + " · level " + source.level + " → " + destination.level;
    if (state.action === "remove") return describe(source);
    if (state.action === "merge") return state.position(source) + " and " + state.position(other) +
      " → " + describe(destination) + " · retains room #" + destination.id;
    return state.position(source) + " → " + state.position(destination);
  }

  function capacityText(capacity) {
    if (!capacity) return "";
    const {before, after, used, unit} = capacity;
    const change = before === after ? String(after) : before + " → " + after;
    return "Capacity " + change + " " + unit + " · " + used + " used";
  }

  state.review = function () {
    clearPreview();
    state.error = "";
    state.status = "";
    try {
      ensureReady();
      const result = makePlan();
      const title = actionLabels[state.action].verb + " " + (result.source || result.destination).label;
      prepared = {before:result.before, after:result.after, draft:draftKey(), title, destinationId:result.destination?.id};
      state.preview = {title, detail:previewText(result), footprint:result.destination || result.source,
        capacity:capacityText(result.capacity)};
    } catch (error) {
      state.error = error.message;
    }
  };

  state.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.draft !== draftKey()) throw Error("Preview the current room edit before applying it.");
      $scope.sessionApplyTransaction(prepared.before, prepared.after, prepared.title);
      appliedSave = $scope.save;
      state.roomId = prepared.destinationId ?? null;
      clearPreview();
      state.error = "";
      state.status = "Room " + state.actionName() + " applied. Save vault to export or Undo to restore the previous layout.";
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
    if (prepared && current !== prepared.before) clearPreview("The vault changed. Preview the room edit again.");
  });
  $scope.$on("session:input-start", function () {
    clearPreview("A file is loading. Preview the room edit again after it loads.");
  });
  $scope.$on("vault:imported", function () {
    clearPreview();
    appliedSave = null;
    state.error = "";
    state.status = "";
    state.report = null;
    state.action = "move";
    select(null, true);
  });
});
