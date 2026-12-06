app.controller("activityTimerController", function ($scope, $element, $timeout) {
  "use strict";

  const view = $scope.activityTimers = {rows: [], key: null, percent: null, preview: null, status: "", error: ""};
  let prepared = null;

  function clearPreview() {
    prepared = null;
    view.preview = null;
  }

  function refresh() {
    view.rows = [];
    view.available = [];
    view.unavailable = "";
    if (!$scope.fileName) return;
    try {
      view.rows = activityTimerOps.inspect($scope.save);
      view.available = view.rows.filter(row => !row.reason);
    } catch (error) {
      view.unavailable = error.message;
    }
    if (!view.available.some(row => row.key === view.key)) {
      view.key = null;
      view.percent = null;
    }
  }

  function ensureReady() {
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
  }

  function focus(selector) {
    $timeout(function () {
      const target = $element[0].querySelector(selector);
      if (target && target.getClientRects().length) target.focus();
    }, 0, false);
  }

  view.changed = function () {
    clearPreview();
    view.status = "";
    view.error = "";
  };

  view.review = function () {
    view.changed();
    try {
      ensureReady();
      prepared = activityTimerOps.prepare($scope.save, view.key, view.percent);
      view.preview = prepared.preview;
      focus("#activity-timer-preview-heading");
    } catch (error) {
      view.error = error.message;
    }
  };

  view.apply = function () {
    if (!prepared) return;
    try {
      ensureReady();
      $scope.sessionApplyTransaction(prepared.before, prepared.after, "Adjust " +
        (prepared.preview.recipe ? "crafting" : "training") + " timer");
      clearPreview();
      view.status = "Timer updated. Use Save vault to download the edited save.";
      view.error = "";
      focus("#activity-timer-status");
    } catch (error) {
      clearPreview();
      view.error = error.message;
    }
  };

  $scope.$watchGroup(["save", "fileName", "session.index"], refresh);
  $scope.$watch(function () {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (snapshot) {
    if (!prepared || snapshot === prepared.before) return;
    clearPreview();
    view.status = "The vault changed. Preview the activity timer again.";
  });
  $scope.$on("session:input-start", view.changed);
  $scope.$on("vault:imported", function () {
    view.key = null;
    view.percent = null;
    view.changed();
    refresh();
  });
});
