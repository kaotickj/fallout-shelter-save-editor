/* Independent local save operations. See docs/management-suite.md. */
var overseerOps = (function(){
  "use strict";
  function check(ok,msg){if(!ok)throw Error(msg);}
  function record(value) { return value && typeof value === "object" && !Array.isArray(value); }
  function owns(value, key) { return Object.prototype.hasOwnProperty.call(value, key); }
  function dwellerId(parent, key) {
    var id = parent?.[key];
    return Number.isInteger(id) && id >= 0 && id <= 32767 &&
      (typeof saveJSON === "undefined" || saveJSON.numberToken(parent, key) === String(id));
  }
  function isDwellerArrival(entry) {
    return record(entry) && (entry.charType === "Dweller" || entry.charType === 1 || entry.charType === "1");
  }
  function slot(id,type){return {id:id,type:type,hasBeenAssigned:false,hasRandonWeaponBeenAssigned:false};}
  function inventory(s){check(s&&s.vault&&s.vault.inventory&&Array.isArray(s.vault.inventory.items),"Unsupported inventory structure.");return s.vault.inventory.items;}
  function choices(c,type){return type==="Weapon"?c.weapons:type==="Outfit"?c.outfits:type==="Junk"?c.junk:[];}
  function count(s,c,type,id,n,append){
    check(choices(c,type).some(x=>x.id===id)&&id!=="Fist","Choose a valid storage item.");
    check(Number.isInteger(n)&&n>=0&&n<=1000&&(!append||n>0),"Quantity must be an integer from "+(append?1:0)+" to 1000.");
    var items=inventory(s),matches=[];
    items.forEach((x,i)=>{if(x&&x.id===id&&x.type===type)matches.push(i);});
    var target=append?matches.length+n:n;
    if(target<matches.length){for(var i=matches.length-1;i>=target;i--)items.splice(matches[i],1);}
    else for(var i=matches.length;i<target;i++)items.push(slot(id,type));
  }
  function remove(s,item){var items=inventory(s),i=items.indexOf(item);check(i>=0,"Stored item no longer exists.");items.splice(i,1);}
  function allocate(s){
    var b=s.dwellers,q=s.dwellerSpawner;
    check(b&&Array.isArray(b.dwellers)&&Array.isArray(b.actors)&&dwellerId(b,"id")&&q&&Array.isArray(q.dwellersWaiting),"Unsupported dweller manager or waiting queue.");
    check(q.dwellersWaiting.length<10,"Entrance queue is full. Accept waiting dwellers in-game first.");
    check(b.dwellers.length<200,"Vault has reached 200 dwellers.");
    check(b.dwellers.every(row=>dwellerId(row,"serializeId")),"Invalid dweller IDs.");
    var ids=b.dwellers.map(d=>d.serializeId), used=new Set(ids);
    check(used.size===ids.length,"Duplicate dweller IDs.");
    // The game stores resident IDs as signed shorts. Do not reuse a dangling
    // entrance reference even when the allocation cursor wraps.
    for (var entry of q.dwellersWaiting) if (isDwellerArrival(entry) && dwellerId(entry,"dwellerId")) used.add(entry.dwellerId);
    var id=Math.max(b.id,...ids);
    do { id=(id+1)%32768; } while (used.has(id));
    return id;
  }
  function create(s,c,opts){
    var def=opts.uniqueId?c.unique.find(x=>x.id===opts.uniqueId):null;
    check(!opts.uniqueId||def,"Unknown named dweller.");
    var id=allocate(s),gender=def?def.gender:Number(opts.gender);
    check(gender===1||gender===2,"Choose a gender.");
    var name=String(def?def.name:opts.name||"Vault").trim(),last=String(def?def.lastName:opts.lastName||"Dweller").trim();
    check(name.length>0&&name.length<=80&&last.length<=80,"Invalid resident name.");
    var rarity=def?(/^l_/i.test(def.id)?"Legendary":"Rare"):opts.rarity;
    check(["Normal","Rare","Legendary"].includes(rarity),"Invalid rarity.");
    var stats=def?def.stats:Array(7).fill(rarity==="Legendary"?6:rarity==="Rare"?4:1);
    check(stats.length===7&&stats.every(x=>Number.isInteger(x)&&x>=1&&x<=10),"Invalid SPECIAL attributes.");
    var res={Nuka:0,Food:0,Energy:0,Water:0,StimPack:0,RadAway:0,Lunchbox:0,MrHandy:0,PetCarrier:0,NukaColaQuantum:0};
    var d={serializeId:id,name:name,lastName:last,happiness:{happinessValue:50},health:{healthValue:105,maxHealth:105,radiationValue:0,permaDeath:false,lastLevelUpdated:1},experience:{experienceValue:0,currentLevel:1,storage:0,accum:0,needLvUp:false,wastelandExperience:0},relations:{relations:[],partner:-1,lastPartner:-1,ascendants:[-1,-1,-1,-1,-1,-1]},equipment:{storage:{resources:Object.assign({},res),bonus:Object.assign({},res)},inventory:{items:[]}},gender:gender,stats:{stats:[1].concat(stats).map(x=>({value:x,mod:0,exp:0}))},pregnant:false,babyReady:false,assigned:false,sawIncident:false,WillGoToWasteland:false,WillBeEvicted:false,IsEvictedWaitingForFollowers:false,skinColor:4293511599,hairColor:4294967295,outfitColor:4294967295,pendingExperienceReward:0,hair:"08",equipedOutfit:slot("jumpsuit","Outfit"),equipedWeapon:slot("Fist","Weapon"),savedRoom:-1,lastChildBorn:-1,rarity:rarity,deathTime:-1,deathSource:0};
    // The observed 2.7.0 waiting and admitted records omit the old
    // equipment container and include wasTemporarilyAssigned.
    if (String(s.appVersion||"").trim()==="2.7.0") {
      delete d.equipment;
      d.wasTemporarilyAssigned=false;
    }
    if(def){
      d.uniqueData=def.id;d.equipedOutfit=slot(def.outfitId,"Outfit");d.equipedWeapon=slot(def.weaponId||"Fist","Weapon");
      if(!def.randomBody){d.skinColor=def.skinColor>>>0;d.hairColor=def.hairColor>>>0;if(def.hair)d.hair=def.hair;if(def.faceMask)d.faceMask=def.faceMask;}
    }
    s.dwellers.dwellers.push(d);s.dwellers.id=id;s.dwellerSpawner.dwellersWaiting.push({newDweller:true,charType:"Dweller",dwellerId:id});return d;
  }
  function duplicate(s,c,d){
    check(s.dwellers.dwellers.includes(d)&&d.stats&&Array.isArray(d.stats.stats)&&d.stats.stats.length===8&&d.stats.stats.slice(1).every(x=>Number.isInteger(x.value)&&x.value>=1&&x.value<=10),"Invalid source dweller.");
    var n=create(s,c,{name:d.name,lastName:d.lastName,gender:d.gender,rarity:["Rare","Legendary"].includes(d.rarity)?d.rarity:"Normal"});
    n.stats.stats.slice(1).forEach((x,i)=>{x.value=d.stats.stats[i+1].value;});
    ["skinColor","hairColor","outfitColor","hair","faceMask"].forEach(k=>{if(typeof d[k]==="string"||typeof d[k]==="number")n[k]=d[k];});return n;
  }
  function residents(s) {
    var rows = s?.dwellers?.dwellers;
    check(Array.isArray(rows) && rows.every(record), "Unsupported dweller roster.");
    return rows;
  }
  function equipResident(s, dweller, type, id, choices) {
    check(residents(s).includes(dweller), "Select a resident from the current vault.");
    check((type === "Weapon" || type === "Outfit") && typeof id === "string" && id &&
      record(choices) && owns(choices, id), "Choose a known item for this equipment slot.");
    var key = type === "Weapon" ? "equipedWeapon" : "equipedOutfit", item = dweller[key];
    if (item == null) {
      dweller[key] = slot(id, type);
      return;
    }
    check(record(item) && (!owns(item, "type") || item.type === type) && item.extraData?.isRecipe !== true,
      "This equipment slot has an unsupported item record.");
    item.id = id;
    if (!owns(item, "type")) item.type = type;
    if (!owns(item, "hasBeenAssigned")) item.hasBeenAssigned = false;
    if (!owns(item, "hasRandonWeaponBeenAssigned")) item.hasRandonWeaponBeenAssigned = false;
  }
  function maxSpecial(rows) {
    check(Array.isArray(rows), "Unsupported dweller roster.");
    var stats = rows.map(row => Array.isArray(row?.stats?.stats) ? row.stats.stats.slice(1, 8) : null);
    check(stats.every(group => Array.isArray(group) && group.length === 7 &&
      Array.from(group).every(stat => record(stat) && Number.isInteger(stat.value))),
      "One or more dwellers have unsupported SPECIAL records.");
    for (var group of stats) for (var stat of group) stat.value = 10;
  }
  function maxHappiness(s) {
    var moods = residents(s).map(row => row.happiness);
    check(moods.every(mood => record(mood) && Number.isFinite(mood.happinessValue)),
      "One or more dwellers have unsupported happiness records.");
    for (var mood of moods) mood.happinessValue = 100;
  }
  function healAll(s) {
    var records = residents(s).map(row => row.health);
    check(records.every(health => record(health) && Number.isFinite(health.healthValue) &&
      health.healthValue >= 0 && (!owns(health, "permaDeath") || typeof health.permaDeath === "boolean")),
      "One or more dwellers have unsupported health records.");
    var living = records.filter(health => health.healthValue > 0 && health.permaDeath !== true);
    check(living.every(health => Number.isFinite(health.maxHealth) && health.maxHealth > 0 &&
      Number.isFinite(health.radiationValue)), "One or more dwellers have unsupported health records.");
    for (var health of living) {
      health.radiationValue = 0;
      health.healthValue = health.maxHealth;
    }
    return living.length;
  }
  function eligibleWaiting(s) {
    var spawner = s?.dwellerSpawner, queue = spawner?.dwellersWaiting;
    var teams = s?.vault?.wasteland?.teams;
    check(Array.isArray(queue) && queue.every(record) && !owns(spawner, "dwellersOrderNodes") &&
      Array.isArray(teams) && teams.every(team => Array.isArray(team?.dwellers)),
      "Unsupported entrance queue or expedition list. Admit residents in the game.");
    var roster = new Map(), waitingCounts = new Map();
    for (var dweller of residents(s)) {
      if (dwellerId(dweller, "serializeId"))
        roster.set(dweller.serializeId, roster.has(dweller.serializeId) ? null : dweller);
    }
    for (var entry of queue) {
      if (isDwellerArrival(entry) && dwellerId(entry, "dwellerId"))
        waitingCounts.set(entry.dwellerId, (waitingCounts.get(entry.dwellerId) || 0) + 1);
    }
    var away = new Set();
    for (var team of teams) for (var id of team.dwellers)
      if (typeof id === "number" || typeof id === "string" && id.trim()) away.add(Number(id));
    var arrivals = [];
    queue.forEach((entry, index) => {
      if (!isDwellerArrival(entry) || owns(entry, "serializeId") || !dwellerId(entry, "dwellerId") ||
          waitingCounts.get(entry.dwellerId) !== 1 || away.has(entry.dwellerId)) return;
      var dweller = roster.get(entry.dwellerId);
      if (!dweller || !(entry.newDweller === true || !owns(entry, "newDweller")) ||
        dweller.health?.permaDeath === true || !Number.isFinite(dweller.health?.healthValue) || dweller.health.healthValue <= 0 ||
        (owns(dweller, "savedRoom") && dweller.savedRoom !== -1) ||
        dweller.WillGoToWasteland || dweller.WillBeEvicted || dweller.IsEvictedWaitingForFollowers) return;
      arrivals.push({id: entry.dwellerId, index: index, dweller: dweller});
    });
    return arrivals;
  }
  function acceptWaiting(s) {
    var arrivals = eligibleWaiting(s);
    if (arrivals.length) {
      var selected = new Set(arrivals.map(arrival => arrival.index));
      s.dwellerSpawner.dwellersWaiting = s.dwellerSpawner.dwellersWaiting.filter((_, index) => !selected.has(index));
    }
    return arrivals.length;
  }
  var roomUnlockIds = [
    "StorageUnlock", "MedbayUnlock", "SciencelabUnlock", "OverseerUnlock", "RadioStationUnlock",
    "WeaponFactoryUnlock", "GymUnlock", "DojoUnlock", "ArmoryUnlock", "ClassUnlock",
    "OutfitFactoryUnlock", "CardioUnlock", "BarUnlock", "GameRoomUnlock", "BarberShopUnlock",
    "PowerPlantUnlock", "WaterroomUnlock", "HydroponicUnlock", "NukacolaUnlock", "DesignFactoryUnlock"
  ];
  function unlockRooms(s) {
    var mgr = s?.unlockableMgr;
    check(mgr && Array.isArray(mgr.objectivesInProgress) &&
      mgr.objectivesInProgress.every(row => record(row) && typeof row.objectiveID === "string") &&
      [mgr.completed, mgr.claimed].every(list => Array.isArray(list) && list.every(id => typeof id === "string")),
      "Unsupported room unlock records.");
    var known = new Set(roomUnlockIds), claimed = new Set(mgr.claimed);
    var missing = roomUnlockIds.filter(id => !claimed.has(id));
    mgr.objectivesInProgress = mgr.objectivesInProgress.filter(row => !known.has(row.objectiveID));
    mgr.completed = mgr.completed.filter(id => !known.has(id));
    mgr.claimed = mgr.claimed.concat(missing);
    return missing.length;
  }
  function codes(c,key){return key==="dwellers"?c.unique.filter(x=>/^L_/.test(x.id)&&x.rarity==="Legendary").map(x=>x.id):key==="breeds"?c.pets.map(x=>x.breedCode):(c[key]||[]).map(x=>x.code);}
  function collect(s,c,key){
    check(["weapons","outfits","junk","pets","breeds","dwellers"].includes(key)&&s.survivalW&&typeof s.survivalW==="object"&&!Array.isArray(s.survivalW),"Unsupported Survival Guide.");
    var old=s.survivalW[key];check(old===undefined||Array.isArray(old)&&old.every(x=>typeof x==="string"&&/^[NO].+/.test(x)),"Unsupported collection entry.");
    var entries=(old||[]).slice(),seen=new Set(entries.map(x=>x.slice(1)));
    codes(c,key).forEach(x=>{if(typeof x==="string"&&x&&!seen.has(x)){entries.push("N"+x);seen.add(x);}});s.survivalW[key]=entries;
  }
  function encodeCSV(rows) {
    function cell(value) {
      var text = String(value ?? "");
      if (/^\s*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return rows.map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
  }
  function csv(s){
    var rows=[["ID","First name","Last name","Rarity","Level","Health","Happiness","S","P","E","C","I","A","L"]];
    s.dwellers.dwellers.forEach(d=>rows.push([d.serializeId,d.name,d.lastName,d.rarity,d.experience&&d.experience.currentLevel,d.health&&d.health.healthValue,d.happiness&&d.happiness.happinessValue].concat(Array.from({length:7},(_,i)=>d.stats&&d.stats.stats&&d.stats.stats[i+1]&&d.stats.stats[i+1].value))));
    return encodeCSV(rows);
  }
  function inventoryCsv(save, catalog, indices) {
    var items = inventory(save);
    check(Array.isArray(indices) && new Set(indices).size === indices.length &&
      indices.every(index => Number.isSafeInteger(index) && index >= 0 && index < items.length),
      "The shown inventory changed. Review the list before exporting again.");
    var groups = {Weapon: "weapons", Outfit: "outfits", Junk: "junk", Pet: "pets"};
    var names = new Map(Object.entries(groups).map(([type, key]) =>
      [type, new Map((catalog?.[key] || []).map(item => [item.id, item.name]))]));
    var rows = [["Slot", "Type", "Item ID", "Catalog name", "Pet name", "Pet bonus", "Bonus value"]];
    var text = value => typeof value === "string" ? value : "";
    for (var index of indices) {
      var item = items[index];
      var type = text(item?.type), id = text(item?.id);
      var extra = type === "Pet" ? item.extraData : null;
      var bonusValue = typeof extra?.bonusValue === "number" && typeof saveJSON !== "undefined"
        ? saveJSON.numberToken(extra, "bonusValue") : extra?.bonusValue;
      rows.push([index + 1, type, id, text(names.get(type)?.get(id)), text(extra?.uniqueName),
        text(extra?.bonus), Number.isFinite(bonusValue) || typeof bonusValue === "string" ? bonusValue : ""]);
    }
    return encodeCSV(rows);
  }
  return {choices:choices,makeItem:slot,count:count,inventory:inventory,remove:remove,create:create,duplicate:duplicate,collect:collect,csv:csv,inventoryCsv:inventoryCsv,
    equipResident:equipResident,maxSpecial:maxSpecial,maxHappiness:maxHappiness,healAll:healAll,
    acceptWaiting:acceptWaiting,eligibleWaiting:eligibleWaiting,unlockRooms:unlockRooms};
})();
