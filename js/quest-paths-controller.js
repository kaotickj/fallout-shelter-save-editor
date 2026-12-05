app.controller("questPathsController", function ($scope) {
  "use strict";

  const state = $scope.questPath = {line:questPaths.lines[0], lines:questPaths.lines, selected:null, steps:[], current:null};

  state.refresh = function () {
    const result = questPaths.describe(state.line, state.selected, missionOps.ledger($scope.save));
    state.steps = result.steps;
    state.current = result.current;
    state.selected = state.current?.id ?? null;
  };

  state.open = function (quest) {
    state.line = quest.line;
    state.selected = quest.id;
    state.refresh();
  };

  $scope.$watchCollection(() => missionOps.ledger($scope.save), state.refresh);
});
