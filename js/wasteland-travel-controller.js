app.controller("wastelandTravelController", function ($scope, $element, $timeout) {
  "use strict";

  const view = $scope.wastelandTravelView = {
    quest: false, report: null, seconds: null, preview: null, unavailable: "", error: "", status: ""
  };
  let prepared = null;
  let appliedSave = null;

  function refresh() {
    const selection = $scope.team;
    view.quest = selection?.record?.teamType === "Quest";
    view.report = null;
    view.unavailable = "";
    if (!$scope.fileName || !selection?.dweller || $scope.section !== "wastelandD") return;
    try {
      if (view.quest) {
        const report = questTravel.inspect($scope.save, selection.record.questteamRandomIdentifier);
        view.report = {...report, action: "shorten"};
      } else {
        view.report = wastelandTravel.inspect($scope.save, selection.dweller.serializeId);
      }
    } catch (error) {
      view.unavailable = error.message;
    }
  }

  function ensureReady() {
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
    if (!view.report) throw Error("Choose an expedition with editable travel.");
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
      const selection = $scope.team;
      let result;
      if (view.quest) {
        result = questTravel.prepare($scope.save, selection.record.questteamRandomIdentifier, view.seconds);
        view.preview = {...result.preview, action: "shorten", name: result.preview.title, was: result.preview.beforeSeconds};
      } else {
        result = wastelandTravel.prepare($scope.save, selection.dweller.serializeId, view.report.action, view.seconds);
        view.preview = result.preview;
      }
      prepared = {before: result.before, after: result.after, selection, quest: view.quest, action: view.preview.action};
      focus("#wasteland-travel-preview-heading");
    } catch (error) {
      view.error = error.message;
    }
  };

  view.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.selection !== $scope.team) throw Error("Preview the selected expedition's travel change first.");
      const {before, after, selection, quest, action} = prepared;
      const title = quest ? "Shorten quest travel" : action === "recall" ? "Recall Wasteland explorer" : "Shorten Wasteland return";
      $scope.sessionApplyTransaction(before, after, title);
      appliedSave = $scope.save;
      const explorer = $scope.wastelandTeams.find(team => team.dweller.serializeId === selection.dweller.serializeId &&
        (!quest || team.record.questteamRandomIdentifier === selection.record.questteamRandomIdentifier));
      if (explorer) $scope.editTeam(explorer);
      view.seconds = null;
      view.changed();
      refresh();
      view.status = (quest ? "Quest travel updated." : "Wasteland travel updated.") + " Use Save vault to download the edited save.";
      focus("#wasteland-travel-status");
    } catch (error) {
      view.changed();
      view.error = error.message;
    }
  };

  $scope.$watchGroup(["save", "team", "section", "fileName", "session.index"], function () {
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
    view.status = "The vault changed. Preview the expedition's travel again.";
  });
  $scope.$on("session:input-start", view.changed);
  $scope.$on("vault:imported", function () {
    view.seconds = null;
    appliedSave = null;
    view.changed();
    refresh();
  });
});
