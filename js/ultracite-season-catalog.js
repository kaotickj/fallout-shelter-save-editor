// Factual definitions from Steam 2.7.0 build 25639016. Both schedules use the
// same challenge, token and reward assets in sharedassets261.assets.
var ultraciteSeasonCatalogs = (function () {
  "use strict";

  const tokenRequirements = [
    0, 3, 5, 6, 6, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 15, 15, 15, 15, 10, 15, 15, 15, 20
  ];
  const challenges = [
    {id:"UC_BuildUltraciteMine", title:"Build an Ultracite Mine", className:"RequirementRoom",
      counter:"acceptedRoom", target:1, unlockDay:0, tokenReward:3},
    {id:"UC_AssignEnduranceDwellersToUltraciteMine", title:"Assign dwellers to an Ultracite Mine", className:"RequirementDwellerAssignMinStat",
      counter:"dwellerCount", target:4, unlockDay:0, tokenReward:3, details:["Requires effective Endurance of at least 2."]},
    {id:"UC_SuccessfulRushes", title:"Complete successful rushes", className:"RequirementRush",
      counter:"rushCount", target:8, unlockDay:0, tokenReward:5},
    {id:"UC_EquipDwellersWithUltraciteWeapons", title:"Equip dwellers with Ultracite weapons", className:"RequirementEquip",
      counter:"lastWeapons", target:5, unlockDay:0, tokenReward:5, details:["Unique dwellers are excluded."]},
    {id:"UC_FindMysteriousStranger", title:"Find the Mysterious Stranger", className:"RequirementFindMysteriousStranger",
      counter:"currentMysteriousStranger", target:8, unlockDay:0, tokenReward:8},
    {id:"UC_PowerDelta", title:"Collect power", className:"RequirementDeltaResources", resource:"Energy",
      counter:"gainedRes", target:5000, unlockDay:0, tokenReward:8},
    {id:"UC_BabyDwellers", title:"Have baby dwellers", className:"RequirementBabies",
      counter:"currentBabies", target:12, unlockDay:0, tokenReward:8},
    {id:"UC_BuildRooms", title:"Build rooms", className:"RequirementRoom",
      counter:"acceptedRoom", target:30, unlockDay:0, tokenReward:12},
    {id:"UC_ExploreWastelandHours", title:"Explore the wasteland for 10 hours", className:"RequirementExploreWastelandHours",
      counter:null, target:10, unlockDay:7, tokenReward:3,
      details:["The game measures time from active explorers. The companion file has no challenge counter for it."]},
    {id:"UC_UpgradeRooms", title:"Upgrade rooms", className:"RequirementRoom",
      counter:"acceptedRoom", target:5, unlockDay:7, tokenReward:3, details:["Counts rooms upgraded to level 2."]},
    {id:"UC_CollectCapsInWasteland", title:"Collect caps in the wasteland", className:"RequirementCollectCaps",
      counter:"nukaCount", target:5000, unlockDay:7, tokenReward:5},
    {id:"UC_CraftCommonUltraciteWeapons", title:"Craft common Ultracite weapons", className:"RequirementCraftItem",
      counter:"currentNumberItems", target:3, unlockDay:7, tokenReward:5},
    {id:"UC_StopIncidents", title:"Stop incidents", className:"RequirementStopIncident",
      counter:"currentIncidents", target:20, unlockDay:7, tokenReward:8, details:["Incidents can spread before being stopped."]},
    {id:"UC_RaiseDwellerEndurance", title:"Raise dweller Endurance", className:"RequirementRaiseSpecialLevel", specificSpecialStat:"Endurance",
      counter:"currentSpecialLevels", target:12, unlockDay:7, tokenReward:8},
    {id:"UC_KillEnemyWithUltracite", title:"Kill enemies with Ultracite weapons", className:"RequirementKillEnemy",
      counter:"currentNumberEnemiesToKill", target:100, unlockDay:7, tokenReward:8, details:["Quest enemies count."]},
    {id:"UC_CollectUltracite", title:"Collect Ultracite", className:"RequirementCollectJunk",
      counter:"currentNumberItems", target:125, unlockDay:7, tokenReward:12},
    {id:"UC_SellJunk", title:"Sell Junk", className:"RequirementSellItems",
      counter:"currentItems", target:50, unlockDay:14, tokenReward:3},
    {id:"UC_LevelUpInWasteland", title:"Level up dwellers in the wasteland", className:"RequirementLevelUpDwellers",
      counter:"currentDwellers", target:76, unlockDay:14, tokenReward:3},
    {id:"UC_KillScorched", title:"Kill Scorched in the vault", className:"RequirementKillEnemy",
      counter:"currentNumberEnemiesToKill", target:50, unlockDay:14, tokenReward:5},
    {id:"UC_CraftRareUltraciteWeapons", title:"Craft rare Ultracite weapons", className:"RequirementCraftItem",
      counter:"currentNumberItems", target:3, unlockDay:14, tokenReward:5},
    {id:"UC_RaiseSpecialStat", title:"Raise SPECIAL stats", className:"RequirementRaiseSpecialLevel", specificSpecialStat:"None",
      counter:"currentSpecialLevels", target:30, unlockDay:14, tokenReward:8},
    {id:"UC_LevelUpDwellers", title:"Level up dwellers", className:"RequirementLevelUpDwellers",
      counter:"currentDwellers", target:100, unlockDay:14, tokenReward:8},
    {id:"UC_CompleteOverseerOfficeQuests", title:"Complete Overseer's Office quests", className:"RequirementQuestCompleted",
      counter:"currentNumberQuestsCompleted", target:14, unlockDay:14, tokenReward:8},
    {id:"UC_CraftWeapons", title:"Craft weapons", className:"RequirementCraftItem",
      counter:"currentNumberItems", target:16, unlockDay:14, tokenReward:12},
    {id:"UC_CollectUltraciteWithinTime", title:"Collect Ultracite within one minute", className:"RequirementCollectResourcesWithinTime",
      counter:null, target:9, unlockDay:21, tokenReward:3, runtimeOnly:true},
    {id:"UC_ScrapWeaponsOrOutfits", title:"Scrap weapons or outfits", className:"RequirementScrapItem",
      counter:"currentNumberItems", target:25, unlockDay:21, tokenReward:3},
    {id:"UC_KillCreaturesInWasteland", title:"Kill creatures in the wasteland", className:"RequirementKillWastelandCreature",
      counter:"currentCreatures", target:100, unlockDay:21, tokenReward:5},
    {id:"UC_PerformCriticalHitsOnQuest", title:"Perform critical hits on quests", className:"RequirementQuestPerformance",
      counter:"currentNumberPerformed", target:20, unlockDay:21, tokenReward:5},
    {id:"UC_CraftLegendaryUltraciteWeapon", title:"Craft legendary Ultracite weapons", className:"RequirementCraftItem",
      counter:"currentNumberItems", target:3, unlockDay:21, tokenReward:8},
    {id:"UC_QuestWinBattles", title:"Win battles on quests", className:"RequirementQuestPerformance",
      counter:"currentNumberPerformed", target:50, unlockDay:21, tokenReward:8},
    {id:"UC_CraftLegendaryOutfits", title:"Craft legendary outfits", className:"RequirementCraftItem",
      counter:"currentNumberItems", target:3, unlockDay:21, tokenReward:12},
    {id:"UC_CollectCaps", title:"Collect caps", className:"RequirementCollectCaps",
      counter:"nukaCount", target:30000, unlockDay:21, tokenReward:15}
  ].map(definition => ({requirementId:"r1", details:[], ...definition}));

  function reward(levelRequired, title, rewardType, valueInt, valueString = "none", isPrestige = false) {
    return {levelRequired, title, rewardType, valueInt, valueString, isPrestige, isActive:true, disallowClaimingInExVault:false};
  }

  const rewards = {
    free:[
      reward(2, "1 lunchbox", "lunchbox", 1, "regular"),
      reward(3, "700 caps", "caps", 700),
      reward(5, "RobCo Factory Uniform", "outfit", 0, "RobCoFactoryUniform"),
      reward(7, "Mr. Handy", "lunchbox", 0, "mrhandy"),
      reward(8, "Burnmaster", "weapon", 0, "Flamer_Burnmaster"),
      reward(10, "3 lunchboxes", "lunchbox", 3, "regular"),
      reward(12, "1 pet carrier", "lunchbox", 1, "petcarrier"),
      reward(13, "3,000 caps", "caps", 3000),
      reward(15, "Scarlet Macaw", "pet", 0, "scarletmacaw_r"),
      reward(17, "Sturdy Wasteland Gear", "outfit", 0, "HazmatSuit_Sturdy"),
      reward(18, "3 lunchboxes", "lunchbox", 3, "regular"),
      reward(20, "Mr. Handy", "lunchbox", 1, "mrhandy")
    ],
    premium:[
      reward(1, "3 Stimpaks", "stimpack", 3),
      reward(2, "Ultracite Sword", "weapon", 0, "UltraciteSword1"),
      reward(3, "1 lunchbox", "lunchbox", 1, "regular"),
      reward(4, "Ultracite exterior theme", "theme", 0, "ExteriorUltracite"),
      reward(5, "Rottweiler", "pet", 0, "rottweiler_r"),
      reward(6, "Sturdy Battle Armor", "outfit", 0, "BattleArmor_Sturdy"),
      reward(7, "Ultracite Plasma Rifle", "weapon", 0, "UltracitePlasma1"),
      reward(8, "8 Stimpaks", "stimpack", 8),
      reward(9, "Scribe Valdez", "dweller", 3, "Scribe Valdez"),
      reward(10, "Ultracite Terror Sword", "weapon", 0, "UltraciteSword2"),
      reward(11, "1 pet carrier", "lunchbox", 1, "petcarrier"),
      reward(12, "Heavy Leather Armor", "outfit", 0, "WandererArmor_Heavy"),
      reward(13, "Ultracite Gatling Laser", "weapon", 0, "UltraciteGatling1"),
      reward(14, "Mr. Handy", "lunchbox", 1, "mrhandy"),
      reward(15, "Optimized Ultracite Plasma Rifle", "weapon", 0, "UltracitePlasma2"),
      reward(16, "Havana Brown", "pet", 0, "havanabrown_l"),
      reward(17, "Vault 76 Overseer", "dweller", 3, "76 Overseer"),
      reward(18, "5 lunchboxes", "lunchbox", 5, "regular"),
      reward(19, "Maximized Ultracite Gatling Laser", "weapon", 0, "UltraciteGatling2"),
      reward(20, "Ultracite weapons workshop theme", "theme", 0, "WeaponFactory_Ultracite"),
      ...[21, 22, 23, 24, 25].map(rank => reward(rank, "1 lunchbox", "lunchbox", 1, "regular", true))
    ]
  };

  function season(id, start, end) {
    return {
      support:{steamBuild:"25639016", appVersion:"2.7.0", seasonId:id},
      season:{id, title:"Ultracite Fever", start, end, dateBasis:"authored", tokenRequirements},
      challenges, events:[], rewards
    };
  }

  return {
    UltraciteFever:season("UltraciteFever", "2026-03-04", "2026-04-13"),
    UltraciteFever_27_03:season("UltraciteFever_27_03", "2027-03-03", "2027-04-12")
  };
}());
