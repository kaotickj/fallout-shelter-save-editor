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
  await page.getByRole("button",{name:"Vault",exact:true}).click();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await page.getByRole("button",{name:"Vault planner",exact:true}).click();
  const afterBoot=[];
  page.on("request",r=>afterBoot.push(r.url()));
  await context.setOffline(true);
  await page.locator("#plan-type").selectOption("elevator");
  await page.getByRole("button",{name:"Place room"}).click();
  assert.match(await page.locator("#plan-summary").textContent(),/1 planned.*0 disconnected/);
  await page.getByRole("button",{name:"Place room"}).click();
  assert.match(await page.locator("#plan-status").textContent(),/overlap/);
  await page.locator("#plan-row").fill("2");
  await page.getByRole("button",{name:"Place room"}).click();
  await page.locator("#plan-type").selectOption("living");
  await page.locator("#plan-col").fill("11");
  await page.getByRole("button",{name:"Place room"}).click();
  assert.match(await page.locator("#plan-summary").textContent(),/3 planned.*0 disconnected/);
  await page.getByRole("button",{name:"Vault",exact:true}).click();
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
  assert.deepEqual(afterBoot,[]);
  console.log("390px browser flow passed: offline edit, validation, navigation, download, undo and reimport; no network requests.");
 } finally {if(browser)await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
