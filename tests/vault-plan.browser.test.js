"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const { chromium }=require("playwright");
const core=require("../js/vault-plan.js");
const root=path.resolve(__dirname,"..");
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".webp":"image/webp",".woff2":"font/woff2",".woff":"font/woff",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  const file=path.resolve(root,"."+(pathname==="/"?"/index.html":pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.readFile(file,(err,data)=>err?res.writeHead(404).end():res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream"}).end(data));
});
async function main(){
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PLANNER_CHROMIUM_PATH||undefined});
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const page=await context.newPage();
  await page.goto("http://127.0.0.1:"+server.address().port+"/?view=planner");
  assert.equal(await page.getByRole("heading",{name:"Vault planner",exact:true}).isVisible(),true);
  assert.equal(await page.getByRole("button",{name:"Save vault",exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1),true);
  // The editor lazily requests its local glyph font on the first ordinary Vault render.
  await page.locator("#vault-tab").click();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await page.getByRole("button",{name:"Vault planner",exact:true}).click();
  await page.waitForFunction(()=>!document.getElementById("plan-load-starter").disabled);
  const afterBoot=[];
  page.on("request",r=>afterBoot.push(r.url()));
  await context.setOffline(true);
  await page.locator("#plan-type").selectOption("elevator");
  await page.getByRole("button",{name:"Place room"}).click();
  assert.match(await page.locator("#plan-summary").textContent(),/1 planned.*0 disconnected/);
  assert.equal(await page.locator('[data-plan-room="2"]').evaluate(room => {
    const map = room.closest(".plan-scroll");
    const tile = room.getBoundingClientRect(), view = map.getBoundingClientRect();
    return map.scrollLeft > 0 && tile.left >= view.left && tile.right <= view.right;
  }),true,"placing the first elevator on mobile brings it into view");
  await page.getByRole("button",{name:"Place room"}).click();
  assert.match(await page.locator("#plan-status").textContent(),/overlap/);
  await page.locator("#plan-row").fill("2");
  await page.getByRole("button",{name:"Place room"}).click();
  await page.locator("#plan-type").selectOption("living");
  await page.locator("#plan-col").fill("11");
  await page.getByRole("button",{name:"Place room"}).click();
  assert.match(await page.locator("#plan-summary").textContent(),/3 planned.*0 disconnected/);
  await page.locator("#plan-level").fill("2");
  await page.locator("#plan-apply-level").click();
  await page.locator("#plan-selected").selectOption("2");
  assert.equal(await page.locator("#plan-row").inputValue(),"1");
  assert.equal(await page.locator("#plan-col").inputValue(),"10");
  assert.equal(await page.locator("#plan-level").inputValue(),"1");
  assert.equal(await page.locator('[data-plan-room="2"]').getAttribute("aria-pressed"),"true");
  await page.locator('[data-plan-room="4"]').click();
  assert.equal(await page.locator("#plan-selected").inputValue(),"4");
  assert.equal(await page.locator("#plan-row").inputValue(),"2");
  assert.equal(await page.locator("#plan-col").inputValue(),"11");
  assert.equal(await page.locator("#plan-level").inputValue(),"2");
  await page.locator("#vault-tab").click();
  await page.getByRole("button",{name:"Vault planner",exact:true}).click();
  assert.match(await page.locator("#plan-summary").textContent(),/3 planned/);
  const wait=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download plan"}).click();
  const file=await wait, text=fs.readFileSync(await file.path(),"utf8");
  assert.equal(file.suggestedFilename(),"vault-plan.json");
  const draft=core.decode(text);
  assert.equal(draft.rooms.length,4);
  await page.getByRole("button",{name:"Start fresh plan"}).click();
  assert.match(await page.locator("#plan-summary").textContent(),/0 planned/);
  await page.getByRole("button",{name:"Undo plan edit"}).click();
  assert.match(await page.locator("#plan-summary").textContent(),/3 planned/);
  await page.locator("#plan-import").setInputFiles({name:"not-a-plan.json",mimeType:"application/json",buffer:Buffer.from('{"vault":{}}')});
  await page.waitForFunction(()=>document.getElementById("plan-status").textContent.includes("not loaded"));
  assert.match(await page.locator("#plan-summary").textContent(),/3 planned/);
  await page.getByRole("button",{name:"Start fresh plan"}).click();
  await page.locator("#plan-import").setInputFiles({name:"saved-plan.json",mimeType:"application/json",buffer:Buffer.from(text)});
  await page.waitForFunction(()=>document.getElementById("plan-status").textContent.includes("Plan loaded"));
  assert.match(await page.locator("#plan-summary").textContent(),/3 planned.*0 disconnected/);

  await page.getByRole("button",{name:"Start fresh plan"}).click();
  const transfer = await page.evaluateHandle(contents => {
    const data = new DataTransfer();
    data.items.add(new File([contents], "vault-plan.json", {type:"application/json"}));
    return data;
  },text);
  await page.locator("#plan-grid").dispatchEvent("drop",{dataTransfer:transfer});
  await page.waitForFunction(()=>document.getElementById("plan-status").textContent.includes("Plan loaded"));
  assert.match(await page.locator("#plan-summary").textContent(),/3 planned.*0 disconnected/);
  assert.equal(await page.locator("#plan-selected").inputValue(),"", "an import clears a selection from the old draft");
  assert.equal(await page.getByRole("button",{name:"Save vault",exact:true}).count(),0);

  await page.getByRole("button",{name:"Download playable vault"}).click();
  assert.match(await page.locator("#plan-playable-status").textContent(),/starter elevators/);
  const loadStarter = () => page.getByRole("button",{name:"Load starter layout"}).click();
  const place = async (type, row, col, level = 1, size = 1) => {
    await page.locator("#plan-type").selectOption(type);
    for (const [field,value] of Object.entries({row,col,level,size})) {
      await page.locator("#plan-" + field).fill(String(value));
    }
    await page.getByRole("button",{name:"Place room"}).click();
    assert.match(await page.locator("#plan-status").textContent(),/added/);
  };
  const issues = id => page.locator("#plan-issue-" + id);
  const room = id => page.locator('[data-plan-room="' + id + '"]');

  assert.equal(await page.getByRole("list",{name:"Plan map legend"}).isVisible(),true);
  assert.equal(await page.locator("#plan-grid .plan-reserved").count(),3);
  const starter = JSON.parse(fs.readFileSync(path.join(root,"presets/PlannerStarter.json"),"utf8"));
  assert.equal(await page.locator("#plan-grid .plan-rock").count(),starter.vault.rocks.length);
  assert.equal(await page.locator("#plan-grid .plan-rock").evaluateAll(tiles => tiles.some(tile =>
    tile.style.gridRowStart === "4" && tile.style.gridColumnStart === "4" &&
    getComputedStyle(tile).backgroundImage.includes("repeating-linear-gradient"))),true);
  await loadStarter();
  assert.match(await page.locator("#plan-summary").textContent(),/^3 planned.*0 disconnected/);
  assert.equal(await page.locator("#plan-warning-summary").textContent(),"No layout blockers.");

  await place("living",1,1);
  assert.match(await issues(5).textContent(),/reserved terrain at floor 1, column 1/i);
  assert.match(await room(5).getAttribute("aria-label"),/blocks playable export/);
  await room(5).click();
  assert.equal(await page.locator("#plan-selected").inputValue(),"5","terrain does not intercept room selection");
  await place("elevator",4,10);
  await place("power",4,7);
  await place("living",4,4);
  assert.match(await issues(8).textContent(),/rock at floor 4, column 4/i);
  assert.equal(await room(8).getAttribute("aria-describedby"),"plan-issue-8");
  await place("storage",5,24,2);
  assert.match(await issues(9).textContent(),/Connect every room to the entrance/i);
  await place("power",1,11);
  await place("power",1,14);
  assert.match(await issues(10).textContent(),/same type/);
  assert.match(await issues(11).textContent(),/same type/);
  await page.locator("#plan-warning-list").getByRole("button",{name:/Power generator · floor 1, col 14/}).click();
  assert.equal(await page.locator("#plan-selected").inputValue(),"11");
  assert.equal(await room(11).evaluate(button => document.activeElement === button),true);
  await page.locator("#plan-row").fill("2");
  await page.locator("#plan-col").fill("11");
  await page.locator("#plan-move").click();
  assert.equal(await issues(10).count(),0);
  assert.equal(await issues(11).count(),0);
  await page.getByRole("button",{name:"Undo plan edit"}).click();
  assert.match(await issues(10).textContent(),/same type/);
  assert.match(await issues(11).textContent(),/same type/);

  await page.locator("#plan-selected").selectOption("3");
  await page.locator("#plan-remove").click();
  await place("diner",2,8);
  assert.match(await page.locator("#plan-warning-list").textContent(),/starter elevators at column 10 on floor 2/);
  assert.match(await issues(3).textContent(),/Covers a required starter elevator at floor 2, column 10/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),true);

  const blockedDownloads = [];
  page.on("download", download => blockedDownloads.push(download.suggestedFilename()));
  await page.getByRole("button",{name:"Download playable vault"}).click();
  assert.match(await page.locator("#plan-playable-status").textContent(),/^Vault not exported/);
  const blueprint = page.waitForEvent("download");
  await page.getByRole("button",{name:"Download plan"}).click();
  const blockedBlueprint = await blueprint;
  assert.deepEqual(blockedDownloads,["vault-plan.json"]);
  const blockedText = fs.readFileSync(await blockedBlueprint.path(),"utf8");
  assert.equal(core.decode(blockedText).rooms.find(r => r.id === 5).col,0);
  await loadStarter();
  assert.equal(await page.locator("#plan-warning-summary").textContent(),"No layout blockers.");
  await page.locator("#plan-import").setInputFiles({name:"blocked-plan.json",mimeType:"application/json",buffer:Buffer.from(blockedText)});
  await page.waitForFunction(()=>document.getElementById("plan-status").textContent.includes("Plan loaded"));
  assert.match(await issues(8).textContent(),/rock at floor 4, column 4/i);
  await loadStarter();
  assert.equal(await page.locator("#plan-warning-list li").count(),0);
  assert.equal(await page.locator(".plan-room.plan-blocked").count(),0);
  await place("power",1,11);
  await place("power",1,14);
  assert.match(await issues(5).textContent(),/same type and level/);
  await page.locator("#plan-selected").selectOption("5");
  await page.locator("#plan-other").selectOption("6");
  await page.getByRole("button",{name:"Merge selected rooms"}).click();
  await page.locator("#plan-level").fill("3");
  await page.getByRole("button",{name:"Set upgrade level"}).click();
  await place("power",1,17,2);
  await place("living",2,11,2,3);
  await place("living",2,20,2,2);
  await place("water",3,11,2);
  await place("storage",3,14);
  await place("storage",3,17);
  assert.match(await issues(10).textContent(),/same type and level/);
  await page.locator("#plan-selected").selectOption("10");
  await page.locator("#plan-other").selectOption("11");
  await page.getByRole("button",{name:"Merge selected rooms"}).click();
  await page.locator("#plan-level").fill("3");
  await page.getByRole("button",{name:"Set upgrade level"}).click();
  assert.equal(await page.locator("#plan-warning-summary").textContent(),"No layout blockers.");
  await page.getByLabel("Vault number").fill("168");
  await page.getByLabel("Save slot").selectOption("3");
  const playable = page.waitForEvent("download");
  await page.getByRole("button",{name:"Download playable vault"}).click();
  const vaultFile = await playable;
  assert.equal(vaultFile.suggestedFilename(),"Vault3.sav");
  const ciphertext = fs.readFileSync(await vaultFile.path(),"utf8");
  const view = await page.evaluate(sav => {
    const save = decodeVault(sav);
    return {mode:save.vault.VaultMode, number:save.vault.VaultName, device:save.deviceName,
      queued:save.dwellerSpawner.dwellersWaiting.length, residents:save.dwellers.dwellers.length,
      rooms:save.vault.rooms.map(room=>[room.type,room.row,room.col,room.deserializeID,room.mergeLevel,room.level]),
      editorOpened:!!angular.element(document.body).scope().fileName};
  },ciphertext);
  assert.deepEqual(view,{mode:"Normal",number:"168",device:"",queued:7,residents:7,editorOpened:false,
    rooms:[["Entrance",0,3,1,2,1],["FakeWasteland",0,0,2,1,1],
      ["Elevator",0,9,3,1,1],["Elevator",1,9,4,1,1],["Elevator",2,9,5,1,1],
      ["Geothermal",0,10,6,2,3],["Geothermal",0,16,7,1,2],
      ["LivingQuarters",1,10,8,3,2],["LivingQuarters",1,19,9,2,2],["WaterPlant",2,10,10,1,2],
      ["Storage",2,13,11,2,3]]});

  assert.deepEqual(afterBoot,[]);
  console.log("390px browser flow passed: terrain, room warnings, unrestricted blueprint round trip, and offline playable downloads with merged and upgraded Storage.");
 } finally {if(browser)await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
