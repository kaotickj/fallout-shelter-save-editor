function runPetTests(source, preset) {
  function check(ok,msg) { if(!ok) throw Error(msg); }
  function stable(x) { if(Array.isArray(x)) return x.map(stable); if(x && typeof x==="object") return Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])); return x; }
  function equal(a,b,msg) { check(JSON.stringify(stable(a))===JSON.stringify(stable(b)),msg); }
  var scope={}, messages=[], approve=true;
  var jq={ready:function(){},on:function(){return jq;}};
  var sjcl={codec:{hex:{toBits:function(){}}},beware:{"CBC mode is dangerous because it doesn't protect message integrity.":function(){}}};
  var document={getElementById:function(){return {addEventListener:function(){}};}};
  var angular={module:function(){return {controller:function(n,c){c(scope);}};}};
  new Function("sjcl","document","$","angular","alert","confirm",source)(sjcl,document,function(){return jq;},angular,function(m){messages.push(m);},function(){return approve;});
  var save=JSON.parse(JSON.stringify(preset)); scope.save=save;
  var d=save.dwellers.dwellers[0], sibling=JSON.stringify(save.dwellers.dwellers[1]); scope.dweller=d;
  var expected={id:"sphynx_l",type:"Pet",hasBeenAssigned:false,hasRandonWeaponBeenAssigned:false,extraData:{uniqueName:"Bastet",bonus:"FasterWastelandReturnSpeed",bonusValue:4}};
  scope.petDraft.id="sphynx_l";
  check(!scope.canEquipPet(),"waiting resident must not receive pet");
  scope.equipPet(); check(!scope.hasPetSlot(),"waiting equip is a no-op");
  save.dwellerSpawner.dwellersWaiting=save.dwellerSpawner.dwellersWaiting.filter(w=>w.dwellerId!==d.serializeId);
  check(scope.canEquipPet(),"admitted empty slot must permit equip");
  scope.equipPet(); equal(d.equippedPet,expected,"complete canonical instance required");
  check(scope.hasCompletePet(),"complete slot");
  var first=d.equippedPet; scope.equipPet(); check(d.equippedPet===first,"repeat equip must not overwrite");
  first.extraData.customField="keep"; scope.unequipPet();
  check(!scope.hasPetSlot() && save.vault.inventory.items[0]===first,"move complete instance and delete slot");
  scope.unequipPet(); check(save.vault.inventory.items.length===1,"repeat unequip must not duplicate");
  scope.petDraft.stored=first;
  check(scope.canEquipStoredPet(),"stored instance selectable");
  scope.equipStoredPet(); check(d.equippedPet===first && save.vault.inventory.items.length===0,"move exact stored instance");
  scope.petDraft.stored=first; scope.equipStoredPet();
  check(d.equippedPet===first && save.vault.inventory.items.length===0,"stale stored selection rejected");
  scope.unequipPet(); check(save.vault.inventory.items.length===1,"return stored instance");
  d.equippedPet={id:"sphynx_l",custom:"keep"};
  approve=false; scope.repairPet(); equal(d.equippedPet,{id:"sphynx_l",custom:"keep"},"cancel repair");
  approve=true; check(scope.canRepairPet(),"ID-only record repairable");
  scope.repairPet(); equal(d.equippedPet,Object.assign({custom:"keep"},expected),"repair preserves unrelated keys");
  scope.unequipPet(); check(save.vault.inventory.items.length===2,"repaired pet moved");
  d.equippedPet={id:"unknown_future_pet"}; scope.equipPet(); equal(d.equippedPet,{id:"unknown_future_pet"},"unknown record not overwritten");
  approve=false; scope.removeInvalidPet(); check(scope.hasPetSlot(),"cancel removal");
  approve=true; scope.removeInvalidPet(); check(!scope.hasPetSlot() && save.vault.inventory.items.length===2,"malformed slot removed not stored");
  d.equippedPet={id:"future_pet",type:"Pet",extraData:{uniqueName:"Future",bonus:"FutureEffect",bonusValue:2},custom:true};
  scope.repairPet(); scope.removeInvalidPet(); scope.equipPet();
  check(d.equippedPet.id==="future_pet" && d.equippedPet.custom,"complete unknown pet preserved");
  var items=save.vault.inventory.items; save.vault.inventory.items=null; scope.unequipPet();
  check(d.equippedPet.id==="future_pet" && messages.length===1,"invalid storage must not lose pet");
  save.vault.inventory.items=items; scope.unequipPet(); check(items[2].id==="future_pet" && items[2].custom,"unknown pet moved intact");
  check(scope.petCatalog.length===130,"all 130 pet IDs required");
  check(new Set(scope.petCatalog.map(p=>p.id)).size===130,"unique pet IDs");
  for (const p of scope.petCatalog) {
    scope.petDraft.id=p.id; scope.petDraft.strength="max"; scope.equipPet();
    equal(d.equippedPet,{id:p.id,type:"Pet",hasBeenAssigned:false,hasRandonWeaponBeenAssigned:false,extraData:{uniqueName:p.name,bonus:p.bonus,bonusValue:p.max}},"max creation "+p.id);
    delete d.equippedPet;
    scope.petDraft.strength="min"; scope.equipPet();
    check(d.equippedPet.extraData.bonusValue===p.min,"min creation "+p.id);
    delete d.equippedPet;
    scope.addPetToStorage(); check(items[items.length-1].id===p.id,"storage creation "+p.id);
  }
  scope.petDraft.id="sphynx_l";
  d.equippedPet={id:"sphynx_l",type:"Pet",extraData:{uniqueName:"Custom",bonus:"DamageBoost",bonusValue:999}};
  check(scope.canRepairPet(),"mismatched complete pet must be repairable");
  scope.repairPet(); check(d.equippedPet.extraData.uniqueName==="Custom" && d.equippedPet.extraData.bonusValue===4 && d.equippedPet.extraData.bonus==="FasterWastelandReturnSpeed","repair mismatch retains name");
  delete d.equippedPet;
  scope.petDraft.id="not-a-pet"; scope.equipPet(); check(!d.equippedPet,"unknown creation blocked");
  scope.petDraft.id="cyberdog_l"; approve=false; scope.equipPet(); check(!d.equippedPet,"hidden pet confirmation");
  approve=true; scope.petDraft.id="sphynx_l";
  scope.dweller={}; scope.equipPet(); check(!scope.dweller.equippedPet,"stale selection rejected");
  equal(save.dwellers.dwellers[1],JSON.parse(sibling),"unrelated dweller changed");
  return "PASS: all 130 pet definitions, legal bonus endpoints, storage creation, repair, cancel, malformed removal, existing/unknown pets, storage move and invalid storage";
}
if(typeof require!=="undefined" && require.main===module) {
  const fs=require("node:fs"), path=require("node:path"), root=path.resolve(__dirname,"..");
  console.log(runPetTests(fs.readFileSync(path.join(root,"js/pet-catalog.js"),"utf8")+"\n"+fs.readFileSync(path.join(root,"js/shelter.js"),"utf8"),JSON.parse(fs.readFileSync(path.join(root,"presets/NewSave.json"),"utf8"))));
}
