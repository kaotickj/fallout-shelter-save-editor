/* Reusable local gear choices. Applying a loadout still uses the batch review. */
app.controller("dwellerLoadoutsController", function ($scope, $element, $timeout, $window) {
  "use strict";

  const batch = $scope.batch;
  const catalog = {outfits: batch.outfits, weapons: batch.weapons};
  const store = dwellerLoadouts.create(() => $window.localStorage, catalog);
  const state = $scope.loadouts = {
    entries: [], name: "", selected: "", entry: null, pendingDelete: null,
    summary: "", storageError: "", error: "", status: ""
  };

  function gearLabel(items, id, omitted) {
    return items.find(item => item.id === id)?.name || (id ? id : omitted);
  }

  function refresh() {
    try {
      state.entries = store.list();
      state.storageError = "";
    } catch (error) {
      state.entries = [];
      state.storageError = error.message;
    }
    state.entry = state.entries.find(entry => entry.name === state.selected) || null;
    if (!state.entry) state.selected = "";
    state.summary = state.entry ? gearLabel(catalog.outfits, state.entry.outfit, "Keep current outfit") + " · " +
      gearLabel(catalog.weapons, state.entry.weapon, "Keep current weapon") : "";
  }

  function focus(selector) {
    $timeout(() => $element[0].querySelector(selector)?.focus(), 0, false);
  }

  state.choose = function () {
    state.pendingDelete = null;
    state.error = "";
    state.status = "";
    refresh();
  };

  state.save = function () {
    if (!batch.supportedVersion || $scope.session.loading) return;
    state.pendingDelete = null;
    state.error = "";
    state.status = "";
    try {
      const entry = store.add(state.name, {outfit: batch.fields.outfit, weapon: batch.fields.weapon});
      state.selected = entry.name;
      state.name = "";
      refresh();
      state.status = "Saved “" + entry.name + "”.";
    } catch (error) {
      state.error = error.message;
    }
  };

  state.nameKey = function (event) {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    if (state.name && !state.storageError && (batch.fields.outfit || batch.fields.weapon)) state.save();
  };

  state.use = function () {
    if (!batch.supportedVersion || $scope.session.loading) return;
    state.choose();
    const entry = state.entry;
    if (!entry || !entry.available) {
      if (!state.storageError) state.error = "Choose a loadout with available equipment.";
      return;
    }
    batch.fields.outfit = entry.outfit;
    batch.fields.weapon = entry.weapon;
    batch.changed();
    state.status = "Loaded “" + entry.name + "” into the gear fields. Preview the batch before applying it.";
  };

  state.requestDelete = function () {
    state.error = "";
    state.status = "";
    state.pendingDelete = state.entry;
    if (state.pendingDelete) focus("#batch-loadout-confirm");
  };

  state.cancelDelete = function () {
    state.pendingDelete = null;
    focus("#batch-loadout-delete");
  };

  state.delete = function () {
    const pending = state.pendingDelete;
    if (!pending) return;
    state.choose();
    if (!state.entry || state.entry.name !== pending.name ||
        state.entry.outfit !== pending.outfit || state.entry.weapon !== pending.weapon) {
      if (!state.storageError) state.error = "The saved loadout changed. Review it before deleting.";
      focus("#batch-loadout-name");
      return;
    }
    try {
      store.remove(pending.name);
      refresh();
      state.status = "Deleted “" + pending.name + "”.";
    } catch (error) {
      state.error = error.message;
    }
    focus(state.entries.length ? "#batch-loadout-select" : "#batch-loadout-name");
  };

  function storageChanged(event) {
    if (event.key === null || event.key.startsWith(dwellerLoadouts.prefix)) $scope.$evalAsync(state.choose);
  }

  $window.addEventListener("storage", storageChanged);
  $scope.$on("$destroy", () => $window.removeEventListener("storage", storageChanged));
  $scope.$on("vault:imported", function () {
    state.name = "";
    state.selected = "";
    state.choose();
  });
  refresh();
});
