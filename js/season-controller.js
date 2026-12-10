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
  function validate(data, kind) {
    if (kind === "profile" && (!Object.prototype.hasOwnProperty.call(data, "allSeasonChallenges") || data.vault))
      throw Error("Choose spd.dat for seasonal progress. Vault saves belong in Open save.");
    if (kind === "flags" && (!data.season || typeof data.season !== "object" || Array.isArray(data.season) || data.allSeasonChallenges || data.vault))
      throw Error("Choose nvf.dat for the season flags.");
    if (kind !== "profile" && kind !== "flags") throw Error("Unknown companion file role.");
    return data;
  }
  function claimArchive(vault, profile) {
    // ZIP with two stored entries. Both payloads are already encrypted.
    var encoder = new TextEncoder(), table = new Uint32Array(256);
    for (var index = 0; index < table.length; index++) {
      var value = index;
      for (var bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
      table[index] = value;
    }
    var body = [], directory = [], bodySize = 0, directorySize = 0;
    [["Vault4.sav", vault], ["spd.dat", profile]].forEach(function (file) {
      var name = encoder.encode(file[0]), data = encoder.encode(file[1]), crc = 0xffffffff;
      for (var offset = 0; offset < data.length; offset++) crc = (crc >>> 8) ^ table[(crc ^ data[offset]) & 255];
      crc ^= 0xffffffff;

      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); // Local file header
      local.setUint16(4, 20, true);
      local.setUint16(12, 33, true); // DOS date, January 1, 1980
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, name.length, true);
      body.push(local.buffer, name, data);

      var central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true); // Central directory file header
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(14, 33, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, data.length, true);
      central.setUint32(24, data.length, true);
      central.setUint16(28, name.length, true);
      central.setUint32(42, bodySize, true);
      directory.push(central.buffer, name);

      bodySize += local.byteLength + name.length + data.length;
      directorySize += central.byteLength + name.length;
    });
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); // End of central directory
    end.setUint16(8, 2, true);
    end.setUint16(10, 2, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, bodySize, true);
    return new Blob(body.concat(directory, end.buffer), {type: "application/zip"});
  }
  return {decode: decode, encode: encode, validate: validate, claimArchive: claimArchive};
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

app.directive("sessionBackupFile", function () {
  return {restrict: "A", link: function (scope, element) {
    function changed(event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (file) scope.sessionReadBackup(file);
      scope.$applyAsync();
    }
    element.on("change", changed);
    scope.$on("$destroy", function () { element.off("change", changed); });
  }};
});

app.controller("seasonController", function ($scope) {
  "use strict";
  var profile = null, flags = null, sequence = {profile: 0, flags: 0};
  var accepted = {profile: null, flags: null};
  var readerCatalogs = Object.values(ultraciteSeasonCatalogs);
  var freeRewardCatalog = ultraciteSeasonCatalogs.UltraciteFever_27_03;
  var questTitles = new Map(missionCatalog.map(function (quest) { return [quest.id, quest.title]; }));
  $scope.season = {
    view: "Challenges", search: "", statusFilter: "", acknowledged: false, operationId: seasonOps.defaultOperation,
    files: {profile: "", flags: ""}, loading: {profile: false, flags: false},
    preview: null, status: "[READY] Open spd.dat to read your seasonal progress."
  };
  var freeRewards = $scope.seasonFreeRewards = [
    {id: "lunchbox", rank: 2, title: "Rank 2 Free lunchbox", action: "Prepare lunchbox claim", balance: "Unopened box total"},
    {id: "caps", rank: 3, title: "Rank 3 Free 700 Caps", action: "Prepare 700 Caps claim", balance: "Vault Caps"}
  ];
  $scope.seasonViews = ["Challenges", "Quest diagnostics", "Pass rewards"];
  $scope.seasonStatuses = ["In progress", "Ready to claim", "Claimed", "Not recorded", "Unknown", "Catalog"];

  function resetChange() {
    $scope.season.preview = null;
    $scope.season.acknowledged = false;
    freeRewards.forEach(resetFreeReward);
  }
  function resetFreeReward(reward) {
    reward.preview = null;
    reward.acknowledged = false;
  }
  function vaultContext() { return $scope.fileName && $scope.save ? $scope.save : null; }
  function refreshFreeRewards() {
    freeRewards.forEach(function (reward) {
      reward.report = seasonOps.inspectFreeReward(profile, vaultContext(), flags, freeRewardCatalog, $scope.fileName, reward.id);
      if (reward.report.ok && ($scope.session?.dirty || $scope.session?.error)) {
        reward.report = {ok: false, reasons: ["Restore or reopen the original vault before preparing the paired export."]};
      }
    });
  }
  function refresh() {
    try {
      $scope.seasonReport = seasonOps.inspect(profile, vaultContext(), flags, seasonCatalog,
        $scope.season.operationId, $scope.fileName, readerCatalogs);
      $scope.season.operationId = $scope.seasonReport.edit.operationId;
    } catch (error) {
      $scope.seasonReport = seasonOps.inspect(null, null, null, seasonCatalog);
      $scope.seasonReport.issues.push("Could not inspect this profile: " + error.message);
      $scope.season.status = "[BLOCKED] " + error.message;
    }
    refreshFreeRewards();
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
    if ($scope.session && $scope.session.bundleLoading) return;
    var ticket = ++sequence[kind];
    // Invalidate old inputs before another action can use the prepared export.
    // Angular may defer the view refresh until after this event handler returns.
    resetChange();
    if (kind === "profile") profile = null; else flags = null;
    $scope.season.files[kind] = "";
    if ($scope.sessionSourceStarted) $scope.sessionSourceStarted(kind);
    $scope.season.loading[kind] = true;
    $scope.season.status = "[READING] " + file.name;
    $scope.$applyAsync(function () {
      if (sequence[kind] !== ticket) return;
      refresh();
    });
    function finish(error, data, record) {
      $scope.$applyAsync(function () {
        if (sequence[kind] !== ticket) return;
        $scope.season.loading[kind] = false;
        if (error) {
          var previous = accepted[kind];
          if (kind === "profile") profile = previous ? previous.data : null; else flags = previous ? previous.data : null;
          $scope.season.files[kind] = previous ? previous.name : "";
          $scope.season.status = "[BLOCKED] " + error;
        } else {
          if (kind === "profile") profile = data; else flags = data;
          accepted[kind] = {data: data, name: file.name};
          $scope.season.files[kind] = file.name;
          if ($scope.registerOriginalFile && record) $scope.registerOriginalFile(kind, record, data);
          $scope.season.status = "[OK] " + file.name + " loaded locally.";
        }
        if ($scope.sessionSourceFinished) $scope.sessionSourceFinished(kind);
        refresh();
      });
    }
    if (file.size > 3e7) { finish("File exceeds the 30 MB limit."); return; }
    function received(error, record) {
      try {
        if (error) throw error;
        var data = seasonFiles.validate(seasonFiles.decode(record.text), kind);
        finish(null, data, record);
      } catch (error) { finish("Could not read " + file.name + ": " + error.message); }
    }
    if (typeof backupFiles !== "undefined") backupFiles.read(file, received);
    else {
      // Standalone controller consumers can still supply a text-only reader.
      var reader = new FileReader();
      reader.onerror = function () { finish("The selected file could not be read."); };
      reader.onload = function () { received(null, {name: file.name, text: reader.result}); };
      reader.readAsText(file);
    }
  };
  $scope.clearSeasonFile = function (kind) {
    if (kind !== "profile" && kind !== "flags") return;
    ++sequence[kind];
    accepted[kind] = null;
    if (kind === "profile") profile = null; else flags = null;
    $scope.season.loading[kind] = false;
    $scope.season.files[kind] = "";
    if ($scope.unregisterOriginalFile) $scope.unregisterOriginalFile(kind);
    resetChange();
    refresh();
    $scope.season.status = "[READY] Companion file cleared.";
  };
  $scope.changeSeasonOperation = function () {
    resetChange();
    refresh();
    $scope.season.status = "[READY] Confirm the conditions for the selected challenge.";
  };
  function editCatalog() {
    var seasonId = $scope.seasonReport.edit.seasonId;
    return seasonId === seasonCatalog.season.id ? seasonCatalog : ultraciteSeasonCatalogs[seasonId];
  }
  $scope.prepareSeasonProgress = function (target) {
    try {
      if ($scope.session && $scope.session.loading) throw Error("Wait for the selected files to finish loading.");
      if (!$scope.season.acknowledged) throw Error("Confirm the game and profile conditions before preparing a change.");
      var plan = seasonOps.prepareProgress(profile, vaultContext(), flags, target, editCatalog(), $scope.season.operationId, $scope.fileName);
      $scope.season.preview = {objectiveId: $scope.season.operationId, target: target, before: plan.diff.before,
        title: plan.title, goal: $scope.seasonReport.edit.targets[1], qualification: plan.qualification};
      $scope.season.status = "[PREPARED] " + plan.title + " progress: " + plan.diff.before + " to " + target + ". Download the companion file to keep this change.";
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
      if ($scope.session && $scope.session.loading) throw Error("Wait for the selected files to finish loading.");
      if (!$scope.season.preview || !$scope.season.acknowledged || $scope.season.preview.objectiveId !== $scope.season.operationId)
        throw Error("Prepare a seasonal change for the selected challenge first.");
      var target = $scope.season.preview.target;
      var catalog = editCatalog();
      var plan = seasonOps.prepareProgress(profile, vaultContext(), flags, target, catalog, $scope.season.operationId, $scope.fileName);
      var encrypted = seasonFiles.encode(plan.profile);
      seasonOps.verifyExport(profile, seasonFiles.decode(encrypted), target, catalog, $scope.season.operationId);
      saveAs(new Blob([encrypted], {type: "application/octet-stream"}), "spd-edited.dat");
      window.dispatchEvent(new window.CustomEvent("terminal:export"));
      $scope.season.status = "[EXPORT READY] spd-edited.dat contains the verified " + plan.diff.before + " to " + target + " change. Follow the installation steps below.";
    } catch (error) { $scope.season.status = "[BLOCKED] " + error.message; }
  };
  function prepareFreeReward(reward) {
    if (!freeRewards.includes(reward)) throw Error("Choose a supported Free track reward.");
    if ($scope.session?.loading || $scope.season.loading.profile || $scope.season.loading.flags)
      throw Error("Wait for the selected files to finish loading.");
    if (!reward.acknowledged) throw Error("Confirm the conditions for this pass reward first.");
    var vault = vaultContext();
    var original = $scope.sessionOriginalVaultJSON && $scope.sessionOriginalVaultJSON();
    if (!original || saveJSON.stringify(vault) !== original)
      throw Error("Restore or reopen the original vault before preparing the paired export.");
    return seasonOps.prepareFreeReward(profile, vault, flags, freeRewardCatalog, $scope.fileName, reward.id);
  }
  $scope.prepareSeasonFreeReward = function (reward) {
    try {
      var plan = prepareFreeReward(reward);
      reward.preview = {before: plan.before.amount, after: plan.after};
      $scope.season.status = "[PREPARED] Review the reward and Vault 4 claim before downloading the pair.";
    } catch (error) {
      if (freeRewards.includes(reward)) reward.preview = null;
      $scope.season.status = "[BLOCKED] " + error.message;
    }
  };
  $scope.downloadSeasonFreeReward = function (reward) {
    try {
      if (!freeRewards.includes(reward) || !reward.preview) throw Error("Prepare the pass reward first.");
      var plan = prepareFreeReward(reward);
      var vault = seasonFiles.encode(plan.vault), progress = seasonFiles.encode(plan.profile);
      seasonOps.verifyFreeRewardExport(profile, vaultContext(), seasonFiles.decode(progress), decodeVault(vault),
        flags, freeRewardCatalog, $scope.fileName, reward.id);
      saveAs(seasonFiles.claimArchive(vault, progress), "ultracite-free-" + reward.id + ".zip");
      window.dispatchEvent(new window.CustomEvent("terminal:export"));
      $scope.season.status = "[EXPORT READY] Install both files from the same archive with the game closed.";
    } catch (error) { $scope.season.status = "[BLOCKED] " + error.message; }
  };
  $scope.discardSeasonFreeReward = function (reward) {
    resetFreeReward(reward);
    $scope.season.status = "[READY] Prepared pass reward discarded.";
  };
  $scope.$watch("save", function () { resetChange(); refresh(); });
  $scope.$watch("section", function (section) { if (section === "seasonal") refresh(); });
  $scope.$watch("season.acknowledged", function (checked) { if (!checked) $scope.season.preview = null; });
  function invalidateFreeRewards() { freeRewards.forEach(resetFreeReward); refreshFreeRewards(); }
  $scope.$watch("session.revision", invalidateFreeRewards);
  $scope.$watch("session.error", invalidateFreeRewards);
  freeRewards.forEach(function (reward) {
    $scope.$watch(function () { return reward.acknowledged; }, function (checked) { if (!checked) reward.preview = null; });
  });
  if ($scope.$on) $scope.$on("session:input-start", function () { resetChange(); refresh(); });
  if ($scope.registerSeasonSession) $scope.registerSeasonSession({replace: function (decoded, records) {
    ++sequence.profile; ++sequence.flags;
    profile = decoded.profile || null; flags = decoded.flags || null;
    accepted.profile = profile ? {data: profile, name: records.profile.name} : null;
    accepted.flags = flags ? {data: flags, name: records.flags.name} : null;
    $scope.season.files.profile = records.profile ? records.profile.name : "";
    $scope.season.files.flags = records.flags ? records.flags.name : "";
    $scope.season.loading.profile = $scope.season.loading.flags = false;
    resetChange(); refresh();
    $scope.season.status = "[RECOVERED] Companion originals loaded from the recovery bundle.";
  }});
  refresh();
});
