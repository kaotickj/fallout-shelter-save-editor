/* Independent operations for the existing editor. No reward synthesis or active-quest edits. */
var missionOps = (function () {
  "use strict";
  function check(ok, message) { if (!ok) throw new Error(message); }
  function slots(save) {
    var a = save && save.objectiveMgr && save.objectiveMgr.slotArray;
    return Array.isArray(a) ? a : [];
  }
  function objective(save, index) {
    var list = slots(save);
    check(list.length === 3 && Number.isInteger(index) && index >= 0 && index < 3, "Unsupported objective slot layout.");
    var o = list[index] && list[index].objective;
    check(o && typeof o.objectiveID === "string" && o.objectiveID && typeof o.completed === "boolean" &&
      Array.isArray(o.requirements) && o.requirements.every(function (q) {
        return q && typeof q.requirementID === "string" && typeof q.satisfied === "boolean";
      }), "Unsupported objective record; no changes made.");
    return o;
  }
  function completeObjective(save, index) {
    var o = objective(save,index);
    // The game consumes completed=true on load. Mark existing requirement flags,
    // but do not manufacture numeric counters, currency, inventory or rewards.
    o.requirements.forEach(function (q) { q.satisfied = true; });
    o.completed = true;
  }
  function resetObjective(save,index) {
    var o = objective(save,index);
    // The game reconstructs catalog requirements when saved requirements are absent.
    // Preserve objective identity, escalation and slot lottery; no reward clawback.
    o.requirements = [];
    o.completed = false;
  }
  function ledger(save) {
    var m = save && save.completedQuestDataManager;
    if (!m || !Array.isArray(m.completedQuests) || !m.completedQuests.every(function (x) { return typeof x === "string" && x.length; })) return null;
    return m.completedQuests;
  }
  function indexCatalog(catalog) {
    var byId = new Map();
    catalog.forEach(function(q){check(q && typeof q.id==="string" && Array.isArray(q.deps) && !byId.has(q.id),"Invalid quest catalog.");byId.set(q.id,q);});
    return byId;
  }
  function key(id,byId) {
    var q=byId.get(id);
    return q && q.type===0 ? id.replace(/_Diff\d+$/, "_Diff") : id;
  }
  function referencesOutsideLedger(save, ids) {
    var manager=save.completedQuestDataManager, wanted=new Set(ids), seen=new Set();
    function walk(value) {
      if(typeof value==="string")return wanted.has(value);
      if(!value||typeof value!=="object"||seen.has(value))return false;
      seen.add(value);
      return Object.keys(value).some(function(k){
        if(value===manager&&k==="completedQuests")return false;
        return wanted.has(k)||walk(value[k]);
      });
    }
    return walk(save);
  }
  function replayPlan(save,id,catalog) {
    var list=ledger(save);
    check(list,"This save has no supported completed-quest ledger.");
    check(list.indexOf(id)!==-1,"Quest is not recorded as completed.");
    var index=indexCatalog(catalog), q=index.get(id);
    check(q&&q.type===0&&!q.repeatable,"Replay is limited to known non-repeatable questline entries.");
    // Unknown ledger entries might depend on the target. Fail closed rather
    // than remove an unverified prerequisite or silently rewrite new-game IDs.
    check(list.every(function(n){return index.has(n);}),"The ledger contains unknown quest IDs. Replay is disabled until the catalog is updated.");
    var target=key(id,index), removed=list.filter(function(n){return key(n,index)===target;});
    function reachesTarget(n, visited) {
      var k=key(n,index);
      if(k===target)return true;
      if(visited.has(n))return false;
      visited.add(n);
      var node=index.get(n);
      check(node,"Unknown quest dependency; replay blocked.");
      return node.deps.some(function(dep){return reachesTarget(dep,visited);});
    }
    var dependents=list.filter(function(n){return key(n,index)!==target&&reachesTarget(n,new Set());});
    check(!dependents.length,"Complete later quests depend on this step: "+dependents.join(", ")+". Reset those first.");
    var variants=catalog.filter(function(n){return key(n.id,index)===target;}).map(function(n){return n.id;});
    check(!referencesOutsideLedger(save,variants),"Quest is referenced outside completion history (for example, by an active expedition or event record). Replay blocked.");
    return {remove:removed,remaining:list.filter(function(n){return key(n,index)!==target;})};
  }
  function replay(save,id,catalog) {
    var plan=replayPlan(save,id,catalog);
    save.completedQuestDataManager.completedQuests=plan.remaining;
    return plan.remove.length;
  }
  function clockStatus(save, now) {
    var t=save&&save.timeMgr;
    var epoch=621355968000000000n;
    if(!t||!Number.isSafeInteger(now)||!Number.isFinite(t.timeSaveDate)||!Number.isInteger(t.timeSaveDate)||t.timeSaveDate<=0||
        !Number.isFinite(t.timeGameBegin)||!Number.isInteger(t.timeGameBegin)||t.timeGameBegin<=0)return {ok:false,message:"Unsupported or missing .NET save timestamps."};
    var current=epoch+BigInt(now)*10000n, saved, begin;
    try { saved=saveJSON.exactInteger(t,"timeSaveDate"); begin=saveJSON.exactInteger(t,"timeGameBegin"); }
    catch(e) { return {ok:false,message:"Exact save timestamps unavailable. Automatic repair is unsafe."}; }
    if(begin>current)return {ok:false,message:"Vault creation time is in the future. Automatic repair is unsafe."};
    if(saved<begin)return {ok:false,message:"Last save precedes vault creation. Automatic repair is unsafe."};
    var offset=(saved-current)/10000000n;
    return {ok:true,future:saved>current+600000000n,seconds:Number(offset),message:saved>current+600000000n?"Last-save timestamp is more than 60 seconds in the future.":"No future last-save timestamp detected."};
  }
  function repairClock(save,now) {
    var status=clockStatus(save,now);
    check(status.ok&&status.future,"No supported future timestamp to correct.");
    // Replace only the last-save token with an exact integer, not a rounded Number.
    saveJSON.setInteger(save.timeMgr,"timeSaveDate",621355968000000000n+BigInt(now)*10000n);
  }
  return {slots:slots,completeObjective:completeObjective,resetObjective:resetObjective,ledger:ledger,replayPlan:replayPlan,replay:replay,clockStatus:clockStatus,repairClock:repairClock};
})();
