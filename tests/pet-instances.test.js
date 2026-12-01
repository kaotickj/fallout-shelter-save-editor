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
  check(scope.canEquipSphynx(),"empty slot must permit equip");
  scope.equipSphynx(); equal(d.equippedPet,expected,"complete canonical instance required");
  check(scope.hasCompletePet(),"complete slot");
  var first=d.equippedPet; scope.equipSphynx(); check(d.equippedPet===first,"repeat equip must not overwrite");
  first.extraData.customField="keep"; scope.unequipPet();
  check(!scope.hasPetSlot() && save.vault.inventory.items[0]===first,"move complete instance and delete slot");
  scope.unequipPet(); check(save.vault.inventory.items.length===1,"repeat unequip must not duplicate");
  d.equippedPet={id:"sphynx_l",custom:"keep"};
  approve=false; scope.repairSphynx(); equal(d.equippedPet,{id:"sphynx_l",custom:"keep"},"cancel repair");
  approve=true; check(scope.canRepairSphynx(),"ID-only record repairable");
  scope.repairSphynx(); equal(d.equippedPet,Object.assign({custom:"keep"},expected),"repair preserves unrelated keys");
  scope.unequipPet(); check(save.vault.inventory.items.length===2,"repaired pet moved");
  d.equippedPet={id:"unknown_future_pet"}; scope.equipSphynx(); equal(d.equippedPet,{id:"unknown_future_pet"},"unknown record not overwritten");
  approve=false; scope.removeInvalidPet(); check(scope.hasPetSlot(),"cancel removal");
  approve=true; scope.removeInvalidPet(); check(!scope.hasPetSlot() && save.vault.inventory.items.length===2,"malformed slot removed not stored");
  d.equippedPet={id:"future_pet",type:"Pet",extraData:{uniqueName:"Future",bonus:"FutureEffect",bonusValue:2},custom:true};
  scope.repairSphynx(); scope.removeInvalidPet(); scope.equipSphynx();
  check(d.equippedPet.id==="future_pet" && d.equippedPet.custom,"complete unknown pet preserved");
  var items=save.vault.inventory.items; save.vault.inventory.items=null; scope.unequipPet();
  check(d.equippedPet.id==="future_pet" && messages.length===1,"invalid storage must not lose pet");
  save.vault.inventory.items=items; scope.unequipPet(); check(items[2].id==="future_pet" && items[2].custom,"unknown pet moved intact");
  scope.dweller={}; scope.equipSphynx(); check(!scope.dweller.equippedPet,"stale selection rejected");
  equal(save.dwellers.dwellers[1],JSON.parse(sibling),"unrelated dweller changed");
  return "PASS: complete Sphynx, repair, cancel, malformed removal, existing/unknown pets, storage move and invalid storage";
}
if(typeof require!=="undefined" && require.main===module) {
  const fs=require("node:fs"), path=require("node:path"), root=path.resolve(__dirname,"..");
  console.log(runPetTests(fs.readFileSync(path.join(root,"js/shelter.js"),"utf8"),JSON.parse(fs.readFileSync(path.join(root,"presets/NewSave.json"),"utf8"))));
}
