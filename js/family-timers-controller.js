app.controller("familyTimersController", function ($scope, $element, $timeout) {
  "use strict";

  const view = $scope.familyTimer = {rows: [], selected: null, seconds: null, preview: null, unavailable: "", status: "", error: ""};
  let prepared = null;
  let appliedSave = null;
  let originalJSON = null;
  let originalSave = null;

  function clearPreview() {
    prepared = null;
    view.preview = null;
  }

  function focus(selector) {
    $timeout(function () {
      const target = $element[0].querySelector(selector);
      if (target?.getClientRects().length) target.focus();
    }, 0, false);
  }

  function original() {
    const json = $scope.sessionOriginalVaultJSON();
    if (json !== originalJSON) {
      originalSave = json ? saveJSON.parse(json) : null;
      originalJSON = json;
    }
    return originalSave;
  }

  function refresh() {
    view.rows = [];
    view.unavailable = "";
    if ($scope.section === "family" && $scope.fileName) {
      try {
        view.rows = familyTimers.inspect($scope.save, original());
      } catch (error) {
        view.unavailable = error.message;
      }
    }
    const selected = view.rows.find(row => row.kind === view.selected?.kind && row.id === view.selected?.id);
    view.selected = selected || view.rows.find(row => !row.reason) || view.rows[0] || null;
  }

  view.change = function () {
    clearPreview();
    view.error = "";
    view.status = "";
  };

  view.select = function () {
    view.seconds = null;
    view.change();
  };

  function ready() {
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
    if (!view.selected) throw Error("Select a saved pregnancy or child first.");
  }

  view.review = function (mode) {
    view.change();
    try {
      ready();
      const {kind, id} = view.selected;
      if (mode === "finish") view.seconds = 1;
      const restore = mode === "restore";
      prepared = restore ? familyTimers.prepareRestore($scope.save, original(), kind, id) :
        familyTimers.prepare($scope.save, kind, id, view.seconds);
      const {from, to, label} = prepared;
      view.preview = {from, to, label, kind, restore};
      focus("#family-timer-preview");
    } catch (error) {
      view.error = error.message;
    }
  };

  view.apply = function () {
    try {
      ready();
      if (!prepared) throw Error("Preview the family timer change first.");
      $scope.sessionApplyTransaction(prepared.before, prepared.after, prepared.title);
      appliedSave = $scope.save;
      const restored = view.preview.restore;
      clearPreview();
      view.error = "";
      view.status = (restored ? "Imported family timer restored." : "Family timer updated.") +
        " Save vault to export. Undo restores the previous timer.";
      focus("#family-timer-status");
    } catch (error) {
      clearPreview();
      view.error = error.message;
    }
  };

  function currentSnapshot() {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }

  $scope.$watch(currentSnapshot, function (value) {
    if (prepared && value !== prepared.before) {
      clearPreview();
      view.status = "The vault changed. Preview the family timer again.";
    }
  });
  $scope.$watchGroup(["section", "save", "session.revision", "session.loading"], function () {
    if (appliedSave && appliedSave !== $scope.save) {
      appliedSave = null;
      view.status = "";
    }
    refresh();
  });
  $scope.$on("session:input-start", function () {
    clearPreview();
    originalJSON = null;
    originalSave = null;
  });
  $scope.$on("vault:imported", function () {
    view.select();
    view.selected = null;
    refresh();
  });
});
