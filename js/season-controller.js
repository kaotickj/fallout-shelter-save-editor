/* Companion files have their own import/export path and never enter edit(). */
var seasonFiles = (function () {
  "use strict";
  function decode(text) {
    if (typeof text !== "string" || !text.trim()) throw Error("The selected file is empty.");
    var raw = text.replace(/^\uFEFF/, "").trim();
    if (raw.charAt(0) !== "{") {
      raw = sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(
        new sjcl.cipher.aes(key), sjcl.codec.base64.toBits(raw), iv));
    }
    var data = saveJSON.parse(raw);
    if (!data || Array.isArray(data) || typeof data !== "object") throw Error("Expected a seasonal data object.");
    return data;
  }
  function encode(data) {
    return sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(new sjcl.cipher.aes(key),
      sjcl.codec.utf8String.toBits(saveJSON.stringify(data)), iv));
  }
  return {decode: decode, encode: encode};
})();

app.directive("seasonFile", function () {
  "use strict";
  return {restrict: "A", link: function (scope, element, attrs) {
    function changed(event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (file) scope.readSeasonFile(attrs.seasonFile, file);
    }
    element.on("change", changed);
    scope.$on("$destroy", function () { element.off("change", changed); });
  }};
});

app.controller("seasonController", function ($scope) {
  "use strict";
  var profile = null, flags = null, sequence = {profile: 0, flags: 0};
  var questTitles = new Map(missionCatalog.map(function (quest) { return [quest.id, quest.title]; }));
  $scope.season = {
    view: "Challenges", search: "", statusFilter: "", acknowledged: false,
    files: {profile: "", flags: ""}, loading: {profile: false, flags: false},
    preview: null, status: "[READY] Open spd.dat to read your seasonal progress."
  };
  $scope.seasonCatalog = seasonCatalog;
  $scope.seasonViews = ["Challenges", "Quest diagnostics", "Pass rewards"];
  $scope.seasonStatuses = ["In progress", "Ready to claim", "Claimed", "Not recorded", "Unknown", "Catalog"];

  function resetChange() {
    $scope.season.preview = null;
    $scope.season.acknowledged = false;
  }
  function vaultContext() { return $scope.fileName && $scope.save ? $scope.save : null; }
  function refresh() {
    try {
      $scope.seasonReport = seasonOps.inspect(profile, vaultContext(), flags, seasonCatalog);
    } catch (error) {
      $scope.seasonReport = seasonOps.inspect(null, null, null, seasonCatalog);
      $scope.seasonReport.issues.push("Could not inspect this profile: " + error.message);
      $scope.season.status = "[BLOCKED] " + error.message;
    }
  }
  $scope.refreshSeason = refresh;
  $scope.seasonQuestTitle = function (id) { return questTitles.get(id) || id; };
  $scope.seasonRows = function () {
    var needle = $scope.season.search.trim().toLowerCase();
    return $scope.seasonReport.challenges.filter(function (row) {
      return (!$scope.season.statusFilter || row.status === $scope.season.statusFilter) &&
        (!needle || [row.title, row.id].concat(row.details || []).join(" ").toLowerCase().indexOf(needle) !== -1);
    });
  };
  $scope.readSeasonFile = function (kind, file) {
    if (kind !== "profile" && kind !== "flags") return;
    var ticket = ++sequence[kind];
    // Invalidate old inputs before another action can use the prepared export.
    // Angular may defer the view refresh until after this event handler returns.
    resetChange();
    if (kind === "profile") profile = null; else flags = null;
    $scope.season.files[kind] = "";
    $scope.season.loading[kind] = true;
    $scope.season.status = "[READING] " + file.name;
    $scope.$applyAsync(function () {
      if (sequence[kind] !== ticket) return;
      refresh();
    });
    function finish(error, data) {
      $scope.$applyAsync(function () {
        if (sequence[kind] !== ticket) return;
        $scope.season.loading[kind] = false;
        if (error) {
          $scope.season.status = "[BLOCKED] " + error;
        } else {
          if (kind === "profile") profile = data; else flags = data;
          $scope.season.files[kind] = file.name;
          $scope.season.status = "[OK] " + file.name + " loaded locally.";
        }
        refresh();
      });
    }
    if (file.size > 3e7) { finish("File exceeds the 30 MB limit."); return; }
    var reader = new FileReader();
    reader.onerror = function () { finish("The selected file could not be read."); };
    reader.onload = function () {
      try {
        var data = seasonFiles.decode(reader.result);
        if (kind === "profile" && (!Object.prototype.hasOwnProperty.call(data, "allSeasonChallenges") || data.vault))
          throw Error("Choose spd.dat for seasonal progress. Vault saves belong in Open save.");
        if (kind === "flags" && (!data.season || typeof data.season !== "object" || Array.isArray(data.season) || data.allSeasonChallenges || data.vault))
          throw Error("Choose nvf.dat for the season flags.");
        finish(null, data);
      } catch (error) { finish("Could not read " + file.name + ": " + error.message); }
    };
    reader.readAsText(file);
  };
  $scope.clearSeasonFile = function (kind) {
    ++sequence[kind];
    if (kind === "profile") profile = null; else flags = null;
    $scope.season.loading[kind] = false;
    $scope.season.files[kind] = "";
    resetChange();
    refresh();
    $scope.season.status = "[READY] Companion file cleared.";
  };
  $scope.prepareSeasonProgress = function (target) {
    try {
      if (!$scope.season.acknowledged) throw Error("Confirm the game and profile conditions before preparing a change.");
      var plan = seasonOps.prepareSellJunk(profile, vaultContext(), flags, target, seasonCatalog);
      $scope.season.preview = {target: target, before: plan.diff.before, qualification: plan.qualification};
      $scope.season.status = "[PREPARED] Sell Junk progress: " + plan.diff.before + " to " + target + ". Download the companion file to keep this change.";
    } catch (error) {
      $scope.season.preview = null;
      $scope.season.status = "[BLOCKED] " + error.message;
    }
  };
  $scope.discardSeasonChange = function () {
    resetChange();
    $scope.season.status = "[READY] Prepared change discarded. Imported files are unchanged.";
  };
  $scope.downloadSeason = function () {
    try {
      if (!$scope.season.preview || !$scope.season.acknowledged) throw Error("Prepare a seasonal change first.");
      var target = $scope.season.preview.target;
      var plan = seasonOps.prepareSellJunk(profile, vaultContext(), flags, target, seasonCatalog);
      var encrypted = seasonFiles.encode(plan.profile);
      seasonOps.verifyExport(profile, seasonFiles.decode(encrypted), target, seasonCatalog);
      saveAs(new Blob([encrypted], {type: "application/octet-stream"}), "spd-edited.dat");
      window.dispatchEvent(new window.CustomEvent("terminal:export"));
      $scope.season.status = "[EXPORT READY] spd-edited.dat contains the verified " + plan.diff.before + " to " + target + " change. Follow the installation steps below.";
    } catch (error) { $scope.season.status = "[BLOCKED] " + error.message; }
  };
  $scope.$watch("save", function () { resetChange(); refresh(); });
  $scope.$watch("section", function (section) { if (section === "seasonal") refresh(); });
  $scope.$watch("season.acknowledged", function (checked) { if (!checked) $scope.season.preview = null; });
  refresh();
});
