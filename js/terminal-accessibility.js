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
  // Some browsers reveal only an input's text caret on focus. Keep the whole
  // control visible after native focus scrolling or a viewport size change.
  var revealFrame;
  function revealFocusedControl() {
    window.cancelAnimationFrame(revealFrame);
    revealFrame = window.requestAnimationFrame(function () {
      var target = document.activeElement;
      var screen = target && target.closest && target.closest(".terminal-scroll");
      if (!screen || !target.matches("input, select, textarea")) return;
      var viewport = window.visualViewport;
      var top = viewport ? viewport.offsetTop : 0;
      var bottom = top + (viewport ? viewport.height : window.innerHeight);
      if (/auto|scroll/.test(window.getComputedStyle(screen).overflowY)) {
        var bounds = screen.getBoundingClientRect();
        top = Math.max(top, bounds.top);
        bottom = Math.min(bottom, bounds.bottom);
      }
      var rect = target.getBoundingClientRect();
      // Do not reposition a target taller than the available screen.
      if (rect.height > bottom - top) return;
      if (rect.top < top || rect.bottom > bottom) {
        target.scrollIntoView({block: "nearest", inline: "nearest"});
      }
    });
  }
  document.addEventListener("focusin", revealFocusedControl);
  window.addEventListener("resize", revealFocusedControl);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", revealFocusedControl);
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
      event.preventDefault();
      var main = document.getElementById("editor-main");
      main.focus({preventScroll: true});
      main.scrollIntoView({block: "start", inline: "nearest"});
      return;
    }
    if (target.matches(".record-list .list-group-item")) {
      lastRecord = target;
      setTimeout(function () { focus(visible(".detail-panel .record-title")); }, 0);
    } else if (target.matches(".back_button")) {
      setTimeout(function () {
        focus(lastRecord && lastRecord.getClientRects().length ? lastRecord : visible(".record-list .list-group-item"));
      }, 0);
    } else if (target.matches("[data-new-vault-link]")) {
      setTimeout(function () {
        var heading = document.getElementById("plan-new-vault-heading");
        focus(heading);
        heading.scrollIntoView({block: "start", inline: "nearest"});
      }, 0);
    } else if (target.matches(".tabs button, a[ng-click*='section ='], button[ng-click*='section =']")) {
      setTimeout(function () { focus(visible(".box .panel-heading h2, .box .instructions h2")); }, 0);
    }
  });
})();
