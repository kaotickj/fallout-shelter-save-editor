app.controller("inventoryBatchController", function ($scope, $filter) {
  "use strict";

  const selected = new Set();
  const filter = $filter("filter");
  let prepared = null;
  const state = $scope.storedItems = {rows:[], count:0, preview:null, error:"", status:""};

  function clearPreview() {
    prepared = null;
    state.preview = null;
  }

  function selectionChanged() {
    state.count = selected.size;
    state.error = "";
    state.status = "";
    clearPreview();
  }

  function clearSelection() {
    selected.clear();
    selectionChanged();
  }

  function requireReady() {
    if ($scope.session.loading || $scope.session.error) throw Error("Finish loading or resolve the current edit first.");
  }

  state.selected = index => selected.has(index);
  state.shown = search => search ? filter(state.rows, {item:{$:search}}) : state.rows;
  state.toggle = function (row) {
    if (!row.selectable || $scope.session.loading) return;
    if (selected.has(row.index)) selected.delete(row.index);
    else selected.add(row.index);
    selectionChanged();
  };
  state.selectShown = function (search) {
    for (const row of state.shown(search)) if (row.selectable) selected.add(row.index);
    selectionChanged();
  };
  state.clearSelection = clearSelection;
  state.exportCsv = function (search) {
    state.error = "";
    try {
      requireReady();
      const indices = state.shown(search).map(row => row.index);
      const csv = overseerOps.inventoryCsv($scope.save, $scope.overseerCatalog, indices);
      saveAs(new Blob([csv], {type:"text/csv;charset=utf-8"}), "vault-inventory.csv");
    } catch (error) {
      state.error = error.message;
    }
  };

  state.review = function () {
    clearPreview();
    state.error = "";
    state.status = "";
    try {
      requireReady();
      prepared = inventoryBatch.prepare($scope.save, [...selected]);
      state.preview = {count:prepared.count, groups:prepared.groups.slice(0, 20), extra:Math.max(0, prepared.groups.length - 20)};
    } catch (error) {
      state.error = error.message;
    }
  };

  state.apply = function () {
    try {
      requireReady();
      if (!prepared) throw Error("Preview the selected inventory removal first.");
      $scope.sessionApplyTransaction(prepared.before, prepared.after, "Remove selected inventory items");
      const count = prepared.count;
      clearSelection();
      // The inventory watcher clears selections tied to the previous array.
      $scope.$evalAsync(() => { state.status = "Removed " + count + " stored " + (count === 1 ? "item." : "items."); });
    } catch (error) {
      clearPreview();
      state.error = error.message;
    }
  };

  $scope.$watchCollection("save.vault.inventory.items", function (items) {
    state.rows = Array.isArray(items) ? items.map((item, index) => ({item, index, selectable:inventoryBatch.selectable(item)})) : [];
    selected.clear();
    state.count = 0;
    clearPreview();
  });
  $scope.$watch(function () {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (current) {
    if (prepared && current !== prepared.before) {
      clearPreview();
      state.status = "The vault changed. Preview the selection again.";
    }
  });
  $scope.$on("session:input-start", clearSelection);
  $scope.$on("vault:imported", clearSelection);
});
