// Synthetic compatibility fixtures. Never include private vault content.
function runCompatibilityTests(codec, controller, preset) {
  function check(ok,msg){if(!ok)throw Error(msg);}
  function reject(fn){let caught=false;try{fn();}catch(e){caught=true;}check(caught,"Expected rejection");}
  const raw='{"ticks":638987654321012345,"n":0.12345678901234567890,"unknown":{"name":"\\\"test\\\"","values":[9007199254740993,9007199254740995],"zero":-0},"vault":{"caps":100}}';
  const data=codec.parse(raw);
  check(codec.stringify(data)===raw,"Exact numeric round trip");
  check(codec.stringify(codec.parse(codec.stringify(data,true)))===raw,"Pretty converter round trip");
  data.vault.caps=200; data.vault.$$hashKey="object:1";
  check(codec.stringify(data)===raw.replace('"caps":100','"caps":200'),"Isolated edit and Angular metadata exclusion");
  codec.setInteger(data,"ticks",638987654321012346n);
  check(codec.exactInteger(data,"ticks")===638987654321012346n,"Exact timestamp setter");
  data.unknown.values.push(7);reject(()=>codec.stringify(data));
  reject(()=>codec.parse('{"x":1,"x":2}'));reject(()=>codec.parse('{"x":1e999}'));reject(()=>codec.parse('[1,]'));
  reject(()=>codec.stringify({unsafe:9007199254740992}));
  const jquery={ready(){},on(){return jquery;}},doc={getElementById(){return {addEventListener(){}};}};
  const sjcl={codec:{hex:{toBits(){}}},beware:{"CBC mode is dangerous because it doesn't protect message integrity."(){}}};
  const scope={},angular={module(){return {controller(name,fn){fn(scope);}};}};
  new Function("sjcl","document","$","angular","alert","saveJSON",controller)(sjcl,doc,()=>jquery,angular,()=>{},codec);
  function load(types,extra,rootExtra) {
    const save=Object.assign(codec.parse(preset),rootExtra||{});
    Object.assign(save.vault,{LunchBoxesByType:types.slice(),LunchBoxesCount:types.length},extra||{});
    const before=codec.stringify(save);scope.save=save;
    check(codec.stringify(save)===before,"Import must not modify the save");
    return save;
  }
  let save=load([1,0,2,0,3]);
  const countOnly=codec.parse(preset);
  countOnly.vault.LunchBoxesCount=4;
  delete countOnly.vault.LunchBoxesByType;
  const countOnlyText=codec.stringify(countOnly);
  scope.save=countOnly;
  check(codec.stringify(countOnly)===countOnlyText && scope.lunchboxCount===4,"Legacy count-only boxes display without changing the import");
  check(!scope.boxEditBlocked(0) && scope.boxEditBlocked(1) && scope.boxEditBlocked(2) && scope.boxEditBlocked(3),"Only ordinary boxes can be represented by the legacy count");
  scope.handyCount=2;
  check(codec.stringify(countOnly)===countOnlyText,"Other box types cannot alter a legacy scalar count");
  scope.lunchboxCount=7;
  check(codec.stringify(countOnly)===countOnlyText.replace('\"LunchBoxesCount\":4','\"LunchBoxesCount\":7'),"Updating the legacy count preserves its scalar-only shape");

  scope.save=save;
  check(scope.lunchboxCount===2&&scope.handyCount===1,"Exact type counts");
  scope.lunchboxCount=1;check(JSON.stringify(save.vault.LunchBoxesByType)==="[1,0,2,3]","Remove only selected type");
  scope.handyCount=2;check(JSON.stringify(save.vault.LunchBoxesByType)==="[1,0,2,3,1]"&&save.vault.LunchBoxesCount===5,"Append only selected type");
  const modern={appVersion:" 2.7.0",seasonId:"SyntheticSeason"};
  const claims={SeasonPassLunchboxClaims:[]};
  save=load([2,0,3,1,2],{LunchBoxDeckNames:Array(5).fill("Normal"),SeasonPassLunchboxClaims:claims},modern);
  check(!scope.boxEditBlocked(),"Verified ordinary 2.7.0 decks editable");
  scope.petCarrierCount=1;
  check(JSON.stringify(save.vault.LunchBoxesByType)==="[2,0,3,1]"&&save.vault.LunchBoxDeckNames.length===4,"Remove matching type/deck pair");
  scope.starterPackCount=3;
  check(JSON.stringify(save.vault.LunchBoxesByType)==="[2,0,3,1,3,3]"&&save.vault.LunchBoxesCount===6&&save.vault.LunchBoxDeckNames.length===6&&save.vault.LunchBoxDeckNames.every(d=>d==="Normal"),"Append matching ordinary deck pairs");
  check(save.vault.SeasonPassLunchboxClaims===claims&&save.seasonId===modern.seasonId,"Claims and season untouched");
  save=load([],{LunchBoxDeckNames:[]},modern);scope.lunchboxCount=2;
  check(save.vault.LunchBoxesCount===2&&save.vault.LunchBoxDeckNames.join(",")==="Normal,Normal","Empty modern deck arrays");
  save=load([0],{LunchBoxDeckNames:["Normal"]},{appVersion:"2.8.0"});
  check(scope.boxEditBlocked(),"Unverified future version blocked");
  save=load([0],{LunchBoxDeckNames:["Special"]},modern);
  check(scope.boxEditBlocked(),"Special deck blocked");
  save=load([0,2],{LunchBoxDeckNames:["Normal"]},modern);
  check(scope.boxEditBlocked(),"Mismatched deck array blocked");
  for(const [types,extra,root] of [[[1,0],{LunchBoxDeckNames:["Normal","Normal"]}],[[0,10],{}],[[0],{LunchBoxesCount:2}],[[0],{}, {seasonId:"SyntheticSeason"}],[[0],{SeasonPassLunchboxClaims:[]}]]){
    save=load(types,extra,root);const before=codec.stringify(save);
    check(scope.boxEditBlocked(),"Unsupported box structure locked");
    scope.lunchboxCount=99;scope.handyCount=99;
    check(codec.stringify(save)===before,"Blocked edit is atomic");
  }
  save=load([0,2]);
  const preciseTypes=codec.stringify(save).replace('"LunchBoxesByType":[0,2]','"LunchBoxesByType":[0,2.0000000000000000001]');
  scope.save=codec.parse(preciseTypes);
  check(scope.boxEditBlocked() && scope.petCarrierCount===0,"Rounded noninteger box types are not ordinary types");
  scope.lunchboxCount=7;
  check(codec.stringify(scope.save)===preciseTypes,"Box edit must preserve a retained precision-sensitive type");

  save=load([0]);
  const initial=codec.stringify(save);
  scope.unlockthemes();
  check(codec.stringify(save)===initial,"Missing theme records leave a legacy vault unchanged");
  const theme=(id,parts,crafted=false)=>({id,type:"Theme",extraData:{partsCollectedCount:parts,IsNew:false,IsCrafted:crafted}});
  save.survivalW.collectedThemes={themeList:[theme("SyntheticPartial",3),theme("SyntheticDone",9,true),{id:"SyntheticInvalid",type:"Theme"}]};
  const malformedThemes=codec.stringify(save);
  scope.unlockthemes();
  check(codec.stringify(save)===malformedThemes,"Invalid theme records prevent a partial edit");
  save.survivalW.collectedThemes.themeList.pop();
  const validThemes=codec.stringify(save);
  scope.unlockthemes();
  const themes=save.survivalW.collectedThemes.themeList;
  check(themes[0].extraData.partsCollectedCount===9 && themes[0].extraData.IsNew===true && themes[0].extraData.IsCrafted===false,"Theme completion updates only recipe parts and new status");
  check(themes[1].extraData.IsNew===false && themes[1].extraData.IsCrafted===true,"Completed recipes retain crafting and seen status");
  check(codec.stringify(save)===validThemes.replace('"partsCollectedCount":3,"IsNew":false','"partsCollectedCount":9,"IsNew":true'),"Completing a theme preserves every other value");

  save.vault.rooms[0].currentStateName="Working";
  const rooms=save.vault.rooms;
  rooms.push(null);
  const malformedRooms=codec.stringify(save);
  scope.clearemergency();
  check(codec.stringify(save)===malformedRooms,"A malformed room list cannot leave a partial reset");
  rooms.pop();
  const validRooms=codec.stringify(save);
  scope.clearemergency();
  check(codec.stringify(save)===validRooms.replace('"currentStateName":"Working"','"currentStateName":"Idle"'),"The reset touches only room state names");

  save.vault.rocks={unknown:true};
  const malformedRocks=codec.stringify(save);
  scope.removeRocks();
  check(codec.stringify(save)===malformedRocks,"An unsupported rock field is preserved");
  save.vault.rocks=[{r:2,c:3}];
  save.vault.ultracite=[{r:4,c:5}];
  const validRocks=codec.stringify(save);
  scope.removeRocks();
  check(codec.stringify(save)===validRocks.replace('"rocks":[{"r":2,"c":3}]','"rocks":[]'),"Removing rocks leaves other terrain intact");
  return "PASS: exact JSON, guarded vault actions, non-mutating import, legacy and modern box formats";
}
if(typeof require!=="undefined"&&require.main===module){
  const fs=require("node:fs"),path=require("node:path"),root=path.resolve(__dirname,"..");
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  console.log(runCompatibilityTests(new Function(read("js/save-json.js")+"\nreturn saveJSON;")(),read("js/shelter.js"),read("presets/NewSave.json")));
}
