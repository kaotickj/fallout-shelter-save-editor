/* Base recipe seconds and cumulative SPECIAL XP from the offline Steam 2.7.0 assets.
 * See docs/activity-timers.md for the source records and conversion. */
var activityTimerData = {
  specialXP: [300, 3600, 14400, 36000, 72000, 126000, 201600, 302400, 432000, 594000],
  crafting: {
    WeaponFactory: [
      [1727, [
        "032Pistol", "032Pistol_Rusty", "BBGun", "BBGun_Enhanced",
        "BBGun_Rusty"
      ]],
      [3455, [
        "032Pistol_Enhanced", "Magnum_Rusty", "PipePistol", "Pistol",
        "Pistol_Enhanced", "Pistol_Rusty"
      ]],
      [5183, [
        "Magnum", "Magnum_Enhanced", "PipePistol_HairTrigger", "Rifle",
        "Rifle_Rusty"
      ]],
      [6911, [
        "HuntingRifle", "HuntingRifle_Enhanced", "HuntingRifle_Rusty", "PipePistol_Heavy",
        "PipeRifle", "Rifle_Enhanced", "SawedOffShotgun_Rusty"
      ]],
      [9503, [
        "LaserPistol_Rusty", "SawedOffShotgun", "SawedOffShotgun_Enhanced"
      ]],
      [19007, [
        "032Pistol_ArmorPiercing", "032Pistol_Hardened", "BBGun_ArmorPiercing", "BBGun_Hardened"
      ]],
      [20735, [
        "Magnum_Hardened", "Melee_PoolCue", "Pistol_ArmorPiercing", "Pistol_Hardened"
      ]],
      [22463, [
        "Magnum_ArmorPiercing", "Rifle_ArmorPiercing", "Rifle_Hardened", "TranqPistol_Rusty"
      ]],
      [24192, [
        "HuntingRifle_ArmorPiercing", "HuntingRifle_Hardened", "LaserPistol", "Melee_KitchenKnife",
        "PipePistol_Scoped", "PipeRifle_Calibrated", "SawedOffShotgun_Hardened", "TranqPistol"
      ]],
      [25920, [
        "AssaultRifle", "AssaultRifle_Enhanced", "AssaultRifle_Rusty", "AssaultronHead_Rusty",
        "LaserPistol_Amplified", "LaserPistol_Focused", "LaserPistol_Tuned", "PipePistol_Auto",
        "PipeRifle_Long", "SawedOffShotgun_DoubleBarrelled", "Shotgun_Rusty", "TranqPistol_Enhanced",
        "TranqPistol_Hardened"
      ]],
      [27647, [
        "AssaultRifle_ArmorPiercing", "AssaultRifle_Hardened", "AssaultronHead", "InstitutePistol",
        "Melee_BaseballBat", "PipeRifle_NightVision", "Shotgun", "Shotgun_Enhanced",
        "Shotgun_Hardened", "SniperRifle", "SniperRifle_Rusty"
      ]],
      [31104, [
        "50CalMachineGun_Rusty", "AssaultronHead_Enhanced", "AssaultronHead_Hardened", "GaussPistol_Rusty",
        "InstitutePistol_Incendiary", "LaserRifle_Rusty", "PipeRifle_Bayoneted", "PlasmaPistol",
        "PlasmaPistol_Rusty", "PlasmaPistol_Tuned", "Shotgun_DoubleBarrelled", "SniperRifle_ArmorPiercing",
        "SniperRifle_Enhanced", "SniperRifle_Hardened", "SurgicalRipper_Rusty", "T60Pistol",
        "T60Pistol_Rusty"
      ]],
      [34560, [
        "50CalMachineGun", "50CalMachineGun_Enhanced", "CombatShotgun", "CombatShotgun_Rusty",
        "GaussPistol_Focused", "InstitutePistol_Improved", "LaserRifle", "LaserRifle_Focused",
        "LaserRifle_Tuned", "Melee_ButcherKnife", "PlasmaPistol_Focused", "Ripper",
        "Ripper_Rusty", "SurgicalRipper", "T60Pistol_Enhanced", "T60Pistol_Hardened"
      ]],
      [38015, [
        "50CalMachineGun_Hardened", "BOSAssaultRifle_Rusty", "CombatShotgun_Enhanced", "CombatShotgun_Hardened",
        "Flamer_Rusty", "GaussPistol_Enhanced", "GaussPistol_Hardened", "InstitutePistol_Scoped",
        "InstituteRifle", "JunkJet", "Railgun", "Railgun_Enhanced",
        "Railgun_Rusty", "Ripper_Enhanced", "SurgicalRipper_Enhanced", "T60Pistol_ArmorPiercing"
      ]],
      [41471, [
        "50CalMachineGun_ArmorPiercing", "BOSAssaultRifle", "Flamer", "Flamer_Enhanced",
        "Flamer_Hardened", "GaussRifle", "GaussRifle_Rusty", "InstituteRifle_Excited",
        "JunkJet_RecoilCompensated", "Melee_Pickaxe", "Ripper_Hardened", "SurgicalRipper_Hardened"
      ]],
      [51840, [
        "BOSAssaultRifle_ArmorPiercing"
      ]],
      [55295, [
        "BOSAssaultRifle_Enhanced", "BOSAssaultRifle_Hardened", "Flamer_Pressurized", "JunkJet_Tactical",
        "PlasmaRifle", "PlasmaRifle_Rusty"
      ]],
      [816479, [
        "BBGun_RedRocket"
      ]],
      [846720, [
        "032Pistol_WildBillsSidearm", "Pistol_LoneWanderer"
      ]],
      [876959, [
        "Magnum_Blackhawk"
      ]],
      [907200, [
        "HuntingRifle_OlPainless", "Rifle_LincolnsRepeater"
      ]],
      [937440, [
        "SawedOffShotgun_Kneecapper"
      ]],
      [967679, [
        "AssaultRifle_Infiltrator", "GhoulRevolver", "LaserPistol_SmugglersEnd", "PipePistol_LittleBrother"
      ]],
      [997920, [
        "LaserMusket", "MaresLeg", "Shotgun_FarmersDaughter"
      ]],
      [1028159, [
        "PipeRifle_BigSister", "PlasmaPistol_Amplified", "PlasmaPistol_MPLXNovasurge", "SniperRifle_VictoryRifle"
      ]],
      [1058400, [
        "CombatShotgun_DoubleBarrelled", "LaserRifle_Amplified", "LaserRifle_WaserWifle", "PowerFist_Rusty"
      ]],
      [1088640, [
        "AlienDisintegrator_Rusty", "CombatShotgun_CharonsShotgun", "InstitutePistol_Scattered", "MountainMomma",
        "PowerFist", "PowerFist_Enhanced", "Railgun_Accelerated", "Railgun_Hardened",
        "Railgun_Railmaster"
      ]],
      [1118879, [
        "AlienBlaster_Rusty", "AlienDisintegrator", "AlienDisintegrator_Enhanced", "Flamer_Burnmaster",
        "GaussRifle_Accelerated", "GaussRifle_Enhanced", "GaussRifle_Hardened", "InstitutePistol_Apotheosis",
        "InstituteRifle_Long", "PlasmaCaster_Rusty", "PlasmaRifle_Tuned", "PlasmaThrower",
        "PowerFist_Hardened", "PulseRifle_Rusty"
      ]],
      [1149120, [
        "AlienBlaster", "AlienBlaster_Focused", "AlienBlaster_Tuned", "AlienDisintegrator_Hardened",
        "GaussRifle_Magnetro4000", "InstituteRifle_NightVision", "JunkJet_Electrified", "Minigun",
        "Minigun_Rusty", "PlasmaCaster", "PlasmaRifle_Amplified", "PlasmaRifle_Focused",
        "PlasmaThrower_Agitated", "PowerFistEd", "PulseRifle", "PulseRifle_Enhanced"
      ]],
      [1179359, [
        "AlienBlaster_Amplified", "AlienBlaster_Destabilizer", "GatlingLaser_Rusty", "InstituteRifle_Targeting",
        "JunkJet_Flaming", "Minigun_ArmorPiercing", "Minigun_Enhanced", "Minigun_Hardened",
        "MissilLauncher", "MissilLauncher_Enhanced", "MissilLauncher_Rusty", "PlasmaCaster_Enhanced",
        "PlasmaCaster_Hardened", "PlasmaRifle_MeanGreenMonster", "PlasmaThrower_Tactical", "PulseRifle_Hardened"
      ]],
      [1209600, [
        "Fatman", "Fatman_Rusty", "GatlingLaser", "GatlingLaser_Focused",
        "GatlingLaser_Tuned", "GrognaksAxe", "InstituteRifle_VirgilsRifle", "JunkJet_TechniciansRevenge",
        "Melee_RaiderSword", "Minigun_LeadBelcher", "MissilLauncher_Guided", "MissilLauncher_Hardened",
        "MissilLauncher_MissLauncher", "PlasmaThrower_Boosted"
      ]],
      [1239840, [
        "Fatman_Enhanced", "Fatman_Guided", "Fatman_Hardened", "GatlingLaser_Amplified",
        "GatlingLaser_Vengeance", "PlasmaThrower_Overcharged"
      ]],
      [1270079, [
        "Fatman_Mirv", "Melee_FireHydrantBat", "PlasmaThrower_DragonsMaw"
      ]],
    ],
    OutfitFactory: [
      [1727, [
        "CheckeredShirt", "MechanicJumpsuit", "PolkaDotDress", "SequinDress",
        "SweaterVest", "WorkDress"
      ]],
      [5183, [
        "AllNightware", "BOSUniform", "BattleArmor", "CombatArmor",
        "FlightSuit", "FormalWear", "HandymanJumpsuit", "HazmatSuit",
        "HunterGear_Treasure", "LabCoat", "MilitaryJumpsuit", "RadiationSuit",
        "RaiderArmor", "RiotGear", "ScientistScrubs", "ScribeRobe_Initiate",
        "UtilityJumpsuit", "WandererArmor", "WastelandSurgeon_Settler"
      ]],
      [25920, [
        "ActionWeddingDress", "BOSCasual", "BowlingShirt", "DooWopOutfit",
        "EnclaveSecurityOutfit", "MaJuneJacket", "PrewarCowboy", "SleazySuit",
        "SodaFountainDress", "VaultSecurityOutfit", "Vest", "WeddingDress"
      ]],
      [34560, [
        "AllNightware_Naughty", "BOSUniform_Advanced", "BaseballUniform", "BattleArmor_Sturdy",
        "BishopSpecial", "CombatArmor_Sturdy", "ComedianSpecial", "EmpressSpecial",
        "EngineerSpecial", "FlightSuit_Advanced", "FormalWear_Fancy", "GreaserSpecial",
        "HandymanJumpsuit_Advanced", "HazmatSuit_Sturdy", "HunterGear_Bounty", "InstituteJumper_Advanced",
        "KingSpecial", "KnightSpecial", "LabCoat_Advanced", "LibrarianSpecial",
        "LifeguardOutfit", "MayorSpecial", "MetalArmor_Sturdy", "MilitaryJumpsuit_Officer",
        "MoviefanSpecial", "NinjaSuit", "PrinceSpecial", "ProfessorSpecial",
        "RadiationSuit_Advanced", "RaiderArmor_Sturdy", "RiotGear_Sturdy", "ScientistScrubs_Officer",
        "ScifiSpecial", "ScribeRobe", "SlasherSpecial", "SoldierSpecial",
        "SportsfanSpecial", "SurgeonSpecial", "SurvivorSpecial", "Swimsuit",
        "UtilityJumpsuit_Sturdy", "Vault33Suit", "WandererArmor_Sturdy", "WastelandSurgeon_Doctor",
        "WrestlerSpecial"
      ]],
      [55295, [
        "NCR_Ranger", "RobotArmor"
      ]],
      [937440, [
        "PowerArmor_51a"
      ]],
      [1028159, [
        "PowerArmor", "PowerArmor_51d", "PowerArmor_MkI", "PowerArmor_T60a"
      ]],
      [1118879, [
        "PowerArmor_MkIV", "PowerArmor_T45d", "PowerArmor_T60d"
      ]],
      [1209600, [
        "AbrahamSpecial", "AlistairSpecial", "AllNightware_Lucky", "BOSUniform_Expert",
        "BattleArmor_Heavy", "BittercupSpecial", "ButchSpecial", "ColonelSpecial",
        "CombatArmor_Heavy", "CromwellSpecial", "EulogyJonesSpecial", "FlightSuit_Expert",
        "FormalWear_Lucky", "HandymanJumpsuit_Expert", "HazmatSuit_Heavy", "HunterGear_Mutant",
        "InstituteJumper_Expert", "LabCoat_Expert", "LucasSpecial", "MetalArmor_Heavy",
        "MilitaryJumpsuit_Commander", "PowerArmor_51f", "PowerArmor_MkVI", "PowerArmor_T45f",
        "PowerArmor_T60f", "RadiationSuit_Expert", "RaiderArmor_Heavy", "RiotGear_Heavy",
        "RothchildSpecial", "ScientistScrubs_Commander", "ScribeRobe_Elder", "SynthArmor_Heavy",
        "ThreedogSpecial", "UtilityJumpsuit_Heavy", "WandererArmor_Heavy", "WastelandSurgeon"
      ]],
      [1300320, [
        "Incognito", "LucysVaultSuit", "MoldaversArmor", "OverseerClaffsJumpsuit",
        "PiperSpecial", "PrestonSpecial", "RottedDuster", "ScarredPowerArmor",
        "SleekSuit", "WilzigsTravelwear"
      ]],
    ],
    DesignFactory: [
      [216000, [
        "CafeteriaAnniversary", "CafeteriaMinutemen", "CafeteriaVault33"
      ]],
      [287971, [
        "LivingQuartersRailroad"
      ]],
      [359942, [
        "LivingQuartersAnniversary", "LivingQuartersMinutemen", "LivingQuartersVault33"
      ]],
      [503971, [
        "CafeteriaRailroad"
      ]],
      [575942, [
        "LivingQuartersBrotherOfStell"
      ]],
      [648000, [
        "CafeteriaInstitute"
      ]],
      [719971, [
        "CafeteriaBrotherOfSteel"
      ]],
      [864000, [
        "LivingQuartersInstitute"
      ]],
    ],
  }
};
if (typeof module === "object" && module.exports) module.exports = activityTimerData;
