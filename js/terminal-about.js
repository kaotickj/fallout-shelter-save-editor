/* Render the repository's local changelog as a terminal document.
 * Intentionally small Markdown subset: headings, paragraphs, unordered lists,
 * emphasis, inline code and links. No raw HTML or executable markup.
 */
(function () {
  "use strict";
  var archive = document.getElementById("about-archive");
  var status = document.getElementById("about-archive-status");
  if (!archive || !status) return;
  var repository = "https://github.com/kaotickj/fallout-shelter-save-editor/blob/main/";
  function linkTarget(raw) {
    try {
      // Documentation-relative references resolve to the repository, not
      // unbundled pages inside the native application's restricted origin.
      if (/^(?:docs\/[A-Za-z0-9_.-]+\.md|ACCESSIBILITY\.md|CHANGELOG\.md|README\.md|LICENSE)$/.test(raw)) return repository + raw;
      var url = new URL(raw);
      if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
          (url.hostname === "github.com" || (url.hostname === "robot9706.github.io" && url.pathname.startsWith("/FSSE/")))) return url.href;
    } catch (_) {}
    return null;
  }
  function inline(parent, source) {
    var tokens = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\x60([^\x60]+)\x60/g;
    var start = 0, match;
    while ((match = tokens.exec(source))) {
      parent.appendChild(document.createTextNode(source.slice(start, match.index)));
      var element;
      if (match[1] !== undefined) {
        var href = linkTarget(match[2]);
        if (href) {
          element = document.createElement("a");
          element.href = href;
          element.textContent = match[1];
        } else {
          element = document.createTextNode(match[1]);
        }
      } else {
        element = document.createElement(match[3] !== undefined ? "strong" : "code");
        element.textContent = match[3] !== undefined ? match[3] : match[4];
      }
      parent.appendChild(element);
      start = tokens.lastIndex;
    }
    parent.appendChild(document.createTextNode(source.slice(start)));
  }
  function render(source) {
    var fragment = document.createDocumentFragment(), list = null, paragraph = [];
    function flushParagraph() {
      if (!paragraph.length) return;
      var p = document.createElement("p");
      inline(p, paragraph.join(" "));
      fragment.appendChild(p);
      paragraph = [];
    }
    source.replace(/\r\n?/g, "\n").split("\n").forEach(function (line) {
      var heading = /^(#{1,4})\s+(.+)$/.exec(line);
      var item = /^-\s+(.+)$/.exec(line);
      if (!line.trim()) {
        flushParagraph();
        list = null;
      } else if (heading) {
        flushParagraph();
        list = null;
        // Keep a logical hierarchy below the About h2.
        var level = Math.min(heading[1].length + 2, 6);
        var el = document.createElement("h" + level);
        if (level === 3) el.className = "section-heading";
        inline(el, heading[2]);
        fragment.appendChild(el);
      } else if (item) {
        flushParagraph();
        if (!list) {
          list = document.createElement("ul");
          fragment.appendChild(list);
        }
        var li = document.createElement("li");
        inline(li, item[1]);
        list.appendChild(li);
      } else {
        list = null;
        paragraph.push(line.trim());
      }
    });
    flushParagraph();
    archive.appendChild(fragment);
  }
  // This same-origin file is the single authoritative history for the web and
  // staged offline packages. Do not substitute a mutable remote GitHub URL.
  fetch("CHANGELOG.md").then(function (response) {
    if (!response.ok) throw new Error("Archive unavailable");
    return response.text();
  }).then(function (source) {
    if (source.length > 1000000 || !/^# Fallout Shelter Save Editor Changelog(?:\r?\n|$)/.test(source)) throw new Error("Invalid archive");
    render(source);
    status.textContent = "[OK] Local project archive loaded.";
  }).catch(function () {
    status.textContent = "[NOTICE] Local archive unavailable. Use Changelog on GitHub to read the project history.";
  });
})();
