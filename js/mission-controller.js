/* Separate child scope so existing vault and management controls stay unchanged. */
app.controller("missionController", function ($scope) {
  "use strict";
  var catalog = new Map(missionCatalog.map(function(q){return [q.id,q];}));
  $scope.mission = {search:"",status:"[READY] Mission archive ready.",clock:{ok:false,message:"Load a vault to inspect its clock."}};
  $scope.missionSlots=function(){return missionOps.slots($scope.save);};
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
  $scope.completeMissionObjective=function(index){
    run(function(){missionOps.completeObjective($scope.save,index);},"Objective marked complete. Collect rewards in game after loading the exported save.");
  };
  $scope.resetMissionObjective=function(index){
    if(!window.confirm("Reset this objective's progress? Previously collected rewards will not be removed."))return;
    run(function(){missionOps.resetObjective($scope.save,index);},"Objective progress reset.");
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
  $scope.$watch("save",function(){ $scope.mission.search="";$scope.mission.status="[READY] Mission archive ready.";$scope.inspectMissionClock(); });
});
