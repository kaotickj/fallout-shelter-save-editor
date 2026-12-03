// Enclave definitions for the supported Steam build.
// Calendar dates are authored values; the game determines current eligibility.
var seasonCatalog = {
  "support": {
    "steamBuild": "25639016",
    "appVersion": "2.7.0",
    "seasonId": "Enclave_26_10",
    "vaultSlot": 4
  },
  "season": {
    "id": "Enclave_26_10",
    "title": "Enclave",
    "start": "2026-10-21",
    "end": "2026-12-07",
    "dateBasis": "authored",
    "tokenRequirements": [
      0,
      3,
      5,
      6,
      6,
      10,
      10,
      10,
      10,
      10,
      10,
      10,
      10,
      10,
      10,
      10,
      15,
      15,
      15,
      15,
      10,
      15,
      15,
      15,
      20
    ]
  },
  "challenges": [
    {
      "id": "Enclave_SpinToWin1",
      "title": "Spin to Win once",
      "requirementId": "r1",
      "className": "RequirementSpinToWin",
      "counter": "numSpinsMade",
      "target": 1,
      "unlockDay": 0,
      "tokenReward": 3,
      "details": []
    },
    {
      "id": "Enclave_SuccessfulRushes",
      "title": "Complete successful rushes",
      "requirementId": "r1",
      "className": "RequirementRush",
      "counter": "rushCount",
      "target": 8,
      "unlockDay": 0,
      "tokenReward": 3,
      "details": [
        "Counts successful room rushes."
      ]
    },
    {
      "id": "Enclave_BuildOverseerOffice",
      "title": "Build an Overseer's Office",
      "requirementId": "r1",
      "className": "RequirementRoom",
      "counter": "acceptedRoom",
      "target": 1,
      "unlockDay": 0,
      "tokenReward": 5,
      "details": [
        "Requires a newly built office."
      ]
    },
    {
      "id": "Enclave_BabyDwellers",
      "title": "Have baby dwellers",
      "requirementId": "r1",
      "className": "RequirementBabies",
      "counter": "currentBabies",
      "target": 8,
      "unlockDay": 0,
      "tokenReward": 5,
      "details": [
        "Counts dweller births."
      ]
    },
    {
      "id": "Enclave_StopIncidents",
      "title": "Stop incidents",
      "requirementId": "r1",
      "className": "RequirementStopIncident",
      "counter": "currentIncidents",
      "target": 20,
      "unlockDay": 0,
      "tokenReward": 8,
      "details": [
        "Counts successful incident resolutions; propagation is allowed."
      ]
    },
    {
      "id": "Enclave_WaterDelta",
      "title": "Collect water",
      "requirementId": "r1",
      "className": "RequirementDeltaResources",
      "counter": "gainedRes",
      "target": 5000,
      "unlockDay": 0,
      "tokenReward": 8,
      "details": [
        "Counts water collected."
      ],
      "resource": "Water"
    },
    {
      "id": "Enclave_CompleteQuestline1",
      "title": "Complete Enclave questline 1",
      "requirementId": "r1",
      "className": "RequirementQuestCompleted",
      "counter": "currentNumberQuestsCompleted",
      "target": 1,
      "unlockDay": 0,
      "tokenReward": 8,
      "details": [
        "Requires the final quest in the Love of Gold chain."
      ],
      "questId": "Quest_TM_ENC_QL1_LoveOfGold_4"
    },
    {
      "id": "Enclave_BuildRooms",
      "title": "Build rooms",
      "requirementId": "r1",
      "className": "RequirementRoom",
      "counter": "acceptedRoom",
      "target": 30,
      "unlockDay": 0,
      "tokenReward": 12,
      "details": [
        "Counts newly built standard rooms; upgrades and merges are excluded."
      ]
    },
    {
      "id": "Enclave_CollectQuestContainers",
      "title": "Open containers on quests",
      "requirementId": "r1",
      "className": "RequirementQuestPerformance",
      "counter": "currentNumberPerformed",
      "target": 100,
      "unlockDay": 7,
      "tokenReward": 3,
      "details": [
        "Uses reported quest performance."
      ]
    },
    {
      "id": "Enclave_FindMysteriousStranger",
      "title": "Find the Mysterious Stranger",
      "requirementId": "r1",
      "className": "RequirementFindMysteriousStranger",
      "counter": "currentMysteriousStranger",
      "target": 3,
      "unlockDay": 7,
      "tokenReward": 3,
      "details": []
    },
    {
      "id": "Enclave_SpinToWin7",
      "title": "Spin to Win seven times",
      "requirementId": "r1",
      "className": "RequirementSpinToWin",
      "counter": "numSpinsMade",
      "target": 7,
      "unlockDay": 7,
      "tokenReward": 5,
      "details": []
    },
    {
      "id": "Enclave_CollectCapsInWasteland",
      "title": "Collect caps in the wasteland",
      "requirementId": "r1",
      "className": "RequirementCollectCaps",
      "counter": "nukaCount",
      "target": 5000,
      "unlockDay": 7,
      "tokenReward": 5,
      "details": [
        "Counts caps collected from wasteland expeditions."
      ]
    },
    {
      "id": "Enclave_LevelUpDwellers",
      "title": "Level up dwellers",
      "requirementId": "r1",
      "className": "RequirementLevelUpDwellers",
      "counter": "currentDwellers",
      "target": 100,
      "unlockDay": 7,
      "tokenReward": 8,
      "details": [
        "Counts eligible level gains."
      ]
    },
    {
      "id": "Enclave_RaiseDwellerIntelligence",
      "title": "Train dweller Intelligence",
      "requirementId": "r1",
      "className": "RequirementRaiseSpecialLevel",
      "counter": "currentSpecialLevels",
      "target": 12,
      "unlockDay": 7,
      "tokenReward": 8,
      "details": [
        "Each dweller can contribute once to this challenge."
      ]
    },
    {
      "id": "Enclave_CompleteQuestline2",
      "title": "Complete Enclave questline 2",
      "requirementId": "r1",
      "className": "RequirementQuestCompleted",
      "counter": "currentNumberQuestsCompleted",
      "target": 1,
      "unlockDay": 7,
      "tokenReward": 8,
      "details": [
        "Requires the final quest in the Defective chain."
      ],
      "questId": "Quest_GL_ENC_QL2_Defective_4"
    },
    {
      "id": "Enclave_KillQuestEnemies",
      "title": "Kill enemies on quests",
      "requirementId": "r1",
      "className": "RequirementQuestPerformance",
      "counter": "currentNumberPerformed",
      "target": 250,
      "unlockDay": 7,
      "tokenReward": 12,
      "details": [
        "Uses reported quest performance."
      ]
    },
    {
      "id": "Enclave_LevelUpInWasteland",
      "title": "Level up dwellers in the wasteland",
      "requirementId": "r1",
      "className": "RequirementLevelUpDwellers",
      "counter": "currentDwellers",
      "target": 76,
      "unlockDay": 14,
      "tokenReward": 3,
      "details": [
        "Requires eligible wasteland level gains."
      ]
    },
    {
      "id": "Enclave_UpgradeRooms",
      "title": "Upgrade rooms",
      "requirementId": "r1",
      "className": "RequirementRoom",
      "counter": "acceptedRoom",
      "target": 5,
      "unlockDay": 14,
      "tokenReward": 3,
      "details": [
        "Counts qualifying room upgrades to level 2 or higher."
      ]
    },
    {
      "id": "Enclave_KillEnemiesInVault",
      "title": "Kill enemies in the vault",
      "requirementId": "r1",
      "className": "RequirementKillEnemy",
      "counter": "currentNumberEnemiesToKill",
      "target": 50,
      "unlockDay": 14,
      "tokenReward": 5,
      "details": [
        "Counts vault enemies of any type."
      ]
    },
    {
      "id": "Enclave_ScrapItems",
      "title": "Scrap items",
      "requirementId": "r1",
      "className": "RequirementScrapItem",
      "counter": "currentNumberItems",
      "target": 50,
      "unlockDay": 14,
      "tokenReward": 5,
      "details": []
    },
    {
      "id": "Enclave_CollectPowerWithinAMinute",
      "title": "Collect power within a minute",
      "requirementId": "r1",
      "className": "RequirementCollectResourcesWithinTime",
      "counter": null,
      "target": 350,
      "unlockDay": 14,
      "tokenReward": 8,
      "details": [
        "Collect power within a rolling 60-second window.",
        "Live timed progress is not stored in the save."
      ],
      "resource": "Energy"
    },
    {
      "id": "Enclave_CollectWeaponsOnQuests",
      "title": "Collect weapons on quests",
      "requirementId": "r1",
      "className": "RequirementQuestPerformance",
      "counter": "currentNumberPerformed",
      "target": 50,
      "unlockDay": 14,
      "tokenReward": 8,
      "details": [
        "Uses reported quest performance."
      ]
    },
    {
      "id": "Enclave_CompleteQuestline3",
      "title": "Complete Enclave questline 3",
      "requirementId": "r1",
      "className": "RequirementQuestCompleted",
      "counter": "currentNumberQuestsCompleted",
      "target": 1,
      "unlockDay": 14,
      "tokenReward": 8,
      "details": [
        "Requires the final quest in the Escalation chain."
      ],
      "questId": "Quest_GL_ENC_QL3_Escalation_4"
    },
    {
      "id": "Enclave_CollectCapsOnQuests",
      "title": "Collect caps on quests",
      "requirementId": "r1",
      "className": "RequirementQuestPerformance",
      "counter": "currentNumberPerformed",
      "target": 25000,
      "unlockDay": 14,
      "tokenReward": 12,
      "details": [
        "Uses reported quest performance."
      ]
    },
    {
      "id": "Enclave_KillCreaturesInWasteland",
      "title": "Kill creatures in the wasteland",
      "requirementId": "r1",
      "className": "RequirementKillWastelandCreature",
      "counter": "currentCreatures",
      "target": 100,
      "unlockDay": 21,
      "tokenReward": 3,
      "details": [
        "Counts successful wasteland encounters."
      ]
    },
    {
      "id": "Enclave_CollectOutfitsOnQuests",
      "title": "Collect outfits on quests",
      "requirementId": "r1",
      "className": "RequirementQuestPerformance",
      "counter": "currentNumberPerformed",
      "target": 30,
      "unlockDay": 21,
      "tokenReward": 3,
      "details": [
        "Uses reported quest performance."
      ]
    },
    {
      "id": "Enclave_PerformCriticalHitsOnQuest",
      "title": "Perform critical hits on quests",
      "requirementId": "r1",
      "className": "RequirementQuestPerformance",
      "counter": "currentNumberPerformed",
      "target": 20,
      "unlockDay": 21,
      "tokenReward": 5,
      "details": [
        "Uses reported quest performance."
      ]
    },
    {
      "id": "Enclave_SellJunk",
      "title": "Sell junk",
      "requirementId": "r1",
      "className": "RequirementSellItems",
      "counter": "currentItems",
      "target": 50,
      "unlockDay": 21,
      "tokenReward": 5,
      "details": [
        "Only junk sales count."
      ]
    },
    {
      "id": "Enclave_RaiseSpecialStat",
      "title": "Train SPECIAL attributes",
      "requirementId": "r1",
      "className": "RequirementRaiseSpecialLevel",
      "counter": "currentSpecialLevels",
      "target": 30,
      "unlockDay": 21,
      "tokenReward": 8,
      "details": [
        "Any SPECIAL attribute qualifies; each dweller can contribute once."
      ]
    },
    {
      "id": "Enclave_CraftLegendaryWeapons",
      "title": "Craft legendary weapons",
      "requirementId": "r1",
      "className": "RequirementCraftItem",
      "counter": "currentNumberItems",
      "target": 2,
      "unlockDay": 21,
      "tokenReward": 8,
      "details": [
        "Collect completed legendary weapons from a crafting room."
      ]
    },
    {
      "id": "Enclave_CompleteQuestline4",
      "title": "Complete Enclave questline 4",
      "requirementId": "r1",
      "className": "RequirementQuestCompleted",
      "counter": "currentNumberQuestsCompleted",
      "target": 1,
      "unlockDay": 21,
      "tokenReward": 12,
      "details": [
        "Requires the final quest in the Heart of GOLDAS chain."
      ],
      "questId": "Quest_TM_ENC_QL4_HeartOfGOLDAS_4"
    },
    {
      "id": "Enclave_QuestWinBattles",
      "title": "Win battles on quests",
      "requirementId": "r1",
      "className": "RequirementQuestPerformance",
      "counter": "currentNumberPerformed",
      "target": 100,
      "unlockDay": 21,
      "tokenReward": 15,
      "details": [
        "Uses reported quest performance."
      ]
    }
  ],
  "events": [
    {
      "id": 0,
      "name": "Enclave_26_10Event_1_0",
      "title": "Enclave questline 1: Love of Gold",
      "unlockDay": 0,
      "unlockHour": 0,
      "minimumDays": 0,
      "minimumHours": 2,
      "minimumMinutes": 0,
      "population": 0,
      "prerequisite": null,
      "questToUnlock": "Quest_TM_ENC_QL1_LoveOfGold_1",
      "questIds": [
        "Quest_TM_ENC_QL1_LoveOfGold_1",
        "Quest_TM_ENC_QL1_LoveOfGold_2",
        "Quest_TM_ENC_QL1_LoveOfGold_3",
        "Quest_TM_ENC_QL1_LoveOfGold_4"
      ]
    },
    {
      "id": 1,
      "name": "Enclave_26_10Event_1_1",
      "title": "Enclave questline 2: Defective",
      "unlockDay": 9,
      "unlockHour": 0,
      "minimumDays": 0,
      "minimumHours": 12,
      "minimumMinutes": 0,
      "population": 40,
      "prerequisite": "Quest_TM_ENC_QL1_LoveOfGold_4",
      "questToUnlock": "Quest_GL_ENC_QL2_Defective_1",
      "questIds": [
        "Quest_GL_ENC_QL2_Defective_1",
        "Quest_GL_ENC_QL2_Defective_2",
        "Quest_GL_ENC_QL2_Defective_3",
        "Quest_GL_ENC_QL2_Defective_4"
      ]
    },
    {
      "id": 2,
      "name": "Enclave_26_10Event_1_2",
      "title": "Enclave questline 3: Escalation",
      "unlockDay": 16,
      "unlockHour": 0,
      "minimumDays": 0,
      "minimumHours": 12,
      "minimumMinutes": 0,
      "population": 60,
      "prerequisite": "Quest_GL_ENC_QL2_Defective_4",
      "questToUnlock": "Quest_GL_ENC_QL3_Escalation_1",
      "questIds": [
        "Quest_GL_ENC_QL3_Escalation_1",
        "Quest_GL_ENC_QL3_Escalation_2",
        "Quest_GL_ENC_QL3_Escalation_3",
        "Quest_GL_ENC_QL3_Escalation_4"
      ]
    },
    {
      "id": 3,
      "name": "Enclave_26_10Event_1_3",
      "title": "Enclave questline 4: Heart of GOLDAS",
      "unlockDay": 23,
      "unlockHour": 0,
      "minimumDays": 0,
      "minimumHours": 12,
      "minimumMinutes": 0,
      "population": 80,
      "prerequisite": "Quest_GL_ENC_QL3_Escalation_4",
      "questToUnlock": "Quest_TM_ENC_QL4_HeartOfGOLDAS_1",
      "questIds": [
        "Quest_TM_ENC_QL4_HeartOfGOLDAS_1",
        "Quest_TM_ENC_QL4_HeartOfGOLDAS_2",
        "Quest_TM_ENC_QL4_HeartOfGOLDAS_3",
        "Quest_TM_ENC_QL4_HeartOfGOLDAS_4"
      ]
    }
  ],
  "rewards": {
    "free": [
      {
        "levelRequired": 1,
        "title": "300 caps",
        "rewardType": "caps",
        "valueInt": 300,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 2,
        "title": "1 lunchbox",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "regular",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 3,
        "title": "700 caps",
        "rewardType": "caps",
        "valueInt": 700,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 4,
        "title": "1,000 caps",
        "rewardType": "caps",
        "valueInt": 1000,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 5,
        "title": "Sturdy Combat Armor",
        "rewardType": "outfit",
        "valueInt": 0,
        "valueString": "CombatArmor_Sturdy",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 6,
        "title": "1,200 caps",
        "rewardType": "caps",
        "valueInt": 1200,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 7,
        "title": "Mr. Handy",
        "rewardType": "lunchbox",
        "valueInt": 0,
        "valueString": "mrhandy",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 8,
        "title": "Plasma Rifle",
        "rewardType": "weapon",
        "valueInt": 0,
        "valueString": "PlasmaRifle",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 9,
        "title": "1,500 caps",
        "rewardType": "caps",
        "valueInt": 1500,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 10,
        "title": "3 lunchboxes",
        "rewardType": "lunchbox",
        "valueInt": 3,
        "valueString": "regular",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 11,
        "title": "2,000 caps",
        "rewardType": "caps",
        "valueInt": 2000,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 12,
        "title": "Pet carrier",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "petcarrier",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 13,
        "title": "3,000 caps",
        "rewardType": "caps",
        "valueInt": 3000,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 14,
        "title": "4,000 caps",
        "rewardType": "caps",
        "valueInt": 4000,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 15,
        "title": "German Pointer pet",
        "rewardType": "pet",
        "valueInt": 0,
        "valueString": "germanpointer_l2",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 16,
        "title": "5,000 caps",
        "rewardType": "caps",
        "valueInt": 5000,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 17,
        "title": "Enclave Security Outfit",
        "rewardType": "outfit",
        "valueInt": 0,
        "valueString": "EnclaveSecurityOutfit",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 18,
        "title": "3 lunchboxes",
        "rewardType": "lunchbox",
        "valueInt": 3,
        "valueString": "regular",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 19,
        "title": "5,000 caps",
        "rewardType": "caps",
        "valueInt": 5000,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 20,
        "title": "Mr. Handy",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "mrhandy",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      }
    ],
    "premium": [
      {
        "levelRequired": 1,
        "title": "3 Stimpaks",
        "rewardType": "stimpack",
        "valueInt": 3,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 2,
        "title": "MPLX Novasurge",
        "rewardType": "weapon",
        "valueInt": 0,
        "valueString": "PlasmaPistol_MPLXNovasurge",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 3,
        "title": "1 lunchbox",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "regular",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 4,
        "title": "Enclave exterior theme",
        "rewardType": "theme",
        "valueInt": 0,
        "valueString": "EnclaveExterior",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 5,
        "title": "Ocicat pet",
        "rewardType": "pet",
        "valueInt": 0,
        "valueString": "ocicat_r",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 6,
        "title": "Advanced Lab Coat",
        "rewardType": "outfit",
        "valueInt": 0,
        "valueString": "LabCoat_Advanced",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 7,
        "title": "Plasma Caster",
        "rewardType": "weapon",
        "valueInt": 0,
        "valueString": "PlasmaCaster",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 8,
        "title": "8 Stimpaks",
        "rewardType": "stimpack",
        "valueInt": 8,
        "valueString": "none",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 9,
        "title": "3 lunchboxes",
        "rewardType": "lunchbox",
        "valueInt": 3,
        "valueString": "regular",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 10,
        "title": "Orion Moreno",
        "rewardType": "dweller",
        "valueInt": 3,
        "valueString": "Orion Moreno",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 11,
        "title": "Pet carrier",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "petcarrier",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 12,
        "title": "Power Fist",
        "rewardType": "weapon",
        "valueInt": 0,
        "valueString": "PowerFist",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 13,
        "title": "Enclave cafeteria theme",
        "rewardType": "theme",
        "valueInt": 3,
        "valueString": "CafeteriaEnclave",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 14,
        "title": "Mr. Handy",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "mrhandy",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 15,
        "title": "Enclave Plasma Rifle",
        "rewardType": "weapon",
        "valueInt": 0,
        "valueString": "EnclavePlasmaRifle",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 16,
        "title": "German Shepherd pet",
        "rewardType": "pet",
        "valueInt": 0,
        "valueString": "germanshepherd_l",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 17,
        "title": "Miss Launcher",
        "rewardType": "weapon",
        "valueInt": 0,
        "valueString": "MissilLauncher_MissLauncher",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 18,
        "title": "5 lunchboxes",
        "rewardType": "lunchbox",
        "valueInt": 5,
        "valueString": "regular",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 19,
        "title": "Enclave Power Armor",
        "rewardType": "outfit",
        "valueInt": 0,
        "valueString": "EnclavePowerArmor",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 20,
        "title": "Enclave living quarters theme",
        "rewardType": "theme",
        "valueInt": 0,
        "valueString": "LivingQuartersEnclave",
        "isPrestige": false,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 21,
        "title": "1 lunchbox",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "regular",
        "isPrestige": true,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 22,
        "title": "1 lunchbox",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "regular",
        "isPrestige": true,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 23,
        "title": "1 lunchbox",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "regular",
        "isPrestige": true,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 24,
        "title": "1 lunchbox",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "regular",
        "isPrestige": true,
        "isActive": true,
        "disallowClaimingInExVault": false
      },
      {
        "levelRequired": 25,
        "title": "1 lunchbox",
        "rewardType": "lunchbox",
        "valueInt": 1,
        "valueString": "regular",
        "isPrestige": true,
        "isActive": true,
        "disallowClaimingInExVault": false
      }
    ]
  }
};
