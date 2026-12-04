// Seasonal UI regression coverage using synthetic encrypted files only.
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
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
    seasonsData:{[season]:{freeRewardsList:[{levelRequired:1,claimedList:[0,3]}],premiumRewardsList:[{levelRequired:1,claimedList:[1]}],maxRankAchieved:2}},
    syntheticPreservation:{integer:"__synthetic_large_integer__",fraction:"__synthetic_fraction__",text:"Synthetic companion: Café 测试 😀",array:["__synthetic_large_integer__",3]}
  };
  const flags={season:{id:season,type:0},syntheticPreservation:{integer:"__synthetic_large_integer__",text:"Synthetic flags only"}};
  return {vault,profile,flags};
}
function canonical(text){return exactJSON.stringify(exactJSON.parse(text));}
function changedProfile(text,target){
  const profile=exactJSON.parse(text);
  profile.allSeasonChallenges.find(row=>row.objectiveID===id).requirements[0].currentItems=target;
  return exactJSON.stringify(profile);
}
async function encryptText(page,text){
  return page.evaluate(raw=>seasonFiles.encode(saveJSON.parse(raw)),text);
}
async function decryptedText(page,encrypted){
  // Decrypt independently of the companion decoder, then compare exact tokens.
  return page.evaluate(raw=>sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(new sjcl.cipher.aes(key),sjcl.codec.base64.toBits(raw),iv)),encrypted);
}
async function inputCompanion(page,kind,name,text){
  const encrypted=await encryptText(page,text);
  await page.locator(kind==="profile"?"#season-profile-file":"#season-flags-file").setInputFiles({name,mimeType:"application/octet-stream",buffer:Buffer.from(encrypted)});
  await page.waitForFunction(filename=>document.getElementById("season-status").textContent.trim()==="[OK] "+filename+" loaded locally.",name);
}
async function inputVault(page,name,text){
  await page.locator("#sav_file").setInputFiles({name,mimeType:"application/octet-stream",buffer:Buffer.from(await encryptText(page,text))});
  await page.waitForFunction(filename=>document.getElementById("presetSaveName").value===filename,name);
}
async function openSeason(page){
  await page.getByRole("button",{name:"Seasonal",exact:true}).click();
  await page.getByRole("heading",{name:"Seasonal command center",exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Seasonal",exact:true}).getAttribute("aria-current"),"page");
}
function action(page,target){
  return page.getByRole("button",{name:target===49?"Leave one junk sale remaining":"Set progress to the completion target",exact:true});
}
function exportButton(page){return page.getByRole("button",{name:"Download spd-edited.dat",exact:true});}
async function noExport(page,label){assert.equal(await exportButton(page).count(),0,label);}
async function blocked(page,label){
  await noExport(page,label+": no stale download");
  for(const target of [49,50]){
    const button=action(page,target);
    if(await button.count())assert.equal(await button.isDisabled(),true,label+": adjustment must be disabled");
  }
  const acknowledgement=page.locator("#season-context-confirm");
  if(await acknowledgement.count())assert.equal(await acknowledgement.isChecked(),false,label+": acknowledgement must be cleared");
}
async function prepare(page,target){
  await page.locator("#season-context-confirm").check();
  await action(page,target).click();
  await page.waitForFunction(value=>document.getElementById("season-status").textContent.includes("[PREPARED] Sell Junk progress: 0 to "+value+"."),target);
  await exportButton(page).waitFor();
}
async function downloadText(page,button,filename){
  const pending=page.waitForEvent("download");
  await button.click();
  const download=await pending;
  assert.equal(download.suggestedFilename(),filename);
  assert.equal(await download.failure(),null);
  return fs.readFileSync(await download.path(),"utf8");
}
async function downloadVault(page,filename){
  const section=await page.evaluate(()=>angular.element(document.body).scope().section);
  const text=await downloadText(page,page.getByRole("button",{name:"Save vault",exact:true}),filename);
  assert.equal(await page.evaluate(()=>angular.element(document.body).scope().section),section,"Saving a vault must keep the current tab open");
  return text;
}
async function verifyCompanionDownload(page,profileText,target){
  const encrypted=await downloadText(page,exportButton(page),"spd-edited.dat");
  assert.match(encrypted,/^[A-Za-z0-9+/]+={0,2}$/, "Companion export must be encrypted base64 text");
  const raw=await decryptedText(page,encrypted);
  assert.equal(canonical(raw),changedProfile(profileText,target),"Only Sell Junk currentItems may change in the companion export");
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
      await inputCompanion(page,"profile","spd.dat",profileText);
      await blocked(page,"missing flags");
      await inputCompanion(page,"flags","nvf.dat",flagsText);
      await blocked(page,"unacknowledged context");
      assert.equal(await page.locator("#season-context-confirm").isDisabled(),false,"Supported synthetic context should permit explicit acknowledgement");
      await reviewPanels(page,width);
      await prepare(page,49);
      await verifyCompanionDownload(page,profileText,49);
      await noOverflow(page,width+"px prepared companion");
      if(width===1440)await audit(page,"prepared companion");
      await page.screenshot({path:path.join(artifacts,width+"-seasonal.png"),fullPage:true});
      await page.getByRole("button",{name:"Discard change",exact:true}).click();
      await blocked(page,"discarded preview");
      await prepare(page,50);
      await verifyCompanionDownload(page,profileText,50);
      const vaultExport=await downloadVault(page,"Vault4.sav");
      assert.equal(canonical(await decryptedText(page,vaultExport)),canonical(vaultText),"Seasonal read/prepare/export must leave the loaded vault unchanged");
      await inputCompanion(page,"flags","nvf-reloaded.dat",flagsText);
      await blocked(page,"replacement companion clears preview and acknowledgement");
      const expectedDialogs=width===1440?[await guardedStates(page,fixture,vaultText,profileText,flagsText)]:[];
      assert.deepEqual(errors,[],width+"px browser errors");
      assert.deepEqual(dialogs,expectedDialogs,width+"px unexpected blocking dialogs");
      assert.deepEqual(rejected,[],"The editor attempted a remote or non-static request while processing synthetic saves");
      console.log("PASS "+width+"px seasonal encrypted imports, guarded 49/50 exports, exact numeric preservation, local-only processing and responsive views");
      await context.close();
    }
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
