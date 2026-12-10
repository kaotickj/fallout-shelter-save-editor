// Seasonal UI regressions use synthetic encrypted files.
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const os=require("node:os");
const {execFileSync}=require("node:child_process");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),artifacts=path.join(root,"test-artifacts");
const exactJSON=new Function(fs.readFileSync(path.join(root,"js/save-json.js"),"utf8")+"\nreturn saveJSON;")();
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".md":"text/plain",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".wav":"audio/wav",".ico":"image/x-icon",".woff":"font/woff",".woff2":"font/woff2",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
  const file=path.resolve(root,"."+(pathname==="/"?"/index.html":pathname));
  if(!file.startsWith(root+path.sep)||!["GET","HEAD"].includes(req.method)){res.writeHead(403).end();return;}
  fs.readFile(file,(error,body)=>error?res.writeHead(404).end():res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream"}).end(body));
});
const id="Enclave_SellJunk",season="Enclave_26_10";
// Independent UI/export expectations, including the qualified starting states.
const editCases=[
  {id,title:"Sell Junk",counter:"currentItems",start:0,goal:50,oneAway:"Leave one junk sale remaining"},
  {id:"Enclave_BuildRooms",title:"Build rooms",counter:"acceptedRoom",start:9,goal:30,oneAway:"Leave one room build remaining"},
  {id:"Enclave_UpgradeRooms",title:"Upgrade rooms",counter:"acceptedRoom",start:2,goal:5,oneAway:"Leave one room upgrade remaining"},
  {id:"Enclave_LevelUpDwellers",title:"Level up dwellers",counter:"currentDwellers",start:3,goal:100,oneAway:"Leave one dweller level-up remaining"},
  {id:"Enclave_ScrapItems",title:"Scrap weapons or outfits",counter:"currentNumberItems",start:0,goal:50,oneAway:"Leave one scrap remaining"}
];
const feverEdition="UltraciteFever_27_03";
const feverBuild={id:"UC_BuildRooms",title:"Build rooms",counter:"acceptedRoom",start:2,goal:30,oneAway:"Leave one room build remaining"};
const feverUpgrade={id:"UC_UpgradeRooms",title:"Upgrade rooms",counter:"acceptedRoom",start:2,goal:5,oneAway:"Leave one room upgrade remaining"};
const feverLevelUp={id:"UC_LevelUpDwellers",title:"Level up dwellers",counter:"currentDwellers",start:3,goal:100,oneAway:"Leave one dweller level-up remaining"};
const feverScrap={id:"UC_ScrapWeaponsOrOutfits",title:"Scrap weapons or outfits",counter:"currentNumberItems",start:0,goal:25,oneAway:"Leave one scrap remaining"};
const feverSellJunk={id:"UC_SellJunk",title:"Sell Junk",counter:"currentItems",start:0,goal:50,oneAway:"Leave one junk sale remaining"};
const feverCases=[feverBuild,feverUpgrade,feverLevelUp,feverScrap,feverSellJunk];
const feverCatalogs=new Function(fs.readFileSync(path.join(root,"js/ultracite-season-catalog.js"),"utf8")+
  "\nreturn ultraciteSeasonCatalogs;")();
const numericTokens={
  "__synthetic_spd_ticks__":"638987654321012345",
  "__synthetic_vault_ticks__":"638987654321012301",
  "__synthetic_large_integer__":"9007199254740993",
  "__synthetic_fraction__":"0.123456789012345678901"
};
function textWithExactNumbers(value){
  let text=JSON.stringify(value);
  for(const [marker,token] of Object.entries(numericTokens))text=text.replaceAll(JSON.stringify(marker),token);
  return text;
}
function fixtures(){
  const definitions=new Function(fs.readFileSync(path.join(root,"js/season-catalog.js"),"utf8")+"\nreturn seasonCatalog.challenges;")();
  const challenges=definitions.map(definition=>{
    const requirement={requirementID:definition.requirementId,satisfied:false};
    if(definition.counter)requirement[definition.counter]=definition.resource?{[definition.resource]:0}:0;
    if(definition.className==="RequirementCollectCaps")requirement.isAchievement=false;
    if(definition.id==="Enclave_StopIncidents")requirement.currentIncidents=2;
    const editable=editCases.find(operation=>operation.id===definition.id);
    if(editable)requirement[editable.counter]=editable.start;
    return {objectiveID:definition.id,requirements:[requirement],completed:false,incrementLevel:0};
  });
  const vault=JSON.parse(fs.readFileSync(path.join(root,"presets/NewSave.json"),"utf8"));
  vault.appVersion=" 2.7.0";
  vault.seasonId=season;
  vault.timeMgr.timeSaveDate="__synthetic_vault_ticks__";
  vault.syntheticPreservation={integer:"__synthetic_large_integer__",fraction:"__synthetic_fraction__",text:"Synthetic vault: Café 测试"};
  vault.seasonEventData={currentEvent:0,nextEventTime:"1/1/0001 12:00:00 AM",claimedEvents:[],areAllSeasonEventsClaimed:false,isNewQuestUnlocked:false};
  vault.completedQuestDataManager={completedQuests:[],eventQuestCompletedTimes:{},foundClues:[]};
  const profile={
    schemaVersion:2,currentSeason:season,saveTime:"__synthetic_spd_ticks__",currentLevel:2,currentTokens:0,
    allSeasonChallenges:challenges,
    completed:[],claimed:[],
    seasonsData:{[season]:{freeRewardsList:[{levelRequired:1,claimedList:[0,3]},{levelRequired:2,claimedList:[2]}],premiumRewardsList:[{levelRequired:1,claimedList:[1]}],maxRankAchieved:2}},
    syntheticPreservation:{integer:"__synthetic_large_integer__",fraction:"__synthetic_fraction__",text:"Synthetic companion: Café 测试 😀",array:["__synthetic_large_integer__",3]}
  };
  const flags={season:{id:season,type:0},syntheticPreservation:{integer:"__synthetic_large_integer__",text:"Synthetic flags only"}};
  return {vault,profile,flags};
}
function canonical(text){return exactJSON.stringify(exactJSON.parse(text));}
function changedProfile(text,target,operation=editCases[0]){
  const profile=exactJSON.parse(text);
  profile.allSeasonChallenges.find(row=>row.objectiveID===operation.id).requirements[0][operation.counter]=target;
  return exactJSON.stringify(profile);
}
async function encryptText(page,text){
  return page.evaluate(raw=>seasonFiles.encode(saveJSON.parse(raw)),text);
}
async function decryptedText(page,encrypted){
  // Decrypt independently of the companion decoder, then compare exact tokens.
  return page.evaluate(raw=>sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(new sjcl.cipher.aes(key),sjcl.codec.base64.toBits(raw),iv)),encrypted);
}
async function inputCompanionBytes(page,kind,name,buffer){
  await page.locator(kind==="profile"?"#season-profile-file":"#season-flags-file").setInputFiles({name,mimeType:"application/octet-stream",buffer});
  await page.waitForFunction(filename=>document.getElementById("season-status").textContent.trim()==="[OK] "+filename+" loaded locally.",name);
}
async function inputCompanion(page,kind,name,text){
  const encrypted=await encryptText(page,text);
  await inputCompanionBytes(page,kind,name,Buffer.from(encrypted));
  return encrypted;
}
async function inputVaultBytes(page,name,buffer){
  await page.locator("#sav_file").setInputFiles({name,mimeType:"application/octet-stream",buffer});
  await page.waitForFunction(filename=>{
    const scope=angular.element(document.body).scope();
    return scope.fileName===filename && !scope.session.loading;
  },name);
}
async function inputVault(page,name,text){
  await inputVaultBytes(page,name,Buffer.from(await encryptText(page,text)));
}
async function openSeason(page){
  await page.getByRole("button",{name:"Seasonal",exact:true}).click();
  await page.getByRole("heading",{name:"Seasonal command center",exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Seasonal",exact:true}).getAttribute("aria-current"),"page");
}
function action(page,target,operation=editCases[0]){
  return page.getByRole("button",{name:target===operation.goal-1?operation.oneAway:"Set progress to the completion target",exact:true});
}
function exportButton(page){return page.getByRole("button",{name:"Download spd-edited.dat",exact:true});}
async function noExport(page,label){assert.equal(await exportButton(page).count(),0,label);}
async function blocked(page,label,operation=editCases[0]){
  await noExport(page,label+": no stale download");
  for(const target of [operation.goal-1,operation.goal]){
    const button=action(page,target,operation);
    if(await button.count())assert.equal(await button.isDisabled(),true,label+": adjustment must be disabled");
  }
  const acknowledgement=page.locator("#season-context-confirm");
  if(await acknowledgement.count())assert.equal(await acknowledgement.isChecked(),false,label+": acknowledgement must be cleared");
}
async function prepare(page,target,operation=editCases[0]){
  await page.locator("#season-context-confirm").check();
  await action(page,target,operation).click();
  await page.waitForFunction(expected=>document.getElementById("season-status").textContent.includes(expected),"[PREPARED] "+operation.title+" progress: "+operation.start+" to "+target+".");
  await exportButton(page).waitFor();
}
async function downloadBytes(page,button,filename){
  const pending=page.waitForEvent("download");
  await button.click();
  const download=await pending;
  assert.equal(download.suggestedFilename(),filename);
  assert.equal(await download.failure(),null);
  return fs.readFileSync(await download.path());
}
async function downloadText(page,button,filename){
  return (await downloadBytes(page,button,filename)).toString("utf8");
}
async function downloadVault(page,filename){
  const section=await page.evaluate(()=>angular.element(document.body).scope().section);
  const text=await downloadText(page,page.getByRole("button",{name:"Save vault",exact:true}),filename);
  assert.equal(await page.evaluate(()=>angular.element(document.body).scope().section),section,"Saving a vault must keep the current tab open");
  return text;
}
async function verifyCompanionDownload(page,profileText,target,operation=editCases[0]){
  const encrypted=await downloadText(page,exportButton(page),"spd-edited.dat");
  assert.match(encrypted,/^[A-Za-z0-9+/]+={0,2}$/, "Companion export must be encrypted base64 text");
  const raw=await decryptedText(page,encrypted);
  assert.equal(canonical(raw),changedProfile(profileText,target,operation),"Only "+operation.id+" "+operation.counter+" may change in the companion export");
  for(const token of [numericTokens.__synthetic_spd_ticks__,numericTokens.__synthetic_large_integer__,numericTokens.__synthetic_fraction__]){
    assert.ok(raw.includes(token),"Encrypted round trip lost exact numeric token "+token);
  }
  assert.equal(await page.evaluate(data=>saveJSON.stringify(seasonFiles.decode(data)),encrypted),canonical(raw),"The companion decoder must preserve the exported exact values");
}
async function noOverflow(page,label){
  const actual=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.ok(actual.width<=actual.viewport+1,label+": horizontal overflow "+JSON.stringify(actual));
}
async function audit(page,label){
  if(!await page.evaluate(()=>typeof axe!=="undefined"))await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
  const findings=await page.evaluate(async()=>(await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}})).violations.map(item=>({id:item.id,nodes:item.nodes.map(node=>node.target)})));
  assert.deepEqual(findings,[],label+": accessibility violations");
}
async function installLocalOnlyNetwork(context,origin){
  const rejected=[];
  await context.route("**/*",route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.protocol==="data:"||url.protocol==="blob:")return route.continue();
    const staticQuery=Array.from(url.searchParams).every(([key,value])=>key==="v"&&/^\d+$/.test(value));
    if(url.origin===origin&&["GET","HEAD"].includes(request.method())&&request.postData()===null&&staticQuery)return route.continue();
    rejected.push({origin:url.origin,method:request.method(),hasBody:request.postData()!==null});
    return route.abort();
  });
  return rejected;
}
async function reviewPanels(page,width){
  const rows=page.locator("[data-season-challenge]");
  assert.equal(await rows.count(),32,"The seasonal reader should show the complete supported catalog");
  assert.equal((await page.locator('[data-season-challenge="'+id+'"]').locator(".season-badge").textContent()).trim(),"In progress");
  await page.locator("#season-search").fill(id);
  assert.equal(await rows.count(),1,"Challenge search should match serialized identity");
  await page.locator("#season-search").fill("synthetic-no-matching-challenge");
  await page.getByText("No challenges match these filters.",{exact:true}).waitFor();
  assert.equal(await rows.count(),0);
  await page.locator("#season-search").fill("");
  for(const panel of ["Challenges","Quest diagnostics","Pass rewards"]){
    const tab=page.getByRole("button",{name:panel,exact:true});
    await tab.click();
    // The terminal theme adds decorative brackets through CSS pseudo-elements,
    // which Chromium includes in the heading's accessible name.
    await page.getByRole("heading",{name:new RegExp("\\b"+panel+"\\b","i")}).waitFor();
    assert.equal(await tab.getAttribute("aria-pressed"),"true");
    await noOverflow(page,width+"px "+panel);
    if(width===1440)await audit(page,panel);
  }
  const free=page.getByRole("region",{name:"Free pass rewards",exact:true}).locator("tbody tr").first();
  const premium=page.getByRole("region",{name:"Premium pass rewards",exact:true}).locator("tbody tr").first();
  assert.match(await free.innerText(),/Vault\s*1/);
  assert.match(await free.innerText(),/Vault\s*4/);
  assert.match(await premium.innerText(),/Vault\s*2/);
  assert.doesNotMatch(await premium.innerText(),/Vault\s*4/);
  await page.getByRole("button",{name:"Challenges",exact:true}).click();
}
async function reviewRewardSlots(page,vaultText) {
  for (const [filename,slot,freeRankOne,freeRankTwo,premium] of [
    ["Vault1.sav",1,"Claimed","Eligibility unknown","Eligibility unknown"],
    ["Vault2.sav",2,"Eligibility unknown","Eligibility unknown","Claimed"],
    ["Vault3.sav",3,"Eligibility unknown","Claimed","Eligibility unknown"],
    ["RenamedVault.sav",null,"Vault slot unknown","Vault slot unknown","Vault slot unknown"],
    ["Vault4.sav",4,"Claimed","Eligibility unknown","Eligibility unknown"]
  ]) {
    await inputVault(page,filename,vaultText);
    await openSeason(page);
    await page.getByRole("button",{name:"Pass rewards",exact:true}).click();
    const statusLabel=slot ? "Status shown for Vault"+slot+"." : "Open a file named Vault1 through Vault4";
    await page.getByText(statusLabel,{exact:false}).waitFor();
    const free=page.getByRole("region",{name:"Free pass rewards",exact:true}).locator("tbody tr");
    const premiumRows=page.getByRole("region",{name:"Premium pass rewards",exact:true}).locator("tbody tr");
    assert.equal((await free.nth(0).locator(".season-meta").textContent()).trim(),freeRankOne,filename);
    assert.equal((await free.nth(1).locator(".season-meta").textContent()).trim(),freeRankTwo,filename);
    assert.equal((await premiumRows.first().locator(".season-meta").textContent()).trim(),premium,filename);
    assert.match(await free.nth(0).innerText(),/Vault1, Vault4/,"recorded claims still list all matching slots");
  }
  await page.getByRole("button",{name:"Challenges",exact:true}).click();
}
async function selectOperation(page,operation){
  await page.locator("#season-operation").selectOption({label:operation.title});
  assert.equal((await page.locator("#season-operation option:checked").innerText()).trim(),operation.title);
  assert.ok((await page.locator('label[for="season-context-confirm"]').innerText()).includes(operation.title+" is available in game."),"Acknowledgement must name the selected challenge");
}
async function expandedChallenges(page,width,profileText){
  const titles=(await page.locator("#season-operation option").allTextContents()).map(text=>text.trim()).filter(Boolean);
  assert.deepEqual(titles,editCases.map(operation=>operation.title),"Only the five qualified operations belong in the picker");
  for(const operation of editCases.slice(1)){
    await selectOperation(page,operation);
    await blocked(page,"switching to "+operation.title,operation);
    assert.equal(await page.locator("#season-context-confirm").isDisabled(),false,operation.title+": qualified starting state should be editable");
    for(const target of [operation.goal-1,operation.goal]){
      await prepare(page,target,operation);
      await verifyCompanionDownload(page,profileText,target,operation);
      const originalProgress=page.locator('[data-season-challenge="'+operation.id+'"]').locator(".season-progress");
      assert.equal((await originalProgress.innerText()).trim(),operation.start+" / "+operation.goal,"Preparing and downloading "+operation.title+" must not change imported progress");
      await noOverflow(page,width+"px "+operation.title+" preview");
      if(target===operation.goal-1){
        // Returning to the same operation must not revive its previous download
        // or acknowledgement, even though the imported files are unchanged.
        await selectOperation(page,editCases[0]);
        await blocked(page,operation.title+": switched away from a prepared export");
        await selectOperation(page,operation);
        await blocked(page,operation.title+": switched back to a discarded export",operation);
      }
    }
  }
  if(width===1440)await audit(page,"expanded seasonal challenge preview");
  await page.screenshot({path:path.join(artifacts,width+"-seasonal-expanded.png"),fullPage:true});
  await selectOperation(page,editCases[0]);
  await blocked(page,"returning to Sell Junk clears the last prepared challenge");
}
async function unchangedOriginals(page,profileOriginal,flagsOriginal){
  await page.locator("#changes-tab").click();
  assert.equal(await downloadText(page,page.locator('[data-original-role="profile"]'),"spd.dat"),profileOriginal,"Seasonal tools preserve the exact imported profile bytes");
  assert.equal(await downloadText(page,page.locator('[data-original-role="flags"]'),"nvf.dat"),flagsOriginal,"Seasonal tools preserve the exact imported flag bytes");
  await openSeason(page);
}

async function loadFeverWriter(page,{vault,profile,flags}){
  await inputVaultBytes(page,"Vault4.sav",vault);
  await openSeason(page);
  await page.getByRole("button",{name:"Challenges",exact:true}).click();
  await inputCompanionBytes(page,"profile","spd.dat",profile);
  await inputCompanionBytes(page,"flags","nvf.dat",flags);
  const picker=page.locator("#season-operation");
  const options=(await picker.locator("option").allTextContents()).map(text=>text.trim());
  assert.deepEqual(options,feverCases.map(operation=>operation.title),"only qualified operations appear for the rerun");
}

async function exportFeverTargets(page,profile,operation){
  const progress=page.locator(`[data-season-challenge="${operation.id}"] .season-progress`);
  const originalProgress=`${operation.start} / ${operation.goal}`;
  assert.equal((await progress.innerText()).trim(),originalProgress);
  await blocked(page,"Ultracite Fever requires explicit acknowledgement",operation);
  assert.equal(await page.locator("#season-context-confirm").isEnabled(),true,"qualified Fever files should enable acknowledgement");
  const original=await decryptedText(page,profile.toString("utf8").replace(/^\uFEFF/,"").trim());
  async function exportTarget(target){
    await prepare(page,target,operation);
    const bytes=await downloadBytes(page,exportButton(page),"spd-edited.dat");
    const text=bytes.toString("utf8");
    assert.ok(/^[A-Za-z0-9+/]+={0,2}$/.test(text),"Fever export must be encrypted base64 text");
    const actual=canonical(await decryptedText(page,text));
    // Use a boolean assertion so an error cannot print a private profile.
    assert.ok(actual===changedProfile(original,target,operation),`Fever export changes only ${operation.id} r1.${operation.counter}`);
    assert.equal((await progress.innerText()).trim(),originalProgress,"export keeps the original challenge in the reader");
    return bytes;
  }
  const oneAway=await exportTarget(operation.goal-1);
  await page.getByRole("button",{name:"Discard change",exact:true}).click();
  await blocked(page,"discard clears the previous Fever preview",operation);
  const completion=await exportTarget(operation.goal);
  return {oneAway,completion};
}

async function unchangedFeverOriginals(page,{vault,profile,flags}){
  await page.locator("#changes-tab").click();
  for(const [role,filename,bytes] of [["vault","Vault4.sav",vault],["profile","spd.dat",profile],["flags","nvf.dat",flags]]){
    const recovered=await downloadBytes(page,page.locator(`[data-original-role="${role}"]`),filename);
    assert.ok(recovered.equals(bytes),`The original ${filename} must remain byte-identical`);
  }
  await openSeason(page);
}

async function exportUltraciteTargets(page,files,operation){
  await loadFeverWriter(page,files);
  await selectOperation(page,operation);
  const downloads=await exportFeverTargets(page,files.profile,operation);
  await unchangedFeverOriginals(page,files);
  return downloads;
}

const exportUltraciteBuildRooms=(page,files)=>exportUltraciteTargets(page,files,feverBuild);
const exportUltraciteUpgradeRooms=(page,files)=>exportUltraciteTargets(page,files,feverUpgrade);
const exportUltraciteLevelUpDwellers=(page,files)=>exportUltraciteTargets(page,files,feverLevelUp);
const exportUltraciteScrapItems=(page,files)=>exportUltraciteTargets(page,files,feverScrap);
const exportUltraciteSellJunk=(page,files)=>exportUltraciteTargets(page,files,feverSellJunk);

async function loadUltraciteRewards(page,{vault,profile,flags},vaultFilename="Vault4.sav"){
  await inputVaultBytes(page,vaultFilename,vault);
  await openSeason(page);
  await inputCompanionBytes(page,"profile","spd.dat",profile);
  await inputCompanionBytes(page,"flags","nvf.dat",flags);
  await page.getByRole("button",{name:"Pass rewards",exact:true}).click();
}

async function prepareUltraciteFreeReward(page,reward){
  await page.locator(`#season-${reward}-confirm`).check();
  await page.locator(`#season-${reward}-prepare`).click();
  await page.locator(`#season-${reward}-download`).waitFor();
}

async function exportUltraciteFreeReward(page,files,reward){
  await loadUltraciteRewards(page,files);
  await prepareUltraciteFreeReward(page,reward);
  const archive=await downloadBytes(page,page.locator(`#season-${reward}-download`),`ultracite-free-${reward}.zip`);
  await unchangedFeverOriginals(page,files);
  return archive;
}

const exportUltraciteFreeLunchbox=(page,files)=>exportUltraciteFreeReward(page,files,"lunchbox");
const exportUltraciteFreeCaps=(page,files)=>exportUltraciteFreeReward(page,files,"caps");

function unzipRewardPair(bytes){
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),"fsse-season-reward-"));
  const archive=path.join(directory,"reward.zip");
  try{
    fs.writeFileSync(archive,bytes);
    execFileSync("unzip",["-tq",archive],{stdio:"pipe"});
    const names=execFileSync("unzip",["-Z1",archive],{encoding:"utf8"}).trim().split(/\r?\n/);
    assert.deepEqual(names,["Vault4.sav","spd.dat"],"The export must contain exactly the two matching files");
    const [vault,profile]=names.map(name=>execFileSync("unzip",["-p",archive,name]));
    return {vault,profile};
  }finally{
    fs.rmSync(directory,{recursive:true,force:true});
  }
}

async function verifyRewardPair(page,files,{vault,profile}){
  for(const [key,expected] of [["vault",vault],["profile",profile]]){
    const encrypted=files[key].toString("utf8");
    assert.match(encrypted,/^[A-Za-z0-9+/]+={0,2}$/,"Archive entries must remain encrypted");
    assert.equal(canonical(await decryptedText(page,encrypted)),exactJSON.stringify(expected),"The paired export must preserve all other fields and exact numeric values");
  }
}

async function noRewardExport(page,reward,label){
  assert.equal(await page.locator(`#season-${reward}-download`).count(),0,label+": no stale download");
  const confirm=page.locator(`#season-${reward}-confirm`);
  if(await confirm.count())assert.equal(await confirm.isChecked(),false,label+": acknowledgement cleared");
  const prepare=page.locator(`#season-${reward}-prepare`);
  if(await prepare.count())assert.equal(await prepare.isDisabled(),true,label+": preparation disabled");
}

function feverModels(vaultText){
  const vaultModel=exactJSON.parse(vaultText);
  vaultModel.seasonId=feverEdition;
  vaultModel.vault.VaultMode="Normal";
  const profileModel={
    schemaVersion:2,currentSeason:feverEdition,saveTime:"__synthetic_spd_ticks__",currentLevel:1,currentTokens:0,
    allSeasonChallenges:feverCatalogs[feverEdition].challenges.map(definition=>{
      const requirement={requirementID:definition.requirementId,satisfied:false};
      if(definition.counter)requirement[definition.counter]=definition.resource?{[definition.resource]:0}:0;
      const editable=feverCases.find(operation=>operation.id===definition.id);
      if(editable)requirement[editable.counter]=editable.start;
      if(definition.id==="UC_LevelUpInWasteland")requirement.currentDwellers=feverLevelUp.start;
      if(definition.id==="UC_CraftWeapons")requirement.currentNumberItems=7;
      return {objectiveID:definition.id,requirements:[requirement],completed:false,incrementLevel:0};
    }),
    completed:[],claimed:[],
    seasonsData:{[feverEdition]:{maxRankAchieved:1,freeRewardsList:[],premiumRewardsList:[]}},
    syntheticPreservation:{integer:"__synthetic_large_integer__",decimal:"__synthetic_fraction__"}
  };
  return {vaultModel,profileModel};
}

async function ultraciteFreeLunchbox(page,vaultText){
  const {vaultModel,profileModel}=feverModels(vaultText);
  Object.assign(vaultModel.vault,{
    LunchBoxesCount:2,LunchBoxesByType:[1,3],LunchBoxDeckNames:["Normal","Normal"],
    SeasonPassLunchboxClaims:{SeasonPassLunchboxClaims:[]}
  });
  profileModel.currentLevel=2;
  profileModel.seasonsData[feverEdition].maxRankAchieved=2;
  profileModel.seasonsData[feverEdition].freeRewardsList=[{levelRequired:1,claimedList:[1]},{levelRequired:2,claimedList:[0,2]}];
  const vaultOriginal=exactJSON.stringify(vaultModel),profileOriginal=textWithExactNumbers(profileModel);
  const files={
    vault:Buffer.from(await encryptText(page,vaultOriginal)),
    profile:Buffer.from(await encryptText(page,profileOriginal)),
    flags:Buffer.from(await encryptText(page,JSON.stringify({season:{id:feverEdition,type:0}})))
  };
  await loadUltraciteRewards(page,files);
  await noRewardExport(page,"lunchbox","the paired export requires explicit acknowledgement");
  await prepareUltraciteFreeReward(page,"lunchbox");
  await audit(page,"prepared free lunchbox pair");
  await page.setViewportSize({width:320,height:844});
  await noOverflow(page,"320px free lunchbox pair preview");
  await page.setViewportSize({width:1440,height:1000});

  const matchedFiles=unzipRewardPair(await exportUltraciteFreeLunchbox(page,files));
  const expectedVault=exactJSON.parse(vaultOriginal),expectedProfile=exactJSON.parse(profileOriginal);
  expectedVault.vault.LunchBoxesCount++;
  expectedVault.vault.LunchBoxesByType.push(0);
  expectedVault.vault.LunchBoxDeckNames.push("Normal");
  expectedProfile.seasonsData[feverEdition].freeRewardsList[1].claimedList.push(3);
  await verifyRewardPair(page,matchedFiles,{vault:expectedVault,profile:expectedProfile});

  await loadUltraciteRewards(page,{...matchedFiles,flags:files.flags});
  await noRewardExport(page,"lunchbox","re-importing the matched pair blocks a duplicate grant");
  assert.equal(await page.locator("#season-lunchbox-confirm").isDisabled(),true);
  await page.getByText(/already been claimed in Vault4/).waitFor();
  await loadUltraciteRewards(page,files,"Vault3.sav");
  await noRewardExport(page,"lunchbox","the paired export only supports Vault4");
  await page.getByText("Preparation unavailable. Editing requires the matching Experimental Vault4.sav.",{exact:true}).waitFor();

  await loadUltraciteRewards(page,files);
  await prepareUltraciteFreeReward(page,"lunchbox");
  await inputCompanion(page,"flags","nvf-premium.dat",JSON.stringify({season:{id:feverEdition,type:1}}));
  await noRewardExport(page,"lunchbox","replacing flags with Premium clears the preview");
  await inputCompanionBytes(page,"flags","nvf.dat",files.flags);
  await noRewardExport(page,"lunchbox","restoring the matched flags requires a new acknowledgement");
  await prepareUltraciteFreeReward(page,"lunchbox");
  await page.locator("#vault-tab").click();
  const caps=page.getByLabel("Caps",{exact:true}).first();
  await caps.fill("1234");
  await caps.press("Tab");
  await page.waitForFunction(()=>angular.element(document.body).scope().save.vault.storage.resources.Nuka===1234);
  await openSeason(page);
  await page.getByRole("button",{name:"Pass rewards",exact:true}).click();
  await noRewardExport(page,"lunchbox","changing the working vault clears the preview");
  await page.locator("#changes-tab").click();
  await page.locator("#session-undo").click();
  await openSeason(page);
  await page.getByRole("button",{name:"Pass rewards",exact:true}).click();
  await noRewardExport(page,"lunchbox","undo does not restore a stale acknowledgement");

  const originalId="UltraciteFever";
  vaultModel.seasonId=originalId;
  profileModel.currentSeason=originalId;
  profileModel.seasonsData={[originalId]:profileModel.seasonsData[feverEdition]};
  await loadUltraciteRewards(page,{
    vault:Buffer.from(await encryptText(page,exactJSON.stringify(vaultModel))),
    profile:Buffer.from(await encryptText(page,textWithExactNumbers(profileModel))),
    flags:Buffer.from(await encryptText(page,JSON.stringify({season:{id:originalId,type:0}})))
  });
  await noRewardExport(page,"lunchbox","the original Ultracite Fever edition stays read-only");
  assert.equal(await page.locator("#season-lunchbox-confirm").count(),0);
  console.log("PASS Ultracite Fever rank-2 free lunchbox matched ZIP, exact originals and counters, duplicate prevention, stale preview invalidation and unsupported contexts");
}

async function ultraciteFreeCaps(page,vaultText){
  const {vaultModel,profileModel}=feverModels(vaultText);
  const initialCaps=1850,initialCollectedCaps=4200;
  vaultModel.vault.storage.resources.Nuka=initialCaps;
  vaultModel.StatsWindow.vaultData.collectedRes.Nuka=initialCollectedCaps;
  vaultModel.StatsWindow.vaultData.previousVResources.Nuka=initialCaps;
  Object.assign(vaultModel.vault,{
    LunchBoxesCount:1,LunchBoxesByType:[0],LunchBoxDeckNames:["Normal"],
    SeasonPassLunchboxClaims:{SeasonPassLunchboxClaims:[]}
  });
  profileModel.currentLevel=3;
  profileModel.seasonsData[feverEdition]={
    maxRankAchieved:3,
    freeRewardsList:[{levelRequired:1,claimedList:[1]},{levelRequired:2,claimedList:[2,3]},{levelRequired:3,claimedList:[0,2]}],
    premiumRewardsList:[{levelRequired:3,claimedList:[1]}]
  };
  const vaultOriginal=exactJSON.stringify(vaultModel),profileOriginal=textWithExactNumbers(profileModel);
  const files={
    vault:Buffer.from(await encryptText(page,vaultOriginal)),
    profile:Buffer.from(await encryptText(page,profileOriginal)),
    flags:Buffer.from(await encryptText(page,JSON.stringify({season:{id:feverEdition,type:0}})))
  };
  await loadUltraciteRewards(page,files);
  await noRewardExport(page,"caps","the paired Caps export requires explicit acknowledgement");
  await prepareUltraciteFreeReward(page,"caps");
  await audit(page,"prepared free Caps pair");
  await page.setViewportSize({width:320,height:844});
  await noOverflow(page,"320px free Caps pair preview");
  await page.setViewportSize({width:1440,height:1000});
  await inputCompanion(page,"flags","nvf-premium.dat",JSON.stringify({season:{id:feverEdition,type:1}}));
  await noRewardExport(page,"caps","replacing Free flags with Premium clears the Caps preview");
  await inputCompanionBytes(page,"flags","nvf.dat",files.flags);
  await noRewardExport(page,"caps","restoring the matched flags requires a fresh Caps acknowledgement");

  const matchedFiles=unzipRewardPair(await exportUltraciteFreeCaps(page,files));
  const expectedVault=exactJSON.parse(vaultOriginal),expectedProfile=exactJSON.parse(profileOriginal);
  expectedVault.vault.storage.resources.Nuka=initialCaps+700;
  expectedVault.StatsWindow.vaultData.collectedRes.Nuka=initialCollectedCaps+700;
  expectedVault.StatsWindow.vaultData.previousVResources.Nuka=initialCaps+700;
  expectedProfile.seasonsData[feverEdition].freeRewardsList[2].claimedList.push(3);
  await verifyRewardPair(page,matchedFiles,{vault:expectedVault,profile:expectedProfile});

  await loadUltraciteRewards(page,{...matchedFiles,flags:files.flags});
  await noRewardExport(page,"caps","re-importing the matched pair blocks a duplicate Caps grant");
  assert.equal(await page.locator("#season-caps-confirm").isDisabled(),true);
  for(const [track,rank,status] of [["Free","3","Claimed"],["Free","2","Claimed"],["Premium","3","Eligibility unknown"]]){
    const region=page.getByRole("region",{name:`${track} pass rewards`,exact:true});
    const row=region.getByRole("row").filter({has:page.getByRole("cell",{name:rank,exact:true})});
    assert.equal((await row.locator(".season-meta").innerText()).trim(),status);
  }
  console.log("PASS Ultracite Fever rank-3 Free Caps changes only the wallet, two Caps statistics and the Free Vault 4 claim, preserves originals and other rewards, invalidates stale previews and blocks duplicates");
}

async function ultraciteWriter(page,vaultText){
  const {vaultModel,profileModel}=feverModels(vaultText);
  const matchingVault=exactJSON.stringify(vaultModel);
  const profileText=textWithExactNumbers(profileModel);
  const flagsText=textWithExactNumbers({season:{id:feverEdition,type:0},big:"__synthetic_large_integer__"});
  const vault=Buffer.from(await encryptText(page,matchingVault));
  const profile=Buffer.from(await encryptText(page,profileText));
  const flags=Buffer.from(await encryptText(page,flagsText));
  const files={vault,profile,flags};
  await loadFeverWriter(page,files);
  assert.equal((await page.locator("#season-operation").inputValue()).split(":").at(-1),feverBuild.id,"Build rooms is selected by default");
  const build=await exportFeverTargets(page,profile,feverBuild);
  assert.equal(build.oneAway.equals(build.completion),false);
  await unchangedFeverOriginals(page,files);
  await selectOperation(page,feverUpgrade);
  await blocked(page,"switching to Upgrade rooms clears the Build rooms preview",feverUpgrade);
  await prepare(page,4,feverUpgrade);
  await selectOperation(page,feverBuild);
  await blocked(page,"switching to Build rooms clears the Upgrade rooms preview",feverBuild);
  await selectOperation(page,feverUpgrade);
  await blocked(page,"switching back requires a fresh Upgrade rooms acknowledgement",feverUpgrade);
  const upgrade=await exportFeverTargets(page,profile,feverUpgrade);
  assert.equal(upgrade.oneAway.equals(upgrade.completion),false);
  await unchangedFeverOriginals(page,files);
  await selectOperation(page,feverLevelUp);
  await blocked(page,"switching to Level up dwellers clears the Upgrade rooms preview",feverLevelUp);
  await prepare(page,99,feverLevelUp);
  await selectOperation(page,feverUpgrade);
  await blocked(page,"switching to Upgrade rooms clears the Level up dwellers preview",feverUpgrade);
  await selectOperation(page,feverLevelUp);
  await blocked(page,"switching back requires a fresh Level up dwellers acknowledgement",feverLevelUp);
  const levelUp=await exportFeverTargets(page,profile,feverLevelUp);
  assert.equal(levelUp.oneAway.equals(levelUp.completion),false);
  await unchangedFeverOriginals(page,files);
  await selectOperation(page,feverScrap);
  await blocked(page,"switching to Scrap weapons or outfits clears the Level up dwellers preview",feverScrap);
  await prepare(page,24,feverScrap);
  await selectOperation(page,feverLevelUp);
  await blocked(page,"switching to Level up dwellers clears the Scrap weapons or outfits preview",feverLevelUp);
  await selectOperation(page,feverScrap);
  await blocked(page,"switching back requires a fresh Scrap weapons or outfits acknowledgement",feverScrap);
  const scrap=await exportFeverTargets(page,profile,feverScrap);
  assert.equal(scrap.oneAway.equals(scrap.completion),false);
  await unchangedFeverOriginals(page,files);
  assert.equal(canonical(await decryptedText(page,await downloadVault(page,"Vault4.sav"))),matchingVault);

  await page.setViewportSize({width:320,height:844});
  await noOverflow(page,"320px Fever writer");
  await page.setViewportSize({width:1440,height:1000});
  await exportButton(page).waitFor();
  await page.locator("#season-flags-file").setInputFiles({name:"profile-in-flags.dat",mimeType:"application/octet-stream",buffer:profile});
  await page.waitForFunction(()=>document.getElementById("season-status").textContent.includes("[BLOCKED]")&&
    document.getElementById("season-status").textContent.includes("profile-in-flags.dat"));
  await blocked(page,"wrong companion role invalidates the scrap preview",feverScrap);
  assert.equal(await page.locator("#season-context-confirm").isEnabled(),true,"rejected flags leave the accepted flags available for fresh confirmation");
  await unchangedFeverOriginals(page,files);
  await prepare(page,24,feverScrap);
  await inputCompanion(page,"flags","nvf-premium.dat",JSON.stringify({season:{id:feverEdition,type:1}}));
  await blocked(page,"premium flags invalidate the scrap preview",feverScrap);
  assert.equal(await page.locator("#season-context-confirm").isDisabled(),true);
  await inputCompanionBytes(page,"flags","nvf.dat",flags);
  await blocked(page,"restoring Free flags requires fresh acknowledgement",feverScrap);

  await prepare(page,24,feverScrap);
  await inputVaultBytes(page,"Vault3.sav",vault);
  await openSeason(page);
  await blocked(page,"another vault slot invalidates the scrap preview",feverScrap);
  assert.equal(await page.locator("#season-context-confirm").isDisabled(),true);
  await inputVaultBytes(page,"Vault4.sav",vault);
  await openSeason(page);
  await blocked(page,"restoring Vault4 requires fresh acknowledgement",feverScrap);

  await prepare(page,25,feverScrap);
  await inputCompanion(page,"profile","spd-unqualified-start.dat",changedProfile(profileText,1,feverScrap));
  await blocked(page,"unqualified counter invalidates the scrap preview",feverScrap);
  assert.equal(await page.locator("#season-context-confirm").isDisabled(),true,"only the qualified zero baseline permits a scrap edit");
  await selectOperation(page,feverLevelUp);
  await blocked(page,"switching challenges requires fresh acknowledgement",feverLevelUp);
  assert.equal(await page.locator("#season-context-confirm").isEnabled(),true,"an unqualified scrap counter does not block Level up dwellers");

  await inputCompanionBytes(page,"profile","spd.dat",profile);
  await selectOperation(page,feverScrap);
  await prepare(page,25,feverScrap);
  await selectOperation(page,feverSellJunk);
  await blocked(page,"switching to Sell Junk invalidates the Scrap weapons or outfits preview",feverSellJunk);
  assert.equal((await page.locator("#season-operation").inputValue()).split(":").at(-1),feverSellJunk.id,
    "the shared Sell Junk label resolves to the Fever objective");
  await prepare(page,49,feverSellJunk);
  await selectOperation(page,feverScrap);
  await blocked(page,"switching from Sell Junk invalidates its preview",feverScrap);
  await selectOperation(page,feverSellJunk);
  await blocked(page,"switching back requires fresh Sell Junk acknowledgement",feverSellJunk);
  const sellJunk=await exportFeverTargets(page,profile,feverSellJunk);
  assert.equal(sellJunk.oneAway.equals(sellJunk.completion),false);
  await unchangedFeverOriginals(page,files);

  await inputCompanion(page,"flags","nvf-enclave.dat",JSON.stringify({season:{id:season,type:0}}));
  await blocked(page,"Enclave flags invalidate the Fever Sell Junk preview",feverSellJunk);
  assert.equal(await page.locator("#season-context-confirm").isDisabled(),true,"Free flags still need the matching season");
  await inputCompanionBytes(page,"flags","nvf.dat",flags);
  await blocked(page,"matching flags require fresh Sell Junk acknowledgement",feverSellJunk);
  await prepare(page,50,feverSellJunk);
  await inputCompanion(page,"profile","spd-unqualified-sell-start.dat",changedProfile(profileText,1,feverSellJunk));
  await blocked(page,"a nonzero Sell Junk counter invalidates the preview",feverSellJunk);
  assert.equal(await page.locator("#season-context-confirm").isDisabled(),true);
  await selectOperation(page,feverScrap);
  await blocked(page,"switching challenges requires fresh acknowledgement",feverScrap);
  assert.equal(await page.locator("#season-context-confirm").isEnabled(),true,"an unqualified Sell Junk counter does not block Scrap weapons or outfits");

  const originalId="UltraciteFever";
  vaultModel.seasonId=originalId;
  profileModel.currentSeason=originalId;
  profileModel.seasonsData={[originalId]:profileModel.seasonsData[feverEdition]};
  await inputVault(page,"Vault4.sav",exactJSON.stringify(vaultModel));
  await openSeason(page);
  await inputCompanion(page,"flags","nvf-original.dat",JSON.stringify({season:{id:originalId,type:0}}));
  await inputCompanion(page,"profile","spd-original.dat",textWithExactNumbers(profileModel));
  await page.locator("#season-read-only").waitFor();
  assert.equal(await page.locator(".season-edit").count(),0,"even a complete matching original Fever save stays read-only");
  await noExport(page,"original Fever has no export");
  console.log("PASS Ultracite Fever exact Build rooms 29/30, Upgrade rooms 4/5, Level up dwellers 99/100, Scrap weapons or outfits 24/25 and Sell Junk 49/50 exports, immutable originals, context guards and stale preview invalidation");
}

async function ultraciteReader(page, vaultText, profileText, flagsText) {
  const edition = feverEdition;
  const catalog = feverCatalogs[edition];
  const [progress, pending, claimed] = catalog.challenges.filter(row => row.counter && !row.resource &&
    !["RequirementCollectCaps", "RequirementRaiseSpecialLevel"].includes(row.className));
  const free = catalog.rewards.free[0];
  const premium = catalog.rewards.premium[0];
  const profile = {
    schemaVersion:2, currentSeason:edition, currentLevel:5, currentTokens:3,
    allSeasonChallenges:[progress, pending, claimed].map(row => ({
      objectiveID:row.id, completed:false, incrementLevel:0,
      requirements:[{requirementID:row.requirementId, satisfied:false, [row.counter]:1}]
    })),
    completed:[pending.id, claimed.id], claimed:[claimed.id],
    seasonsData:{[edition]:{
      freeRewardsList:[{levelRequired:free.levelRequired, claimedList:[0, 3]}],
      premiumRewardsList:[{levelRequired:premium.levelRequired, claimedList:[1]}]
    }}
  };
  const flags = {season:{id:edition, type:0}};
  const vault = exactJSON.parse(vaultText);
  vault.seasonId = edition;
  const ultraciteVault = exactJSON.stringify(vault);
  const challenge = row => page.locator(`[data-season-challenge="${row.id}"]`);

  await inputVault(page,"Vault4.sav",vaultText);
  await openSeason(page);
  await inputCompanion(page,"profile","spd-control.dat",profileText);
  await inputCompanion(page,"flags","nvf-control.dat",flagsText);
  await prepare(page,49);
  const flagsOriginal = await inputCompanion(page,"flags","nvf.dat",JSON.stringify(flags));
  assert.match(await page.locator("#season-flags-context").innerText(), /UltraciteFever_27_03.*Type 0/);
  await blocked(page,"cross-season flags invalidate an Enclave preview");
  await page.getByRole("button",{name:"Clear seasonal progress",exact:true}).click();
  assert.match(await challenge(progress).locator(".season-badge").innerText(), /Catalog/);
  assert.equal(await page.locator(".season-summary").count(),0,"flags alone cannot report saved rank or claims");

  const profileOriginal = await inputCompanion(page,"profile","spd.dat",JSON.stringify(profile));
  await blocked(page,"incomplete rerun profile and mismatched vault",feverBuild);
  assert.equal(await page.locator("#season-context-confirm").isDisabled(),true,"incomplete or mismatched context blocks the rerun writer");
  assert.match(await page.locator("#season-profile-context").innerText(),/UltraciteFever_27_03/);
  assert.equal(await page.locator("[data-season-challenge]").count(),32);
  assert.equal((await challenge(progress).locator(".season-progress").innerText()).trim(),`1 / ${progress.target}`);
  assert.equal((await challenge(pending).locator(".season-badge").innerText()).trim(),"Ready to claim");
  assert.equal((await challenge(claimed).locator(".season-badge").innerText()).trim(),"Claimed");
  assert.match(await page.locator(".season-summary").innerText(), /Season rank\s+5\s+Remaining tokens\s+3/);

  await page.getByRole("button",{name:"Pass rewards",exact:true}).click();
  const freeRows = page.getByRole("region",{name:"Free pass rewards",exact:true}).locator("tbody tr");
  const premiumRows = page.getByRole("region",{name:"Premium pass rewards",exact:true}).locator("tbody tr");
  assert.equal(await freeRows.count(),12);
  assert.equal(await premiumRows.count(),25);
  assert.match(await premiumRows.last().locator("td").first().innerText(),/25.*Prestige/);
  assert.match(await freeRows.first().innerText(),/Vault1, Vault4/);
  assert.equal((await freeRows.first().locator(".season-meta").innerText()).trim(),"Vault slot unknown");
  await inputVault(page,"Vault4.sav",ultraciteVault);
  await openSeason(page);
  assert.equal((await freeRows.first().locator(".season-meta").innerText()).trim(),"Claimed");
  assert.match(await premiumRows.first().innerText(),/Vault2/);
  assert.equal((await premiumRows.first().locator(".season-meta").innerText()).trim(),"Eligibility unknown");
  await unchangedOriginals(page,profileOriginal,flagsOriginal);
  assert.equal(canonical(await decryptedText(page,await downloadVault(page,"Vault4.sav"))),ultraciteVault);

  const originalId = "UltraciteFever";
  await inputCompanion(page,"flags","nvf-legacy.dat",JSON.stringify({season:{id:originalId, type:2}}));
  assert.match(await page.locator("#season-flags-context").innerText(),/Type 2 \(Premium Plus\)/);
  assert.match(await page.locator(".season-issues").innerText(),/different season|does not match/i);
  assert.equal((await freeRows.first().locator(".season-meta").innerText()).trim(),"Claimed","mismatched flags cannot replace saved progress");
  await page.getByRole("button",{name:"Clear season flags",exact:true}).click();
  await page.getByRole("button",{name:"Challenges",exact:true}).click();
  assert.equal((await challenge(progress).locator(".season-progress").innerText()).trim(),`1 / ${progress.target}`);
  await page.setViewportSize({width:320,height:844});
  await noOverflow(page,"320px Ultracite challenges");
  await page.getByRole("button",{name:"Pass rewards",exact:true}).click();
  await noOverflow(page,"320px Ultracite pass rewards");
  await page.setViewportSize({width:1440,height:1000});

  profile.currentSeason = originalId;
  profile.seasonsData[originalId] = {
    freeRewardsList:[{levelRequired:free.levelRequired, claimedList:[2]}], premiumRewardsList:[]
  };
  await inputCompanion(page,"profile","spd-legacy.dat",JSON.stringify(profile));
  await page.locator("#season-read-only").waitFor();
  assert.equal(await page.locator(".season-edit").count(),0,"original Ultracite Fever stays read-only");
  assert.match(await freeRows.first().innerText(),/Vault3/);
  assert.doesNotMatch(await freeRows.first().innerText(),/Vault1|Vault4/);
  assert.equal((await freeRows.first().locator(".season-meta").innerText()).trim(),"Vault slot unknown");
  vault.seasonId = originalId;
  await inputVault(page,"Vault3.sav",exactJSON.stringify(vault));
  await openSeason(page);
  assert.equal((await freeRows.first().locator(".season-meta").innerText()).trim(),"Claimed");
  console.log("PASS Ultracite Fever encrypted reader, status precedence, slot claims, companion mismatch and exact originals");
}
async function unsupportedExpandedStarts(page,profileText){
  for(const operation of editCases.slice(1)){
    const unsupported=exactJSON.parse(profileText);
    unsupported.allSeasonChallenges.find(row=>row.objectiveID===operation.id).requirements[0][operation.counter]=operation.start+1;
    await inputCompanion(page,"profile","spd-unsupported-start.dat",exactJSON.stringify(unsupported));
    await selectOperation(page,operation);
    await blocked(page,operation.title+": unqualified starting value",operation);
    assert.equal(await page.locator("#season-context-confirm").isDisabled(),true,operation.title+": an unqualified start must block acknowledgement");
    await page.locator(".season-edit").getByText("The qualified edit requires a saved "+operation.title+" counter of exactly "+operation.start+".").waitFor();
  }
  await inputCompanion(page,"profile","spd-supported-again.dat",profileText);
  await selectOperation(page,editCases[0]);
  await blocked(page,"restoring the supported profile still requires fresh acknowledgement");
}
async function guardedStates(page,fixture,vaultText,profileText,flagsText){
  for(const [name,mutate,status] of [
    ["pending",profile=>{profile.completed=[id];},"Ready to claim"],
    // A claimed ID wins even if the pending list also contains it. Default
    // component flags/counter after load must not be mistaken for lost progress.
    ["claimed",profile=>{profile.completed=[id];profile.claimed=[id];},"Claimed"],
    ["duplicate",profile=>{profile.allSeasonChallenges.push(JSON.parse(JSON.stringify(profile.allSeasonChallenges.find(row=>row.objectiveID===id))));},null],
    ["incomplete",profile=>{profile.allSeasonChallenges=profile.allSeasonChallenges.filter(row=>row.objectiveID!=="Enclave_StopIncidents");},null],
    ["schema",profile=>{profile.schemaVersion=3;},null],
    ["other-season",profile=>{profile.currentSeason="SyntheticUnsupportedSeason";},null]
  ]){
    const profile=JSON.parse(JSON.stringify(fixture.profile));mutate(profile);
    await inputCompanion(page,"profile","spd-"+name+".dat",textWithExactNumbers(profile));
    await blocked(page,name);
    if(status){
      const row=page.locator('[data-season-challenge="'+id+'"]');
      assert.equal((await row.locator(".season-badge").textContent()).trim(),status);
      assert.doesNotMatch((await row.locator(".season-progress").textContent()).trim(),/^0\s*\/\s*50$/,"List status must take priority over default component progress");
    }
  }
  await inputCompanion(page,"profile","spd-supported-again.dat",profileText);
  await prepare(page,50);
  const unsupported=JSON.parse(JSON.stringify(fixture.vault));unsupported.appVersion="2.8.0";
  await inputVault(page,"UnsupportedVault4.sav",textWithExactNumbers(unsupported));
  await openSeason(page);
  await blocked(page,"different unsupported vault clears prepared export");
  await inputVault(page,"Vault4-restored.sav",vaultText);
  await openSeason(page);
  await inputCompanion(page,"flags","nvf-restored.dat",flagsText);
  await prepare(page,49);
  // A vault accidentally selected for the companion input is rejected locally
  // and clears the old prepared output, without replacing the loaded vault.
  await page.locator("#season-profile-file").setInputFiles({name:"wrong-kind.dat",mimeType:"application/octet-stream",buffer:Buffer.from(await encryptText(page,vaultText))});
  await page.waitForFunction(()=>document.getElementById("season-status").textContent.includes("[BLOCKED]")&&document.getElementById("season-status").textContent.includes("wrong-kind.dat"));
  await blocked(page,"wrong companion file kind");
  assert.equal(await page.locator("#presetSaveName").inputValue(),"Vault4-restored.sav");
  // The reverse mix-up must also leave the vault intact, including its export
  // filename. A .sav extension does not turn a companion object into a vault.
  const rejected=page.waitForEvent("dialog");
  await page.locator("#sav_file").setInputFiles({name:"CompanionWrongInput.sav",mimeType:"application/octet-stream",buffer:Buffer.from(await encryptText(page,profileText))});
  const rejectionMessage=(await rejected).message();
  assert.match(rejectionMessage,/not a vault save.*Seasonal tab/i);
  assert.equal(await page.locator("#presetSaveName").inputValue(),"Vault4-restored.sav");
  const vaultExport=await downloadVault(page,"Vault4-restored.sav");
  assert.equal(canonical(await decryptedText(page,vaultExport)),canonical(vaultText),"Rejected companion import must not replace or mutate the loaded vault");
  return rejectionMessage;
}
async function main(){
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true});
    fs.mkdirSync(artifacts,{recursive:true});
    for(const width of [1440,390,320]){
      const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},acceptDownloads:true,serviceWorkers:"block"});
      const rejected=await installLocalOnlyNetwork(context,origin);
      const page=await context.newPage(),errors=[],dialogs=[];
      page.on("pageerror",error=>errors.push(error.message));
      page.on("dialog",async dialog=>{dialogs.push(dialog.message());await dialog.dismiss();});
      await page.goto(origin);
      await page.getByRole("heading",{name:"Welcome, Overseer.",exact:true}).waitFor();
      const fixture=fixtures(),vaultText=textWithExactNumbers(fixture.vault),profileText=textWithExactNumbers(fixture.profile),flagsText=textWithExactNumbers(fixture.flags);
      await inputVault(page,"Vault4.sav",vaultText);
      await openSeason(page);
      assert.equal(await page.locator("#season-status").getAttribute("role"),"status");
      for(const selector of ["#season-profile-file","#season-flags-file"])assert.equal(await page.locator(selector).getAttribute("multiple"),null,"Companion pickers must support native single-file import");
      const profileOriginal=await inputCompanion(page,"profile","spd.dat",profileText);
      await blocked(page,"missing flags");
      const flagsOriginal=await inputCompanion(page,"flags","nvf.dat",flagsText);
      await blocked(page,"unacknowledged context");
      assert.equal(await page.locator("#season-context-confirm").isDisabled(),false,"Supported synthetic context should permit explicit acknowledgement");
      await reviewPanels(page,width);
      if(width===1440)await reviewRewardSlots(page,vaultText);
      await prepare(page,49);
      await verifyCompanionDownload(page,profileText,49);
      await noOverflow(page,width+"px prepared companion");
      if(width===1440)await audit(page,"prepared companion");
      await page.screenshot({path:path.join(artifacts,width+"-seasonal.png"),fullPage:true});
      await page.getByRole("button",{name:"Discard change",exact:true}).click();
      await blocked(page,"discarded preview");
      await prepare(page,50);
      await verifyCompanionDownload(page,profileText,50);
      await expandedChallenges(page,width,profileText);
      await unchangedOriginals(page,profileOriginal,flagsOriginal);
      const vaultExport=await downloadVault(page,"Vault4.sav");
      assert.equal(canonical(await decryptedText(page,vaultExport)),canonical(vaultText),"Seasonal read/prepare/export must leave the loaded vault unchanged");
      await inputCompanion(page,"flags","nvf-reloaded.dat",flagsText);
      await blocked(page,"replacement companion clears preview and acknowledgement");
      if(width===1440)await unsupportedExpandedStarts(page,profileText);
      const expectedDialogs=width===1440?[await guardedStates(page,fixture,vaultText,profileText,flagsText)]:[];
      if(width===1440){
        await ultraciteReader(page,vaultText,profileText,flagsText);
        await ultraciteWriter(page,vaultText);
        await ultraciteFreeLunchbox(page,vaultText);
        await ultraciteFreeCaps(page,vaultText);
      }
      assert.deepEqual(errors,[],width+"px browser errors");
      assert.deepEqual(dialogs,expectedDialogs,width+"px unexpected blocking dialogs");
      assert.deepEqual(rejected,[],"The editor attempted a remote or non-static request while processing synthetic saves");
      console.log("PASS "+width+"px seasonal encrypted imports, ten guarded exports across five challenges, selection invalidation, exact original and numeric preservation, local-only processing and responsive views");
      await context.close();
    }
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
module.exports={exportUltraciteBuildRooms,exportUltraciteUpgradeRooms,exportUltraciteLevelUpDwellers,exportUltraciteScrapItems,exportUltraciteSellJunk,exportUltraciteFreeLunchbox,exportUltraciteFreeCaps};
if(require.main===module)main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
