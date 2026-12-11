// Seasonal inspection and guarded edits. No game state is inferred
// from the browser clock, and originals stay outside the UI's mutable view model.
var seasonOps = (function () {
  "use strict";
  var SEASON = "Enclave_26_10", FEVER = "UltraciteFever_27_03", REQUIREMENT = "r1";
  var ultraciteSeasons = new Set(["UltraciteFever", FEVER]);
  var flagPasses = new Map([[0n,"Free"], [1n,"Premium"], [2n,"Premium Plus"]]);
  var operations = [
    {id:"Enclave_SellJunk", seasonId:SEASON, title:"Sell Junk", className:"RequirementSellItems", counter:"currentItems", start:0, target:50,
      oneAway:"Leave one junk sale remaining", action:"Sell one junk item from storage."},
    {id:"Enclave_BuildRooms", seasonId:SEASON, title:"Build rooms", className:"RequirementRoom", counter:"acceptedRoom", start:9, target:30,
      oneAway:"Leave one room build remaining", action:"Build one eligible standalone room, such as a Storage Room."},
    {id:"Enclave_UpgradeRooms", seasonId:SEASON, title:"Upgrade rooms", className:"RequirementRoom", counter:"acceptedRoom", start:2, target:5,
      oneAway:"Leave one room upgrade remaining", action:"Upgrade one eligible room from level 1 to 2."},
    {id:"Enclave_LevelUpDwellers", seasonId:SEASON, title:"Level up dwellers", className:"RequirementLevelUpDwellers", counter:"currentDwellers", start:3, target:100,
      oneAway:"Leave one dweller level-up remaining", action:"Collect one available dweller level in the vault."},
    {id:"Enclave_ScrapItems", seasonId:SEASON, title:"Scrap weapons or outfits", className:"RequirementScrapItem", counter:"currentNumberItems", start:0, target:50,
      oneAway:"Leave one scrap remaining", action:"Scrap one weapon or outfit. Make space in storage first."},
    {id:"UC_BuildRooms", seasonId:FEVER, title:"Build rooms", className:"RequirementRoom", counter:"acceptedRoom", start:2, target:30,
      oneAway:"Leave one room build remaining", action:"Build one eligible standalone room, such as a Storage Room."},
    {id:"UC_UpgradeRooms", seasonId:FEVER, title:"Upgrade rooms", className:"RequirementRoom", counter:"acceptedRoom", start:2, target:5,
      oneAway:"Leave one room upgrade remaining", action:"Upgrade one eligible room from level 1 to 2."},
    {id:"UC_LevelUpDwellers", seasonId:FEVER, title:"Level up dwellers", className:"RequirementLevelUpDwellers", counter:"currentDwellers", start:3, target:100,
      oneAway:"Leave one dweller level-up remaining", action:"Collect one available dweller level in the vault."},
    {id:"UC_ScrapWeaponsOrOutfits", seasonId:FEVER, title:"Scrap weapons or outfits", className:"RequirementScrapItem", counter:"currentNumberItems", start:0, target:25,
      oneAway:"Leave one scrap remaining", action:"Scrap one weapon or outfit. Make space in storage first."},
    {id:"UC_SellJunk", seasonId:FEVER, title:"Sell Junk", className:"RequirementSellItems", counter:"currentItems", start:0, target:50,
      oneAway:"Leave one junk sale remaining", action:"Sell one junk item from storage."},
    {id:"UC_SuccessfulRushes", seasonId:FEVER, title:"Complete successful rushes", className:"RequirementRush", counter:"rushCount", start:0, target:8,
      oneAway:"Leave one successful rush remaining", action:"Successfully rush one eligible production room in the vault."},
    {id:"UC_StopIncidents", seasonId:FEVER, title:"Stop incidents", className:"RequirementStopIncident", counter:"currentIncidents", start:0, target:20,
      oneAway:"Leave one incident remaining", action:"Resolve one real vault incident without an objective multiplier pet."},
    {id:"UC_BabyDwellers", seasonId:FEVER, title:"Have baby dwellers", className:"RequirementBabies", counter:"currentBabies", start:0, target:12,
      oneAway:"Leave one birth remaining", action:"Collect one birth from a dweller without an objective multiplier pet."},
    {id:"UC_RaiseDwellerEndurance", seasonId:FEVER, title:"Raise dweller Endurance", className:"RequirementRaiseSpecialLevel",
      counter:"currentSpecialLevels", start:0, target:12, specificSpecialStat:"Endurance",
      oneAway:"Leave one Endurance level remaining", action:"Collect one Endurance training level in a Fitness Room from a dweller without an objective multiplier pet."},
    {id:"UC_RaiseSpecialStat", seasonId:FEVER, title:"Raise SPECIAL stats", className:"RequirementRaiseSpecialLevel",
      counter:"currentSpecialLevels", start:0, target:30, specificSpecialStat:"None",
      oneAway:"Leave one SPECIAL level remaining", action:"Collect one training level in a SPECIAL room from a dweller without an objective multiplier pet."}
  ];
  var DEFAULT_OPERATION = operations[0].id;
  function operationFor(id) {
    var operation = operations.find(function (entry) { return entry.id === id; });
    if (!operation) throw Error("Choose a supported seasonal challenge.");
    return operation;
  }
  var own = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };
  function object(value) { return !!value && typeof value === "object" && !Array.isArray(value); }
  function add(list, message) { if (list.indexOf(message) < 0) list.push(message); }
  function exact(parent, key) {
    try { return object(parent) || Array.isArray(parent) ? saveJSON.exactInteger(parent, key) : null; }
    catch (e) { return null; }
  }
  function integerText(parent, key) { var n = exact(parent, key); return n === null ? null : n.toString(); }
  function nonnegative(parent, key) { var n = exact(parent, key); return n !== null && n >= 0n; }
  function version(vault) { return object(vault) && typeof vault.appVersion === "string" ? vault.appVersion.trim() : null; }
  function catalogShape(catalog) {
    return object(catalog) && object(catalog.support) && object(catalog.season) &&
      catalog.support.seasonId === catalog.season.id &&
      catalog.support.appVersion === "2.7.0" && catalog.support.steamBuild === "25639016" &&
      Array.isArray(catalog.challenges) &&
      Array.isArray(catalog.events) && object(catalog.rewards) &&
      Array.isArray(catalog.rewards.free) && Array.isArray(catalog.rewards.premium);
  }
  function catalogOK(catalog, season = SEASON) {
    return catalogShape(catalog) && catalog.season.id === season &&
      (season === FEVER || season === SEASON && catalog.support.vaultSlot === 4);
  }
  function idSet(values, label, issues) {
    if (!Array.isArray(values)) { add(issues, label + " must be an array of IDs."); return null; }
    var set = new Set(), valid = true;
    values.forEach(function (value) {
      if (typeof value !== "string" || !value.length || set.has(value)) valid = false;
      else set.add(value);
    });
    if (!valid) { add(issues, label + " contains an invalid or duplicate ID."); return null; }
    return set;
  }
  function recordsById(values, key, label, issues) {
    var map = new Map(), duplicates = new Set();
    if (!Array.isArray(values)) { add(issues, label + " must be an array."); return map; }
    values.forEach(function (value) {
      if (!object(value) || typeof value[key] !== "string" || !value[key].length) {
        add(issues, label + " contains an unsupported record."); return;
      }
      if (map.has(value[key])) { duplicates.add(value[key]); add(issues, label + " contains duplicate ID " + value[key] + "."); }
      else map.set(value[key], value);
    });
    // An ambiguous identity cannot be joined to a single progress record.
    duplicates.forEach(function (id) { map.set(id, null); });
    return map;
  }
  function profileMatches(profile, catalog) {
    return !!catalog && object(profile) && exact(profile, "schemaVersion") === 2n && profile.currentSeason === catalog.season.id;
  }
  function vaultSeasonMatches(vault, seasonId) {
    var nested = vault?.vault?.seasonId;
    return vault?.seasonId === seasonId && (nested == null || nested === "" || nested === seasonId);
  }
  function vaultMatches(vault, catalog) {
    return !!catalog && object(vault) && vaultSeasonMatches(vault, catalog.season.id) && version(vault) === catalog.support.appVersion;
  }
  function targetDefinition(catalog, operation, issues) {
    if (!catalogOK(catalog, operation.seasonId)) { add(issues, "The qualified " + operation.seasonId + " catalog is unavailable."); return null; }
    var matches = catalog.challenges.filter(function (row) { return object(row) && row.id === operation.id; });
    if (matches.length !== 1 || matches[0].requirementId !== REQUIREMENT ||
        matches[0].className !== operation.className || matches[0].counter !== operation.counter ||
        matches[0].target !== operation.target || matches[0].specificSpecialStat !== operation.specificSpecialStat ||
        own(matches[0], "resource")) {
      add(issues, "The " + operation.title + " catalog definition does not match the qualified operation."); return null;
    }
    return matches[0];
  }
  function exactKeys(record, expected) {
    return object(record) && Object.keys(record).length === expected.length && expected.every(function (key) { return own(record, key); });
  }
  function profileEditReasons(profile, catalog, operation) {
    var reasons = [], definition = targetDefinition(catalog, operation, reasons);
    var title = operation.title;
    if (!object(profile)) { add(reasons, "Import the primary spd.dat seasonal profile."); return reasons; }
    if (exact(profile, "schemaVersion") !== 2n) add(reasons, "Editing requires seasonal profile schema 2.");
    if (profile.currentSeason !== operation.seasonId) add(reasons, "The seasonal profile must name " + operation.seasonId + ".");
    var saved = exact(profile, "saveTime");
    if (saved === null || saved <= 0n) add(reasons, "The seasonal profile needs an exact, positive saveTime; its timestamp will be preserved.");
    if (!nonnegative(profile, "currentLevel") || !nonnegative(profile, "currentTokens"))
      add(reasons, "The seasonal profile has an unsupported rank or token balance.");
    var pending = idSet(profile.completed, "Seasonal pending list", reasons);
    var claimed = idSet(profile.claimed, "Seasonal claimed list", reasons);
    var records = recordsById(profile.allSeasonChallenges, "objectiveID", "Seasonal challenges", reasons);
    var known = new Map();
    if (catalogOK(catalog, operation.seasonId)) catalog.challenges.forEach(function (row) {
      if (!object(row) || typeof row.id !== "string" || known.has(row.id)) add(reasons, "The challenge catalog contains an unsupported or duplicate ID.");
      else known.set(row.id, row);
    });
    if (known.size !== 32) add(reasons, "The qualified catalog must contain all 32 unique challenges for " + operation.seasonId + ".");
    if (records.size !== 32 || Array.from(known.keys()).some(function (id) { return !records.has(id); }))
      add(reasons, "Editing requires a complete profile with all 32 unique catalog challenges.");
    records.forEach(function (record, id) {
      var row = known.get(id);
      if (!row) add(reasons, "The seasonal profile contains an unknown challenge ID: " + id + ".");
      if (!record) return;
      if (typeof record.completed !== "boolean" || !nonnegative(record, "incrementLevel"))
        add(reasons, "Challenge " + id + " has unsupported completion or increment data.");
      var requirements = recordsById(record.requirements, "requirementID", "Requirements for " + id, reasons);
      if (!Array.isArray(record.requirements) || !record.requirements.length) add(reasons, "Challenge " + id + " has no saved requirement.");
      requirements.forEach(function (requirement, requirementId) {
        if (!row || requirementId !== row.requirementId) add(reasons, "Challenge " + id + " has an unknown requirement ID.");
        if (requirement && typeof requirement.satisfied !== "boolean") add(reasons, "Challenge " + id + " has unsupported requirement flags.");
      });
    });
    [pending, claimed].forEach(function (list) {
      if (list) list.forEach(function (id) { if (!known.has(id)) add(reasons, "A seasonal status list contains an unknown challenge ID: " + id + "."); });
    });
    if (pending && claimed) pending.forEach(function (id) {
      if (claimed.has(id)) add(reasons, "A challenge occurs in both the pending and claimed lists.");
    });
    var record = records.get(operation.id), requirement;
    if (!record) add(reasons, "A unique saved " + title + " challenge is required.");
    else {
      if (!exactKeys(record, ["objectiveID", "requirements", "completed", "incrementLevel"]))
        add(reasons, "The " + title + " challenge has an unsupported record shape.");
      if (record.completed !== false || exact(record, "incrementLevel") !== 0n)
        add(reasons, title + " must have false completion and incrementLevel 0.");
      if (Array.isArray(record.requirements) && record.requirements.length === 1) requirement = record.requirements[0];
      var requirementKeys = ["requirementID", "satisfied", operation.counter];
      var incident = operation.className === "RequirementStopIncident";
      if (incident) requirementKeys.push("failedRequirement");
      if (operation.specificSpecialStat) requirementKeys.push("specificSpecialStat", "dwellers");
      if (!exactKeys(requirement, requirementKeys) || requirement.requirementID !== REQUIREMENT)
        add(reasons, title + " requires exactly the qualified r1 counter record.");
      if (incident && requirement?.failedRequirement !== false)
        add(reasons, title + " requires a saved failedRequirement of false.");
      if (operation.specificSpecialStat && (requirement?.specificSpecialStat !== operation.specificSpecialStat ||
          !Array.isArray(requirement.dwellers) || requirement.dwellers.length !== 0))
        add(reasons, title + " requires the saved " + operation.specificSpecialStat + " qualifier and an empty dweller history.");
      if (!requirement || requirement.satisfied !== false) add(reasons, "The " + title + " requirement must have satisfied false.");
      if (!requirement || exact(requirement, operation.counter) !== BigInt(operation.start))
        add(reasons, "The qualified edit requires a saved " + title + " counter of exactly " + operation.start + ".");
    }
    if (pending && pending.has(operation.id)) add(reasons, title + " is already ready to claim; let the game handle its reward.");
    if (claimed && claimed.has(operation.id)) add(reasons, title + " is already claimed.");
    if (!definition) return reasons;
    try { saveJSON.stringify(profile); } catch (e) { add(reasons, "The seasonal profile cannot be preserved exactly: " + e.message); }
    return reasons;
  }
  function editReasons(profile, vault, nvf, catalog, operation, vaultFilename) {
    var reasons = profileEditReasons(profile, catalog, operation);
    checkVaultAndFlags(vault, nvf, operation.seasonId, vaultFilename, reasons);
    return reasons;
  }
  function checkVaultAndFlags(vault, nvf, season, vaultFilename, reasons, paid = false) {
    if (!object(vault)) add(reasons, "Load the matching Vault4.sav snapshot.");
    else {
      if (version(vault) !== "2.7.0") add(reasons, "Editing requires vault appVersion 2.7.0.");
      if (!vaultSeasonMatches(vault, season)) add(reasons, "The loaded vault must name " + season + " without conflicting season IDs.");
      if (season === FEVER && (vault.vault?.VaultMode !== "Normal" || typeof vaultFilename !== "string" || !/^Vault4\.sav$/i.test(vaultFilename)))
        add(reasons, "Editing requires the matching Experimental Vault4.sav.");
      var ticks = exact(vault.timeMgr, "timeSaveDate");
      if (ticks === null || ticks <= 0n) add(reasons, "The vault needs an exact, positive timeSaveDate for snapshot comparison.");
    }
    if (!object(nvf)) add(reasons, "Import the matching nvf.dat flags.");
    else if (!object(nvf.season) || nvf.season.id !== season ||
        !(paid ? [1n, 2n] : [0n]).includes(exact(nvf.season, "type")))
      add(reasons, "The flags must identify " + season + (paid ? " with a Premium pass." : " with type 0."));
  }
  function paidPassClaimAllowed(profile, flags, seasonId) {
    var type = exact(flags?.season, "type");
    if (type !== 1n && type !== 2n) return false;
    var plus = type === 2n, season = profile?.seasonsData?.[seasonId];
    if (season?.isPremium !== true || season.isPremiumPlus !== plus) return false;
    // The global purchase history records ownership. The similarly named
    // vault list tracks purchase-box delivery and is not entitlement data.
    var history = profile?.purchaseHistory?.SeasonPassLunchboxClaims;
    if (!Array.isArray(history)) return false;
    var matches = history.filter(function (entry) { return entry?.ID === seasonId; });
    return matches.length === 1 && matches[0].Premium === true && matches[0].PremiumPlus === plus;
  }
  function counterText(parent, key) {
    if (!object(parent) || !own(parent, key) || typeof parent[key] !== "number" || !Number.isFinite(parent[key]) || parent[key] < 0) return null;
    var whole = integerText(parent, key);
    if (whole !== null) return whole;
    // Serialized resource counters can retain decimal notation even at zero.
    // The displayed approximation leaves the imported token unchanged.
    try { saveJSON.numberToken(parent, key); return "≈" + String(parent[key]); }
    catch (error) { return null; }
  }
  function challengeRows(profile, catalog, joined, issues) {
    var records = joined ? recordsById(profile.allSeasonChallenges, "objectiveID", "Seasonal challenges", issues) : new Map();
    var pending = joined ? idSet(profile.completed, "Seasonal pending list", issues) : null;
    var claimed = joined ? idSet(profile.claimed, "Seasonal claimed list", issues) : null;
    return catalog.challenges.map(function (definition) {
      var record = records.get(definition.id), details = definition.details.slice();
      var row = {id:definition.id, title:definition.title, status:profile ? "Unknown" : "Catalog", progressText:"Saved progress unavailable", target:definition.target,
        unlockDay:definition.unlockDay, tokenReward:definition.tokenReward, details:details, recorded:!!record};
      if (!joined) { if (profile) details.push("This profile does not match the catalog season and schema; saved progress is not joined."); return row; }
      if (claimed && claimed.has(definition.id)) { row.status = "Claimed"; row.progressText = "Recorded in the claimed list"; return row; }
      if (!claimed) { details.push("The claimed list is incomplete or ambiguous."); return row; }
      if (pending && pending.has(definition.id)) { row.status = "Ready to claim"; row.progressText = "Recorded in the pending list"; return row; }
      if (!pending) { details.push("The pending list is incomplete or ambiguous."); return row; }
      if (!records.has(definition.id)) { row.status = "Not recorded"; row.progressText = "No saved challenge record"; return row; }
      if (!record) { details.push("Duplicate challenge records prevent a reliable progress read."); return row; }
      var requirements = recordsById(record.requirements, "requirementID", "Requirements for " + definition.id, issues);
      var requirement = requirements.get(definition.requirementId);
      if (!requirement || !Array.isArray(record.requirements) || record.requirements.length !== 1 ||
          typeof record.completed !== "boolean" || typeof requirement.satisfied !== "boolean") {
        details.push("The saved requirement shape is unsupported."); return row;
      }
      var increment = exact(record, "incrementLevel");
      if (increment === null || increment < 0n) { details.push("The effective target is unknown for this saved increment; the listed target is the catalog baseline."); return row; }
      if (increment > 0n) details.push("This catalog clamps the saved increment to 0 when calculating the target.");
      if (definition.className === "RequirementCollectCaps" && requirement.isAchievement !== false) {
        details.push("The saved achievement mode is absent or unsupported; the ordinary wasteland target cannot be applied."); return row;
      }
      if (definition.className === "RequirementRaiseSpecialLevel") {
        var expectedStat = definition.specificSpecialStat ?? (definition.id === "Enclave_RaiseDwellerIntelligence" ? "Intelligence" : definition.id === "Enclave_RaiseSpecialStat" ? "None" : null);
        if (expectedStat === null || requirement.specificSpecialStat !== expectedStat) {
          details.push("The saved SPECIAL qualifier is absent or differs from the catalog; qualifying progress is unknown."); return row;
        }
      }
      if (!definition.counter) {
        if (catalog.season.id === SEASON || definition.runtimeOnly) {
          row.progressText = "Unknown: the rolling timer is not saved";
          details.push("Runtime progress cannot be reconstructed from this file.");
        }
        return row;
      }
      var counter = definition.resource ? counterText(requirement[definition.counter], definition.resource) : counterText(requirement, definition.counter);
      if (counter === null) { details.push("The saved progress counter is absent or unsupported."); return row; }
      row.progressText = counter + " / " + definition.target;
      if (record.completed || requirement.satisfied) details.push("Component flags indicate completion, but no pending claim is recorded. Let the game reconcile the snapshot.");
      else row.status = "In progress";
      if (counter[0] === "≈") details.push("The decimal shown is approximate; the saved number is unchanged.");
      if (definition.questId) details.push("The challenge observes successful completion of " + definition.questId + ".");
      return row;
    });
  }
  function rewardRows(profile, catalog, joined, track, issues, vaultSlot) {
    var seasonId = catalog.season.id;
    var season = joined && object(profile.seasonsData) && object(profile.seasonsData[seasonId]) ? profile.seasonsData[seasonId] : null;
    var saved = season && season[track + "RewardsList"], records = new Map(), duplicate = new Set(), validRanks = true;
    if (joined && !Array.isArray(saved)) add(issues, "The " + track + " reward claim list is absent or unsupported.");
    if (Array.isArray(saved)) saved.forEach(function (record) {
      var level = exact(record, "levelRequired");
      if (level === null || level < 0n) { validRanks = false; add(issues, "The " + track + " reward list contains an unsupported rank."); return; }
      var key = level.toString();
      if (records.has(key)) { duplicate.add(key); add(issues, "The " + track + " reward list contains duplicate rank " + key + "."); }
      else records.set(key, record);
    });
    return catalog.rewards[track].map(function (definition) {
      var row = {levelRequired:definition.levelRequired, title:definition.title, status:profile ? "Unknown" : "Catalog", claimedSlots:[], claimText:"Saved claims unavailable",
        rewardType:definition.rewardType, valueInt:definition.valueInt, valueString:definition.valueString,
        isPrestige:definition.isPrestige, isActive:definition.isActive, disallowClaimingInExVault:definition.disallowClaimingInExVault};
      if (!joined || !Array.isArray(saved)) return row;
      if (!validRanks) { row.claimText = "Unsupported saved reward list"; return row; }
      var key = String(definition.levelRequired), record = records.get(key);
      if (duplicate.has(key)) { row.claimText = "Duplicate saved claim records"; return row; }
      if (!record) { row.status = "Not recorded"; row.claimText = "No saved claim record"; return row; }
      var slots = new Set(), valid = Array.isArray(record.claimedList);
      if (valid) record.claimedList.forEach(function (slot, index) {
        var exactSlot = exact(record.claimedList, index);
        if (exactSlot === null || exactSlot < 0n || exactSlot > 3n || slots.has(slot)) valid = false;
        else slots.add(slot);
      });
      if (!valid) { row.claimText = "Unsupported vault slot claim list"; add(issues, "The " + track + " reward at rank " + key + " has an invalid or duplicate vault slot."); return row; }
      row.claimedSlots = Array.from(slots);
      row.claimText = row.claimedSlots.length ? "Claimed in " + row.claimedSlots.map(function (slot) { return "Vault" + (slot + 1); }).join(", ") : "No recorded vault claims";
      var rank = exact(profile, "currentLevel");
      if (vaultSlot !== null && slots.has(vaultSlot - 1)) row.status = "Claimed";
      else if (rank !== null && rank < BigInt(definition.levelRequired)) row.status = "Locked by rank";
      else if (vaultSlot === null) row.status = "Vault slot unknown";
      else if (rank !== null) row.status = "Eligibility unknown";
      return row;
    });
  }
  function eventRows(vault, catalog, joined, issues) {
    var data = joined && object(vault.seasonEventData) ? vault.seasonEventData : null;
    var claimed = data ? idSet(data.claimedEvents, "Season event claim list", issues) : null;
    var questManager = joined && object(vault.completedQuestDataManager) ? vault.completedQuestDataManager : null;
    var completed = questManager ? idSet(questManager.completedQuests, "Completed quest list", issues) : null;
    var teams = joined && object(vault.vault) && object(vault.vault.wasteland) && Array.isArray(vault.vault.wasteland.teams) ? vault.vault.wasteland.teams : null;
    var active = new Set();
    if (teams) teams.forEach(function (team) { if (object(team) && typeof team.questName === "string" && team.questName.length) active.add(team.questName); });
    var rooms = joined && object(vault.vault) && Array.isArray(vault.vault.rooms) ? vault.vault.rooms : null;
    var dwellers = joined && object(vault.dwellers) && Array.isArray(vault.dwellers.dwellers) ? vault.dwellers.dwellers : null;
    return catalog.events.map(function (definition) {
      var details = ["Live eligibility is unknown; the game checks season, tutorial, timing and quest conditions.",
        "Authored arrival: day " + definition.unlockDay + ", hour " + definition.unlockHour + ". Minimum delay after timer initialization: " + definition.minimumDays + " days, " + definition.minimumHours + " hours, " + definition.minimumMinutes + " minutes.",
        "Required eligible population: " + definition.population + "."];
      var row = {id:definition.id, name:definition.name, title:definition.title, status:vault ? "Unknown" : "Catalog", progressText:"Live eligibility unknown",
        unlockDay:definition.unlockDay, prerequisite:definition.prerequisite, questToUnlock:definition.questToUnlock, details:details,
        quests:definition.questIds.map(function (id) { return {id:id, status:!joined ? "Unknown" : active.has(id) ? "Recorded expedition" : completed && completed.has(id) ? "Completed" : completed ? "Not recorded as completed" : "Unknown"}; })};
      if (!joined) { if (vault) details.push("This vault does not match the catalog season and appVersion; quest and event records are not joined."); return row; }
      if (claimed && claimed.has(definition.name)) { row.status = "Claimed"; row.progressText = "Event claim recorded; live quest eligibility unknown"; }
      else if (data && exact(data, "currentEvent") === BigInt(definition.id)) { row.status = "Recorded current event"; }
      if (data) {
        details.push("Saved event cursor: " + (integerText(data, "currentEvent") || "unknown") + ".");
        if (typeof data.nextEventTime === "string") details.push("Saved nextEventTime: " + data.nextEventTime + " (local game text; no browser countdown).");
        if (typeof data.areAllSeasonEventsClaimed === "boolean") details.push("Saved all-events-claimed flag: " + data.areAllSeasonEventsClaimed + ".");
        if (typeof data.isNewQuestUnlocked === "boolean") details.push("Saved new-quest indicator: " + data.isNewQuestUnlocked + ".");
      } else details.push("Season event state is absent from this snapshot.");
      if (definition.prerequisite) details.push("Exact prerequisite " + definition.prerequisite + ": " + (!completed ? "unknown" : completed.has(definition.prerequisite) ? "completion recorded" : "completion not recorded") + ".");
      else details.push("The first event requires an Overseer's Office; there is no quest prerequisite.");
      if (rooms) details.push("Saved room records: " + rooms.length + "; Overseer's Office eligibility is unknown without the game's room-type check.");
      if (dwellers) details.push("Saved dweller records: " + dwellers.length + "; this is not the game's eligible population calculation.");
      details.push(teams ? "Recorded quest expeditions in this chain: " + definition.questIds.filter(function (id) { return active.has(id); }).length + "." : "Quest expedition state is unavailable.");
      return row;
    });
  }
  function seasonId(value) { return typeof value === "string" && value.length ? value : null; }
  function inspect(profile, vault, nvf, catalog, objectiveId = DEFAULT_OPERATION, vaultFilename, extraCatalogs = []) {
    var issues = [], validEnclave = catalogOK(catalog);
    var catalogs = validEnclave ? [catalog] : [];
    if (Array.isArray(extraCatalogs)) catalogs.push(...extraCatalogs.filter(function (candidate) {
      return catalogShape(candidate) && ultraciteSeasons.has(candidate.season.id);
    }));
    var flagsSeasonId = seasonId(nvf?.season?.id), flagsType = exact(nvf?.season, "type");
    var profileSeasonId = seasonId(profile?.currentSeason), vaultSeasonId = seasonId(vault?.seasonId);
    var requestedId = profileSeasonId || flagsSeasonId || vaultSeasonId;
    var flagsCatalog = catalogs.find(function (candidate) { return candidate.season.id === flagsSeasonId; });
    var selectedCatalog = catalogs.find(function (candidate) { return candidate.season.id === requestedId; });
    var editOperations = operations.filter(function (entry) {
      if (requestedId === FEVER) return entry.seasonId === FEVER && !!targetDefinition(selectedCatalog, entry, []);
      return !ultraciteSeasons.has(requestedId) && entry.seasonId === SEASON;
    });
    var feverEditable = requestedId === FEVER && editOperations.length > 0;
    var readOnly = ultraciteSeasons.has(requestedId) && !feverEditable;
    var writerCatalog = feverEditable ? selectedCatalog : catalog;
    var selectedOperation = readOnly ? null : operationFor(objectiveId ?? DEFAULT_OPERATION);
    var operation = editOperations.includes(selectedOperation) ? selectedOperation : editOperations[0];
    var readCatalog = selectedCatalog || (!readOnly && validEnclave ? catalog : null);
    var joined = profileMatches(profile, readCatalog), vaultJoined = vaultMatches(vault, readCatalog);
    // Reward claims use zero-based slots. The imported filename supplies the
    // display context independently of the stricter Fever edit filename check.
    var slotName = vaultJoined && typeof vaultFilename === "string" && /^Vault([1-4])\.(?:sav(?:\.bkp)?|bkp|json)$/i.exec(vaultFilename);
    var rewardSlot = slotName ? Number(slotName[1]) : null;
    if (!readCatalog) add(issues, readOnly ? "The Ultracite Fever catalog is unavailable." : "The qualified Enclave catalog is unavailable.");
    if (profile && !joined) add(issues, "The seasonal profile's schema or current season is unsupported; catalog progress and claims are not joined.");
    if (vault && !vaultJoined) add(issues, "The vault's season or appVersion does not match this catalog. The vault slot and quest records are unavailable.");
    if (nvf && (!flagsCatalog || !flagPasses.has(flagsType)))
      add(issues, "The imported flags contain an unsupported season ID or type.");
    if (profileSeasonId && flagsSeasonId && profileSeasonId !== flagsSeasonId)
      add(issues, "spd.dat and nvf.dat identify different seasons.");
    var saved = exact(profile, "saveTime"), vaultSaved = exact(vault && vault.timeMgr, "timeSaveDate"), gap = null;
    if (joined && vaultJoined && saved !== null && vaultSaved !== null) {
      var delta = saved > vaultSaved ? saved - vaultSaved : vaultSaved - saved;
      gap = (delta / 10000000n).toString() + "." + (delta % 10000000n).toString().padStart(7, "0");
    }
    var reasons = operation ? editReasons(profile, vault, nvf, writerCatalog, operation, vaultFilename) :
      ["This Ultracite Fever profile is read-only."];
    var pendingSummary = joined ? idSet(profile.completed, "Seasonal pending list", issues) : null;
    var claimedSummary = joined ? idSet(profile.claimed, "Seasonal claimed list", issues) : null;
    var result = {supported:joined, issues:issues, summary:{profileLoaded:!!profile, vaultLoaded:!!vault, nvfLoaded:!!nvf, readOnly:readOnly,
      seasonId:requestedId || readCatalog?.season.id || null,
      seasonTitle:(requestedId ? selectedCatalog : readCatalog)?.season.title || null,
      flagsSeasonId:flagsSeasonId, flagsSeasonType:flagsType === null ? null : flagsType.toString(), flagsPass:flagPasses.get(flagsType) ?? null,
      schemaVersion:integerText(profile, "schemaVersion"), appVersion:version(vault),
      rank:joined ? integerText(profile, "currentLevel") : null, tokens:joined ? integerText(profile, "currentTokens") : null,
      saveTime:saved === null ? null : saved.toString(), vaultSaveTime:vaultSaved === null ? null : vaultSaved.toString(), pairGapSeconds:gap,
      testedBuild:readCatalog?.support.steamBuild ?? null, testedSlot:feverEditable ? 4 : readCatalog?.support.vaultSlot ?? null, rewardSlot:rewardSlot,
      pendingCount:pendingSummary ? pendingSummary.size : null,
      claimedCount:claimedSummary ? claimedSummary.size : null},
      challenges:[], rewards:{free:[], premium:[]}, events:[], edit:{ok:!reasons.length, reasons:reasons,
        options:editOperations.map(function (entry) { return {id:entry.id, title:entry.title}; }),
        operationId:operation?.id ?? null, seasonId:operation?.seasonId ?? null,
        steamBuild:operation ? writerCatalog?.support.steamBuild ?? null : null,
        appVersion:operation ? writerCatalog?.support.appVersion ?? null : null, vaultSlot:operation ? 4 : null,
        title:operation?.title, start:operation?.start, targets:operation ? [operation.target - 1, operation.target] : [],
        oneAway:operation?.oneAway, action:operation?.action}};
    if (readCatalog) {
      result.challenges = challengeRows(profile, readCatalog, joined, issues);
      result.rewards.free = rewardRows(profile, readCatalog, joined, "free", issues, rewardSlot);
      result.rewards.premium = rewardRows(profile, readCatalog, joined, "premium", issues, rewardSlot);
      result.events = eventRows(vault, readCatalog, vaultJoined, issues);
    }
    return result;
  }
  function expectedEdit(original, target, catalog, operation) {
    if (target !== operation.target - 1 && target !== operation.target)
      throw Error("Only the qualified " + operation.title + " targets " + (operation.target - 1) + " and " + operation.target + " are supported.");
    var reasons = profileEditReasons(original, catalog, operation);
    if (reasons.length) throw Error(reasons.join(" "));
    var clone = saveJSON.parse(saveJSON.stringify(original));
    var record = clone.allSeasonChallenges.find(function (row) { return row.objectiveID === operation.id; });
    saveJSON.setInteger(record.requirements[0], operation.counter, BigInt(target));
    return clone;
  }
  function verifyExport(original, exported, target, catalog, objectiveId = DEFAULT_OPERATION) {
    var expected = expectedEdit(original, target, catalog, operationFor(objectiveId));
    var actual = typeof exported === "string" ? saveJSON.parse(exported) : exported;
    if (saveJSON.stringify(actual) !== saveJSON.stringify(expected)) throw Error("Seasonal export verification failed: the output must contain exactly the one intended counter change.");
    return true;
  }
  function prepareProgress(profile, vault, nvf, target, catalog, objectiveId, vaultFilename) {
    var operation = operationFor(objectiveId);
    var reasons = editReasons(profile, vault, nvf, catalog, operation, vaultFilename);
    if (reasons.length) throw Error(reasons.join(" "));
    var changed = expectedEdit(profile, target, catalog, operation), text = saveJSON.stringify(changed);
    verifyExport(profile, text, target, catalog, operation.id);
    var path = "allSeasonChallenges[objectiveID=" + operation.id + "].requirements[requirementID=" + REQUIREMENT + "]." + operation.counter;
    return {profile:changed, text:text, title:operation.title, diff:{path:path, before:operation.start, after:target},
      qualification:"Qualified on Steam build 25639016, appVersion 2.7.0, " + operation.seasonId +
        ", Vault4. The loaded files do not independently prove binary build or snapshot provenance. A fresh offline game process evaluates completion; claim rewards in game."};
  }
  function prepareSellJunk(profile, vault, nvf, target, catalog) {
    return prepareProgress(profile, vault, nvf, target, catalog, DEFAULT_OPERATION);
  }
  function feverRewards(profile, track) {
    return profile?.seasonsData?.[FEVER]?.[track + "RewardsList"];
  }

  var freeRewardSpecs = new Map([
    ["lunchbox", {rank:2, title:"Rank 2 Free lunchbox", action:"Prepare lunchbox claim", balance:"Unopened box total",
      quantity:1, valueString:"regular", boxType:0, boxDeck:"Normal", inspectAmount:inspectLunchboxCount, apply:applyLunchbox}],
    ["caps", {rank:3, title:"Rank 3 Free 700 Caps", action:"Prepare 700 Caps claim", balance:"Vault Caps",
      quantity:700, valueString:"none", inspectAmount:inspectCapsBalance, apply:applyCaps}],
    ["uniform", {rank:5, title:"Rank 5 Free RobCo Factory Uniform", action:"Prepare uniform claim", balance:"Stored uniform count",
      quantity:1, rewardType:"outfit", valueInt:0, valueString:"RobCoFactoryUniform", itemType:"Outfit", guideSection:"outfits",
      guideCode:"165", collectedStat:"collectedOutfits", inspectAmount:inspectStoredItemCount, apply:applyStoredItem}],
    ["handy-7", {rank:7, title:"Rank 7 Free Mr. Handy", action:"Prepare Mr. Handy claim", balance:"Unopened box total",
      quantity:1, rewardType:"lunchbox", valueInt:0, valueString:"mrhandy", boxType:1, boxDeck:"Normal",
      inspectAmount:inspectLunchboxCount, apply:applyLunchbox}],
    ["burnmaster", {rank:8, title:"Rank 8 Free Burnmaster", action:"Prepare Burnmaster claim", balance:"Stored Burnmaster count",
      quantity:1, rewardType:"weapon", valueInt:0, valueString:"Flamer_Burnmaster", itemType:"Weapon", guideSection:"weapons",
      guideCode:"40", collectedStat:"collectedWeapons", inspectAmount:inspectStoredItemCount, apply:applyStoredItem}],
    ["lunchboxes-10", {rank:10, title:"Rank 10 Free 3 lunchboxes", action:"Prepare lunchbox bundle claim", balance:"Unopened box total",
      quantity:3, rewardType:"lunchbox", valueString:"regular", boxType:0, boxDeck:"Normal",
      inspectAmount:inspectLunchboxCount, apply:applyLunchbox}],
    ["pet-carrier", {rank:12, title:"Rank 12 Free pet carrier", action:"Prepare pet carrier claim", balance:"Unopened box total",
      quantity:1, rewardType:"lunchbox", valueString:"petcarrier", boxType:2, boxDeck:"Normal",
      inspectAmount:inspectLunchboxCount, apply:applyLunchbox}],
    ["caps-13", {rank:13, title:"Rank 13 Free 3,000 Caps", action:"Prepare 3,000 Caps claim", balance:"Vault Caps",
      quantity:3000, rewardType:"caps", valueString:"none", inspectAmount:inspectCapsBalance, apply:applyCaps}],
    ["macaw", Object.assign({rank:15, title:"Rank 15 Free Scarlet Macaw", action:"Prepare Scarlet Macaw claim", balance:"Stored Scarlet Macaw count"},
      petRewardDelivery("scarletmacaw_r", "breeds", "22", {uniqueName:"Oscar", bonusValue:37}))],
    ["sturdy-gear", {rank:17, title:"Rank 17 Free Sturdy Wasteland Gear", action:"Prepare gear claim", balance:"Stored Sturdy Wasteland Gear count",
      quantity:1, rewardType:"outfit", valueInt:0, valueString:"HazmatSuit_Sturdy", itemType:"Outfit", guideSection:"outfits",
      guideCode:"43", collectedStat:"collectedOutfits", inspectAmount:inspectStoredItemCount, apply:applyStoredItem}],
    ["lunchboxes-18", {rank:18, title:"Rank 18 Free 3 lunchboxes", action:"Prepare lunchbox bundle claim", balance:"Unopened box total",
      quantity:3, rewardType:"lunchbox", valueString:"regular", boxType:0, boxDeck:"Normal",
      inspectAmount:inspectLunchboxCount, apply:applyLunchbox}],
    ["handy-20", {rank:20, title:"Rank 20 Free Mr. Handy", action:"Prepare Mr. Handy claim", balance:"Unopened box total",
      quantity:1, rewardType:"lunchbox", valueString:"mrhandy", boxType:1, boxDeck:"Normal",
      inspectAmount:inspectLunchboxCount, apply:applyLunchbox}]
  ]);
  var freeRewardOptions = Object.freeze(Array.from(freeRewardSpecs, function ([id, spec]) {
    return Object.freeze({id:id, rank:spec.rank, title:spec.title, action:spec.action, balance:spec.balance});
  }));
  var premiumRewardSpecs = buildPremiumRewardSpecs();
  var passRewardOptions = Object.freeze(freeRewardOptions.concat(Array.from(premiumRewardSpecs, function ([id, spec]) {
    return Object.freeze({id:id, rank:spec.rank, title:spec.title, action:spec.action, balance:spec.balance});
  })));

  function inspectPassReward(profile, vault, flags, catalog, vaultFilename, rewardId) {
    var spec = freeRewardSpecs.get(rewardId) || premiumRewardSpecs.get(rewardId);
    if (!spec) return {ok:false, reasons:["Choose a supported pass reward."], before:null};

    var reasons = [], rank = spec.rank, exactRank = BigInt(rank), track = spec.track || "free";
    var paidClaim = track === "premium", trackName = paidClaim ? "Premium" : "Free";
    var definitions = catalogOK(catalog, FEVER) ? catalog.rewards[track].filter(function (reward) {
      return reward?.levelRequired === rank;
    }) : [];
    var definition = definitions[0];
    if (definitions.length !== 1 || definition.rewardType !== (spec.rewardType ?? rewardId) || definition.valueInt !== (spec.valueInt ?? spec.quantity) ||
        definition.valueString !== spec.valueString || definition.isPrestige !== !!spec.prestige || definition.isActive !== true ||
        definition.disallowClaimingInExVault !== false)
      add(reasons, "The qualified Ultracite Fever rank " + rank + " " + trackName + " catalog entry is unavailable.");

    if (!object(profile) || exact(profile, "schemaVersion") !== 2n || profile.currentSeason !== FEVER)
      add(reasons, "Import the schema 2 spd.dat profile for " + FEVER + ".");
    var earnedRank = exact(profile, "currentLevel");
    if (earnedRank === null || earnedRank < exactRank || earnedRank > 25n)
      add(reasons, "The seasonal profile must have earned rank " + rank + ".");
    var saved = exact(profile, "saveTime");
    if (saved === null || saved <= 0n)
      add(reasons, "The seasonal profile needs an exact, positive saveTime.");
    var paidPass = paidPassClaimAllowed(profile, flags, FEVER);
    if (paidClaim && !paidPass)
      add(reasons, "Import matching flags and a profile that already records ownership of this Premium pass.");
    checkVaultAndFlags(vault, flags, FEVER, vaultFilename, reasons, paidClaim || paidPass);

    var rewards = feverRewards(profile, track);
    var matches = Array.isArray(rewards) ? rewards.filter(function (reward) {
      return exact(reward, "levelRequired") === exactRank;
    }) : [];
    var claimedSlots = new Set();
    if (matches.length !== 1 || !rewards.every(function (reward) { return nonnegative(reward, "levelRequired"); }) ||
        !exactKeys(matches[0], ["levelRequired", "claimedList"]) || !Array.isArray(matches[0].claimedList))
      add(reasons, "The profile must have one supported rank " + rank + " " + trackName + " reward record.");
    else {
      var list = matches[0].claimedList;
      for (var [index, slot] of list.entries()) {
        var savedSlot = exact(list, index);
        if (savedSlot === null || savedSlot < 0n || savedSlot > 3n || Object.is(slot, -0) || claimedSlots.has(slot))
          add(reasons, "The rank " + rank + " " + trackName + " reward has an invalid or duplicate claim slot.");
        else claimedSlots.add(slot);
      }
      if (claimedSlots.has(3)) add(reasons, "The rank " + rank + " " + trackName + " reward has already been claimed in Vault4.");
    }

    var amount = spec.inspectAmount(vault, reasons, spec, paidPass);
    if (!reasons.length) {
      try {
        saveJSON.stringify(profile);
        saveJSON.stringify(vault);
      } catch (error) {
        add(reasons, "The profile and vault cannot be preserved exactly. " + error.message);
      }
    }
    return {ok:!reasons.length, reasons:reasons,
      before:reasons.length ? null : {amount:amount, claimedSlots:Array.from(claimedSlots)}};
  }

  function inspectLunchboxCount(vault, reasons, spec, paidPass) {
    var boxes = vault?.vault, boxCount = exact(boxes, "LunchBoxesCount");
    var types = boxes?.LunchBoxesByType, decks = boxes?.LunchBoxDeckNames;
    if (boxCount === null || boxCount < 0n || boxCount + BigInt(spec.quantity) > 2147483647n || Object.is(boxes.LunchBoxesCount, -0) ||
        !Array.isArray(types) || boxCount !== BigInt(types.length) || !Array.isArray(decks) || decks.length !== types.length)
      add(reasons, "The vault needs an aligned ordinary lunchbox count, type list and deck list.");
    else {
      for (var [index, type] of types.entries()) {
        var savedType = exact(types, index);
        var ordinary = savedType !== null && savedType >= 0n && savedType <= (paidPass ? 7n : 3n) && savedType !== 5n && decks[index] === "Normal";
        var savedBonus = paidPass && savedType === 5n && typeof decks[index] === "string" &&
          /^UltraciteFever_(?:Base|Premium|Upgrade)$/.test(decks[index]);
        if (Object.is(type, -0) || (!ordinary && !savedBonus)) {
          add(reasons, paidPass ? "The vault has an unsupported box type or deck association." : "The vault needs ordinary box types and Normal decks.");
          break;
        }
      }
    }
    var claims = boxes?.SeasonPassLunchboxClaims;
    var history = claims?.SeasonPassLunchboxClaims;
    if (!exactKeys(claims, ["SeasonPassLunchboxClaims"]) || !Array.isArray(history) || (!paidPass && history.length !== 0) ||
        history.some(function (entry) {
          return !exactKeys(entry, ["ID", "Premium", "PremiumPlus"]) || typeof entry.ID !== "string" || !entry.ID ||
            typeof entry.Premium !== "boolean" || typeof entry.PremiumPlus !== "boolean" || (entry.PremiumPlus && !entry.Premium);
        }))
      add(reasons, paidPass ? "The vault needs its saved purchase box history." : "The vault needs the supported empty seasonal lunchbox claim record.");
    return Number(boxCount);
  }

  function applyLunchbox(vault, after, spec) {
    vault.vault.LunchBoxesCount = after;
    for (var index = 0; index < spec.quantity; index++) {
      vault.vault.LunchBoxesByType.unshift(spec.boxType);
      vault.vault.LunchBoxDeckNames.unshift(spec.boxDeck);
    }
  }

  function exactResourceAmount(ledger, resource = "Nuka") {
    var amount = ledger?.[resource];
    // Native resource balances are single-precision and may have decimal zeroes in JSON.
    if (!object(ledger) || !own(ledger, resource) || !Number.isSafeInteger(amount) ||
        Math.fround(amount) !== amount || Object.is(amount, -0) ||
        !/^(?:0|[1-9]\d*)(?:\.0+)?$/.test(saveJSON.numberToken(ledger, resource))) return null;
    return amount;
  }

  function canAddResource(amount, gain) {
    if (amount === null) return false;
    var after = amount + gain;
    return Number.isSafeInteger(after) && Math.fround(after) === after;
  }

  function inspectCapsBalance(vault, reasons, spec) {
    var valueInt = spec.quantity, amount = exactResourceAmount(vault?.vault?.storage?.resources);
    if (!canAddResource(amount, valueInt))
      add(reasons, "The vault needs a nonnegative whole Caps balance that can accept exactly " + valueInt + " Caps.");
    var stats = vault?.StatsWindow?.vaultData;
    var previous = exactResourceAmount(stats?.previousVResources);
    var collected = exactResourceAmount(stats?.collectedRes);
    if (previous === null || !canAddResource(collected, valueInt))
      add(reasons, "The vault needs exact saved Caps statistics that can record the full reward.");
    else if (amount !== null && previous !== amount)
      add(reasons, "The vault's Caps balance and saved previous Caps total differ.");
    return amount;
  }

  function applyCaps(vault, after) {
    var wallet = vault.vault.storage.resources;
    var stats = vault.StatsWindow.vaultData;
    var gain = after - wallet.Nuka;
    wallet.Nuka = after;
    stats.collectedRes.Nuka += gain;
    // The next native resource update measures new gains from this snapshot.
    stats.previousVResources.Nuka = after;
  }

  function inspectStimpacks(vault, reasons, spec) {
    var amount = exactResourceAmount(vault?.vault?.storage?.resources, "StimPack");
    if (!canAddResource(amount, spec.quantity))
      add(reasons, "The vault needs an exact Stimpak count that can accept the full reward.");
    return amount;
  }

  function applyStimpacks(vault, after) {
    vault.vault.storage.resources.StimPack = after;
  }

  function inspectThemeParts(vault, reasons, spec) {
    if (reasons.length) return null;
    if (typeof vaultRoomCapacity === "undefined" || typeof overseerOps === "undefined") {
      add(reasons, "Vault theme verification is unavailable.");
      return null;
    }
    var guide = vault.survivalW, themes = guide?.collectedThemes?.themeList;
    if (!Array.isArray(themes) || themes.some(function (item) { return !object(item) || typeof item.id !== "string" || item.type !== "Theme"; })) {
      add(reasons, "The vault needs a supported Survival Guide theme list.");
      return null;
    }
    if (!Array.isArray(guide.recipes) || guide.recipes.some(function (id) { return typeof id !== "string" || !id; }))
      add(reasons, "The vault needs a supported Survival Guide recipe list.");
    try {
      var storage = vaultRoomCapacity.project(vault, "Storage", [], null, true);
      if (storage.used >= storage.before) add(reasons, "Make one inventory slot available before claiming this theme.");
    } catch (error) { add(reasons, error.message); }
    var matching = themes.filter(function (theme) { return theme.id === spec.valueString; });
    if (!matching.length) return 0;
    var data = matching[0].extraData, count = exact(data, "partsCollectedCount");
    if (matching.length !== 1 || count === null || count < 0n || count > 2147483647n ||
        ["IsCraftingInProgress", "IsCrafted", "IsClaimed", "IsClaimedInCraftingRoom", "IsNew"].some(function (key) {
          return typeof data?.[key] !== "boolean";
        }) || data.IsCraftingInProgress)
      add(reasons, "The vault has an unsupported or active copy of this theme recipe.");
    return Number(count);
  }

  function applyTheme(vault, after, spec) {
    var themes = vault.survivalW.collectedThemes.themeList;
    var existing = themes.find(function (theme) { return theme.id === spec.valueString; });
    if (existing) {
      if (existing.extraData.partsCollectedCount >= 9) return;
      existing.extraData.partsCollectedCount = after;
    } else {
      var item = overseerOps.makeItem(spec.valueString, "Theme");
      item.extraData = {partsCollectedCount:after, IsCraftingInProgress:false, IsCrafted:spec.exterior,
        IsClaimed:false, IsClaimedInCraftingRoom:spec.exterior, IsNew:true};
      themes.push(item);
    }
    vault.survivalW.recipes.push(spec.valueString);
  }

  function inspectRewardDweller(vault, reasons, spec) {
    if (reasons.length) return null;
    var guide = vault.survivalW;
    for (var [section, id] of spec.discovery) {
      var entries = guide?.[section];
      if (!Array.isArray(entries) || entries.some(function (entry) { return typeof entry !== "string" || !/^[NO].+/.test(entry); }) ||
          entries.filter(function (entry) { return guideEntryMatches(entry, id); }).length > 1)
        add(reasons, "The vault needs an unambiguous Survival Guide " + section + " list.");
    }
    var stats = vault.StatsWindow?.vaultData;
    for (var key of ["collectedWeapons", "collectedOutfits"]) {
      var n = exact(stats, key);
      if (n === null || n < 0n || n >= 2147483647n)
        add(reasons, "The vault needs exact saved outfit and weapon statistics.");
    }
    try {
      if (typeof overseerOps === "undefined" || typeof overseerCatalog === "undefined" || typeof dwellerBatch === "undefined")
        throw Error("The named-dweller catalog is unavailable.");
      overseerOps.create(saveJSON.parse(saveJSON.stringify(vault)), overseerCatalog, {uniqueId:spec.uniqueId});
    } catch (error) { add(reasons, error.message); }
    return vault.dwellerSpawner?.dwellersWaiting?.length ?? null;
  }

  function applyRewardDweller(vault, after, spec) {
    var dweller = overseerOps.create(vault, overseerCatalog, {uniqueId:spec.uniqueId});
    // The installed build draws legendary arrivals at levels 20–45. Use
    // the lowest native level for a reproducible reward and paired readback.
    var level = 20;
    dwellerBatch.applyLevel(dweller, level);
    Object.keys(spec.outfitMods).forEach(function (stat) { dweller.stats.stats[stat].mod = spec.outfitMods[stat]; });
    var endurance = dweller.stats.stats[3];
    var maxHealth = 105 + (level - 1) * (2.5 + (endurance.value + endurance.mod) * 0.5);
    Object.assign(dweller.health, {maxHealth:maxHealth, healthValue:maxHealth, lastLevelUpdated:level});
    for (var [section, id] of spec.discovery) {
      var entries = vault.survivalW[section];
      if (!entries.some(function (entry) { return guideEntryMatches(entry, id); })) entries.push("N" + id);
    }
    vault.StatsWindow.vaultData.collectedOutfits++;
    vault.StatsWindow.vaultData.collectedWeapons++;
  }

  function buildPremiumRewardSpecs() {
    var specs = new Map();
    function addSpec(rank, name, balance, delivery) {
      var prestige = rank > 20;
      specs.set("premium-" + rank, Object.assign({rank:rank, track:"premium", prestige:prestige,
        title:(prestige ? "Prestige rank " : "Rank ") + rank + " Premium " + name,
        action:"Prepare " + name + " claim", balance:balance}, delivery));
    }
    function boxes(rank, name, quantity, type, variant) {
      addSpec(rank, name, "Unopened box total", {rewardType:"lunchbox", quantity:quantity,
        valueString:variant, boxType:type, boxDeck:"Normal", inspectAmount:inspectLunchboxCount, apply:applyLunchbox});
    }
    function item(rank, name, type, id, code) {
      var weapon = type === "Weapon";
      addSpec(rank, name, "Copies in storage", {rewardType:type.toLowerCase(), valueInt:0,
        valueString:id, quantity:1, itemType:type, guideSection:weapon ? "weapons" : "outfits",
        guideCode:code, collectedStat:weapon ? "collectedWeapons" : "collectedOutfits",
        inspectAmount:inspectStoredItemCount, apply:applyStoredItem});
    }
    function stimpacks(rank, quantity) {
      addSpec(rank, quantity + " Stimpaks", "Vault Stimpaks", {rewardType:"stimpack", quantity:quantity,
        valueString:"none", inspectAmount:inspectStimpacks, apply:applyStimpacks});
    }
    function theme(rank, name, id, exterior) {
      addSpec(rank, name, "Saved recipe parts", {rewardType:"theme", valueString:id,
        quantity:9, valueInt:0, exterior:exterior, inspectAmount:inspectThemeParts, apply:applyTheme,
        nextAmount:function (before) { return before < 9 ? before + 9 : before; }});
    }
    function dweller(rank, name, id, rewardId, outfitMods, outfitCode, weaponCode) {
      addSpec(rank, name, "Entrance queue", {rewardType:"dweller", valueInt:3, valueString:rewardId, quantity:1,
        uniqueId:id, outfitMods:outfitMods, discovery:[["dwellers", id], ["outfits", outfitCode], ["weapons", weaponCode]],
        inspectAmount:inspectRewardDweller, apply:applyRewardDweller});
    }
    stimpacks(1, 3);
    item(2, "Ultracite Sword", "Weapon", "UltraciteSword1", "249");
    boxes(3, "lunchbox", 1, 0, "regular");
    theme(4, "Ultracite exterior theme", "ExteriorUltracite", true);
    addSpec(5, "Rottweiler", "Copies in storage", petRewardDelivery("rottweiler_r", "breeds", "9"));
    item(6, "Sturdy Battle Armor", "Outfit", "BattleArmor_Sturdy", "8");
    item(7, "Ultracite Plasma Rifle", "Weapon", "UltracitePlasma1", "251");
    stimpacks(8, 8);
    dweller(9, "Scribe Valdez", "L_ScribeValdez", "Scribe Valdez", {4:3, 6:2}, "93", "80");
    item(10, "Ultracite Terror Sword", "Weapon", "UltraciteSword2", "250");
    boxes(11, "pet carrier", 1, 2, "petcarrier");
    item(12, "Heavy Leather Armor", "Outfit", "WandererArmor_Heavy", "107");
    item(13, "Ultracite Gatling Laser", "Weapon", "UltraciteGatling1", "248");
    boxes(14, "Mr. Handy", 1, 1, "mrhandy");
    item(15, "Optimized Ultracite Plasma Rifle", "Weapon", "UltracitePlasma2", "246");
    addSpec(16, "Havana Brown", "Copies in storage", petRewardDelivery("havanabrown_l", "pets", "83"));
    dweller(17, "Vault 76 Overseer", "L_Vault76Overseer", "76 Overseer", {2:5}, "105", "196");
    boxes(18, "five lunchboxes", 5, 0, "regular");
    item(19, "Maximized Ultracite Gatling Laser", "Weapon", "UltraciteGatling2", "247");
    theme(20, "Ultracite weapons workshop theme", "WeaponFactory_Ultracite", false);
    [21, 22, 23, 24, 25].forEach(function (rank) { boxes(rank, "lunchbox", 1, 0, "regular"); });
    return specs;
  }

  function petRewardDelivery(id, guideSection, guideCode, observedRoll) {
    var pets = typeof shelterPetCatalog === "undefined" ? null : shelterPetCatalog.pets;
    var pet = Array.isArray(pets) && pets.find(function (definition) { return definition.id === id; });
    var name = observedRoll?.uniqueName ?? pet?.name;
    var bonusValue = observedRoll?.bonusValue ?? pet?.min;
    var data = pet && typeof name === "string" && name.trim() && typeof pet.bonus === "string" && pet.bonus &&
      Number.isFinite(pet.min) && Number.isFinite(pet.max) && Number.isFinite(bonusValue) &&
      bonusValue >= pet.min && bonusValue <= pet.max ? {uniqueName:name, bonus:pet.bonus, bonusValue:bonusValue} : null;
    return {quantity:1, valueInt:0, rewardType:"pet", valueString:id, itemType:"Pet", guideSection:guideSection,
      guideCode:guideCode, collectedStat:"collectedPets", petData:data, inspectAmount:inspectStoredItemCount, apply:applyStoredItem};
  }

  function storedItemMatches(item, spec) {
    return item.id === spec.valueString && item.type === spec.itemType && item.extraData?.isRecipe !== true;
  }

  function guideEntryMatches(entry, code) {
    return entry === "N" + code || entry === "O" + code;
  }

  function inspectStoredItemCount(vault, reasons, spec) {
    if (reasons.length) return null;
    if (spec.itemType === "Pet" && spec.petData === null) {
      add(reasons, "The qualified pet definition is unavailable.");
      return null;
    }
    if (typeof vaultRoomCapacity === "undefined" || typeof overseerOps === "undefined") {
      add(reasons, "Vault inventory verification is unavailable.");
      return null;
    }
    try {
      var capacity = vaultRoomCapacity.project(vault, "Storage", [], null, true);
      if (capacity.used >= capacity.before)
        add(reasons, "Make one inventory slot available for this reward in the game first.");
    } catch (error) {
      add(reasons, error.message);
      return null;
    }

    var guide = vault.survivalW?.[spec.guideSection];
    if (!Array.isArray(guide) || guide.some(function (entry) { return typeof entry !== "string" || !/^[NO].+/.test(entry); }) ||
        guide.filter(function (entry) { return guideEntryMatches(entry, spec.guideCode); }).length > 1)
      add(reasons, "The vault needs a supported Survival Guide " + spec.itemType.toLowerCase() + " list.");
    var stats = vault.StatsWindow?.vaultData, collected = exact(stats, spec.collectedStat);
    if (collected === null || collected < 0n || collected >= 2147483647n || Object.is(stats[spec.collectedStat], -0))
      add(reasons, "The vault needs an exact lifetime " + spec.itemType.toLowerCase() + " count with room for one more.");
    return vault.vault.inventory.items.filter(function (item) { return storedItemMatches(item, spec); }).length;
  }

  function applyStoredItem(vault, _after, spec) {
    var items = vault.vault.inventory.items;
    var first = items.findIndex(function (item) { return storedItemMatches(item, spec); });
    var item = overseerOps.makeItem(spec.valueString, spec.itemType);
    if (spec.petData) item.extraData = Object.assign({}, spec.petData);
    // Match the game's order by grouping copies and prepending new types.
    items.splice(Math.max(0, first), 0, item);
    vault.StatsWindow.vaultData[spec.collectedStat]++;
    var guide = vault.survivalW[spec.guideSection];
    if (!guide.some(function (entry) { return guideEntryMatches(entry, spec.guideCode); })) guide.push("N" + spec.guideCode);
  }

  function preparePassReward(profile, vault, flags, catalog, vaultFilename, rewardId) {
    var edit = inspectPassReward(profile, vault, flags, catalog, vaultFilename, rewardId);
    if (!edit.ok) throw Error(edit.reasons.join(" "));
    var spec = freeRewardSpecs.get(rewardId) || premiumRewardSpecs.get(rewardId), rank = BigInt(spec.rank);
    var nextProfile = saveJSON.parse(saveJSON.stringify(profile));
    var nextVault = saveJSON.parse(saveJSON.stringify(vault));
    var reward = feverRewards(nextProfile, spec.track || "free").find(function (entry) {
      return exact(entry, "levelRequired") === rank;
    });
    reward.claimedList.push(3);
    var after = spec.nextAmount ? spec.nextAmount(edit.before.amount) : edit.before.amount + spec.quantity;
    spec.apply(nextVault, after, spec, nextProfile);
    return {vault:nextVault, profile:nextProfile, before:edit.before, after:after};
  }

  function verifyPassRewardExport(originalProfile, originalVault, exportedProfile, exportedVault, flags, catalog, vaultFilename, rewardId) {
    var expected = preparePassReward(originalProfile, originalVault, flags, catalog, vaultFilename, rewardId);
    var actualProfile = typeof exportedProfile === "string" ? saveJSON.parse(exportedProfile) : exportedProfile;
    var actualVault = typeof exportedVault === "string" ? saveJSON.parse(exportedVault) : exportedVault;
    if (saveJSON.stringify(actualProfile) !== saveJSON.stringify(expected.profile) ||
        saveJSON.stringify(actualVault) !== saveJSON.stringify(expected.vault))
      throw Error("Pass reward export verification failed. Both files must contain exactly the intended reward changes.");
    return true;
  }

  return {defaultOperation:DEFAULT_OPERATION, inspect:inspect, prepareProgress:prepareProgress,
    prepareSellJunk:prepareSellJunk, planSellJunk:prepareSellJunk, verifyExport:verifyExport,
    freeRewardOptions:freeRewardOptions, passRewardOptions:passRewardOptions,
    inspectPassReward:inspectPassReward, preparePassReward:preparePassReward, verifyPassRewardExport:verifyPassRewardExport,
    inspectFreeReward:inspectPassReward, prepareFreeReward:preparePassReward, verifyFreeRewardExport:verifyPassRewardExport};
})();
