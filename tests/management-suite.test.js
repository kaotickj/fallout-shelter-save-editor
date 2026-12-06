function runManagementTests(ops,c,preset){
 function check(ok,m){if(!ok)throw Error(m);}
 function reject(fn,m){try{fn();}catch(e){return;}throw Error(m);}
 var s=JSON.parse(JSON.stringify(preset)),items=s.vault.inventory.items,old=JSON.stringify(s.dwellers.dwellers);
 check(c.weapons.length===254&&c.outfits.length===215&&c.junk.length===22&&c.unique.length===105,"catalog coverage");
 ops.count(s,c,"Weapon","032Pistol",3,true);check(items.length===3,"grant weapons");
 items[0].extraData={custom:1};ops.count(s,c,"Weapon","032Pistol",1,false);check(items.length===1&&items[0].extraData.custom===1,"preserve existing instance");
 reject(()=>ops.count(s,c,"Weapon","Fist",1,true),"Fist not grantable");
 reject(()=>ops.count(s,c,"Weapon","unknown",1,true),"unknown item");
 reject(()=>ops.count(s,c,"Junk","AlarmClock",1001,true),"quantity bound");
 ops.count(s,c,"Junk","AlarmClock",2,true);var item=items[1];ops.remove(s,item);check(items.length===2,"remove one");reject(()=>ops.remove(s,item),"stale remove");
 var inventoryReport = structuredClone(s);
 inventoryReport.vault.inventory.items.push({id:"UnknownPet",type:"Pet",extraData:{uniqueName:'  =Buddy "Two"',bonus:"Health",bonusValue:12}});
 var reportBefore = JSON.stringify(inventoryReport);
 var report = ops.inventoryCsv(inventoryReport,c,[2,0]);
 check(report.includes('"3","Pet","UnknownPet","","\'  =Buddy ""Two""","Health","12"\r\n'),"inventory report escapes names and keeps one-based slots");
 check(report.includes('"1","Weapon","032Pistol"')&&!report.includes("AlarmClock"),"inventory report exports shown rows");
 reject(()=>ops.inventoryCsv(inventoryReport,c,[0,0]),"duplicate rows rejected");
 reject(()=>ops.inventoryCsv(inventoryReport,c,[3]),"stale row rejected");
 check(JSON.stringify(inventoryReport)===reportBefore,"inventory report preserves vault");
 s.survivalW.weapons=["O0","N999999"];ops.collect(s,c,"weapons");check(s.survivalW.weapons[0]==="O0"&&s.survivalW.weapons[1]==="N999999"&&!s.survivalW.weapons.includes("N0"),"preserve existing guide");
 var n=s.survivalW.weapons.length;ops.collect(s,c,"weapons");check(n===s.survivalW.weapons.length,"guide idempotence");
 var d=ops.create(s,c,{name:"New",lastName:"Resident",gender:2,rarity:"Rare"});check(d.serializeId===10&&d.stats.stats[1].value===4&&s.dwellerSpawner.dwellersWaiting[9].dwellerId===10,"rare resident queue");
 reject(()=>ops.create(s,c,{gender:2,rarity:"Normal"}),"queue cap");
 s.dwellerSpawner.dwellersWaiting.pop();var named=ops.create(s,c,{uniqueId:"L_Lucy"});check(named.serializeId===11&&named.uniqueData==="L_Lucy"&&named.equipedOutfit.id==="LucysVaultSuit","named resident");
 s.dwellerSpawner.dwellersWaiting.pop();var clone=ops.duplicate(s,c,s.dwellers.dwellers[0]);check(clone.serializeId===12&&clone.relations.partner===-1&&!clone.equippedPet&&clone.savedRoom===-1&&clone.equipedWeapon.id==="Fist","safe clone");
 check(JSON.stringify(s.dwellers.dwellers.slice(0,9))===old,"existing residents preserved");
 clone.name="=FORMULA()";check(ops.csv(s).includes("\"'=FORMULA()\""),"CSV formula guard");
 var modern=JSON.parse(JSON.stringify(preset));modern.appVersion=" 2.7.0";modern.seasonId="SyntheticSeason";
 var current=ops.create(modern,c,{name:"New",lastName:"Arrival",gender:1,rarity:"Normal"});
 check(current.wasTemporarilyAssigned===false&&!Object.prototype.hasOwnProperty.call(current,"equipment"),"2.7.0 waiting record schema");
 check(modern.seasonId==="SyntheticSeason"&&modern.dwellerSpawner.dwellersWaiting.some(w=>w.dwellerId===current.serializeId),"experimental arrival preserves season");
 var wrapped=structuredClone(preset);wrapped.dwellers.id=32767;wrapped.dwellers.dwellers[0].serializeId=0;
 var next=ops.create(wrapped,c,{name:"Wrapped",gender:2,rarity:"Normal"});
 check(next.serializeId===10&&wrapped.dwellers.id===10,"signed-short ID wrap skips used IDs and dangling queue references");
 var invalidId=structuredClone(preset);invalidId.dwellers.id=32768;
 var before=JSON.stringify(invalidId);
 reject(()=>ops.create(invalidId,c,{gender:2,rarity:"Normal"}),"out-of-range ID cursor");
 check(JSON.stringify(invalidId)===before,"invalid cursor must leave roster and queue unchanged");

 var equipment=structuredClone(preset),resident=equipment.dwellers.dwellers[0];
 delete resident.equipedWeapon;
 ops.equipResident(equipment,resident,"Weapon","032Pistol",{"032Pistol":".32 Pistol"});
 check(JSON.stringify(resident.equipedWeapon)===JSON.stringify({id:"032Pistol",type:"Weapon",hasBeenAssigned:false,
   hasRandonWeaponBeenAssigned:false}),"assigning to an empty weapon slot must create the complete item");
 var outfit=resident.equipedOutfit;
 outfit.futureField={preserve:true};outfit.hasBeenAssigned=true;
 ops.equipResident(equipment,resident,"Outfit","CombatArmor",{CombatArmor:"Combat Armor"});
 check(resident.equipedOutfit===outfit&&outfit.id==="CombatArmor"&&outfit.futureField.preserve&&
   outfit.hasBeenAssigned,"changing a complete slot preserves its existing metadata");
 outfit.extraData={isRecipe:true};before=JSON.stringify(equipment);
 reject(()=>ops.equipResident(equipment,resident,"Outfit","Smuggler",{Smuggler:"Smuggler"}),"recipe cannot become gear");
 check(JSON.stringify(equipment)===before,"unsupported gear must remain untouched");
 delete outfit.type;delete outfit.extraData;
 ops.equipResident(equipment,resident,"Outfit","CombatArmor",{CombatArmor:"Combat Armor"});
 check(outfit.type==="Outfit","repair the missing item type on a legacy ID-only slot");

 var actions=structuredClone(preset),rows=actions.dwellers.dwellers;
 rows[0].stats.stats[0].value=2;
 rows[0].stats.stats[8]={value:16,mod:0,exp:0};
 var malformed=rows[1].stats.stats.pop(), firstStats=JSON.stringify(rows[0].stats);
 reject(()=>ops.maxSpecial(rows),"malformed SPECIAL record");
 check(JSON.stringify(rows[0].stats)===firstStats,"failed max SPECIAL must not mutate an earlier resident");
 rows[1].stats.stats.push(malformed);
 ops.maxSpecial(rows);
 check(rows[0].stats.stats[0].value===2&&rows[0].stats.stats[8].value===16&&
   rows.every(row=>row.stats.stats.slice(1,8).every(stat=>stat.value===10)),"max only the seven SPECIAL stats");
 var mood=rows[1].happiness;rows[1].happiness=null;before=JSON.stringify(rows);
 reject(()=>ops.maxHappiness(actions),"malformed happiness");
 check(JSON.stringify(rows)===before,"failed mass happiness update must remain atomic");
 rows[1].happiness=mood;ops.maxHappiness(actions);
 check(rows.every(row=>row.happiness.happinessValue===100),"max resident happiness");
 rows[0].health.healthValue=40;rows[0].health.radiationValue=12;
 rows[1].health.healthValue=0;rows[1].health.permaDeath=true;
 rows[2].health.maxHealth=null;before=JSON.stringify(rows);
 reject(()=>ops.healAll(actions),"malformed living dweller health");
 check(JSON.stringify(rows)===before,"failed mass heal must remain atomic");
 rows[2].health.maxHealth=105;var deceased=JSON.stringify(rows[1].health);
 check(ops.healAll(actions)===rows.length-1&&rows[0].health.healthValue===rows[0].health.maxHealth&&
   rows[0].health.radiationValue===0&&JSON.stringify(rows[1].health)===deceased,"heal living dwellers while preserving death state");

 var arrivals=structuredClone(preset),waiting=arrivals.dwellerSpawner;
 var robot={charType:"MrHandy",serializeId:1,newDweller:true,opaque:{keep:true}};
 var unknown={charType:"FutureActor",dwellerId:2,opaque:true};
 var returning={charType:"Dweller",dwellerId:3,newDweller:false};
 var away={charType:"Dweller",dwellerId:4,newDweller:true};
 var duplicate=[{charType:"Dweller",dwellerId:5,newDweller:true},{charType:"Dweller",dwellerId:5,newDweller:true}];
 waiting.dwellersWaiting=[{charType:"Dweller",dwellerId:1,newDweller:true},robot,unknown,returning,away,...duplicate];
 arrivals.vault.wasteland.teams=[{dwellers:["4"]}];
 check(ops.acceptWaiting(arrivals)===1&&JSON.stringify(waiting.dwellersWaiting)===
   JSON.stringify([robot,unknown,returning,away,...duplicate]),"accept only eligible arrivals and preserve remaining queue records");
 check(waiting.dwellersWaiting[0]===robot,"preserve exact metadata on non-dweller queue records");
 check(ops.acceptWaiting(arrivals)===0,"accept waiting is idempotent");
 waiting.dwellersOrderNodes=[];before=JSON.stringify(waiting);
 reject(()=>ops.acceptWaiting(arrivals),"unsupported old positional queue");
 check(JSON.stringify(waiting)===before,"older positional queue remains untouched");

 var unlocks=structuredClone(preset),manager=unlocks.unlockableMgr;
 var unrelated={objectiveID:"FutureFeatureUnlock",progress:19};
 manager.objectivesInProgress.push(unrelated);
 manager.completed=["StorageUnlock","OtherReward"];
 manager.claimed=["MedbayUnlock","SeasonUnlock"];
 ops.unlockRooms(unlocks);
 check(manager.objectivesInProgress.length===1&&manager.objectivesInProgress[0]===unrelated&&
   manager.completed.join(",")==="OtherReward"&&manager.claimed[1]==="SeasonUnlock"&&
   manager.claimed.filter(id=>id==="MedbayUnlock").length===1&&manager.claimed.includes("StorageUnlock"),
   "unlock only known rooms while preserving unrelated unlock progress");
 before=JSON.stringify(manager);
 check(ops.unlockRooms(unlocks)===0&&JSON.stringify(manager)===before,"room unlock is idempotent");
 manager.completed=null;before=JSON.stringify(manager);
 reject(()=>ops.unlockRooms(unlocks),"malformed room unlock records");
 check(JSON.stringify(manager)===before,"invalid room unlock operation remains atomic");
 return "PASS: inventory, catalog, guide, resident creation, guarded legacy actions, clone and CSV";
}
if(typeof require!=="undefined"&&require.main===module){
 const fs=require("node:fs"),path=require("node:path"),root=path.resolve(__dirname,"..");
 const ops=new Function(fs.readFileSync(path.join(root,"js/overseer-ops.js"),"utf8")+"\nreturn overseerOps;")();
 const c=new Function(fs.readFileSync(path.join(root,"js/overseer-catalog.js"),"utf8")+"\nreturn overseerCatalog;")();
 console.log(runManagementTests(ops,c,JSON.parse(fs.readFileSync(path.join(root,"presets/NewSave.json"),"utf8"))));
}
