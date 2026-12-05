app.controller("petCustomizationController", function ($scope, $element, $timeout) {
  "use strict";

  let source = null;
  let prepared = null;
  const editor = $scope.petCustomization = {
    open: false, choices: [], selectedKey: null, selected: null,
    draft: {}, preview: null, issue: "", equippedIssue: "", error: "", status: ""
  };

  function clearPreview() {
    prepared = null;
    editor.preview = null;
  }

  function refresh() {
    clearPreview();
    editor.choices = [];
    editor.selected = null;
    editor.selectedKey = null;
    editor.draft = {};
    editor.issue = "";
    editor.equippedIssue = "";
    if (!editor.open) return;
    try {
      const result = petCustomization.inspect($scope.save);
      editor.choices = result.choices;
      editor.equippedIssue = result.equippedIssue;
    } catch (error) {
      editor.issue = error.message;
    }
  }

  function focus(selector) {
    $timeout(function () {
      const element = $element[0].querySelector(selector);
      if (element?.getClientRects().length) element.focus();
    }, 0, false);
  }

  function currentSave() {
    return $scope.fileName ? saveJSON.stringify($scope.save) : null;
  }

  editor.toggle = function () {
    editor.open = !editor.open;
    editor.error = "";
    editor.status = "";
    refresh();
    if (editor.open) focus("#pet-customization-instance");
  };

  editor.change = function () {
    clearPreview();
    editor.error = "";
    editor.status = "";
  };

  editor.select = function () {
    editor.change();
    const pet = editor.choices.find(choice => choice.key === editor.selectedKey);
    editor.selected = pet;
    editor.draft = pet ? {name: pet.name, bonus: pet.bonus} : {};
  };

  function ensureReady() {
    if ($scope.session.loading) throw Error("Wait for the file to finish loading.");
    if ($scope.session.error) throw Error("Correct or undo the current vault edit first.");
    if (!editor.selected || currentSave() !== source)
      throw Error("Select a pet in the current vault first.");
  }

  editor.review = function () {
    editor.change();
    try {
      ensureReady();
      const candidate = petCustomization.prepare($scope.save, editor.selected.key, editor.draft);
      prepared = {candidate, key: editor.selectedKey, name: editor.draft.name, bonus: editor.draft.bonus};
      editor.preview = candidate;
      focus("#pet-customization-preview-title");
    } catch (error) {
      editor.error = error.message;
    }
  };

  editor.apply = function () {
    try {
      ensureReady();
      if (!prepared || prepared.key !== editor.selectedKey || prepared.name !== editor.draft.name ||
          prepared.bonus !== editor.draft.bonus) throw Error("Preview the pet changes before applying.");
      const {candidate} = prepared;
      $scope.sessionApplyTransaction(candidate.before, candidate.after, "Customize pet");
      source = candidate.after;
      refresh();
      editor.status = "Pet changes applied. Save vault to export or Undo to restore them.";
      focus("#pet-customization-status");
    } catch (error) {
      clearPreview();
      editor.error = error.message;
    }
  };

  $scope.$watch(function () {
    if (!editor.open) return null;
    try { return currentSave(); }
    catch (_) { return null; }
  }, function (current) {
    if (current === source) return;
    const hadSelection = !!editor.selected;
    source = current;
    refresh();
    editor.error = "";
    editor.status = hadSelection ? "The vault changed. Select the pet again." : "";
  });
  $scope.$on("session:input-start", clearPreview);
  $scope.$on("vault:imported", function () {
    editor.open = false;
    editor.status = "";
    editor.error = "";
    source = null;
    refresh();
  });
});
