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
  return "PASS: exact JSON, isolated numeric edit, converter, Angular markers, invalid values, non-mutating import, legacy box changes, seasonal guards";
}
if(typeof require!=="undefined"&&require.main===module){
  const fs=require("node:fs"),path=require("node:path"),root=path.resolve(__dirname,"..");
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  console.log(runCompatibilityTests(new Function(read("js/save-json.js")+"\nreturn saveJSON;")(),read("js/shelter.js"),read("presets/NewSave.json")));
}
