/* SPDX-License-Identifier: AGPL-3.0-or-later
 * Read the notices shipped with this copy without navigating away from a vault.
 * Documents are plain text, fetched only from the bundled/local origin.
 */
(function () {
  "use strict";
  var section = document.getElementById("about-licenses");
  var select = document.getElementById("license-document");
  var status = document.getElementById("license-status");
  var output = document.getElementById("license-text");
  if (!section || !select || !status || !output) return;
  var allowed = Array.prototype.map.call(select.options, function (option) { return option.value; });
  var cache = Object.create(null), request = 0;
  function show() {
    if (!section.open) return;
    var file = select.value, current = ++request;
    if (allowed.indexOf(file) === -1 ||
        !/^(?:LICENSE|NOTICE\.md|THIRD_PARTY_NOTICES\.md|LICENSES\/[A-Za-z0-9_.-]+\.txt)$/.test(file)) return;
    function display(text) {
      if (current !== request) return;
      output.textContent = text;
      status.textContent = "Included document: " + select.options[select.selectedIndex].textContent + ".";
      output.scrollTop = 0;
    }
    if (cache[file]) { display(cache[file]); return; }
    output.textContent = "";
    status.textContent = "Loading included document.";
    fetch(file).then(function (response) {
      if (!response.ok) throw new Error("Notice unavailable");
      return response.text();
    }).then(function (text) {
      if (!text.trim() || text.length > 1000000) throw new Error("Invalid notice");
      cache[file] = text;
      display(text);
    }).catch(function () {
      if (current !== request) return;
      status.textContent = "This included document could not be read. Use the repository's License and Attribution links above.";
    });
  }
  section.addEventListener("toggle", show);
  select.addEventListener("change", show);
})();
