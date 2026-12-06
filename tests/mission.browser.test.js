// End-to-end Mission tools using only a synthetic encrypted vault.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require("playwright"),root=path.resolve(__dirname,"..");
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".md":"text/plain",".woff":"font/woff",".woff2":"font/woff2",".png":"image/png"};
const server=http.createServer((req,res)=>{
  const p=path.resolve(root,"."+decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname==="/" ? "/index.html":new URL(req.url,"http://127.0.0.1").pathname));
  if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(p,(err,buf)=>err?res.writeHead(404).end():res.writeHead(200,{"Content-Type":mime[path.extname(p)]||"application/octet-stream"}).end(buf));
});
async function main(){
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const browser=await chromium.launch({headless:true});
  try{
    for(const width of [1440,390,320]){
      const page=await browser.newPage({viewport:{width,height:844},acceptDownloads:true});
      const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
      await page.goto("http://127.0.0.1:"+server.address().port);
      const fixture=JSON.parse(fs.readFileSync(path.join(root,"presets/PlannerStarter.json"),"utf8"));
      fixture.appVersion="2.7.0";
      fixture.objectiveMgr.slotArray=[
        {incLevel:1,lottery:[false,true,false,true,true],objective:{objectiveID:"LevelUp1",incrementLevel:1,completed:false,
          requirements:[{requirementID:"r1",satisfied:false,currentDwellers:1}]}},
        {incLevel:0,lottery:[false,true,true,true,true],objective:{objectiveID:"Water1",incrementLevel:0,completed:false,
          requirements:[{requirementID:"r4",satisfied:false,gainedRes:{Water:0}}]}},
        {incLevel:1,lottery:[false,true,true,true,true],objective:{objectiveID:"Power1",incrementLevel:1,completed:false,
          requirements:[{requirementID:"r2",satisfied:false,gainedRes:{Energy:38.5,Nuka:0,Food:0}}]}}
      ];
      const first="SecretAgentQuestline_01_Quest_01",second="SecretAgentQuestline_01_Quest_02";
      fixture.completedQuestDataManager={completedQuests:[first,second],foundClues:[]};
      const now=Date.now();fixture.timeMgr.timeGameBegin=Number(621355968000000000n+BigInt(now-86400000)*10000n);fixture.timeMgr.timeSaveDate=Number(621355968000000000n+BigInt(now+86400000)*10000n);
      const encoded=await page.evaluate(s=>sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(new sjcl.cipher.aes(key),sjcl.codec.utf8String.toBits(JSON.stringify(s)),iv)),fixture);
      await page.locator("#sav_file").setInputFiles({name:"Mission.sav",mimeType:"text/plain",buffer:Buffer.from(encoded)});
      await page.getByRole("button",{name:"Missions",exact:true}).click();
      await page.getByRole("heading",{name:"Objectives and quest records"}).waitFor();
      const openProgress=()=>page.getByRole("button",{name:"Edit progress for objective 3",exact:true}).click();
      const progressInput=page.locator("#mission-progress");
      const reviewProgress=page.getByRole("button",{name:"Preview objective progress",exact:true});
      const applyProgress=page.getByRole("button",{name:"Apply objective progress",exact:true});
      await page.getByText("In progress · 38 / 210",{exact:true}).waitFor();
      await openProgress();
      await progressInput.fill("180");
      await reviewProgress.click();
      await page.getByText("38 → 180 of 210",{exact:true}).waitFor();
      await progressInput.fill("211");
      assert.equal(await reviewProgress.isDisabled(),true);
      assert.equal(await applyProgress.count(),0,"changing progress discards the preview");
      await progressInput.fill("180");
      await reviewProgress.click();
      await applyProgress.click();
      await page.getByText("In progress · 180 / 210",{exact:true}).waitFor();
      await page.locator("#session-undo").click();
      await page.getByText("In progress · 38 / 210",{exact:true}).waitFor();
      await page.locator("#session-redo").click();
      await page.getByText("In progress · 180 / 210",{exact:true}).waitFor();
      async function exported(){
        const promised=page.waitForEvent("download");
        await page.getByRole("button",{name:"Save vault",exact:true}).click();
        const file=await promised,raw=fs.readFileSync(await file.path(),"utf8");
        const exact=await page.evaluate(data=>sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(
          new sjcl.cipher.aes(key),sjcl.codec.base64.toBits(data),iv)),raw);
        return {raw,exact};
      }
      const beforeReplacement=await exported();
      const replace=page.getByRole("button",{name:"Replace objective 1",exact:true});
      const selector=page.getByRole("combobox",{name:"Replacement objective",exact:true});
      const reviewReplacement=page.getByRole("button",{name:"Preview objective replacement",exact:true});
      const applyReplacement=page.getByRole("button",{name:"Apply objective replacement",exact:true});
      const currentObjective=id=>page.getByRole("cell",{name:id,exact:true});
      await replace.click();
      assert.equal(await selector.getByRole("option",{name:/ · (Water1|Power1|Food2|LevelUp1|CollectJunk1)$/}).count(),0);
      await selector.selectOption({label:"Collect food · Food1"});
      await reviewReplacement.click();
      await page.getByText("Collect food · Tier 1 · Goal 210",{exact:true}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),
        "objective replacement preview fits "+width+"px");
      await selector.selectOption({label:"Collect caps · CollectCaps1"});
      assert.equal(await applyReplacement.count(),0,"selection invalidates the preview");
      await selector.selectOption({label:"Collect food · Food1"});
      await reviewReplacement.click();
      await applyReplacement.click();
      await currentObjective("Food1").waitFor();
      await page.getByText("[OK] Objective replaced. Undo restores the previous objective and its progress.",{exact:true}).waitFor();
      await page.locator("#session-undo").click();
      await currentObjective("LevelUp1").waitFor();
      await page.getByText("In progress · 1 / 4",{exact:true}).waitFor();
      assert.equal((await exported()).exact,beforeReplacement.exact,"Undo restores the exact prior encrypted export contents");
      await page.locator("#session-redo").click();
      await currentObjective("Food1").waitFor();
      const replacementExport=await exported();
      const expectedReplacement={objectiveID:"Food1",requirements:[],completed:false,incrementLevel:1};
      assert.deepEqual(JSON.parse(replacementExport.exact).objectiveMgr.slotArray[0].objective,expectedReplacement);
      const priorObjective=JSON.parse(beforeReplacement.exact).objectiveMgr.slotArray[0].objective;
      assert.equal(replacementExport.exact,beforeReplacement.exact.replace(JSON.stringify(priorObjective),JSON.stringify(expectedReplacement)),
        "the encrypted export changes exactly the selected objective record");
      await page.locator("#sav_file").setInputFiles({name:"ReplacedMission.sav",mimeType:"text/plain",buffer:Buffer.from(replacementExport.raw)});
      await page.getByRole("button",{name:"Missions",exact:true}).click();
      await currentObjective("Food1").waitFor();
      assert.equal((await exported()).exact,replacementExport.exact,"reimport retains the exact replacement");
      await page.getByRole("button",{name:"Complete objective 1",exact:true}).click();
      assert.equal(await replace.count(),0,"completed objectives are unavailable for replacement");
      await page.getByText("Complete",{exact:true}).filter({visible:true}).first().waitFor();
      await page.getByRole("button",{name:"Reset objective 1",exact:true}).click();
      await page.getByText("[OK] Objective progress reset.",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Complete objective 2",exact:true}).click();
      await page.getByRole("button",{name:"Replay Live Dead Drop ("+first+")",exact:true}).click();
      await page.getByText(/Complete later quests depend on this step/).waitFor();
      await page.getByRole("button",{name:"Replay The Infiltration Game ("+second+")",exact:true}).click();
      await page.getByText("[OK] Quest completion record removed.",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Correct future last-save timestamp"}).click();
      await page.getByText("[OK] Future last-save timestamp corrected.",{exact:true}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"horizontal overflow at "+width);
      if(width===1440){
        await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
        const violations=await page.evaluate(async()=>(await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}})).violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)})));
        assert.deepEqual(violations,[]);
      }
      const result=JSON.parse((await exported()).exact);
      assert.deepEqual(result.completedQuestDataManager.completedQuests,[first]);
      assert.equal(result.objectiveMgr.slotArray[0].objective.completed,false);assert.deepEqual(result.objectiveMgr.slotArray[0].objective.requirements,[]);
      assert.equal(result.objectiveMgr.slotArray[1].objective.completed,true);
      const expected={...fixture.objectiveMgr.slotArray[2],objective:{...fixture.objectiveMgr.slotArray[2].objective,
        requirements:[{requirementID:"r2",satisfied:false,gainedRes:{Energy:180,Nuka:0,Food:0}}]}};
      assert.deepEqual(result.objectiveMgr.slotArray[2],expected,"encrypted export has exact progress without reward or escalation edits");
      assert.equal(result.timeMgr.timeGameBegin,fixture.timeMgr.timeGameBegin);assert.equal(result.timeMgr.time,fixture.timeMgr.time);assert.deepEqual(result.taskMgr,fixture.taskMgr);
      assert.deepEqual(errors,[]);console.log("PASS "+width+"px missions + encrypted export");
      await page.close();
    }
  }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1;});
