app.controller("wastelandTravelController", function ($scope, $element, $timeout) {
  "use strict";

  const view = $scope.wastelandTravelView = {report: null, seconds: null, preview: null, unavailable: "", error: "", status: ""};
  let prepared = null;
  let appliedSave = null;

  function selected() {
    return $scope.team?.dweller?.serializeId;
  }

  function refresh() {
    view.report = null;
    view.unavailable = "";
    if (!$scope.fileName || selected() == null || $scope.section !== "wastelandD") return;
    try {
      view.report = wastelandTravel.inspect($scope.save, selected());
    } catch (error) {
      view.unavailable = error.message;
    }
  }

  function ensureReady() {
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
    if (!view.report) throw Error("Choose a supported explorer.");
  }

  function focus(selector) {
    $timeout(function () {
      const target = $element[0].querySelector(selector);
      if (target && target.getClientRects().length) target.focus();
    }, 0, false);
  }

  view.changed = function () {
    prepared = null;
    view.preview = null;
    view.error = "";
    view.status = "";
  };

  view.review = function () {
    view.changed();
    try {
      ensureReady();
      const id = selected();
      const {before, after, preview} = wastelandTravel.prepare($scope.save, id, view.report.action, view.seconds);
      prepared = {before, after, id, action: preview.action};
      view.preview = preview;
      focus("#wasteland-travel-preview-heading");
    } catch (error) {
      view.error = error.message;
    }
  };

  view.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.id !== selected()) throw Error("Preview the current explorer's travel change first.");
      const {before, after, id, action} = prepared;
      $scope.sessionApplyTransaction(before, after, action === "recall" ? "Recall Wasteland explorer" : "Shorten Wasteland return");
      appliedSave = $scope.save;
      const explorer = $scope.wastelandTeams.find(team => team.dweller.serializeId === id);
      if (explorer) $scope.editTeam(explorer);
      view.seconds = null;
      view.changed();
      refresh();
      view.status = "Wasteland travel updated. Use Save vault to download the edited save.";
      focus("#wasteland-travel-status");
    } catch (error) {
      view.changed();
      view.error = error.message;
    }
  };

  $scope.$watchGroup(["save", "team.dweller.serializeId", "section", "fileName", "session.index"], function () {
    if (appliedSave !== $scope.save || $scope.section !== "wastelandD") {
      view.seconds = null;
      view.changed();
    }
    appliedSave = null;
    refresh();
  });
  $scope.$watch(function () {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (snapshot) {
    if (!prepared || snapshot === prepared.before) return;
    view.changed();
    refresh();
    view.status = "The vault changed. Preview the explorer's travel again.";
  });
  $scope.$on("session:input-start", view.changed);
  $scope.$on("vault:imported", function () {
    view.seconds = null;
    appliedSave = null;
    view.changed();
    refresh();
  });
});
