app.controller("dailyRewardController", function ($scope, $element, $timeout) {
  "use strict";

  const view = $scope.dailyRewards = {schedule: null, seconds: null, preview: null, status: "", error: ""};
  let prepared = null;

  function refresh() {
    view.schedule = dailyRewardOps.inspect($scope.save, Date.now());
    if (view.schedule.reason || view.seconds < view.schedule.minimum || view.seconds > view.schedule.maximum) {
      view.seconds = null;
    }
  }

  function focus(selector) {
    $timeout(function () {
      const target = $element[0].querySelector(selector);
      if (target && target.getClientRects().length) target.focus();
    }, 0, false);
  }

  view.change = function () {
    prepared = null;
    view.preview = null;
    view.status = "";
    view.error = "";
  };

  view.review = function () {
    view.change();
    if ($scope.session.loading || $scope.session.error) return;
    try {
      prepared = dailyRewardOps.prepare($scope.save, view.seconds);
      view.preview = {previous: prepared.previous, seconds: prepared.seconds};
      focus("#daily-report-preview-heading");
    } catch (error) {
      view.error = error.message;
    }
  };

  view.apply = function () {
    if (!prepared || prepared.seconds !== view.seconds || $scope.session.loading || $scope.session.error) return;
    const change = prepared;
    view.change();
    try {
      $scope.sessionApplyTransaction(change.before, change.after, "Shorten daily report timer");
      view.seconds = null;
      view.status = "Daily report timer updated. Export the vault to use the change in game.";
      focus("#daily-report-status");
    } catch (error) {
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
    view.change();
    view.status = "The vault changed. Preview the daily report timer again.";
  });
  $scope.$on("session:input-start", view.change);
  $scope.$on("vault:imported", function () {
    view.change();
    view.seconds = null;
    refresh();
  });
});
