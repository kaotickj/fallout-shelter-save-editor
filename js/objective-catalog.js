/* Ordinary objective counters extracted from Fallout Shelter Steam 2.7.0
 * build 25639016. Rows hold objective ID, base goal, increase per level,
 * and the highest requirement escalation the game applies. */
var missionObjectiveCatalog = (function () {
  "use strict";
  const groups = [
    ["Babies born", "currentBabies", "r1", null, null, [
      ["Babies1", 2, 1, 7], ["Babies2", 4, 1, 6], ["Babies3", 6, 1, 5],
      ["Babies4", 8, 2, 2], ["Babies5", 10, 2, 2],
    ]],
    ["Collect Stimpaks", "gainedRes", "r5", null, "StimPack", [
      ["Stimpack1", 1, 1, 49], ["Stimpack2", 2, 1, 73], ["Stimpack3", 5, 1, 95],
      ["Stimpack4", 7, 2, 59], ["Stimpack5", 10, 2, 70], ["StimpackHardcore1", 5, 1, 70],
      ["StimpackHardcore2", 10, 1, 103], ["StimpackHardcore3", 15, 2, 67], ["StimpackHardcore4", 20, 3, 56],
      ["StimpackHardcore5", 25, 5, 40],
    ]],
    ["Collect caps in the wasteland", "nukaCount", "r1", "isAchievement", null, [
      ["WastelandCollectCaps1", 1000, 50, 180], ["WastelandCollectCaps2", 2000, 200, 90], ["WastelandCollectCaps3", 5000, 500, 90],
      ["WastelandCollectCaps4", 10000, 1500, 60], ["WastelandCollectCaps5", 20000, 4000, 45],
    ]],
    ["Collect caps", "nukaCount", "r1", "isAchievement", null, [
      ["CollectCaps1", 200, 250, 39], ["CollectCaps2", 300, 250, 58], ["CollectCaps3", 500, 250, 78],
      ["CollectCaps4", 1000, 250, 116], ["CollectCaps5", 2000, 250, 192],
    ]],
    ["Collect food", "gainedRes", "r1", null, "Food", [
      ["Food1", 200, 10, 2417], ["Food2", 300, 30, 803], ["Food3", 500, 50, 479],
      ["Food4", 1000, 150, 157], ["Food5", 2000, 400, 57],
    ]],
    ["Collect junk", "currentNumberItems", "r1", null, null, [
      ["CollectJunk1", 3, 5, 5], ["CollectJunk2", 5, 5, 9], ["CollectJunk3", 7, 5, 12],
      ["CollectJunk4", 8, 5, 14], ["CollectJunk5", 12, 5, 21],
    ]],
    ["Collect outfits", "currentNumberItems", "r1", null, null, [
      ["CollectOutfits1", 3, 1, 197], ["CollectOutfits2", 4, 1, 221], ["CollectOutfits3", 5, 1, 245],
      ["CollectOutfits4", 10, 2, 132], ["CollectOutfits5", 15, 3, 95], ["CollectOutfitsHardcore1", 30, 10, 27],
      ["CollectOutfitsHardcore2", 40, 15, 20], ["CollectOutfitsHardcore3", 50, 20, 17], ["CollectOutfitsHardcore4", 100, 25, 14],
      ["CollectOutfitsHardcore5", 150, 30, 11], ["CollectRareOutfits1", 2, 2, 6], ["CollectRareOutfits2", 4, 2, 10],
      ["CollectRareOutfits3", 6, 2, 14], ["CollectRareOutfits4", 8, 2, 18], ["CollectRareOutfits5", 10, 2, 32],
    ]],
    ["Collect pets", "currentNumberItems", "r1", null, null, [
      ["CollectPets1", 4, 1, 192], ["CollectPets2", 8, 1, 189], ["CollectPets3", 12, 1, 186],
      ["CollectPets4", 16, 1, 183], ["CollectPets5", 20, 1, 180],
    ]],
    ["Collect power", "gainedRes", "r2", null, "Energy", [
      ["Power1", 200, 10, 1980], ["Power2", 300, 30, 690], ["Power3", 500, 50, 430],
      ["Power4", 1000, 150, 146], ["Power5", 2000, 400, 57],
    ]],
    ["Collect water", "gainedRes", "r4", null, "Water", [
      ["Water1", 200, 10, 1980], ["Water2", 300, 30, 690], ["Water3", 500, 50, 430],
      ["Water4", 1000, 150, 146], ["Water5", 2000, 400, 57],
    ]],
    ["Collect weapons", "currentNumberItems", "r1", null, null, [
      ["CollectRareWeapons1", 2, 2, 6], ["CollectRareWeapons2", 4, 2, 10], ["CollectRareWeapons3", 6, 2, 14],
      ["CollectRareWeapons4", 8, 2, 18], ["CollectRareWeapons5", 10, 2, 32], ["CollectWeapons1", 3, 1, 197],
      ["CollectWeapons2", 4, 1, 221], ["CollectWeapons3", 5, 1, 245], ["CollectWeapons4", 10, 2, 132],
      ["CollectWeapons5", 15, 3, 95], ["CollectWeaponsHardcore1", 30, 10, 27], ["CollectWeaponsHardcore2", 40, 15, 20],
      ["CollectWeaponsHardcore3", 50, 20, 17], ["CollectWeaponsHardcore4", 100, 25, 14], ["CollectWeaponsHardcore5", 150, 30, 11],
    ]],
    ["Complete quest actions", "currentNumberPerformed", "r1", null, null, [
      ["QuestCollectCaps1", 1000, 50, 40], ["QuestCollectCaps2", 2000, 200, 20], ["QuestCollectCaps3", 5000, 500, 20],
      ["QuestCollectCaps4", 10000, 800, 25], ["QuestCollectCaps5", 20000, 1000, 40], ["QuestCollectContainers1", 10, 5, 4],
      ["QuestCollectContainers2", 20, 5, 8], ["QuestCollectContainers3", 30, 5, 12], ["QuestCollectContainers4", 40, 5, 16],
      ["QuestCollectContainers5", 50, 5, 20], ["QuestPerformCriticalHit1", 3, 2, 6], ["QuestPerformCriticalHit2", 4, 2, 8],
      ["QuestPerformCriticalHit3", 6, 2, 12], ["QuestPerformCriticalHit4", 8, 2, 16], ["QuestPerformCriticalHit5", 10, 2, 20],
      ["QuestPerformPerfectCriticalHit1", 1, 1, 4], ["QuestPerformPerfectCriticalHit2", 2, 1, 8], ["QuestPerformPerfectCriticalHit3", 3, 1, 12],
      ["QuestPerformPerfectCriticalHit4", 4, 1, 16], ["QuestPerformPerfectCriticalHit5", 5, 1, 20], ["QuestWinBattles1", 4, 2, 4],
      ["QuestWinBattles2", 6, 2, 12], ["QuestWinBattles3", 8, 2, 16], ["QuestWinBattles4", 10, 2, 20],
      ["QuestWinBattles5", 12, 2, 24],
    ]],
    ["Complete quests", "currentNumberQuestsCompleted", "r1", null, null, [
      ["CompleteQuestInOverseer1", 1, 1, 1], ["CompleteQuestInOverseer2", 2, 1, 2], ["CompleteQuestInOverseer3", 3, 1, 3],
      ["CompleteQuestInOverseer4", 4, 1, 4], ["CompleteQuestInOverseer5", 5, 1, 5], ["CompleteQuestInWasteland1", 1, 1, 1],
      ["CompleteQuestInWasteland2", 2, 1, 2], ["CompleteQuestInWasteland3", 3, 1, 3], ["CompleteQuestInWasteland4", 4, 1, 4],
      ["CompleteQuestInWasteland5", 5, 1, 5],
    ]],
    ["Craft items", "currentNumberItems", "r1", null, null, [
      ["CraftOutfits1", 2, 1, 8], ["CraftOutfits2", 3, 1, 12], ["CraftOutfits3", 4, 1, 16],
      ["CraftOutfits4", 5, 1, 20], ["CraftOutfits5", 6, 1, 24], ["CraftRareOutfits1", 1, 1, 4],
      ["CraftRareOutfits2", 2, 1, 8], ["CraftRareOutfits3", 3, 1, 12], ["CraftRareOutfits4", 4, 1, 16],
      ["CraftRareOutfits5", 5, 1, 20], ["CraftRareWeapons1", 1, 1, 4], ["CraftRareWeapons2", 2, 1, 8],
      ["CraftRareWeapons3", 3, 1, 12], ["CraftRareWeapons4", 4, 1, 16], ["CraftRareWeapons5", 5, 1, 20],
      ["CraftWeapons1", 2, 1, 8], ["CraftWeapons2", 3, 1, 12], ["CraftWeapons3", 4, 1, 16],
      ["CraftWeapons4", 5, 1, 20], ["CraftWeapons5", 6, 1, 24],
    ]],
    ["Defeat wasteland creatures", "currentCreatures", "r1", null, null, [
      ["KillCreature1", 5, 1, 495], ["KillCreature2", 10, 1, 540], ["KillCreature3", 15, 2, 292],
      ["KillCreature4", 20, 3, 210], ["KillCreature5", 25, 5, 135], ["KillCreatureHardcore1", 175, 50, 11],
      ["KillCreatureHardcore2", 350, 50, 9], ["KillCreatureHardcore3", 525, 50, 7], ["KillCreatureHardcore4", 700, 50, 5],
      ["KillCreatureHardcore5", 875, 50, 3],
    ]],
    ["Dwellers become pregnant", "currentPregnants", "r1", null, null, [
      ["Pregnant1", 1, 1, 8], ["Pregnant2", 2, 1, 8], ["Pregnant3", 3, 1, 8],
      ["Pregnant4", 4, 1, 9], ["Pregnant5", 5, 1, 10],
    ]],
    ["Extinguish fires", "currentFires", "r1", null, null, [
      ["ExtinguishFire1", 3, 1, 12], ["ExtinguishFire2", 4, 1, 15], ["ExtinguishFire3", 5, 1, 15],
      ["ExtinguishFire4", 10, 2, 6], ["ExtinguishFire5", 15, 3, 3], ["ExtinguishFireHardcore1", 3, 1, 20],
      ["ExtinguishFireHardcore2", 5, 1, 24], ["ExtinguishFireHardcore3", 10, 1, 20], ["ExtinguishFireHardcore4", 15, 3, 6],
      ["ExtinguishFireHardcore5", 20, 4, 4],
    ]],
    ["Find the Mysterious Stranger", "currentMysteriousStranger", "r1", null, null, [
      ["MysteriousStranger1", 2, 1, 8], ["MysteriousStranger2", 3, 1, 12], ["MysteriousStranger3", 4, 1, 16],
      ["MysteriousStranger4", 5, 1, 20], ["MysteriousStranger5", 6, 2, 12],
    ]],
    ["Level up dwellers", "currentDwellers", "r1", null, null, [
      ["LevelUp1", 3, 1, 17], ["LevelUp2", 4, 1, 21], ["LevelUp3", 5, 1, 25],
      ["LevelUp4", 10, 2, 12], ["LevelUp5", 15, 3, 8],
    ]],
    ["Level up exploring dwellers", "currentDwellers", "r1", null, null, [
      ["WastelandLevelUp1", 1, 1, 4], ["WastelandLevelUp2", 2, 1, 8], ["WastelandLevelUp3", 3, 1, 12],
      ["WastelandLevelUp4", 4, 1, 16], ["WastelandLevelUp5", 5, 1, 20],
    ]],
    ["Merge rooms", "acceptedRoom", "r1", null, null, [
      ["MergeTwoRooms1", 1, 1, 1], ["MergeTwoRooms2", 2, 1, 1], ["MergeTwoRooms3", 3, 1, 1],
      ["MergeTwoRooms4", 4, 1, 1], ["MergeTwoRooms5", 5, 1, 1],
    ]],
    ["Rush rooms", "rushCount", "r1", null, null, [
      ["RushRoom1", 3, 1, 27], ["RushRoom2", 4, 1, 31], ["RushRoom3", 5, 1, 35],
      ["RushRoom4", 10, 2, 17], ["RushRoom5", 15, 3, 11], ["RushRoomHardcore1", 6, 5, 10],
      ["RushRoomHardcore2", 8, 5, 9], ["RushRoomHardcore3", 10, 5, 10], ["RushRoomHardcore4", 20, 5, 9],
      ["RushRoomHardcore5", 30, 5, 9],
    ]],
    ["Scrap equipment", "currentNumberItems", "r1", null, null, [
      ["ScrapItems1", 3, 2, 13], ["ScrapItems2", 4, 2, 15], ["ScrapItems3", 5, 2, 17],
      ["ScrapItems4", 10, 2, 17], ["ScrapItems5", 15, 2, 17],
    ]],
    ["Sell junk", "currentItems", "r1", null, null, [
      ["SellJunk1", 2, 2, 9], ["SellJunk2", 4, 2, 18], ["SellJunk3", 6, 2, 27],
      ["SellJunk4", 8, 2, 36], ["SellJunk5", 10, 2, 45],
    ]],
    ["Sell weapons or outfits", "currentItems", "r1", null, null, [
      ["Radaway1", 2, 2, 99], ["Radaway2", 3, 2, 123], ["Radaway3", 4, 2, 133],
      ["Radaway4", 5, 2, 137], ["Radaway5", 6, 2, 147], ["SellItemHarcore1", 25, 2, 137],
      ["SellItemHarcore2", 50, 5, 65], ["SellItemHarcore3", 75, 8, 41], ["SellItemHarcore4", 100, 15, 21],
      ["SellItemHarcore5", 150, 30, 10],
    ]],
    ["Send dwellers exploring with pets", "currentDwellers", "r1", null, null, [
      ["WastelandWithPet1", 2, 1, 194], ["WastelandWithPet2", 4, 1, 193], ["WastelandWithPet3", 6, 1, 192],
      ["WastelandWithPet4", 8, 1, 191], ["WastelandWithPet5", 10, 1, 190],
    ]],
    ["Send dwellers exploring", "currentDwellers", "r1", null, null, [
      ["Wasteland1", 2, 1, 21], ["Wasteland2", 3, 1, 21], ["Wasteland3", 4, 1, 21],
      ["Wasteland4", 5, 1, 22], ["Wasteland5", 6, 1, 24],
    ]],
    ["Stop incidents", "currentIncidents", "r1", "failedRequirement", null, [
      ["StopIncidents1", 2, 1, 28], ["StopIncidents2", 4, 1, 31], ["StopIncidents3", 6, 1, 34],
      ["StopIncidents4", 8, 2, 18], ["StopIncidents5", 10, 2, 20], ["StopIncidentsHardcore1", 10, 5, 7],
      ["StopIncidentsHardcore2", 20, 5, 6], ["StopIncidentsHardcore3", 30, 5, 6], ["StopIncidentsHardcore4", 40, 5, 5],
      ["StopIncidentsHardcore5", 50, 5, 5],
    ]],
    ["Succeed in wasteland encounters", "currentWastelandEncounter", "r1", null, null, [
      ["ExploreLocation1", 1, 1, 24], ["ExploreLocation2", 2, 1, 28], ["ExploreLocation3", 3, 1, 47],
      ["ExploreLocation4", 4, 1, 56], ["ExploreLocation5", 5, 1, 70], ["MakeFriend1", 1, 1, 9],
      ["MakeFriend2", 2, 1, 18], ["MakeFriend3", 3, 1, 27], ["MakeFriend4", 4, 1, 36],
      ["MakeFriend5", 5, 1, 45],
    ]],
    ["Upgrade rooms", "acceptedRoom", "r1", null, null, [
      ["UpgradeRoom1", 1, 1, 1], ["UpgradeRoom2", 2, 1, 1], ["UpgradeRoom3", 3, 1, 1],
      ["UpgradeRoom4", 4, 1, 1], ["UpgradeRoom5", 5, 1, 1],
    ]],
  ];
  // The ordinary prefabs in level265 use the ID's last digit for their
  // difficulty tier. The assignment requisite is a native population range.
  const populationRanges = [
    [0, Infinity, "WastelandCollectCaps Food CollectOutfits Power Water CollectWeapons KillCreature ExtinguishFire Radaway Wasteland StopIncidents"],
    [0, 100, "Stimpack CollectCaps LevelUp RushRoom"],
    [0, 150, "Babies Pregnant MergeTwoRooms UpgradeRoom"],
    [0, 200, "WastelandLevelUp"],
    [10, Infinity, "CollectJunk"],
    [15, Infinity, "MysteriousStranger ScrapItems ExploreLocation"],
    [20, Infinity, "QuestCollectCaps QuestCollectContainers QuestPerformCriticalHit QuestWinBattles CompleteQuestInOverseer CompleteQuestInWasteland SellJunk"],
    [22, Infinity, "CraftWeapons"],
    [25, Infinity, "MakeFriend"],
    [30, Infinity, "StimpackHardcore QuestPerformPerfectCriticalHit SellItemHarcore"],
    [32, Infinity, "CraftOutfits"],
    [45, Infinity, "ExtinguishFireHardcore"],
    [50, Infinity, "CollectRareWeapons CollectRareOutfits"],
    [55, Infinity, "CraftRareWeapons"],
    [60, 100, "KillCreatureHardcore RushRoomHardcore"],
    [60, Infinity, "CollectWeaponsHardcore CollectOutfitsHardcore StopIncidentsHardcore"],
    [65, Infinity, "CraftRareOutfits"],
    [10000, Infinity, "CollectPets WastelandWithPet"],
  ];
  const ranges = new Map();
  for (const [min, max, stems] of populationRanges) {
    for (const stem of stems.split(" ")) ranges.set(stem, {min, max});
  }
  // Native coexistence compares requirement classes. Resource requirements
  // additionally compare the resource, so food, water, power and Stimpaks
  // may coexist. These labels share a class with another catalog group.
  const sharedClasses = new Map([
    ["Collect caps in the wasteland", "Collect caps"],
    ["Level up exploring dwellers", "Level up dwellers"],
    ["Upgrade rooms", "Merge rooms"],
    ["Sell weapons or outfits", "Sell junk"],
  ]);
  const catalog = new Map();
  for (const [label, counter, requirement, flag, resource, rows] of groups) {
    for (const [id, base, step, cap] of rows) {
      const range = ranges.get(id.slice(0, -1));
      const population = range && Object.freeze({
        min:range.min, max:id === "KillCreatureHardcore5" ? Infinity : range.max
      });
      catalog.set(id, Object.freeze({label, counter, requirement, flag, resource, base, step, cap,
        tier:Number(id.slice(-1)), population,
        coexistenceClass:resource ? "RequirementDeltaResources" : sharedClasses.get(label) || label}));
    }
  }
  return catalog;
})();

// These other Normal prefabs use different requirement classes from every
// replacement choice. They can remain in adjacent slots without a counter edit.
var missionObjectiveCompatiblePeers = (function () {
  "use strict";
  const unlocks = [
    "Armory", "Bar", "BarberShop", "Cardio", "Class", "DecorationFactory", "DesignFactory", "Dojo", "GameRoom",
    "Gym", "Hydroponic", "Medbay", "Nukacola", "OutfitFactory", "Overseer", "PowerPlant", "RadioStation",
    "Sciencelab", "Storage", "Waterroom", "WeaponFactory"
  ];
  const ranked = [
    "BarberShopUse", "CollectFoodWithinOneMin", "CollectPowerWithinOneMin", "CollectWaterWithinOneMin",
    "Couple", "DailyRewards", "DwellerHappy", "ExploreWastelandDays", "ExploreWastelandHours",
    "KillRandomEnemyUnarmedHardcore", "Outfits", "OutfitsHardcore", "RaiseSpecialLevel", "RaiseSpecificSpecialLevel",
    "RightRoom", "SurviveDeathclawNoCasualties", "SurviveGhoulNoCasualties", "SurviveMoleratNoCasualties",
    "SurviveRadscorpionNoCasualties", "Weapons", "WeaponsHardcore"
  ];
  const unnumberedFirst = ["BaldDwellersInVault", "EquipRandomWeapon", "RandomEnemyKilledUnarmed"];
  return new Set([
    ...unlocks.map(stem => stem + "Unlock"),
    ...ranked.flatMap(stem => [1, 2, 3, 4, 5].map(tier => stem + tier)),
    ...unnumberedFirst.flatMap(stem => ["", 2, 3, 4, 5].map(tier => stem + tier))
  ]);
})();
