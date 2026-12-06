/* Batch selection and preview stay separate from the current vault. */
app.controller("dwellerBatchController", function ($scope, $element, $filter, $timeout, $window) {
  "use strict";

  const catalog = dwellerBatchCatalog.choices($scope.overseerCatalog);
  const outfits = catalog.outfits.map(item => ({
    id: item.id, name: item.name,
    label: item.name + (item.genders.length === 2 ? "" : item.genders[0] === 1 ? " (female model)" : " (male model)")
  }));
  const selected = new Set();
  let rows = new Map();
  let prepared = null;
  let locations = new Map();
  const matchesNameAndRarity = $scope.residentMatches;
  $scope.residentLocationOptions = dwellerLocation.groups;
  $scope.residentLocation = resident => locations.get(resident.serializeId);
  $scope.residentMatches = resident => matchesNameAndRarity(resident) &&
    (!$scope.management.locationFilter || $scope.residentLocation(resident)?.status === $scope.management.locationFilter);
  $scope.$watchGroup(["save", "session.revision", "section"], function () {
    if ($scope.section === "dwellers") locations = dwellerLocation.inspect($scope.save);
  });
  const state = $scope.batch = {
    open: false, fields: {}, count: 0, preview: null, status: "", error: "", rosterError: "",
    outfits, weapons: catalog.weapons, supportedVersion: false
  };
  const individual = {
    outfit: Object.entries($scope.dwelleroutfitslist).map(([id, name]) => ({id, name})),
    weapon: Object.entries($scope.dwellerweaponlist).map(([id, name]) => ({id, name}))
  };
  const favoriteStore = gearFavorites.create(() => $window.localStorage, {
    outfit: [...individual.outfit, ...outfits],
    weapon: [...individual.weapon, ...catalog.weapons]
  });
  const gear = $scope.gear = {query: "", only: false, error: "", storageError: "", views: {}};
  let favorites = {outfit: new Set(), weapon: new Set()};

  function refreshGear() {
    const choose = (items, kind, id) => gearFavorites.choices(items, favorites[kind], gear.query || "", gear.only, id);
    gear.views = {
      batchOutfits: choose(outfits, "outfit", state.fields.outfit),
      batchWeapons: choose(catalog.weapons, "weapon", state.fields.weapon),
      individualOutfits: choose(individual.outfit, "outfit", $scope.management.outfitId),
      individualWeapons: choose(individual.weapon, "weapon", $scope.management.weaponId)
    };
  }

  function readFavorites() {
    try {
      favorites = favoriteStore.list();
      gear.storageError = "";
    } catch (error) {
      gear.storageError = error.message;
    }
    refreshGear();
  }

  gear.known = favoriteStore.known;
  gear.has = (kind, id) => favorites[kind].has(id);
  gear.toggle = (kind, id) => {
    gear.error = "";
    try {
      favoriteStore.toggle(kind, id);
      readFavorites();
    } catch (error) {
      gear.error = error.message;
    }
  };

  function storageChanged(event) {
    if (event.key === null || event.key.startsWith(gearFavorites.prefix)) $scope.$evalAsync(readFavorites);
  }

  $window.addEventListener("storage", storageChanged);
  $scope.$on("$destroy", () => $window.removeEventListener("storage", storageChanged));
  $scope.$watchGroup(["gear.query", "gear.only", "batch.fields.outfit", "batch.fields.weapon",
    "management.outfitId", "management.weaponId"], refreshGear);
  readFavorites();

  function discard(message) {
    if (prepared && message) state.status = message;
    prepared = null;
    state.preview = null;
  }

  function refreshRoster() {
    rows = new Map();
    state.rosterError = "";
    state.supportedVersion = dwellerBatch.supportedVersion($scope.save);
    if (state.open && $scope.fileName) {
      try {
        const roster = $scope.save.dwellers.dwellers;
        const available = new Set();
        for (const entry of dwellerBatch.eligibility($scope.save)) {
          rows.set(roster[entry.index], entry);
          if (!entry.reason) available.add(entry.id);
        }
        for (const id of selected) if (!available.has(id)) selected.delete(id);
      } catch (error) {
        selected.clear();
        state.rosterError = error.message;
      }
    }
    state.count = selected.size;
  }

  function reset() {
    discard();
    selected.clear();
    state.fields = {};
    state.status = "";
    state.error = "";
    refreshRoster();
  }

  function focus(selector) {
    $timeout(function () {
      const element = $element[0].querySelector(selector);
      if (element && element.getClientRects().length) element.focus();
    }, 0, false);
  }

  function ensureReady() {
    if (!state.open || !$scope.fileName) throw Error("Open a vault and select dwellers.");
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
  }

  function selectionKey() { return Array.from(selected).sort((a, b) => a - b).join(","); }

  state.toggle = function () {
    state.open = !state.open;
    reset();
  };

  state.isSelected = row => selected.has(rows.get(row)?.id);
  state.selectable = row => rows.has(row) && !rows.get(row).reason;
  state.reason = row => rows.get(row)?.reason;

  state.changed = function () {
    discard("Selection or fields changed. Preview the batch again.");
    state.error = "";
  };

  state.select = function (row) {
    if (!state.selectable(row)) return;
    const {id} = rows.get(row);
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    state.count = selected.size;
    state.changed();
  };

  state.selectVisible = function () {
    const visible = $filter("filter")($scope.save.dwellers.dwellers, $scope.residentMatches);
    for (const row of visible) if (state.selectable(row)) selected.add(rows.get(row).id);
    state.count = selected.size;
    state.changed();
  };

  state.clear = function () {
    selected.clear();
    state.count = 0;
    state.changed();
  };

  state.review = function () {
    discard();
    state.status = "";
    state.error = "";
    try {
      ensureReady();
      const result = dwellerBatch.prepare($scope.save, Array.from(selected), state.fields, catalog);
      prepared = {
        before: result.before, after: result.after, selection: selectionKey(),
        fields: JSON.stringify(state.fields), count: result.rows.filter(row => row.changes.length).length
      };
      state.preview = result.rows;
      focus("#batch-preview-heading");
    } catch (error) {
      state.error = error.message;
    }
  };

  state.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.selection !== selectionKey() || prepared.fields !== JSON.stringify(state.fields))
        throw Error("Preview the current batch before applying it.");
      const count = prepared.count;
      $scope.sessionApplyTransaction(prepared.before, prepared.after, "Batch edit dwellers (" + count + ")");
      discard();
      state.status = "Updated " + count + (count === 1 ? " dweller." : " dwellers.") + " Undo restores the batch.";
      focus("#batch-status");
    } catch (error) {
      discard();
      state.status = "";
      state.error = error.message;
    }
  };

  $scope.$watch("save", function () {
    refreshRoster();
    discard("The vault changed. Preview the batch again.");
  });
  $scope.$watch("section", function (section) {
    if (section === "dwellers" && state.open) refreshRoster();
  });
  $scope.$watch(function () {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (value) {
    if (prepared && value !== prepared.before) discard("The vault changed. Preview the batch again.");
  });
  $scope.$on("session:input-start", function () {
    discard("A file is loading. Preview the batch after it loads.");
  });
  $scope.$on("vault:imported", reset);
});
