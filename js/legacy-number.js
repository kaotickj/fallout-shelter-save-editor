/* Keep transient numeric input separate from the working save. */
app.directive("legacyNumber", function ($parse) {
  "use strict";

  return {
    scope: true,
    require: "ngModel",
    link: function (scope, element, attrs, model) {
      var owner = $parse(attrs.legacyNumber), key = attrs.legacyKey;
      var commitOnBlur = attrs.legacyCommit ? $parse(attrs.legacyCommit) : null;
      function read() {
        var target = owner(scope);
        return target && target[key];
      }
      function restore() { scope.numberDraft = read(); }
      scope.$watchGroup([function () { return owner(scope); }, read], restore);
      model.$validators.legacyNumber = function (value) {
        return Number.isFinite(value) &&
          (Number.isInteger(value) ? Number.isSafeInteger(value) : attrs.step !== "1");
      };
      if (commitOnBlur) {
        element.on("blur", function () {
          function finish() {
            if (model.$valid && scope.numberDraft !== read())
              commitOnBlur(scope, {value: scope.numberDraft});
            restore();
          }
          if (scope.$root.$$phase) scope.$evalAsync(finish);
          else scope.$apply(finish);
        });
      } else {
        model.$viewChangeListeners.push(function () {
          var target = owner(scope);
          if (target && typeof target === "object" && model.$valid) target[key] = model.$modelValue;
        });
        element.on("blur", function () { scope.$evalAsync(restore); });
      }
    }
  };
});
