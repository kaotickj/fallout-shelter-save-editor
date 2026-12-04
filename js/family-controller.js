/* Displays derived relationships without binding controls to save records. */
app.controller("familyController", function ($scope, $element, $timeout) {
  "use strict";

  var model;
  var family = $scope.family = {people: [], selected: null, view: null};

  $scope.showFamilyDweller = function (index, focusHeading) {
    if (!model) return;
    family.view = model.get(index);
    family.selected = family.view ? index : null;
    if (family.view && focusHeading) {
      $timeout(function () {
        var heading = $element[0].querySelector("#family-person");
        if (heading && $scope.section === "family") heading.focus();
      }, 0, false);
    }
  };

  $scope.$on("vault:imported", function () {
    model = null;
    family.people = [];
    family.selected = null;
    family.view = null;
  });

  $scope.$watch(function () {
    return $scope.section === "family" ? $scope.save.dwellers : null;
  }, function (roster) {
    if (!roster) return;

    var previous = family.view && family.view.person;
    var catalog = $scope.overseerCatalog;
    model = familyOps.build(roster.dwellers, catalog ? catalog.unique : []);
    family.people = model.people;
    var selected = family.people[0];
    if (previous) {
      var sameRow = family.people.find(function (person) { return person.index === previous.index; });
      var sameId = previous.id === null ? [] : family.people.filter(function (person) {
        return person.id === previous.id;
      });
      if (sameId.length === 1) selected = sameId[0];
      else if (sameRow && sameRow.id === previous.id && sameRow.name === previous.name) selected = sameRow;
    }
    $scope.showFamilyDweller(selected ? selected.index : null);
  });
});
