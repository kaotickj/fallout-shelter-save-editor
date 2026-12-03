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
 s.survivalW.weapons=["O0","N999999"];ops.collect(s,c,"weapons");check(s.survivalW.weapons[0]==="O0"&&s.survivalW.weapons[1]==="N999999"&&!s.survivalW.weapons.includes("N0"),"preserve existing guide");
 var n=s.survivalW.weapons.length;ops.collect(s,c,"weapons");check(n===s.survivalW.weapons.length,"guide idempotence");
 var d=ops.create(s,c,{name:"New",lastName:"Resident",gender:2,rarity:"Rare"});check(d.serializeId===10&&d.stats.stats[1].value===4&&s.dwellerSpawner.dwellersWaiting[9].dwellerId===10,"rare resident queue");
 reject(()=>ops.create(s,c,{gender:2,rarity:"Normal"}),"queue cap");
 s.dwellerSpawner.dwellersWaiting.pop();var named=ops.create(s,c,{uniqueId:"L_Lucy"});check(named.serializeId===11&&named.uniqueData==="L_Lucy"&&named.equipedOutfit.id==="LucysVaultSuit","named resident");
 s.dwellerSpawner.dwellersWaiting.pop();var clone=ops.duplicate(s,c,s.dwellers.dwellers[0]);check(clone.serializeId===12&&clone.relations.partner===-1&&!clone.equippedPet&&clone.savedRoom===-1&&clone.equipedWeapon.id==="Fist","safe clone");
 check(JSON.stringify(s.dwellers.dwellers.slice(0,9))===old,"existing residents preserved");
 clone.name="=FORMULA()";check(ops.csv(s).includes("\"'=FORMULA()\""),"CSV formula guard");
 s.dwellerSpawner.dwellersWaiting.push({charType:"Dweller",dwellerId:999999});check(ops.audit(s).some(x=>x.includes("999999")),"reference audit");
 var modern=JSON.parse(JSON.stringify(preset));modern.appVersion=" 2.7.0";modern.seasonId="SyntheticSeason";
 var current=ops.create(modern,c,{name:"New",lastName:"Arrival",gender:1,rarity:"Normal"});
 check(current.wasTemporarilyAssigned===false&&!Object.prototype.hasOwnProperty.call(current,"equipment"),"2.7.0 waiting record schema");
 check(modern.seasonId==="SyntheticSeason"&&modern.dwellerSpawner.dwellersWaiting.some(w=>w.dwellerId===current.serializeId),"experimental arrival preserves season");
 // Synthetic emergency fixtures: intentionally unrelated IDs, no private data.
 function incident(){
   return {appVersion:" 2.7.0",seasonId:"SyntheticSeason",vault:{VaultMode:"Normal",emergencyData:{active:true,lastWaveTime:123,failedPreviousWave:false,currentWave:0,graceTimeLeft:-1,cicleTaskId:9001,mode:0,consumedFood:0,consumedEnergy:0,consumedWater:0,emergencyConsumption:"VaultEmergencyConsumption",randomEventTaskId:9002},rooms:[{currentStateName:"Working",currentState:{taskId:9003}},{currentStateName:"Working",currentState:{breedingTaskId:9004}},{currentStateName:"RoomFixed",class:"Production",emergencyDone:true,roomHealth:{damageValue:0},currentState:{}},{currentStateName:"Idle",currentState:{}}]},taskMgr:{tasks:[{id:9001,startTime:10,endTime:10.25,paused:false,rescheduleToOldest:true},{id:9002},{id:9003},{id:9004}],pausedTasks:[]}};
 }
 var active=incident(),expected=JSON.parse(JSON.stringify(active));expected.taskMgr.tasks.shift();expected.vault.emergencyData.active=false;["cicleTaskId","mode","consumedFood","consumedEnergy","consumedWater","emergencyConsumption"].forEach(k=>delete expected.vault.emergencyData[k]);expected.vault.rooms[2].currentStateName="Idle";
 check(ops.clearEmergency(active).changed&&JSON.stringify(active)===JSON.stringify(expected),"targeted emergency changes only");
 check(!ops.clearEmergency(active).changed&&JSON.stringify(active)===JSON.stringify(expected),"inactive no-op");
 for(const mutate of [x=>x.appVersion="1.13.13",x=>delete x.seasonId,x=>x.vault.emergencyData.currentWave=1,x=>x.vault.emergencyData.consumedFood=1,x=>x.vault.emergencyData.newField=1,x=>x.vault.rooms[2].currentStateName="Fire",x=>x.vault.rooms[2].roomHealth.damageValue=1,x=>x.vault.rooms[2].currentState.taskId=9005,x=>x.vault.rooms[0].currentState.taskId=9001,x=>x.taskMgr.tasks.shift(),x=>x.taskMgr.tasks.push(x.taskMgr.tasks[0]),x=>x.taskMgr.pausedTasks.push({id:9001}),x=>x.taskMgr.tasks[0].paused=true]){
   let bad=incident();mutate(bad);const before=JSON.stringify(bad);reject(()=>ops.clearEmergency(bad),"unsupported incident");check(JSON.stringify(bad)===before,"blocked incident atomic");
 }
 return "PASS: inventory, catalog, guide, resident creation, queue limit, clone, CSV, audit, targeted emergency repair";
}
if(typeof require!=="undefined"&&require.main===module){
 const fs=require("node:fs"),path=require("node:path"),root=path.resolve(__dirname,"..");
 const ops=new Function(fs.readFileSync(path.join(root,"js/overseer-ops.js"),"utf8")+"\nreturn overseerOps;")();
 const c=new Function(fs.readFileSync(path.join(root,"js/overseer-catalog.js"),"utf8")+"\nreturn overseerCatalog;")();
 console.log(runManagementTests(ops,c,JSON.parse(fs.readFileSync(path.join(root,"presets/NewSave.json"),"utf8"))));
}
