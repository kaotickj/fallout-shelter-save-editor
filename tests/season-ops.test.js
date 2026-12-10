// Synthetic seasonal records only. No private saves or reverse-engineered source.
function runSeasonTests(ops, catalog, codec, assert) {
  var ID = "Enclave_SellJunk", season = catalog.season.id;
  function clone(value) { return codec.parse(codec.stringify(value)); }
  function card(profile, id) { return profile.allSeasonChallenges.find(function (row) { return row.objectiveID === (id || ID); }); }
  function row(view, id) { return view.challenges.find(function (entry) { return entry.id === (id || ID); }); }
  function fixture() {
    var profile = {
      schemaVersion:2, currentSeason:season, saveTime:123456,
      currentLevel:2, currentTokens:0, completed:[], claimed:[],
      allSeasonChallenges:catalog.challenges.map(function (definition) {
        var requirement = {requirementID:definition.requirementId, satisfied:false};
        if (definition.counter) requirement[definition.counter] = definition.resource ? {[definition.resource]:0} : 0;
        if (definition.className === "RequirementCollectCaps") requirement.isAchievement = false;
        if (definition.className === "RequirementRaiseSpecialLevel") requirement.specificSpecialStat = definition.id === "Enclave_RaiseDwellerIntelligence" ? "Intelligence" : "None";
        return {objectiveID:definition.id, requirements:[requirement], completed:false, incrementLevel:0};
      }),
      seasonsData:{}, unrelated:{large:123457, decimal:123458, exponent:123459, numbers:[123460, 123461, 123462], note:"Synthetic ☢ data"}
    };
    profile.seasonsData[season] = {freeRewardsList:[], premiumRewardsList:[], maxRankAchieved:2};
    ["free", "premium"].forEach(function (track) {
      profile.seasonsData[season][track + "RewardsList"] = catalog.rewards[track].map(function (reward, index) {
        return {levelRequired:reward.levelRequired, claimedList:index === 0 ? track === "free" ? [0, 3] : [1] : []};
      });
    });
    var raw = JSON.stringify(profile).replace('"saveTime":123456', '"saveTime":638000000000123456')
      .replace('"large":123457', '"large":9007199254740993')
      .replace('"decimal":123458', '"decimal":0.123456789012345678901234567890')
      .replace('"exponent":123459', '"exponent":1e+3')
      .replace('[123460,123461,123462]', '[9007199254740995,1.000000000000000001,-0]');
    var vault = codec.parse('{"appVersion":" 2.7.0 ","seasonId":"' + season + '","timeMgr":{"timeSaveDate":638000000000000011},"vault":{"rooms":[{"type":"Entrance"}],"wasteland":{"teams":[]}},"dwellers":{"dwellers":[{},{}]}}');
    vault.seasonEventData = {currentEvent:1, nextEventTime:"01/01/0001 00:00:00", claimedEvents:[catalog.events[0].name], areAllSeasonEventsClaimed:false, isNewQuestUnlocked:true};
    vault.completedQuestDataManager = {completedQuests:[catalog.events[0].questIds[3]], eventQuestCompletedTimes:{}};
    vault.vault.wasteland.teams.push({questName:catalog.events[1].questIds[0], status:7, unknown:"preserve"});
    return {profile:codec.parse(raw), vault:vault, nvf:codec.parse('{"season":{"id":"' + season + '","type":0},"unknown":9007199254740997}')};
  }
  function rejectChange(change, expected) {
    var state = fixture(); change(state);
    var before = codec.stringify(state.profile), vaultBefore = codec.stringify(state.vault), flagsBefore = codec.stringify(state.nvf);
    assert.throws(function () { ops.prepareSellJunk(state.profile, state.vault, state.nvf, 49, catalog); }, expected);
    assert.equal(codec.stringify(state.profile), before, "blocked edit preserves profile");
    assert.equal(codec.stringify(state.vault), vaultBefore, "blocked edit preserves vault");
    assert.equal(codec.stringify(state.nvf), flagsBefore, "blocked edit preserves flags");
    assert.equal(ops.inspect(state.profile, state.vault, state.nvf, catalog).edit.ok, false);
  }

  assert.equal(catalog.challenges.length, 32);
  assert.equal(new Set(catalog.challenges.map(function (entry) { return entry.id; })).size, 32);
  assert.equal(new Set(catalog.challenges.map(function (entry) { return entry.className; })).size, 18);
  assert.equal(catalog.events.length, 4);
  assert.equal(catalog.events.reduce(function (count, entry) { return count + entry.questIds.length; }, 0), 16);
  assert.equal(catalog.rewards.free.length, 20);
  assert.equal(catalog.rewards.premium.length, 25);

  var state = fixture(), original = codec.stringify(state.profile), vaultOriginal = codec.stringify(state.vault), flagsOriginal = codec.stringify(state.nvf);
  var view = ops.inspect(state.profile, state.vault, state.nvf, catalog, undefined, "Vault4.sav");
  assert.equal(view.supported, true);
  assert.equal(view.edit.ok, true, view.edit.reasons.join(" "));
  assert.equal(view.challenges.length, 32);
  assert.equal(view.summary.saveTime, "638000000000123456");
  assert.equal(view.summary.vaultSaveTime, "638000000000000011");
  assert.equal(view.summary.pairGapSeconds, "0.0123445");
  assert.equal(view.summary.testedBuild, "25639016");
  assert.equal(view.summary.testedSlot, 4);
  assert.equal(row(view).status, "In progress");
  assert.equal(row(view).progressText, "0 / 50");
  assert.equal(row(view, "Enclave_WaterDelta").progressText, "0 / 5000");
  assert.equal(row(view, "Enclave_CollectPowerWithinAMinute").status, "Unknown");
  assert.match(row(view, "Enclave_CollectPowerWithinAMinute").progressText, /not saved/);
  assert.deepEqual(view.rewards.free[0].claimedSlots, [0, 3]);
  assert.equal(view.rewards.free[0].status, "Claimed");
  assert.equal(view.rewards.free[0].claimText, "Claimed in Vault1, Vault4");
  assert.deepEqual(view.rewards.premium[0].claimedSlots, [1]);
  assert.equal(view.rewards.premium[0].status, "Eligibility unknown");
  assert.equal(view.rewards.free.find(function (reward) { return reward.levelRequired > 2; }).status, "Locked by rank");
  assert.equal(view.summary.rewardSlot, 4);
  for (var slot of [1, 2, 3, 4]) {
    var slotState = fixture();
    var rewardRecord = slotState.profile.seasonsData[season];
    rewardRecord.freeRewardsList[0].claimedList = [slot - 1];
    rewardRecord.premiumRewardsList[0].claimedList = [(slot % 4)];
    var namedRewards = ops.inspect(slotState.profile, slotState.vault, slotState.nvf, catalog, undefined, "Vault" + slot + ".sav");
    assert.equal(namedRewards.summary.rewardSlot, slot);
    assert.equal(namedRewards.rewards.free[0].status, "Claimed");
    assert.equal(namedRewards.rewards.free[0].claimText, "Claimed in Vault" + slot);
    assert.equal(namedRewards.rewards.premium[0].status, "Eligibility unknown");
    assert.equal(namedRewards.summary.testedSlot, 4, "display does not change the qualified write context");
  }
  for (var filename of [undefined, "renamed.sav", "Vault14.sav", "Vault4-extra.sav"]) {
    var unknownSlot = ops.inspect(state.profile, state.vault, state.nvf, catalog, undefined, filename);
    assert.equal(unknownSlot.summary.rewardSlot, null);
    assert.equal(unknownSlot.rewards.free[0].status, "Vault slot unknown");
    assert.equal(unknownSlot.rewards.free[0].claimText, "Claimed in Vault1, Vault4");
  }
  assert.equal(ops.inspect(state.profile, null, state.nvf, catalog, undefined, "Vault4.sav").summary.rewardSlot, null);
  assert.equal(ops.inspect(state.profile, state.vault, state.nvf, catalog, undefined, "vault2.sav.bkp").rewards.premium[0].status, "Claimed");
  assert.equal(view.events[0].status, "Claimed");
  assert.equal(view.events[0].quests[3].status, "Completed");
  assert.equal(view.events[1].status, "Recorded current event");
  assert.equal(view.events[1].quests[0].status, "Recorded expedition");
  assert.equal(view.events[1].quests[1].status, "Not recorded as completed");
  assert.match(view.events[1].details.join(" "), /timer initialization/);
  assert.match(view.events[1].details.join(" "), /Live eligibility is unknown/);
  assert.match(view.events[1].details.join(" "), /eligible population calculation/);
  assert.match(view.events[1].details.join(" "), /Office eligibility is unknown/);
  assert.equal(codec.stringify(state.profile), original, "inspection is read-only");
  assert.equal(codec.stringify(state.vault), vaultOriginal);
  assert.equal(codec.stringify(state.nvf), flagsOriginal);

  [49, 50].forEach(function (target) {
    var prepared = ops.prepareSellJunk(state.profile, state.vault, state.nvf, target, catalog);
    assert.notEqual(prepared.profile, state.profile);
    assert.equal(card(prepared.profile).requirements[0].currentItems, target);
    assert.equal(prepared.diff.before, 0);
    assert.equal(prepared.diff.after, target);
    assert.equal(prepared.diff.path, "allSeasonChallenges[objectiveID=Enclave_SellJunk].requirements[requirementID=r1].currentItems");
    assert.match(prepared.qualification, /do not independently prove binary build/);
    var independent = clone(state.profile);
    card(independent).requirements[0].currentItems = target;
    assert.equal(prepared.text, codec.stringify(independent), "exact independent one-counter expectation");
    ["638000000000123456", "9007199254740993", "0.123456789012345678901234567890", "1e+3", "[9007199254740995,1.000000000000000001,-0]"].forEach(function (token) { assert.ok(prepared.text.includes(token), "preserves exact token " + token); });
    assert.equal(ops.verifyExport(state.profile, prepared.text, target, catalog), true);
    assert.equal(ops.verifyExport(state.profile, codec.parse(prepared.text), target, catalog), true);
    assert.equal(ops.verifyExport(state.profile, codec.stringify(prepared.profile, true), target, catalog), true, "whitespace does not affect verification");
    assert.equal(codec.stringify(state.profile), original, "successful edit preserves original");
    assert.equal(codec.stringify(state.vault), vaultOriginal);
    assert.equal(codec.stringify(state.nvf), flagsOriginal);
    var changed = clone(prepared.profile); changed.currentTokens++;
    assert.throws(function () { ops.verifyExport(state.profile, changed, target, catalog); }, /exactly the one intended counter change/);
    assert.throws(function () { ops.verifyExport(state.profile, prepared.text.replace("638000000000123456", "638000000000123457"), target, catalog); }, /exactly the one intended counter change/);
    assert.throws(function () { ops.verifyExport(state.profile, prepared.text.replace("0.123456789012345678901234567890", "0.123456789012345678901234567891"), target, catalog); }, /exactly the one intended counter change/);
    changed = clone(prepared.profile); changed.allSeasonChallenges.reverse();
    assert.throws(function () { ops.verifyExport(state.profile, changed, target, catalog); }, /exactly the one intended counter change/);
    assert.throws(function () { ops.verifyExport(state.profile, JSON.parse(prepared.text), target, catalog); }, /Unsafe integer/);
    assert.equal(row(ops.inspect(prepared.profile, state.vault, state.nvf, catalog)).status, "In progress", "counter alone never invents a ready claim");
  });
  assert.throws(function () { ops.prepareSellJunk(state.profile, state.vault, state.nvf, 48, catalog); }, /targets 49 and 50/);
  assert.throws(function () { ops.prepareSellJunk(state.profile, state.vault, state.nvf, "50", catalog); }, /targets 49 and 50/);
  assert.throws(function () { ops.verifyExport(state.profile, original, 50, catalog); }, /exactly the one intended counter change/);

  var additional = [
    ["Enclave_BuildRooms", "acceptedRoom", 9, 30],
    ["Enclave_UpgradeRooms", "acceptedRoom", 2, 5],
    ["Enclave_LevelUpDwellers", "currentDwellers", 3, 100],
    ["Enclave_ScrapItems", "currentNumberItems", 0, 50]
  ];
  additional.forEach(function (scenario) {
    var id = scenario[0], field = scenario[1], start = scenario[2], goal = scenario[3];
    var sample = fixture();
    codec.setInteger(card(sample.profile, id).requirements[0], field, BigInt(start));
    var input = codec.stringify(sample.profile);
    var view = ops.inspect(sample.profile, sample.vault, sample.nvf, catalog, id);
    assert.equal(view.edit.ok, true, view.edit.reasons.join(" "));
    assert.deepEqual(Array.from(view.edit.targets), [goal - 1, goal]);
    var priorClaim = clone(sample.profile);
    priorClaim.claimed.push(ID);
    assert.equal(ops.inspect(priorClaim, sample.vault, sample.nvf, catalog, id).edit.ok, true);
    [goal - 1, goal].forEach(function (target) {
      var plan = ops.prepareProgress(sample.profile, sample.vault, sample.nvf, target, catalog, id);
      var expected = clone(sample.profile);
      codec.setInteger(card(expected, id).requirements[0], field, BigInt(target));
      assert.equal(plan.text, codec.stringify(expected), id + " changes exactly its own counter");
      assert.equal(plan.diff.before, start);
      assert.equal(ops.verifyExport(sample.profile, plan.text, target, catalog, id), true);
      assert.equal(codec.stringify(sample.profile), input);
    });
    assert.throws(function () { ops.prepareProgress(sample.profile, sample.vault, sample.nvf, goal + 1, catalog, id); }, /qualified.*targets/);
    [function (p) { p.completed.push(id); }, function (p) { p.claimed.push(id); },
      function (p) { card(p,id).requirements[0].satisfied = true; },
      function (p) { card(p,id).incrementLevel = 1; },
      function (p) { card(p,id).requirements[0].unexpected = 0; },
      function (p) { codec.setInteger(card(p,id).requirements[0],field,BigInt(start + 1)); }
    ].forEach(function (mutate) {
      var invalid = clone(sample.profile);
      mutate(invalid);
      var blocked = ops.inspect(invalid, sample.vault, sample.nvf, catalog, id).edit;
      assert.equal(blocked.ok, false, id);
      assert.throws(function () { ops.prepareProgress(invalid, sample.vault, sample.nvf, goal, catalog, id); });
    });
  });
  assert.throws(function () { ops.prepareProgress(state.profile, state.vault, state.nvf, 20, catalog, "Enclave_StopIncidents"); }, /supported seasonal challenge/);
  var otherItemEdit = ops.prepareProgress(state.profile,state.vault,state.nvf,50,catalog,"Enclave_ScrapItems");
  assert.throws(function () { ops.verifyExport(state.profile,otherItemEdit.text,50,catalog); }, /exactly the one intended counter change/);

  var status = fixture();
  status.profile.completed.push(ID); status.profile.claimed.push(ID);
  view = ops.inspect(status.profile, status.vault, status.nvf, catalog);
  assert.equal(row(view).status, "Claimed", "claimed list wins even with default component state");
  assert.equal(view.edit.ok, false);
  status.profile.claimed = [];
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog)).status, "Ready to claim", "pending list wins over zero counter and false flags after restart");
  status.profile.claimed = ["Enclave_StopIncidents", "Enclave_StopIncidents"];
  view = ops.inspect(status.profile, status.vault, status.nvf, catalog);
  assert.equal(row(view).status, "Unknown", "an ambiguous claimed list cannot be treated as an unclaimed pending record");
  assert.equal(view.summary.claimedCount, null, "ambiguous list has no trusted summary count");
  status.profile.claimed = [];
  status.profile.completed = [];
  card(status.profile).completed = true;
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog)).status, "Unknown", "component flag alone is not a manager claim record");
  status = fixture();
  status.profile.allSeasonChallenges = status.profile.allSeasonChallenges.filter(function (entry) { return entry.objectiveID !== ID; });
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog)).status, "Not recorded");
  status.profile.claimed.push(ID);
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog)).status, "Claimed", "claim survives a missing component record");
  status = fixture(); card(status.profile).incrementLevel = 1;
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog)).status, "In progress");
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog)).progressText, "0 / 50", "positive increment clamps to the catalog baseline target");
  card(status.profile).incrementLevel = -1;
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog)).status, "Unknown");
  status = fixture(); card(status.profile, "Enclave_CollectCapsInWasteland").requirements[0].nukaCount = 12.5;
  assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog), "Enclave_CollectCapsInWasteland").progressText, "≈12.5 / 5000");
  [true, undefined, "false"].forEach(function (flag) {
    card(status.profile, "Enclave_CollectCapsInWasteland").requirements[0].isAchievement = flag;
    assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog), "Enclave_CollectCapsInWasteland").status, "Unknown", "unsupported achievement mode does not use ordinary target");
  });
  status = fixture();
  ["Enclave_RaiseDwellerIntelligence", "Enclave_RaiseSpecialStat"].forEach(function (id) {
    assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog), id).status, "In progress");
    ["Strength", undefined, 5].forEach(function (qualifier) {
      card(status.profile, id).requirements[0].specificSpecialStat = qualifier;
      assert.equal(row(ops.inspect(status.profile, status.vault, status.nvf, catalog), id).status, "Unknown", "unsupported saved SPECIAL qualifier stays unknown");
    });
  });

  view = ops.inspect(null, null, null, catalog);
  assert.equal(view.challenges.length, 32);
  assert.ok(view.challenges.every(function (entry) { return entry.status === "Catalog"; }));
  assert.equal(view.edit.ok, false);
  assert.equal(view.summary.saveTime, null);
  status = fixture(); status.profile.currentSeason = "DifferentSeason"; status.profile.claimed.push(ID);
  view = ops.inspect(status.profile, status.vault, status.nvf, catalog);
  assert.equal(view.supported, false);
  assert.ok(view.challenges.every(function (entry) { return entry.status === "Unknown" && !entry.recorded; }));
  assert.ok(view.rewards.free.every(function (entry) { return entry.status === "Unknown" && !entry.claimedSlots.length; }));
  assert.equal(view.summary.rank, null);
  assert.equal(view.summary.seasonTitle, null, "unsupported season is not titled Enclave");
  status = fixture(); status.vault.seasonId = "DifferentSeason";
  assert.ok(ops.inspect(status.profile, status.vault, status.nvf, catalog).events.every(function (entry) { return entry.status === "Unknown" && entry.quests.every(function (quest) { return quest.status === "Unknown"; }); }));
  status = fixture(); status.profile.seasonsData[season].freeRewardsList[0].claimedList.push(4);
  view = ops.inspect(status.profile, status.vault, status.nvf, catalog);
  assert.equal(view.rewards.free[0].status, "Unknown");
  assert.match(view.issues.join(" "), /invalid or duplicate vault slot/);
  status = fixture(); status.profile.seasonsData[season].freeRewardsList.push(clone(status.profile.seasonsData[season].freeRewardsList[0]));
  assert.equal(ops.inspect(status.profile, status.vault, status.nvf, catalog).rewards.free[0].status, "Unknown");
  status = fixture(); status.profile.seasonsData[season].freeRewardsList[0].claimedList = [3, 3];
  assert.equal(ops.inspect(status.profile, status.vault, status.nvf, catalog).rewards.free[0].status, "Unknown");
  status = fixture(); status.profile.seasonsData[season].freeRewardsList.push({claimedList:[3]});
  assert.ok(ops.inspect(status.profile, status.vault, status.nvf, catalog).rewards.free.every(function (reward) { return reward.status === "Unknown"; }), "malformed rank cannot hide an ambiguous claim record");

  rejectChange(function (s) { s.profile.schemaVersion = 3; }, /schema 2/);
  rejectChange(function (s) { s.profile.currentSeason = "DifferentSeason"; }, /must name/);
  rejectChange(function (s) { s.vault.seasonId = "DifferentSeason"; }, /vault must name/);
  rejectChange(function (s) { s.vault.vault.seasonId = "UltraciteFever_27_03"; }, /conflicting season IDs/);
  rejectChange(function (s) { s.vault.appVersion = "2.8.0"; }, /appVersion 2.7.0/);
  rejectChange(function (s) { s.nvf.season.id = "DifferentSeason"; }, /flags must identify/);
  rejectChange(function (s) { s.nvf.season.type = 1; }, /type 0/);
  rejectChange(function (s) { s.profile.saveTime = 0; }, /positive saveTime/);
  rejectChange(function (s) { s.vault.timeMgr.timeSaveDate = 0; }, /positive timeSaveDate/);
  rejectChange(function (s) { s.profile.currentTokens = -1; }, /rank or token/);
  rejectChange(function (s) { s.profile.allSeasonChallenges.pop(); }, /all 32 unique/);
  rejectChange(function (s) { s.profile.allSeasonChallenges.push(clone(card(s.profile))); }, /duplicate ID/);
  rejectChange(function (s) { card(s.profile).requirements.push(clone(card(s.profile).requirements[0])); }, /duplicate ID/);
  rejectChange(function (s) { card(s.profile).requirements[0].requirementID = "r2"; }, /unknown requirement|qualified r1/);
  rejectChange(function (s) { s.profile.completed.push(ID); }, /already ready to claim/);
  rejectChange(function (s) { s.profile.claimed.push(ID); }, /already claimed/);
  rejectChange(function (s) { s.profile.claimed.push("Enclave_StopIncidents", "Enclave_StopIncidents"); }, /duplicate ID/);
  rejectChange(function (s) { s.profile.claimed.push("Enclave_StopIncidents"); s.profile.completed.push("Enclave_StopIncidents"); }, /both the pending and claimed/);
  rejectChange(function (s) { card(s.profile).completed = true; }, /false completion/);
  rejectChange(function (s) { card(s.profile).incrementLevel = 1; }, /incrementLevel 0/);
  rejectChange(function (s) { card(s.profile).requirements[0].satisfied = true; }, /satisfied false/);
  [1, 49, 50, -1, 0.1, null, "0"].forEach(function (value) { rejectChange(function (s) { card(s.profile).requirements[0].currentItems = value; }, /counter of exactly 0/); });
  rejectChange(function (s) { delete card(s.profile).requirements[0].currentItems; }, /qualified r1|counter of exactly 0/);
  rejectChange(function (s) { card(s.profile).requirements[0].unknown = "extra"; }, /qualified r1/);
  rejectChange(function (s) { card(s.profile).unknown = "extra"; }, /unsupported record shape/);
  rejectChange(function (s) { card(s.profile, "Enclave_StopIncidents").objectiveID = "UnknownChallenge"; }, /unknown challenge ID/);
  rejectChange(function (s) { s.profile.completed = {}; }, /must be an array/);
  var unsupported = clone(catalog); unsupported.challenges.find(function (entry) { return entry.id === ID; }).target = 51;
  assert.throws(function () { ops.prepareSellJunk(state.profile, state.vault, state.nvf, 49, unsupported); }, /catalog definition/);
  assert.throws(function () { ops.prepareSellJunk(state.profile, null, state.nvf, 49, catalog); }, /matching Vault4/);
  assert.throws(function () { ops.prepareSellJunk(state.profile, state.vault, null, 49, catalog); }, /matching nvf/);
  var fractionalZero = codec.parse(original.replace('"currentItems":0', '"currentItems":0.0'));
  assert.throws(function () { ops.prepareSellJunk(fractionalZero, state.vault, state.nvf, 49, catalog); }, /counter of exactly 0/);
  assert.equal(codec.stringify(state.profile), original, "entire suite leaves baseline unchanged");

  var feverId = "UltraciteFever", rerunId = "UltraciteFever_27_03";
  var feverChallenge = {id:"Synthetic_Collect", title:"Collect a resource", requirementId:"r1",
    className:"RequirementDeltaResource", counter:"resources", resource:"Water", target:50, unlockDay:0, tokenReward:3, details:[]};
  var feverReward = {levelRequired:1, title:"Synthetic free reward", rewardType:0, valueInt:10, valueString:"", isPrestige:false};
  function feverCatalog(id) {
    return {support:{seasonId:id, appVersion:"2.7.0", steamBuild:"25639016"},
      season:{id:id, title:"Ultracite Fever"}, challenges:[feverChallenge], events:[], rewards:{free:[feverReward], premium:[feverReward]}};
  }
  var supplemental = [feverCatalog(feverId), feverCatalog(rerunId)];
  function readFever(profile, vault, flags, filename) {
    return ops.inspect(profile, vault, flags, catalog, undefined, filename, supplemental);
  }
  for (var id of [feverId, rerunId]) {
    var profile = codec.parse(JSON.stringify({schemaVersion:2, currentSeason:id, saveTime:111, currentLevel:3, currentTokens:7,
      claimed:[], completed:[], allSeasonChallenges:[{objectiveID:feverChallenge.id, completed:false, incrementLevel:0,
        requirements:[{requirementID:"r1", satisfied:false, resources:{Water:12.5}}]}],
      seasonsData:{[id]:{freeRewardsList:[{levelRequired:1, claimedList:[0, 3]}],
        premiumRewardsList:[{levelRequired:1, claimedList:[1]}]}}}).replace('"saveTime":111', '"saveTime":638000000000123456'));
    var flags = codec.parse('{"season":{"id":"' + id + '","type":0},"unknown":9007199254740997}');
    var vault = {appVersion:"2.7.0", seasonId:id, vault:{seasonId:id}};
    var profileText = codec.stringify(profile), flagsText = codec.stringify(flags), vaultText = codec.stringify(vault);
    var read = readFever(profile, null, null);
    assert.equal(read.supported, true, "spd.dat reads independently");
    assert.equal(read.summary.readOnly, true);
    assert.equal(read.summary.seasonId, id);
    assert.equal(read.summary.seasonTitle, "Ultracite Fever");
    assert.equal(read.summary.rank, "3");
    assert.equal(read.summary.tokens, "7");
    assert.equal(read.summary.saveTime, "638000000000123456");
    assert.equal(read.challenges[0].progressText, "≈12.5 / 50");
    var integralFloat = codec.parse(profileText.replace('"Water":12.5', '"Water":12.0'));
    assert.equal(readFever(integralFloat, null, null).challenges[0].progressText, "≈12 / 50");
    assert.match(codec.stringify(integralFloat), /"Water":12\.0/);
    assert.deepEqual(read.rewards.free[0].claimedSlots, [0, 3]);
    assert.equal(read.rewards.free[0].status, "Vault slot unknown");
    assert.equal(read.edit.ok, false);
    assert.deepEqual(read.edit.options, []);

    read = readFever(null, null, flags);
    assert.equal(read.summary.nvfLoaded, true);
    assert.equal(read.summary.profileLoaded, false);
    assert.equal(read.summary.seasonTitle, "Ultracite Fever");
    assert.equal(read.summary.flagsSeasonId, id);
    assert.equal(read.summary.flagsSeasonType, "0");
    assert.equal(read.summary.flagsPass, "Free");
    assert.equal(read.summary.rank, null);
    assert.equal(read.challenges[0].status, "Catalog");
    assert.equal(read.rewards.free[0].status, "Catalog");
    assert.deepEqual(read.issues, []);

    for (var feverSlot of [1, 2, 3, 4]) {
      read = readFever(profile, vault, flags, "Vault" + feverSlot + ".sav");
      assert.equal(read.summary.rewardSlot, feverSlot);
      assert.equal(read.rewards.free[0].status, feverSlot === 1 || feverSlot === 4 ? "Claimed" : "Eligibility unknown");
      assert.equal(read.rewards.premium[0].status, feverSlot === 2 ? "Claimed" : "Eligibility unknown");
      assert.deepEqual(read.issues, []);
    }
    var alternateId = id === feverId ? rerunId : feverId;
    var foreignFlags = {season:{id:alternateId, type:0}};
    read = readFever(profile, {appVersion:"2.7.0", seasonId:alternateId}, foreignFlags, "Vault4.sav");
    assert.equal(read.supported, true, "one mismatched input does not discard valid standalone progress");
    assert.equal(read.summary.flagsSeasonId, alternateId);
    assert.equal(read.summary.rewardSlot, null, "a foreign vault filename cannot scope reward claims");
    assert.match(read.issues.join(" "), /different seasons/);
    assert.equal(readFever(profile, {appVersion:"2.7.0", seasonId:id, vault:{seasonId:alternateId}}, flags, "Vault4.sav").summary.rewardSlot, null);
    assert.equal(readFever(profile, null, {season:{id:id, type:1}}).summary.flagsPass, "Premium");
    assert.equal(readFever(profile, null, {season:{id:id, type:2}}).summary.flagsPass, "Premium Plus");
    assert.match(readFever(profile, null, {season:{id:id, type:3}}).issues.join(" "), /unsupported season ID or type/);
    assert.equal(readFever(profile, null, {season:{id:id, type:"0"}}).summary.flagsSeasonType, null);
    assert.throws(function () { ops.prepareProgress(profile, vault, flags, 49, catalog, ID); }, /must name Enclave_26_10/);

    var existingClaims = clone(profile);
    existingClaims.claimed = [feverChallenge.id];
    existingClaims.completed = [feverChallenge.id];
    existingClaims.allSeasonChallenges[0].requirements[0].resources.Water = 0;
    assert.equal(readFever(existingClaims, vault, flags).challenges[0].status, "Claimed");
    existingClaims.claimed = [];
    assert.equal(readFever(existingClaims, vault, flags).challenges[0].status, "Ready to claim");
    existingClaims.completed = [];
    existingClaims.allSeasonChallenges[0].incrementLevel = 1;
    var clampedChallenge = readFever(existingClaims, vault, flags).challenges[0];
    assert.equal(clampedChallenge.status, "In progress");
    assert.equal(clampedChallenge.progressText, "0 / 50");
    assert.match(clampedChallenge.details.join(" "), /clamps the saved increment/);
    existingClaims.schemaVersion = 3;
    read = readFever(existingClaims, vault, flags);
    assert.equal(read.supported, false);
    assert.equal(read.summary.readOnly, true);
    assert.equal(read.summary.rank, null);
    assert.equal(read.rewards.free[0].status, "Unknown");
    assert.equal(ops.inspect(profile, vault, flags, catalog, "stale operation", "Vault4.sav", supplemental).supported, true);

    var foreignRewards = clone(profile);
    foreignRewards.seasonsData[alternateId] = foreignRewards.seasonsData[id];
    delete foreignRewards.seasonsData[id];
    assert.equal(readFever(foreignRewards, vault, flags).rewards.free[0].status, "Unknown", "reruns have independent claim records");
    assert.equal(codec.stringify(profile), profileText);
    assert.equal(codec.stringify(flags), flagsText);
    assert.equal(codec.stringify(vault), vaultText);
  }
  assert.equal(readFever(state.profile, state.vault, state.nvf).edit.ok, true, "extra catalogs do not affect Enclave writing");
  return "PASS: Enclave and Ultracite Fever seasonal profiles, independent flag inspection and exact joins, challenge and slot-claim precedence, and five guarded Enclave exports";
}

function runFeverEditTests(ops, enclave, catalogs, codec, assert) {
  const seasonId = "UltraciteFever_27_03";
  const buildId = "UC_BuildRooms";
  const upgradeId = "UC_UpgradeRooms";
  const levelUpId = "UC_LevelUpDwellers";
  const wastelandId = "UC_LevelUpInWasteland";
  const scrapId = "UC_ScrapWeaponsOrOutfits";
  const craftId = "UC_CraftWeapons";
  const sellId = "UC_SellJunk";
  const edits = [
    {id:buildId, title:"Build rooms", counter:"acceptedRoom", start:2, oneAway:29, completion:30},
    {id:upgradeId, title:"Upgrade rooms", counter:"acceptedRoom", start:2, oneAway:4, completion:5},
    {id:levelUpId, title:"Level up dwellers", counter:"currentDwellers", start:3, oneAway:99, completion:100},
    {id:scrapId, title:"Scrap weapons or outfits", counter:"currentNumberItems", start:0, oneAway:24, completion:25},
    {id:sellId, title:"Sell Junk", counter:"currentItems", start:0, oneAway:49, completion:50}
  ];
  const catalog = catalogs[seasonId];
  const challenge = (profile, objectiveId) => profile.allSeasonChallenges.find(row => row.objectiveID === objectiveId);

  function fixture() {
    const profile = codec.parse('{"saveTime":638000000000123456,"futureFields":[9007199254740993,0.123456789012345678901]}');
    Object.assign(profile, {
      schemaVersion:2, currentSeason:seasonId, currentLevel:1, currentTokens:0,
      completed:[], claimed:[],
      seasonsData:{[seasonId]:{freeRewardsList:[{levelRequired:1, claimedList:[]}], premiumRewardsList:[]}},
      allSeasonChallenges:catalog.challenges.map(definition => {
        const requirement = {requirementID:"r1", satisfied:false};
        if (definition.counter) requirement[definition.counter] = definition.resource ? {[definition.resource]:0} : 0;
        if (definition.className === "RequirementCollectCaps") requirement.isAchievement = false;
        if (definition.specificSpecialStat) requirement.specificSpecialStat = definition.specificSpecialStat;
        return {objectiveID:definition.id, requirements:[requirement], completed:false, incrementLevel:0};
      })
    });
    for (const {id, counter, start} of edits) challenge(profile, id).requirements[0][counter] = start;
    challenge(profile, wastelandId).requirements[0].currentDwellers = 3;
    challenge(profile, craftId).requirements[0].currentNumberItems = 2;
    const vault = codec.parse('{"timeMgr":{"timeSaveDate":638000000000000011}}');
    Object.assign(vault, {appVersion:" 2.7.0 ", seasonId, vault:{VaultMode:"Normal"}});
    return {profile, vault, flags:{season:{id:seasonId, type:0}}, filename:"Vault4.sav"};
  }

  const inspect = ({profile, vault, flags, filename}, selected, available = Object.values(catalogs)) =>
    ops.inspect(profile, vault, flags, enclave, selected, filename, available);
  const prepare = ({profile, vault, flags, filename}, target, selected = buildId, activeCatalog = catalog) =>
    ops.prepareProgress(profile, vault, flags, target, activeCatalog, selected, filename);
  const originals = ({profile, vault, flags}) => [profile, vault, flags].map(value => codec.stringify(value));

  const state = fixture();
  const before = originals(state);
  const report = inspect(state, "Enclave_BuildRooms");
  assert.equal(report.summary.readOnly, false);
  assert.equal(report.edit.ok, true, report.edit.reasons.join(" "));
  assert.equal(report.edit.operationId, buildId);
  assert.equal(report.edit.seasonId, seasonId);
  assert.equal(report.edit.steamBuild, "25639016");
  assert.equal(report.edit.appVersion, "2.7.0");
  assert.equal(report.edit.vaultSlot, 4);
  assert.deepEqual(report.edit.options, edits.map(({id, title}) => ({id, title})));
  assert.equal(report.edit.start, 2);
  assert.deepEqual(report.edit.targets, [29, 30]);
  assert.equal(inspect({...state, profile:null}).edit.ok, false);
  assert.equal(inspect({...state, flags:null}).edit.ok, false);
  assert.equal(inspect({...state, vault:null}).edit.ok, false);
  assert.equal(inspect({...state, filename:"vault4.sav"}).edit.ok, true);
  assert.equal(ops.inspect(null, null, null, enclave, buildId).edit.operationId, "Enclave_SellJunk");

  for (const {id:objectiveId, title, counter, start, oneAway, completion} of edits) {
    const chosen = inspect(state, objectiveId);
    assert.equal(chosen.edit.operationId, objectiveId);
    assert.equal(chosen.edit.title, title);
    assert.equal(chosen.edit.ok, true, chosen.edit.reasons.join(" "));
    assert.equal(chosen.edit.start, start);
    assert.deepEqual(chosen.edit.targets, [oneAway, completion]);
    for (const target of [oneAway, completion]) {
      const plan = prepare(state, target, objectiveId);
      const expected = codec.parse(before[0]);
      challenge(expected, objectiveId).requirements[0][counter] = target;
      assert.equal(plan.text, codec.stringify(expected), "only the selected challenge counter may change");
      assert.deepEqual(plan.diff, {
        path:`allSeasonChallenges[objectiveID=${objectiveId}].requirements[requirementID=r1].${counter}`, before:start, after:target
      });
      assert.match(plan.qualification, /25639016.*UltraciteFever_27_03.*Vault4/);
      assert.equal(ops.verifyExport(state.profile, plan.text, target, catalog, objectiveId), true);
      assert.throws(() => ops.verifyExport(state.profile, plan.text.replace('"currentTokens":0','"currentTokens":1'), target, catalog, objectiveId), /exactly the one intended counter change/);
      assert.throws(() => ops.verifyExport(state.profile, plan.text.replace("638000000000123456", "638000000000123457"), target, catalog, objectiveId), /exactly the one intended counter change/);
      const display = inspect({...state, profile:plan.profile}, objectiveId);
      assert.equal(display.edit.ok, false, "a prepared export cannot be used as the verified starting snapshot");
      assert.equal(display.challenges.find(row => row.id === objectiveId).status, "In progress", "the game owns claim readiness");
      assert.deepEqual(originals(state), before);
    }
    for (const target of [oneAway - 1, completion + 1, String(oneAway)])
      assert.throws(() => prepare(state, target, objectiveId), new RegExp(`targets ${oneAway} and ${completion}`));
    assert.throws(() => prepare(state, oneAway, objectiveId, enclave), /qualified UltraciteFever_27_03 catalog/);
  }
  assert.throws(() => prepare(state, 29, upgradeId), /targets 4 and 5/);
  assert.throws(() => prepare(state, 4, buildId), /targets 29 and 30/);
  assert.throws(() => prepare(state, 99, wastelandId), /supported seasonal challenge/);
  assert.throws(() => prepare(state, 24, craftId), /supported seasonal challenge/);
  assert.throws(() => prepare(state, 29, "Enclave_BuildRooms", catalog), /qualified Enclave_26_10 catalog/);
  assert.throws(() => prepare(state, 99, "Enclave_LevelUpDwellers", catalog), /qualified Enclave_26_10 catalog/);
  assert.throws(() => prepare(state, 49, "Enclave_ScrapItems", catalog), /qualified Enclave_26_10 catalog/);
  assert.throws(() => prepare(state, 50, scrapId), /targets 24 and 25/);
  assert.equal(inspect(state, "Enclave_SellJunk").edit.operationId, buildId);
  assert.throws(() => prepare(state, 49, "Enclave_SellJunk", enclave), /seasonal profile must name Enclave_26_10/);

  const foreignSell = fixture();
  challenge(foreignSell.profile, sellId).objectiveID = "Enclave_SellJunk";
  assert.equal(inspect(foreignSell, sellId).edit.ok, false);
  assert.throws(() => prepare(foreignSell, 49, sellId), /unknown challenge ID: Enclave_SellJunk/);

  const nonzeroSell = fixture();
  challenge(nonzeroSell.profile, sellId).requirements[0].currentItems = 1;
  assert.equal(inspect(nonzeroSell, sellId).edit.ok, false);
  assert.equal(inspect(nonzeroSell, scrapId).edit.ok, true);
  assert.throws(() => prepare(nonzeroSell, 49, sellId), /counter of exactly 0/);

  const wrongDwellerCounter = codec.parse(prepare(state, 99, levelUpId).text);
  challenge(wrongDwellerCounter, wastelandId).requirements[0].currentDwellers = 99;
  assert.throws(() => ops.verifyExport(state.profile, wrongDwellerCounter, 99, catalog, levelUpId), /exactly the one intended counter change/);

  const wrongCraftCounter = codec.parse(prepare(state, 24, scrapId).text);
  challenge(wrongCraftCounter, craftId).requirements[0].currentNumberItems = 24;
  assert.throws(() => ops.verifyExport(state.profile, wrongCraftCounter, 24, catalog, scrapId), /exactly the one intended counter change/);

  const nonzeroScrap = fixture();
  challenge(nonzeroScrap.profile, scrapId).requirements[0].currentNumberItems = 1;
  assert.equal(inspect(nonzeroScrap, scrapId).edit.ok, false);
  assert.equal(inspect(nonzeroScrap, levelUpId).edit.ok, true);
  assert.throws(() => prepare(nonzeroScrap, 24, scrapId), /counter of exactly 0/);

  for (const [change, expected] of [
    [s => { s.filename = "Vault3.sav"; }, /Experimental Vault4.sav/],
    [s => { s.filename = "RenamedVault4.sav"; }, /Experimental Vault4.sav/],
    [s => { s.vault.vault.VaultMode = "Survival"; }, /Experimental Vault4.sav/],
    [s => { s.vault.vault.seasonId = "UltraciteFever"; }, /conflicting season IDs/],
    [s => { s.vault.appVersion = "2.8.0"; }, /appVersion 2.7.0/],
    [s => { s.vault.timeMgr.timeSaveDate = 0; }, /positive timeSaveDate/],
    [s => { s.flags.season.id = "UltraciteFever"; }, /flags must identify/],
    [s => { s.flags.season.type = 1; }, /with type 0/],
    [s => { s.profile.schemaVersion = 3; }, /schema 2/],
    [s => { s.profile.saveTime = 0; }, /positive saveTime/],
    [s => { s.profile.currentTokens = -1; }, /rank or token balance/],
    [s => { s.profile.allSeasonChallenges.pop(); }, /complete profile/],
    [(s, {id}) => { s.profile.allSeasonChallenges.push(challenge(s.profile, id)); }, /duplicate ID/],
    [s => { s.profile.allSeasonChallenges.at(-1).requirements[0].requirementID = "unknown"; }, /unknown requirement ID/],
    [(s, {id}) => { challenge(s.profile, id).incrementLevel = 1; }, /incrementLevel 0/],
    [(s, {id}) => { challenge(s.profile, id).completed = true; }, /false completion/],
    [(s, {id}) => { challenge(s.profile, id).requirements[0].satisfied = true; }, /satisfied false/],
    [(s, {id}) => { challenge(s.profile, id).requirements[0].extra = 1; }, /qualified r1 counter record/],
    [(s, {id, counter, start}) => { challenge(s.profile, id).requirements[0][counter] = start - 1; }, /counter of exactly/],
    [(s, {id}) => { s.profile.completed.push(id); }, /already ready to claim/],
    [(s, {id}) => { s.profile.claimed.push(id); }, /already claimed/],
    [s => { s.profile.completed.push("not-a-catalog-challenge"); }, /unknown challenge ID/]
  ]) {
    for (const edit of edits) {
      const {id:objectiveId, oneAway} = edit;
      const blocked = fixture(); change(blocked, edit);
      const blockedBefore = originals(blocked);
      assert.equal(inspect(blocked, objectiveId).edit.ok, false);
      assert.throws(() => prepare(blocked, oneAway, objectiveId), expected);
      assert.deepEqual(originals(blocked), blockedBefore);
    }
  }

  for (const {id:unavailableId} of edits) {
    const mismatchedCatalog = structuredClone(catalog);
    mismatchedCatalog.challenges.find(row => row.id === unavailableId).className = "Unknown";
    const remaining = edits.filter(({id}) => id !== unavailableId);
    const available = inspect(state, unavailableId, [mismatchedCatalog]);
    assert.deepEqual(available.edit.options, remaining.map(({id, title}) => ({id, title})));
    assert.equal(available.edit.operationId, remaining[0].id);
    assert.equal(available.edit.ok, true, available.edit.reasons.join(" "));
  }
  for (const {id} of edits) {
    const claimed = fixture();
    claimed.profile.claimed.push(id);
    for (const {id:otherId} of edits) assert.equal(inspect(claimed, otherId).edit.ok, otherId !== id);
  }

  const legacy = fixture();
  legacy.profile.currentSeason = legacy.vault.seasonId = legacy.flags.season.id = "UltraciteFever";
  for (const {id:objectiveId, oneAway} of edits) {
    assert.equal(inspect(legacy, objectiveId).summary.readOnly, true);
    assert.equal(inspect(legacy, objectiveId).edit.ok, false);
    assert.deepEqual(inspect(legacy, objectiveId).edit.options, []);
    assert.throws(() => prepare(legacy, oneAway, objectiveId, catalogs.UltraciteFever), /qualified UltraciteFever_27_03 catalog/);
  }
  return "PASS: exact targets for five Ultracite Fever progress edits, independent qualifications, slot and season guards, and read-only original season";
}

function runFreeRewardTests(ops, catalogs, codec, assert) {
  const seasonId = "UltraciteFever_27_03";
  const catalog = catalogs[seasonId];
  const clone = value => codec.parse(codec.stringify(value));
  const rewards = profile => profile.seasonsData[seasonId].freeRewardsList;
  const reward = (profile, rank = 2) => rewards(profile).find(record => record.levelRequired === rank);

  function fixture(types = [], slots = []) {
    const profile = codec.parse('{"saveTime":638000000000123456,"unknown":[9007199254740993,0.123456789012345678901]}');
    Object.assign(profile, {
      schemaVersion:2, currentSeason:seasonId, currentLevel:2, currentTokens:2,
      completed:[], claimed:[], allSeasonChallenges:[],
      seasonsData:{[seasonId]:{
        freeRewardsList:[{levelRequired:3, claimedList:[]}, {levelRequired:2, claimedList:slots.slice()}],
        premiumRewardsList:[{levelRequired:2, claimedList:[0]}]
      }}
    });
    const vault = codec.parse('{"timeMgr":{"timeSaveDate":638000000000000011},"futureField":{"exact":9007199254740995,"decimal":1.000000000000000001}}');
    Object.assign(vault, {appVersion:" 2.7.0 ", seasonId, vault:{
      VaultMode:"Normal", LunchBoxesCount:types.length, LunchBoxesByType:types.slice(), LunchBoxDeckNames:types.map(() => "Normal"),
      SeasonPassLunchboxClaims:{SeasonPassLunchboxClaims:[]}
    }});
    return {profile, vault, flags:{season:{id:seasonId, type:0}}, filename:"Vault4.sav", catalog};
  }

  const inspect = ({profile, vault, flags, catalog, filename}, rewardId = "lunchbox") =>
    ops.inspectFreeReward(profile, vault, flags, catalog, filename, rewardId);
  const prepare = ({profile, vault, flags, catalog, filename}, rewardId = "lunchbox") =>
    ops.prepareFreeReward(profile, vault, flags, catalog, filename, rewardId);
  const verify = ({profile, vault, flags, catalog, filename}, exported, rewardId = "lunchbox") =>
    ops.verifyFreeRewardExport(profile, vault, exported.profile, exported.vault, flags, catalog, filename, rewardId);
  const originals = ({profile, vault, flags}) => [profile, vault, flags].map(value => codec.stringify(value));

  for (const [types, slots] of [[[], []], [[3, 0, 2, 1], [2, 0, 1]]]) {
    const state = fixture(types, slots);
    const before = {amount:types.length, claimedSlots:slots};
    const original = originals(state);
    assert.deepEqual(inspect(state), {ok:true, reasons:[], before});
    const next = prepare(state);
    assert.deepEqual(next.before, before);
    assert.equal(next.after, types.length + 1);
    const expected = {profile:clone(state.profile), vault:clone(state.vault)};
    reward(expected.profile).claimedList = [...slots, 3];
    expected.vault.vault.LunchBoxesCount = types.length + 1;
    expected.vault.vault.LunchBoxesByType = [...types, 0];
    expected.vault.vault.LunchBoxDeckNames = Array(types.length + 1).fill("Normal");
    assert.equal(codec.stringify(next.profile), codec.stringify(expected.profile));
    assert.equal(codec.stringify(next.vault), codec.stringify(expected.vault));
    assert.equal(verify(state, next), true);
    assert.equal(verify(state, {profile:codec.stringify(next.profile), vault:codec.stringify(next.vault)}), true);
    assert.throws(() => verify(state, {...next, profile:state.profile}), /exactly the intended reward changes/);
    assert.throws(() => verify(state, {...next, vault:state.vault}), /exactly the intended reward changes/);
    assert.throws(() => prepare({...state, profile:next.profile, vault:next.vault}), /already been claimed in Vault4/);
    assert.deepEqual(originals(state), original);
  }

  const state = fixture();
  const next = prepare(state);
  for (const edit of [
    result => { result.profile.currentTokens++; },
    result => { reward(result.profile).claimedList[0] = 2; },
    result => { result.vault.vault.LunchBoxesCount++; },
    result => { result.vault.vault.LunchBoxesByType[0] = 1; },
    result => { result.vault.vault.LunchBoxDeckNames[0] = "Special"; },
    result => { result.vault.vault.SeasonPassLunchboxClaims.SeasonPassLunchboxClaims.push(3); },
    result => { codec.setInteger(result.vault.timeMgr, "timeSaveDate", 638000000000000012n); }
  ]) {
    const tampered = {profile:clone(next.profile), vault:clone(next.vault)};
    edit(tampered);
    assert.throws(() => verify(state, tampered), /exactly the intended reward changes/);
  }

  for (const [edit, expected] of [
    [state => { state.catalog = catalogs.UltraciteFever; }, /qualified.*catalog entry/],
    [state => { state.catalog = structuredClone(catalog); state.catalog.rewards.free[0].valueString = "petcarrier"; }, /qualified.*catalog entry/],
    [state => { state.catalog = structuredClone(catalog); state.catalog.rewards.free.push(state.catalog.rewards.free[0]); }, /qualified.*catalog entry/],
    [state => { state.profile.schemaVersion = 1; }, /schema 2/],
    [state => { state.profile.currentSeason = "UltraciteFever"; }, /schema 2/],
    [state => { state.profile.currentLevel = 1; }, /earned rank 2/],
    [state => { state.profile.currentLevel = 3; }, /earned rank 2/],
    [state => { state.profile.currentLevel = "2"; }, /earned rank 2/],
    [state => { state.profile.saveTime = 0; }, /positive saveTime/],
    [state => { state.vault.appVersion = "2.8.0"; }, /appVersion 2.7.0/],
    [state => { state.vault.vault.VaultMode = "Survival"; }, /Experimental Vault4.sav/],
    [state => { state.vault.vault.seasonId = "UltraciteFever"; }, /conflicting season IDs/],
    [state => { state.filename = "Vault3.sav"; }, /Experimental Vault4.sav/],
    [state => { state.filename = "Vault4.sav.bkp"; }, /Experimental Vault4.sav/],
    [state => { state.vault.timeMgr.timeSaveDate = 0; }, /positive timeSaveDate/],
    [state => { state.flags.season.id = "UltraciteFever"; }, /flags must identify/],
    [state => { state.flags.season.type = 1; }, /with type 0/],
    [state => { state.flags = null; }, /matching nvf/],
    [state => { rewards(state.profile).pop(); }, /one supported rank 2 Free reward record/],
    [state => { rewards(state.profile).push(reward(state.profile)); }, /one supported rank 2 Free reward record/],
    [state => { reward(state.profile).extra = true; }, /one supported rank 2 Free reward record/],
    [state => { reward(state.profile).claimedList = [0, 0]; }, /invalid or duplicate claim slot/],
    [state => { reward(state.profile).claimedList = ["1"]; }, /invalid or duplicate claim slot/],
    [state => { reward(state.profile).claimedList = [-0]; }, /invalid or duplicate claim slot/],
    [state => { reward(state.profile).claimedList = [4]; }, /invalid or duplicate claim slot/],
    [state => { reward(state.profile).claimedList = [3]; }, /already been claimed/],
    [state => { state.vault.vault.LunchBoxesCount = 2; }, /aligned ordinary lunchbox count/],
    [state => { state.vault.vault.LunchBoxesCount = 2147483647; }, /aligned ordinary lunchbox count/],
    [state => { state.vault.vault.LunchBoxesByType = [4]; }, /ordinary box types/],
    [state => { state.vault.vault.LunchBoxDeckNames = ["Special"]; }, /Normal decks/],
    [state => { delete state.vault.vault.LunchBoxDeckNames; }, /aligned ordinary lunchbox count/],
    [state => { state.vault.vault.SeasonPassLunchboxClaims.SeasonPassLunchboxClaims.push(3); }, /empty seasonal lunchbox claim record/],
    [state => { state.vault.vault.SeasonPassLunchboxClaims = []; }, /empty seasonal lunchbox claim record/]
  ]) {
    const blocked = fixture([0]);
    edit(blocked);
    const before = originals(blocked);
    const view = inspect(blocked);
    assert.equal(view.ok, false);
    assert.equal(view.before, null);
    assert.match(view.reasons.join(" "), expected);
    assert.throws(() => prepare(blocked), expected);
    assert.deepEqual(originals(blocked), before);
  }

  const exportedRank = fixture();
  exportedRank.profile = codec.parse(codec.stringify(exportedRank.profile).replace('"currentLevel":2', '"currentLevel":2.0'));
  assert.throws(() => prepare(exportedRank), /earned rank 2/);
  const exportedTypes = fixture([0]);
  exportedTypes.vault = codec.parse(codec.stringify(exportedTypes.vault).replace('"LunchBoxesByType":[0]', '"LunchBoxesByType":[0.0]'));
  assert.throws(() => prepare(exportedTypes), /ordinary box types/);
  function capsFixture(amount = 1200, slots = []) {
    const state = fixture([0, 2], [3]);
    state.profile.currentLevel = 3;
    reward(state.profile, 3).claimedList = slots.slice();
    state.profile.seasonsData[seasonId].premiumRewardsList.push({levelRequired:3, claimedList:[0, 3]});
    state.profile.allSeasonChallenges.push({objectiveID:"UC_CollectCaps", requirements:[{requirementID:"r1", nukaCount:8, satisfied:false}], completed:false, incrementLevel:0});
    state.vault.vault.storage = {resources:{Nuka:amount, NukaColaQuantum:5}, bonus:{Nuka:9}};
    state.vault.StatsWindow = {vaultData:{collectedRes:{Nuka:2450, Food:25}, previousVResources:{Nuka:amount, Food:12}}};
    return state;
  }

  for (const [amount, slots] of [[0, []], [1200, [2, 0]]]) {
    const state = capsFixture(amount, slots);
    const original = originals(state);
    const before = {amount, claimedSlots:slots};
    assert.deepEqual(inspect(state, "caps"), {ok:true, reasons:[], before});
    const next = prepare(state, "caps");
    assert.deepEqual(next.before, before);
    assert.equal(next.after, amount + 700);
    const expected = {profile:clone(state.profile), vault:clone(state.vault)};
    reward(expected.profile, 3).claimedList = [...slots, 3];
    expected.vault.vault.storage.resources.Nuka = amount + 700;
    expected.vault.StatsWindow.vaultData.collectedRes.Nuka = 3150;
    expected.vault.StatsWindow.vaultData.previousVResources.Nuka = amount + 700;
    assert.equal(codec.stringify(next.profile), codec.stringify(expected.profile));
    assert.equal(codec.stringify(next.vault), codec.stringify(expected.vault));
    assert.equal(verify(state, next, "caps"), true);
    assert.equal(verify(state, {profile:codec.stringify(next.profile), vault:codec.stringify(next.vault)}, "caps"), true);
    assert.throws(() => verify(state, {...next, profile:state.profile}, "caps"), /exactly the intended reward changes/);
    assert.throws(() => verify(state, {...next, vault:state.vault}, "caps"), /exactly the intended reward changes/);
    assert.throws(() => prepare({...state, profile:next.profile, vault:next.vault}, "caps"), /already been claimed in Vault4/);
    assert.deepEqual(originals(state), original);
  }

  assert.equal(prepare(capsFixture(33554432), "caps").after, 33555132,
    "complete reward at a large balance when the native amount is still exact");
  const capState = capsFixture();
  const capPair = prepare(capState, "caps");
  for (const tamper of [
    result => { reward(result.profile, 2).claimedList.push(1); },
    result => { result.profile.seasonsData[seasonId].premiumRewardsList[1].claimedList.length = 0; },
    result => { result.profile.allSeasonChallenges[0].requirements[0].nukaCount += 700; },
    result => { result.vault.vault.storage.resources.Nuka--; },
    result => { result.vault.vault.storage.bonus.Nuka++; },
    result => { result.vault.StatsWindow.vaultData.collectedRes.Nuka--; },
    result => { result.vault.StatsWindow.vaultData.collectedRes.Food++; },
    result => { result.vault.StatsWindow.vaultData.previousVResources.Nuka--; },
    result => { result.vault.vault.LunchBoxesByType[0] = 1; }
  ]) {
    const changed = {profile:clone(capPair.profile), vault:clone(capPair.vault)};
    tamper(changed);
    assert.throws(() => verify(capState, changed, "caps"), /exactly the intended reward changes/);
  }

  for (const [edit, expected] of [
    [state => { state.catalog = catalogs.UltraciteFever; }, /qualified.*catalog entry/],
    [state => { state.catalog = structuredClone(catalog); state.catalog.rewards.free[1].valueInt = 701; }, /qualified.*catalog entry/],
    [state => { state.catalog = structuredClone(catalog); state.catalog.rewards.free[1] = state.catalog.rewards.premium[2]; }, /qualified.*catalog entry/],
    [state => { state.profile.currentLevel = 2; }, /earned rank 3/],
    [state => { state.profile.currentLevel = 4; }, /earned rank 3/],
    [state => { state.flags.season.type = 2; }, /with type 0/],
    [state => { state.filename = "Vault3.sav"; }, /Experimental Vault4.sav/],
    [state => { state.profile.seasonsData[seasonId].freeRewardsList.shift(); }, /one supported rank 3 Free reward record/],
    [state => { rewards(state.profile).push(reward(state.profile, 3)); }, /one supported rank 3 Free reward record/],
    [state => { reward(state.profile, 3).claimedList = [1, 1]; }, /invalid or duplicate claim slot/],
    [state => { reward(state.profile, 3).claimedList = [3]; }, /already been claimed/],
    [state => { delete state.vault.vault.storage.resources.Nuka; }, /Caps balance/],
    [state => { state.vault.vault.storage.resources.Nuka = -1; }, /Caps balance/],
    [state => { state.vault.vault.storage.resources.Nuka = 0.5; }, /Caps balance/],
    [state => { state.vault.vault.storage.resources.Nuka = "1200"; }, /Caps balance/],
    [state => { state.vault.vault.storage.resources.Nuka = 16777217; }, /Caps balance/],
    [state => { state.vault.vault.storage.resources.Nuka = 67108864; }, /Caps balance/],
    [state => { delete state.vault.StatsWindow; }, /exact saved Caps statistics/],
    [state => { state.vault.StatsWindow.vaultData.collectedRes.Nuka = 67108864; }, /exact saved Caps statistics/],
    [state => { state.vault.StatsWindow.vaultData.previousVResources.Nuka--; }, /previous Caps total differ/]
  ]) {
    const blocked = capsFixture();
    edit(blocked);
    const before = originals(blocked);
    const view = inspect(blocked, "caps");
    assert.equal(view.ok, false);
    assert.equal(view.before, null);
    assert.match(view.reasons.join(" "), expected);
    assert.throws(() => prepare(blocked, "caps"), expected);
    assert.deepEqual(originals(blocked), before);
  }

  const decimalWallet = capsFixture();
  decimalWallet.vault = codec.parse(codec.stringify(decimalWallet.vault)
    .replaceAll('"Nuka":1200', '"Nuka":1200.00').replace('"Nuka":2450', '"Nuka":2450.00'));
  assert.equal(prepare(decimalWallet, "caps").after, 1900);
  decimalWallet.vault = codec.parse(codec.stringify(decimalWallet.vault).replace('"Nuka":1200.00', '"Nuka":1200.0000000000000000001'));
  assert.throws(() => prepare(decimalWallet, "caps"), /Caps balance/);
  assert.throws(() => prepare(capsFixture(), "premium-rank-3"), /supported Free reward/);
  assert.throws(() => prepare(capsFixture(), "lunchbox"), /earned rank 2/);
  return "PASS: exact paired Free lunchbox and Caps reward exports, eligible slot claims, reward-specific guards, and immutable originals";
}

if (typeof module !== "undefined" && require.main === module) {
  var fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), root = path.join(__dirname, "..");
  function load(file, name) { return new Function(fs.readFileSync(path.join(root, file), "utf8") + "\nreturn " + name + ";")(); }
  var codec = load("js/save-json.js", "saveJSON");
  var ops = new Function("saveJSON", fs.readFileSync(path.join(root, "js/season-ops.js"), "utf8") + "\nreturn seasonOps;")(codec);
  var enclave = load("js/season-catalog.js", "seasonCatalog");
  console.log(runSeasonTests(ops, enclave, codec, assert));
  var catalogs = load("js/ultracite-season-catalog.js", "ultraciteSeasonCatalogs");
  console.log(runFeverEditTests(ops, enclave, catalogs, codec, assert));
  console.log(runFreeRewardTests(ops, catalogs, codec, assert));
}
