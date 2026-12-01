/* Native keyboard activation and focus management for in-terminal views. */
(function () {
  "use strict";
  var lastRecord;
  function visible(selector) {
    return Array.from(document.querySelectorAll(selector)).find(function (el) {
      return el.getClientRects().length && !el.closest(".ng-hide");
    });
  }
  function focus(el) {
    if (!el) return;
    if (!el.matches("button, a, input, select, [tabindex]")) el.tabIndex = -1;
    el.focus();
  }
  // Bind directly; the picker must run synchronously in a trusted user gesture.
  document.querySelectorAll("[data-open-save]").forEach(function (button) {
    button.addEventListener("click", function () {
      document.getElementById("sav_file").click();
    });
  });
  document.addEventListener("click", function (event) {
    var target = event.target.closest("button, a");
    if (!target) return;
    if (target.matches(".skip-link")) {
      focus(document.getElementById("editor-main"));
      return;
    }
    if (target.matches(".record-list .list-group-item")) {
      lastRecord = target;
      setTimeout(function () { focus(visible(".detail-panel .record-title")); }, 0);
    } else if (target.matches(".back_button")) {
      setTimeout(function () {
        focus(lastRecord && lastRecord.getClientRects().length ? lastRecord : visible(".record-list .list-group-item"));
      }, 0);
    } else if (target.matches(".tabs button, a[ng-click*='section ='], button[ng-click*='section =']")) {
      setTimeout(function () { focus(visible(".box .panel-heading h2, .box .instructions h2")); }, 0);
    }
  });
})();
