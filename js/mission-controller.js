/* Separate child scope so existing vault and management controls stay unchanged. */
app.controller("missionController", function ($scope) {
  "use strict";
  var catalog = new Map(missionCatalog.map(function(q){return [q.id,q];}));
  $scope.mission = {search:"",status:"[READY] Mission archive ready.",clock:{ok:false,message:"Load a vault to inspect its clock."},
    progress:null,replacement:null};
  var preparedProgress = null, preparedReplacement = null, applied = null;
  var replacementOptions = [];
  $scope.missionSlots=function(){return missionOps.slots($scope.save);};
  $scope.missionObjectiveProgress=function(index){return missionOps.objectiveProgress($scope.save,index);};
  $scope.canReplaceMissionObjective=function(index){return !!replacementOptions[index]?.length;};
  $scope.hasQuestLedger=function(){return missionOps.ledger($scope.save)!==null;};
  var questRows=[];
  $scope.$watchCollection(function(){return missionOps.ledger($scope.save);},function(list){
    questRows=Array.from(new Set(list||[])).map(function(id){
      var q=catalog.get(id);
      return {id:id,title:q?q.title:id,replayable:!!(q&&q.type===0&&!q.repeatable)};
    });
  });
  $scope.missionQuestRows=function(){return questRows;};
  function run(action,success) {
    try { action(); $scope.mission.status="[OK] "+success; }
    catch(e){ $scope.mission.status="[BLOCKED] "+e.message; }
  }
  $scope.closeMissionProgress=function(){
    preparedProgress = null;
    $scope.mission.progress = null;
  };
  $scope.editMissionProgress=function(index){
    var progress = $scope.missionObjectiveProgress(index);
    if (!progress?.editable || $scope.session.loading) return;
    $scope.closeMissionProgress();
    $scope.closeMissionReplacement();
    $scope.mission.progress = {index:index,label:progress.label,amount:progress.current,goal:progress.goal,preview:null};
  };
  $scope.changeMissionProgress=function(){
    preparedProgress = null;
    $scope.mission.progress.preview = null;
  };
  $scope.previewMissionProgress=function(){
    run(function(){
      if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
      $scope.changeMissionProgress();
      var draft = $scope.mission.progress;
      preparedProgress = missionOps.prepareObjectiveProgress($scope.save,draft.index,draft.amount);
      draft.preview = {from:preparedProgress.from,to:preparedProgress.to,completes:preparedProgress.completes};
    },"Objective progress preview ready.");
  };
  $scope.applyMissionProgress=function(){
    run(function(){
      var draft = $scope.mission.progress;
      if (!preparedProgress || !draft || draft.amount !== preparedProgress.to)
        throw Error("Preview the current progress draft first.");
      var change = preparedProgress;
      $scope.changeMissionProgress();
      $scope.sessionApplyTransaction(change.before,change.after,"Set objective progress for " + change.label);
      applied = $scope.save;
      $scope.closeMissionProgress();
    },"Objective progress applied. Undo restores the previous count.");
  };
  $scope.closeMissionReplacement=function(){
    preparedReplacement = null;
    $scope.mission.replacement = null;
  };
  $scope.replaceMissionObjective=function(index){
    if ($scope.session.loading) return;
    run(function(){
      $scope.closeMissionProgress();
      $scope.closeMissionReplacement();
      var options = missionOps.objectiveReplacements($scope.save,index);
      if (!options.length) throw Error("This slot has no eligible replacements.");
      $scope.mission.replacement = {index, current:$scope.missionSlots()[index].objective.objectiveID,
        options, selected:null, preview:null};
    },"Choose a replacement objective.");
  };
  $scope.changeMissionReplacement=function(){
    preparedReplacement = null;
    $scope.mission.replacement.preview = null;
  };
  $scope.previewMissionReplacement=function(){
    run(function(){
      if ($scope.session.loading) throw Error("Wait for the selected file to finish loading.");
      $scope.changeMissionReplacement();
      var draft = $scope.mission.replacement;
      preparedReplacement = missionOps.prepareObjectiveReplacement($scope.save,draft.index,draft.selected);
      draft.preview = {label:preparedReplacement.label, goal:preparedReplacement.goal, tier:preparedReplacement.tier};
    },"Objective replacement preview ready.");
  };
  $scope.applyMissionReplacement=function(){
    run(function(){
      var draft = $scope.mission.replacement;
      if (!preparedReplacement || !draft || draft.selected !== preparedReplacement.to)
        throw Error("Preview the current objective replacement first.");
      var change = preparedReplacement;
      $scope.changeMissionReplacement();
      $scope.sessionApplyTransaction(change.before,change.after,"Replace " + change.from + " with " + change.to);
      applied = $scope.save;
      $scope.closeMissionReplacement();
    },"Objective replaced. Undo restores the previous objective and its progress.");
  };
  function refreshReplacements(){
    replacementOptions = $scope.missionSlots().map(function(_, index){
      return missionOps.objectiveReplacements($scope.save,index);
    });
  }
  function closeObjectiveEdits(){
    $scope.closeMissionProgress();
    $scope.closeMissionReplacement();
  }
  $scope.completeMissionObjective=function(index){
    closeObjectiveEdits();
    run(function(){missionOps.completeObjective($scope.save,index);refreshReplacements();},"Objective marked complete. Collect rewards in game after loading the exported save.");
  };
  $scope.resetMissionObjective=function(index){
    if(!window.confirm("Reset this objective's progress? Previously collected rewards will not be removed."))return;
    closeObjectiveEdits();
    run(function(){missionOps.resetObjective($scope.save,index);refreshReplacements();},"Objective progress reset.");
  };
  $scope.replayMissionQuest=function(id){
    run(function(){
      var plan=missionOps.replayPlan($scope.save,id,missionCatalog);
      if(!window.confirm("Remove "+plan.remove.length+" completion record(s) to replay this step? Existing rewards are retained."))throw Error("Replay cancelled.");
      missionOps.replay($scope.save,id,missionCatalog);
    },"Quest completion record removed.");
  };
  $scope.inspectMissionClock=function(){
    $scope.mission.clock=missionOps.clockStatus($scope.save,Date.now());
  };
  $scope.repairMissionClock=function(){
    if(!window.confirm("Correct only the future last-save timestamp to the current device time? Back up the original save first."))return;
    run(function(){missionOps.repairClock($scope.save,Date.now());$scope.inspectMissionClock();},"Future last-save timestamp corrected.");
  };
  $scope.$on("session:input-start",closeObjectiveEdits);
  $scope.$watch("save",function(save){
    closeObjectiveEdits();
    refreshReplacements();
    $scope.mission.search="";
    if (save !== applied) $scope.mission.status="[READY] Mission archive ready.";
    applied = null;
    $scope.inspectMissionClock();
  });
});
