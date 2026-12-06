/* Refresh the visible diagnostic report from the existing editing session. */
app.controller("saveHealthController", function ($scope, $element, $timeout) {
  "use strict";

  const view = $scope.saveHealthView = {report:null, message:"", preview:null, status:"", error:""};
  let prepared = null;
  let appliedSave = null;

  function clearPreview() {
    prepared = null;
    view.preview = null;
  }

  function focus(selector) {
    $timeout(() => $element[0].querySelector(selector)?.focus(), 0, false);
  }

  function ensureReady() {
    if ($scope.session.loading || $scope.session.error) throw Error("Finish loading or undo the invalid edit first.");
  }

  view.review = function (type) {
    clearPreview();
    view.status = "";
    view.error = "";
    try {
      ensureReady();
      prepared = saveHealth.prepareRepair($scope.save, type);
      const {title, count, rows, clearRoom} = prepared;
      view.preview = {title, count, rows, clearRoom};
      focus("#save-health-preview-heading");
    } catch (error) {
      view.error = error.message;
    }
  };

  view.apply = function () {
    try {
      ensureReady();
      if (!prepared) throw Error("Preview this repair before applying it.");
      const {before, after, title, count} = prepared;
      $scope.sessionApplyTransaction(before, after, title);
      appliedSave = $scope.save;
      view.status = "Repaired " + count + (count === 1 ? " link." : " links.") + " Undo restores the previous links.";
      focus("#save-health-status");
    } catch (error) {
      view.error = error.message;
    }
    clearPreview();
  };

  view.cancel = clearPreview;

  $scope.$watchGroup(["save", "session.revision", "session.loading", "session.error"], function () {
    if (appliedSave && appliedSave !== $scope.save) {
      appliedSave = null;
      view.status = "";
    }
    view.report = null;
    if ($scope.session.loading) {
      view.message = "Checking the save after loading.";
    } else if ($scope.session.error) {
      view.message = "Finish or undo the current invalid edit to check the save.";
    } else {
      view.message = "";
      view.report = saveHealth.inspectRepairs($scope.save);
    }
  });
  $scope.$watch(() => {
    if (!prepared) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, snapshot => {
    if (prepared && snapshot !== prepared.before) {
      clearPreview();
      view.status = "The vault changed. Preview the repair again.";
    }
  });
  $scope.$on("session:input-start", () => {
    view.error = "";
    view.status = "";
    clearPreview();
  });
});
