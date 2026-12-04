/* Outfit model support from Steam 2.7.0 build 25639016, GameParameters
 * (sharedassets261.assets, path ID 5103). The game requires the matching
 * outfit model. Choices include Casual, Premium and Default gear, and
 * use save gender values (1 female, 2 male).
 */
var dwellerBatchCatalog = (function () {
  "use strict";

  const outfitGenders = new Map();
  const outfitGroups = [
    [[1], `
      ActionWeddingDress BittercupSpecial BusinessDress CaitsCorset DooWopOutfit EmpressSpecial
      EngineerSpecial LibrarianSpecial LucysYellowDress MojaveWastelandSurvivor MoviefanSpecial
      PiperSpecial PolkaDotDress SequinDress SodaFountainDress SoldierSpecial SurgeonSpecial
      SwingDress TiedBlouse WaitressUniform WeddingDress WorkDress`],
    [[2], `
      AbrahamSpecial AlistairSpecial ArgyleSweater BishopSpecial BowlingShirt BusinessSuit
      ButchSpecial CheckeredShirt ColonelSpecial ComedianSpecial CromwellSpecial Detective
      EulogyJonesSpecial FarHarborSpecial GreaserSpecial HanksPowerArmor JailhouseRocker
      KelloggsOutfit KingSpecial KnightSpecial LegatesArmor LoungeShirt LucasSpecial MaximusJacket
      MayorSpecial MechanicJumpsuit MrHousesSuit NinjaSuit OrionsExplorerGear OverseerClaffsJumpsuit
      PaladinDansesPowerArmor PaladinDansesPowerArmorWithHelmet PrestonSpecial PrinceSpecial
      ProfessorSpecial RegsDirtyBlackSuit RothchildSpecial ScifiSpecial SlasherSpecial
      SportsfanSpecial SurvivorSpecial Suspenders SweaterVest ThreedogSpecial ValentinesTrenchCoat
      Vest WrestlerSpecial ZekesJacketAndJeans`],
    [[1, 2], `
      AlienSpaceSuit AllNightware AllNightware_Lucky AllNightware_Naughty BOSCasual BOSUniform
      BOSUniform_Advanced BOSUniform_Expert BaseballUniform BattleArmor BattleArmor_Heavy
      BattleArmor_Sturdy CombatArmor CombatArmor_Heavy CombatArmor_Sturdy CourserUniform
      EnclaveOfficerUniform EnclaveOfficerUniform_Helmetless EnclavePowerArmor EnclaveSecurityOutfit
      EnclaveSecurityOutfit_Helmetless FlightSuit FlightSuit_Advanced FlightSuit_Expert FormalWear
      FormalWear_Fancy FormalWear_Lucky HandymanJumpsuit HandymanJumpsuit_Advanced
      HandymanJumpsuit_Expert HazmatSuit HazmatSuit_Heavy HazmatSuit_Sturdy Horseman_DeathJacket
      Horseman_FamineVestment Horseman_PestilencePlating Horseman_WarArmor HunterGear_Bounty
      HunterGear_Mutant HunterGear_Treasure Incognito InstituteJumper_Advanced InstituteJumper_Expert
      JacketTshirt JobinsonsJersey LabCoat LabCoat_Advanced LabCoat_Expert LifeguardOutfit
      LucysVaultSuit MaJuneJacket MetalArmor_Heavy MetalArmor_Sturdy MilitaryJumpsuit
      MilitaryJumpsuit_Commander MilitaryJumpsuit_Officer MoldaversArmor NCRPowerArmor NCR_Ranger
      NCR_Ranger_Helmetless NormalClothing PaladinJacket PowerArmor PowerArmor_51a PowerArmor_51d
      PowerArmor_51f PowerArmor_MkI PowerArmor_MkIV PowerArmor_MkVI PowerArmor_T45d PowerArmor_T45f
      PowerArmor_T60a PowerArmor_T60d PowerArmor_T60f PrewarCowboy RadiationSuit
      RadiationSuit_Advanced RadiationSuit_Expert RaiderArmor RaiderArmor_Heavy RaiderArmor_Sturdy
      RiotGear RiotGear_Heavy RiotGear_Sturdy RobCoFactoryUniform RobCoRdSuit RobCoRdSuit_Helmetless
      RobotArmor RottedDuster SantaSuit_Original ScarredPowerArmor ScientistScrubs
      ScientistScrubs_Commander ScientistScrubs_Officer ScribeRobe ScribeRobe_Elder
      ScribeRobe_Initiate SleazySuit SleekSuit SpecialThemeHalloween SpecialThemeHalloween2
      SpecialThemeThanksGiving SpecialThemeXmas SpecialThemeXmas2 Swimsuit SynthArmor_Heavy
      UtilityJumpsuit UtilityJumpsuit_Heavy UtilityJumpsuit_Sturdy Vault33Suit VaultSecurityOutfit
      WandererArmor WandererArmor_Heavy WandererArmor_Sturdy WastelandSurgeon WastelandSurgeon_Doctor
      WastelandSurgeon_Settler WilzigsTravelwear costume_01 costume_02 costume_03 costume_04
      costume_05 costume_06 costume_07 costume_08 costume_09 costume_10 jumpsuit`]
  ];
  for (const [genders, ids] of outfitGroups) {
    for (const id of ids.trim().split(/\s+/)) outfitGenders.set(id, genders);
  }

  function choices(catalog) {
    return {
      outfits: (catalog?.outfits || []).filter(({id}) => outfitGenders.has(id))
        .map(({id, name}) => ({id, name, genders:outfitGenders.get(id).slice()})),
      weapons: (catalog?.weapons || []).filter(({id, rarity}) =>
        id === "Fist" || ["Normal", "Rare", "Legendary"].includes(rarity))
        .map(({id, name}) => ({id, name}))
    };
  }

  return {choices};
}());

if (typeof module === "object" && module.exports) module.exports = dwellerBatchCatalog;
