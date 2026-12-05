/* Refresh the visible diagnostic report from the existing editing session. */
app.controller("saveHealthController", function ($scope) {
  "use strict";

  const view = $scope.saveHealthView = {report:null, message:""};
  $scope.$watchGroup(["save", "session.revision", "session.loading", "session.error"], function () {
    view.report = null;
    if ($scope.session.loading) {
      view.message = "Checking the save after loading.";
    } else if ($scope.session.error) {
      view.message = "Finish or undo the current invalid edit to check the save.";
    } else {
      view.message = "";
      view.report = saveHealth.inspect($scope.save);
    }
  });
});
