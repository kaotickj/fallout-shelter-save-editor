/* Independent local save operations. See docs/management-suite.md. */
var overseerOps = (function(){
  "use strict";
  function check(ok,msg){if(!ok)throw Error(msg);}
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
    check(b&&Array.isArray(b.dwellers)&&Array.isArray(b.actors)&&Number.isSafeInteger(b.id)&&b.id>=0&&q&&Array.isArray(q.dwellersWaiting),"Unsupported dweller manager or waiting queue.");
    check(q.dwellersWaiting.length<10,"Entrance queue is full. Accept waiting dwellers in-game first.");
    check(b.dwellers.length<200,"Vault has reached 200 dwellers.");
    var ids=b.dwellers.map(d=>d.serializeId);
    check(ids.every(x=>Number.isSafeInteger(x)&&x>=0)&&new Set(ids).size===ids.length,"Invalid or duplicate dweller IDs.");
    var id=Math.max.apply(null,[b.id].concat(ids))+1;check(id<2147483647,"Dweller ID overflow.");return id;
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
  function codes(c,key){return key==="dwellers"?c.unique.filter(x=>/^L_/.test(x.id)&&x.rarity==="Legendary").map(x=>x.id):key==="breeds"?c.pets.map(x=>x.breedCode):(c[key]||[]).map(x=>x.code);}
  function collect(s,c,key){
    check(["weapons","outfits","junk","pets","breeds","dwellers"].includes(key)&&s.survivalW&&typeof s.survivalW==="object"&&!Array.isArray(s.survivalW),"Unsupported Survival Guide.");
    var old=s.survivalW[key];check(old===undefined||Array.isArray(old)&&old.every(x=>typeof x==="string"&&/^[NO].+/.test(x)),"Unsupported collection entry.");
    var entries=(old||[]).slice(),seen=new Set(entries.map(x=>x.slice(1)));
    codes(c,key).forEach(x=>{if(typeof x==="string"&&x&&!seen.has(x)){entries.push("N"+x);seen.add(x);}});s.survivalW[key]=entries;
  }
  function csv(s){
    function cell(x){var v=String(x==null?"":x);if(/^\s*[=+@-]/.test(v)||/^[\t\r\n]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';}
    var rows=[["ID","First name","Last name","Rarity","Level","Health","Happiness","S","P","E","C","I","A","L"]];
    s.dwellers.dwellers.forEach(d=>rows.push([d.serializeId,d.name,d.lastName,d.rarity,d.experience&&d.experience.currentLevel,d.health&&d.health.healthValue,d.happiness&&d.happiness.happinessValue].concat(Array.from({length:7},(_,i)=>d.stats&&d.stats.stats&&d.stats.stats[i+1]&&d.stats.stats[i+1].value))));
    return rows.map(r=>r.map(cell).join(",")).join("\r\n")+"\r\n";
  }
  function audit(s){
    var list=s.dwellers.dwellers,ids=new Set(list.map(d=>d.serializeId)),issues=[];
    if(ids.size!==list.length)issues.push("Duplicate dweller IDs");
    (s.dwellerSpawner&&s.dwellerSpawner.dwellersWaiting||[]).forEach(w=>{if(w.charType==="Dweller"&&!ids.has(w.dwellerId))issues.push("Dangling entrance reference: "+w.dwellerId);});
    (s.vault.rooms||[]).forEach(r=>["dwellers","deadDwellers"].forEach(k=>{if(Array.isArray(r[k]))r[k].forEach(id=>{if(typeof id==="number"&&!ids.has(id))issues.push("Room "+r.deserializeID+" "+k+": missing "+id);});}));
    return issues;
  }
  // Narrow, evidence-based repair: only the observed resolved-room transitional
  // state in 2.7.0 Experimental mode. Unknown incident states fail without edits.
  function clearEmergency(s){
    var v=s&&s.vault,e=v&&v.emergencyData,t=s&&s.taskMgr;
    check(e&&typeof e.active==="boolean"&&Array.isArray(v.rooms),"Unsupported emergency record.");
    if(!e.active){
      check(!Object.prototype.hasOwnProperty.call(e,"cicleTaskId")&&v.rooms.every(r=>r&&(r.currentStateName==="Idle"||r.currentStateName==="Working")),"Inactive emergency has unresolved or unknown state.");
      return {changed:false,rooms:0};
    }
    check(String(s.appVersion||"").trim()==="2.7.0"&&typeof s.seasonId==="string"&&s.seasonId.length>0&&v.VaultMode==="Normal","Active incident schema is not qualified for this vault version or mode.");
    var transient=["cicleTaskId","mode","consumedFood","consumedEnergy","consumedWater","emergencyConsumption"];
    var stable=["active","lastWaveTime","failedPreviousWave","currentWave","graceTimeLeft","randomEventTaskId"];
    check(Object.keys(e).every(k=>stable.includes(k)||transient.includes(k)||k==="$hashKey")&&stable.concat(transient).every(k=>Object.prototype.hasOwnProperty.call(e,k)),"Unknown emergency fields.");
    check(e.currentWave===0&&e.failedPreviousWave===false&&e.graceTimeLeft===-1&&e.mode===0&&e.consumedFood===0&&e.consumedEnergy===0&&e.consumedWater===0&&e.emergencyConsumption==="VaultEmergencyConsumption","Active emergency variant is not qualified.");
    var fixed=v.rooms.filter(r=>r&&r.currentStateName==="RoomFixed");
    check(fixed.length===1&&v.rooms.every(r=>r&&["Idle","Working","RoomFixed"].includes(r.currentStateName)),"Unknown or multiple incident room states.");
    var room=fixed[0];
    check(room.class==="Production"&&room.emergencyDone===true&&room.roomHealth&&room.roomHealth.damageValue===0&&room.currentState&&typeof room.currentState==="object"&&!Array.isArray(room.currentState)&&Object.keys(room.currentState).every(k=>k==="$hashKey"),"Incident room has an unsupported repair state.");
    var id=e.cicleTaskId;
    check(Number.isSafeInteger(id)&&id>0&&Number.isSafeInteger(e.randomEventTaskId)&&e.randomEventTaskId>0&&id!==e.randomEventTaskId&&t&&Array.isArray(t.tasks)&&Array.isArray(t.pausedTasks),"Unsupported emergency task structure.");
    var matches=t.tasks.filter(x=>x&&x.id===id);
    check(matches.length===1&&matches[0].paused===false&&matches[0].rescheduleToOldest===true&&Number.isFinite(matches[0].startTime)&&Number.isFinite(matches[0].endTime)&&matches[0].endTime>matches[0].startTime&&Object.keys(matches[0]).every(k=>["id","paused","rescheduleToOldest","startTime","endTime","$hashKey"].includes(k)),"Missing, duplicated or unsupported cycle task.");
    check(t.tasks.filter(x=>x&&x.id===e.randomEventTaskId).length+t.pausedTasks.filter(x=>x&&x.id===e.randomEventTaskId).length===1,"Missing or ambiguous random-event task.");
    // Reject even incidental numeric matches elsewhere rather than risk deleting
    // a task shared with an unrecognized dependency. The two known occurrences
    // are the cycle reference and the task's own ID.
    var task=matches[0],references=0;
    function scan(x,depth){
      check(depth<=256,"Excessive save nesting.");
      if(!x||typeof x!=="object")return;
      Object.keys(x).forEach(k=>{
        if(k==="$hashKey")return;
        if(x[k]===id){
          if((x===e&&k==="cicleTaskId")||(x===task&&k==="id"))references++;
          else throw Error("Cycle task ID also occurs elsewhere; safe removal cannot be established.");
        }else if(typeof x[k]==="object")scan(x[k],depth+1);
      });
    }
    scan(s,0);check(references===2,"Unexpected cycle task references.");
    // Preserve identity and exact numeric metadata of all surviving objects.
    t.tasks.splice(t.tasks.indexOf(task),1);
    e.active=false;transient.forEach(k=>delete e[k]);
    room.currentStateName="Idle";
    return {changed:true,rooms:1};
  }
  return {clearEmergency:clearEmergency,choices:choices,count:count,inventory:inventory,remove:remove,create:create,duplicate:duplicate,collect:collect,csv:csv,audit:audit};
})();
