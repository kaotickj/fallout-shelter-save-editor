// Synthetic tests: no private saves or upstream implementation code.
function runMissionTests(ops,catalog,legacy,assert, codec, objectiveCatalog) {
  function equal(a,b,msg){assert(JSON.stringify(a)===JSON.stringify(b),msg||"Not equal");}
  function rejects(fn,expected){var caught=false;try{fn();}catch(e){caught=expected.test(e.message);}assert(caught,"Expected rejection "+expected);}
  var save=JSON.parse(JSON.stringify(legacy)), slot=save.objectiveMgr.slotArray[0], original=JSON.parse(JSON.stringify(save));
  ops.completeObjective(save,0);
  assert(slot.objective.completed&&slot.objective.requirements.every(q=>q.satisfied),"complete flags");
  var restored=JSON.parse(JSON.stringify(save));restored.objectiveMgr.slotArray[0]=original.objectiveMgr.slotArray[0];equal(restored,original,"unrelated data preserved");
  var before=JSON.stringify(save);ops.completeObjective(save,0);assert(before===JSON.stringify(save),"completion idempotent");
  ops.resetObjective(save,0);assert(!slot.objective.completed&&!slot.objective.requirements.length,"reset");
  equal(slot.lottery,original.objectiveMgr.slotArray[0].lottery,"lottery");equal(slot.incLevel,original.objectiveMgr.slotArray[0].incLevel);
  rejects(()=>ops.completeObjective(save,3),/Unsupported objective slot/);
  var invalid=JSON.parse(JSON.stringify(original));invalid.objectiveMgr.slotArray[0].objective.requirements.push({requirementID:"bad"});before=JSON.stringify(invalid);
  rejects(()=>ops.completeObjective(invalid,0),/Unsupported objective record/);assert(before===JSON.stringify(invalid),"atomic invalid objective");
  assert(objectiveCatalog.size===245,"supported Steam ordinary objective counters");
  var daily=codec.parse('{"appVersion":"2.7.0 ","seasonId":"","vault":{"VaultMode":"Normal","caps":250},"timeMgr":{"timeSaveDate":638222222222222229},"objectiveMgr":{"canDiscard":true,"shuffleBags":[["LevelUp1","Power1"]],"slotArray":[{"incLevel":41,"lottery":[true,false,true,false,true],"objective":{"objectiveID":"LevelUp1","completed":false,"incrementLevel":2,"requirements":[{"requirementID":"r1","satisfied":false,"currentDwellers":1}]}},{"incLevel":1,"lottery":[true,true,true,true,true],"objective":{"objectiveID":"Power1","completed":false,"incrementLevel":1,"requirements":[{"requirementID":"r2","satisfied":false,"gainedRes":{"Energy":12.375,"Food":0,"Nuka":0.000}}]}},{"incLevel":0,"lottery":[true,true,true,true,true],"objective":{"objectiveID":"StopIncidents1","completed":false,"incrementLevel":0,"requirements":[{"requirementID":"r1","satisfied":false,"currentIncidents":0,"failedRequirement":true}]}}]}}');
  var exactOriginal=codec.stringify(daily);
  equal(ops.objectiveProgress(daily,0),{label:"Level up dwellers",current:1,goal:5,editable:true});
  var partial=ops.prepareObjectiveProgress(daily,0,4);
  assert(!partial.completes&&partial.from===1&&partial.to===4&&partial.goal===5,"partial objective preview");
  assert(codec.stringify(daily)===exactOriginal,"preview never mutates the source");
  assert(partial.before===exactOriginal&&partial.after===exactOriginal.replace('"currentDwellers":1','"currentDwellers":4'),"changes exactly one counter");
  var ready=ops.prepareObjectiveProgress(daily,0,5);
  assert(ready.completes,"matches goal");
  assert(ready.after===exactOriginal.replace('"completed":false','"completed":true').replace('"satisfied":false,"currentDwellers":1','"satisfied":true,"currentDwellers":5'),"updates both native readiness flags and no rewards");
  rejects(()=>ops.prepareObjectiveProgress(codec.parse(ready.after),0,2),/Reset this objective/);
  equal(ops.objectiveProgress(daily,1),{label:"Collect power",current:12,goal:210,editable:true});
  assert(ops.prepareObjectiveProgress(daily,1,209).after===exactOriginal.replace('"Energy":12.375','"Energy":209'),"energy uses its r2 requirement and keeps other resource and exact number tokens");
  equal(ops.objectiveProgress(daily,2),null,"failed incident objective is unavailable");
  rejects(()=>ops.prepareObjectiveProgress(daily,2,1),/failed requirement/);
  for (var invalidAmount of [NaN,0.5,-1,6,"2"]) rejects(()=>ops.prepareObjectiveProgress(daily,0,invalidAmount),/whole number/);
  rejects(()=>ops.prepareObjectiveProgress(daily,0,1),/different progress/);
  var duplicate=codec.parse(exactOriginal);duplicate.objectiveMgr.slotArray[2].objective.objectiveID="LevelUp1";
  rejects(()=>ops.prepareObjectiveProgress(duplicate,0,2),/more than one slot/);
  duplicate.vault.VaultMode="Survival";
  rejects(()=>ops.prepareObjectiveProgress(duplicate,0,2),/supports Normal/);
  assert(codec.stringify(daily)===exactOriginal,"blocked edits leave the vault intact");
  assert(ops.ledger(legacy)===null,"legacy quest ledger absent");
  var chain=[{id:"A",type:0,deps:[],repeatable:false},{id:"B",type:0,deps:["A"],repeatable:false},{id:"C",type:0,deps:["B"],repeatable:false},{id:"Variant_Diff10",type:0,deps:["C"],repeatable:false},{id:"Variant_Diff20",type:0,deps:["C"],repeatable:false},{id:"Daily",type:3,deps:[],repeatable:true}];
  var q={completedQuestDataManager:{completedQuests:["A","B","C","Variant_Diff10","Variant_Diff20","Daily"],foundClues:["preserve"]},vault:{caps:42}};
  before=JSON.stringify(q);rejects(()=>ops.replay(q,"A",chain),/depend on this step/);assert(before===JSON.stringify(q),"blocked dependency no mutation");
  q.active={questName:"Variant_Diff20"};rejects(()=>ops.replay(q,"Variant_Diff10",chain),/referenced outside/);delete q.active;
  equal(ops.replay(q,"Variant_Diff10",chain),2);equal(q.completedQuestDataManager.completedQuests,["A","B","C","Daily"]);
  equal(ops.replay(q,"C",chain),1);equal(q.completedQuestDataManager.foundClues,["preserve"]);equal(q.vault,{caps:42});
  rejects(()=>ops.replay(q,"Daily",chain),/non-repeatable/);
  q.completedQuestDataManager.completedQuests.push("Unknown");rejects(()=>ops.replay(q,"B",chain),/unknown quest IDs/);
  assert(catalog.length===1039&&new Set(catalog.map(x=>x.id)).size===1039,"catalog size and identity");
  var one=catalog.find(x=>x.id==="SecretAgentQuestline_01_Quest_01"),two=catalog.find(x=>x.id==="SecretAgentQuestline_01_Quest_02");
  assert(one&&two&&two.deps.includes(one.id),"actual extracted dependency");
  var actual={completedQuestDataManager:{completedQuests:[one.id,two.id]}};rejects(()=>ops.replay(actual,one.id,catalog),/depend on this step/);
  equal(ops.replay(actual,two.id,catalog),1);
  var now=Date.UTC(2026,11,3), ticks=ms=>621355968000000000n+BigInt(ms)*10000n;
  var clock=codec.parse('{"timeMgr":{"timeSaveDate":'+ticks(now+86400000)+',"timeGameBegin":'+ticks(now-86400000)+',"time":35,"gameTime":10},"taskMgr":{"time":35,"tasks":[{"id":8,"endTime":200}]}}');
  assert(ops.clockStatus(clock,now).future,"future detected");var tasks=JSON.stringify(clock.taskMgr);ops.repairClock(clock,now);
  assert(!ops.clockStatus(clock,now).future,"timestamp corrected");equal(clock.timeMgr.time,35);equal(clock.timeMgr.gameTime,10);assert(codec.exactInteger(clock.timeMgr,"timeGameBegin")===ticks(now-86400000),"creation time preserved");assert(codec.exactInteger(clock.timeMgr,"timeSaveDate")===ticks(now),"exact repaired timestamp");assert(JSON.stringify(clock.taskMgr)===tasks,"tasks untouched");
  rejects(()=>ops.repairClock(clock,now),/No supported future/);
  codec.setInteger(clock.timeMgr,"timeGameBegin",ticks(now+86400000));assert(!ops.clockStatus(clock,now).ok,"future creation blocked");
  return "PASS: objective completion/reset, exact progress and native targets, quest prerequisites/variants/active references, extracted catalogs and bounded clock correction";
}
if(typeof module!=="undefined"&&require.main===module){
  const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),root=path.join(__dirname,"..");
  const load=(file,name)=>new Function(fs.readFileSync(path.join(root,file),"utf8")+"\nreturn "+name+";")();
  const codec=load("js/save-json.js","saveJSON");
  const objectiveCatalog=load("js/objective-catalog.js","missionObjectiveCatalog");
  const ops=new Function("saveJSON","missionObjectiveCatalog",fs.readFileSync(path.join(root,"js/mission-ops.js"),"utf8")+"\nreturn missionOps;")(codec,objectiveCatalog);
  console.log(runMissionTests(ops,load("js/mission-catalog.js","missionCatalog"),JSON.parse(fs.readFileSync(path.join(root,"presets/NewSave.json"),"utf8")),assert.ok,codec,objectiveCatalog));
}
