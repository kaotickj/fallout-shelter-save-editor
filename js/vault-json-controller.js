app.controller("vaultJSONController", function ($scope, $element, $timeout) {
  "use strict";

  let baseline = null;
  let prepared = null;
  const editor = $scope.jsonEditor = {
    open: false, ready: false, draft: "", stale: false, preview: null, error: "", status: ""
  };

  function focus(selector) {
    $timeout(function () {
      const target = $element[0].querySelector(selector);
      if (target && target.getClientRects().length) target.focus();
    }, 0, false);
  }

  function clearPreview() {
    prepared = null;
    editor.preview = null;
  }

  function ensureReady() {
    if (!$scope.fileName || !editor.open) throw Error("Open a vault before editing its JSON.");
    if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
  }

  function loadDraft() {
    const current = saveJSON.stringify($scope.save);
    const draft = saveJSON.stringify($scope.save, true);
    baseline = current;
    editor.draft = draft;
    editor.stale = false;
    editor.ready = true;
  }

  editor.reset = function () {
    clearPreview();
    editor.status = "";
    editor.error = "";
    try {
      ensureReady();
      loadDraft();
      focus("#vault-json-draft");
    } catch (error) {
      editor.error = error.message;
    }
  };

  editor.start = function () {
    editor.open = true;
    editor.reset();
  };

  editor.close = function () {
    baseline = null;
    clearPreview();
    Object.assign(editor, {open: false, ready: false, draft: "", stale: false, error: "", status: ""});
    focus("#vault-json-open");
  };

  editor.changed = function () {
    clearPreview();
    editor.status = "";
    editor.error = "";
  };

  editor.review = function () {
    editor.changed();
    try {
      ensureReady();
      if (baseline === null || saveJSON.stringify($scope.save) !== baseline)
        throw Error("The vault changed. Reset the draft to edit the current vault.");
      const {before, after, review} = vaultJSON.prepare(baseline, editor.draft, validateVault);
      prepared = {before, after, draft: editor.draft};
      editor.preview = review;
      focus("#vault-json-preview-heading");
    } catch (error) {
      editor.error = error.message;
    }
  };

  editor.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.draft !== editor.draft) throw Error("Preview the current JSON draft before applying it.");
      $scope.sessionApplyTransaction(prepared.before, prepared.after, "Edit vault JSON");
      baseline = prepared.after;
      clearPreview();
      editor.status = "JSON changes applied. Use Save vault to export or Undo to restore the previous vault.";
      focus("#vault-json-status");
    } catch (error) {
      clearPreview();
      editor.error = error.message;
    }
  };

  $scope.$watch(function () {
    if (!editor.open || !$scope.fileName) return null;
    try { return saveJSON.stringify($scope.save); }
    catch (_) { return null; }
  }, function (current) {
    editor.stale = baseline !== null && current !== baseline;
    if (editor.stale) {
      clearPreview();
      editor.status = "";
    }
  });
  $scope.$on("session:input-start", clearPreview);
  $scope.$on("vault:imported", editor.close);
});
