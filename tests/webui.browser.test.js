// Browser smoke tests using only bundled, synthetic save data.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");
const axePath = require.resolve("axe-core/axe.min.js");
const root = path.resolve(__dirname, "..");
const screenshots = path.join(root, "test-artifacts");
const creatorResources = [
  ["Plague's Voice Studio", "https://github.com/kaotickj/plagues-voice-studio"],
  ["Plagued Mods", "https://plagued-mods.com/"],
  ["Goodneighbor Blues", "https://goodneighborblues.com/"],
  ["Plague Radio", "https://metalfixradio.com/"]
];
const mime = { ".html":"text/html", ".md":"text/plain; charset=utf-8", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp", ".woff2":"font/woff2", ".woff":"font/woff", ".ttf":"font/ttf", ".ico":"image/x-icon" };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200, {"Content-Type":mime[path.extname(file)] || "application/octet-stream"}).end(data);
  });
});
async function noOverflow(page, label) {
  const actual = await page.evaluate(() => ({ width:document.documentElement.scrollWidth, viewport:window.innerWidth }));
  assert.ok(actual.width <= actual.viewport + 1, label + ": horizontal overflow " + JSON.stringify(actual));
}
const accessibilityFailures = [];
async function audit(page, label) {
  await page.addScriptTag({path:axePath});
  const violations = await page.evaluate(async () => (await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}})).violations);
  const findings = violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
  if(findings.length) { console.error(label + " axe accessibility violations: " + JSON.stringify(findings,null,2)); accessibilityFailures.push({label,findings}); }
}
async function visible(locator) { await locator.waitFor({state:"visible"}); }
async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({headless:true});
  fs.mkdirSync(screenshots, {recursive:true});
  try {
    const staticPage = await browser.newPage({javaScriptEnabled:false});
    await staticPage.goto(url);
    const canonical = "https://kaotickj.github.io/fallout-shelter-save-editor/";
    const searchTitle = "Fallout Shelter Save Editor | Advanced Vault Tools";
    const meta = selector => staticPage.locator(selector).getAttribute("content");
    await visible(staticPage.getByRole("heading",{name:"How to edit a Fallout Shelter save file",exact:true}));
    await visible(staticPage.getByRole("heading",{name:"Fallout Shelter save editor FAQ",exact:true}));
    await visible(staticPage.getByText(/JavaScript is required to open/));
    assert.equal(await staticPage.title(),searchTitle);
    assert.equal(await staticPage.locator('link[rel="canonical"]').getAttribute("href"),canonical);
    assert.equal(await meta('meta[property="og:url"]'),canonical);
    assert.equal(await meta('meta[property="og:title"]'),searchTitle);
    assert.equal(await meta('meta[name="twitter:title"]'),searchTitle);
    const description=await meta('meta[name="description"]');
    assert.match(description,/Fallout Shelter.*save editor/i);
    assert.match(description,/compatible/i);
    assert.equal(await meta('meta[property="og:description"]'),description);
    assert.equal(await meta('meta[name="twitter:description"]'),description);
    assert.equal(await meta('meta[name="twitter:card"]'),"summary_large_image");
    const robots=await meta('meta[name="robots"]');
    assert.match(robots,/max-image-preview:large/);
    assert.doesNotMatch(robots,/noindex|nofollow/i);

    const shareImage=await meta('meta[property="og:image"]');
    assert.ok(shareImage.startsWith(canonical+"assets/images/social-share."),"Social artwork must use the canonical local asset URL");
    assert.equal(await meta('meta[name="twitter:image"]'),shareImage);
    assert.ok((await meta('meta[property="og:image:alt"]')).trim().length>0);
    assert.equal(await meta('meta[name="twitter:image:alt"]'),await meta('meta[property="og:image:alt"]'));
    const imageWidth=await meta('meta[property="og:image:width"]');
    const imageHeight=await meta('meta[property="og:image:height"]');
    assert.match(imageWidth,/^[1-9]\d*$/);
    assert.match(imageHeight,/^[1-9]\d*$/);
    const localImage=new URL(shareImage.slice(canonical.length),url+"/").href;
    const imageSize=await staticPage.evaluate(async src=>{
      const image=new Image();image.src=src;await image.decode();
      return {width:image.naturalWidth,height:image.naturalHeight};
    },localImage);
    assert.deepEqual(imageSize,{width:Number(imageWidth),height:Number(imageHeight)},"Social image dimensions must match the actual bundled artwork");

    assert.equal(await staticPage.locator('script[type="application/ld+json"]').count(),1);
    const schema=JSON.parse(await staticPage.locator('script[type="application/ld+json"]').textContent());
    const nodes=Array.isArray(schema["@graph"])?schema["@graph"]:[schema];
    const apps=nodes.filter(node=>node["@type"]==="WebApplication");
    assert.equal(apps.length,1);
    const app=apps[0];
    assert.equal(schema["@context"],"https://schema.org");
    assert.equal(app["@id"],canonical+"#app");
    assert.equal(app.url,canonical);
    assert.equal(app.description,description);
    assert.equal(typeof app.image==="string"?app.image:app.image.url,shareImage);
    assert.equal(app.isAccessibleForFree,true);
    const offer=Array.isArray(app.offers)?app.offers[0]:app.offers;
    assert.equal(offer["@type"],"Offer");
    assert.equal(Number(offer.price),0);
    assert.equal(offer.priceCurrency,"USD");
    const features=Array.isArray(app.featureList)?app.featureList.join(" "):String(app.featureList||"");
    for(const feature of [/vault|caps/i,/dweller|SPECIAL/i,/pet|inventor|weapon|outfit/i,/mission|objective|quest/i,/SAV.*JSON|JSON.*SAV/i]){
      assert.match(features,feature,"Structured features should describe the working editor");
    }
    (function checkStructuredClaims(value){
      if(!value||typeof value!=="object")return;
      const types=Array.isArray(value["@type"])?value["@type"]:[value["@type"]];
      assert.ok(!types.includes("FAQPage"),"Visible FAQ content must not imply FAQ rich-result eligibility");
      for(const [key,child] of Object.entries(value)){
        assert.ok(!["aggregateRating","review","reviews","ratingValue","reviewCount","ratingCount"].includes(key),"Unverified review/rating markup: "+key);
        checkStructuredClaims(child);
      }
    })(schema);

    const guide=staticPage.locator('#guide-heading').locator('xpath=ancestor::section[1]');
    const faq=staticPage.locator('#faq-heading').locator('xpath=ancestor::section[1]');
    const guideText=await guide.innerText(),faqText=await faq.innerText();
    for(const fact of [/compatible/i,/\.sav/i,/back[ -]?up/i,/Save vault/i,/convert|decrypt|encrypt/i])assert.match(guideText,fact,"Static guide must explain usable save editing");
    for(const fact of [/compatible/i,/access/i,/version|platform|device|edition/i,/\bSAV\b/i,/\bJSON\b/i,/encrypt|decrypt/i,/objective/i,/quest|mission/i,/supported|known|limited|safeguard/i,/offline/i,/radio/i,/internet|online|connection/i])assert.match(faqText,fact,"Static FAQ must answer the documented compatibility and workflow questions");
    assert.doesNotMatch(guideText,/\{\{/);
    assert.doesNotMatch(faqText,/\{\{/);
    assert.equal(await guide.evaluate(element=>!!element.closest('[data-nosnippet]')),false,"Static guide should remain available for search snippets");
    assert.equal(await faq.evaluate(element=>!!element.closest('[data-nosnippet]')),false,"Static FAQ should remain available for search snippets");
    for (const [name, href] of creatorResources) {
      const link = staticPage.locator("#project-intro").getByRole("link", {name:name + " (opens in a new tab)", exact:true});
      await visible(link);
      assert.equal(await link.getAttribute("href"), href, "The welcome page exposes our resources without JavaScript");
    }
    assert.ok(await staticPage.locator('#editor-main > [ng-cloak][data-nosnippet]').count(),"Dynamic editor templates should be outside search snippets");
    // These links must work as ordinary hrefs when Angular and file loading are absent.
    for(const view of ["decryptor","disclaimer"]){
      await guide.locator('a[href="?view='+view+'"]').first().click();
      await staticPage.waitForURL(location=>location.searchParams.get("view")===view);
      assert.equal(await staticPage.locator('link[rel="canonical"]').getAttribute("href"),canonical);
      assert.equal(await staticPage.locator('#sav_file').inputValue(),"");
    }
    const sitemap=await staticPage.evaluate(xml=>{
      const document=new DOMParser().parseFromString(xml,"application/xml");
      return {error:!!document.querySelector("parsererror"),urls:Array.from(document.querySelectorAll("url > loc"),element=>element.textContent.trim()),dates:Array.from(document.querySelectorAll("url > lastmod"),element=>element.textContent.trim())};
    },fs.readFileSync(path.join(root,"sitemap.xml"),"utf8"));
    assert.equal(sitemap.error,false);
    assert.deepEqual(sitemap.urls,[canonical],"Sitemap should index the canonical editor, not duplicate utility routes");
    for(const date of sitemap.dates)assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
    for(const [filename,view] of [["SaveDecrypt.html","decryptor"],["disclaimer.html","disclaimer"]]){
      const legacy=await staticPage.evaluate(html=>{
        const document=new DOMParser().parseFromString(html,"text/html");
        return {refresh:document.querySelector('meta[http-equiv="refresh"]').content,canonical:document.querySelector('link[rel="canonical"]').getAttribute("href"),links:Array.from(document.querySelectorAll("a"),element=>element.getAttribute("href"))};
      },fs.readFileSync(path.join(root,filename),"utf8"));
      assert.equal(legacy.canonical,canonical);
      assert.equal(legacy.refresh,"0; url=./index.html?view="+view);
      assert.ok(legacy.links.includes("./index.html?view="+view));
      await staticPage.goto(url+"/"+filename);
      await staticPage.waitForURL(location=>location.pathname==="/index.html"&&location.searchParams.get("view")===view);
      assert.equal(await staticPage.locator('link[rel="canonical"]').getAttribute("href"),canonical);
    }
    await staticPage.close();
    for (const width of [1440, 390, 320]) {
      const page = await browser.newPage({viewport:{width,height:width > 1000 ? 1000 : 844}, acceptDownloads:true});
      const errors = [];
      const dialogs = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("dialog", async dialog => { dialogs.push(dialog.message()); await dialog.accept(); });
      await page.goto(url);
      await visible(page.getByRole("heading",{name:"Welcome, Overseer."}));
      assert.ok(await page.evaluate(async()=>{const fonts=await document.fonts.load('20px "Vault CRT"',"TERMINAL");return fonts.length===1&&fonts[0].status==="loaded";}),"Local CRT font failed to load");
      await noOverflow(page, width + " welcome");
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(()=>document.activeElement.className),"skip-link");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(()=>document.activeElement.id),"editor-main");
      // The full archive must work before loading a save, at each viewport.
      const aboutTab = page.getByRole("button",{name:"About",exact:true});
      await aboutTab.click();
      await visible(page.getByRole("heading",{name:"About",exact:true}));
      await visible(page.getByText("[OK] Local project archive loaded.",{exact:true}));
      await visible(page.getByRole("heading",{name:"Project lineage and attribution"}));
      assert.equal(await aboutTab.getAttribute("aria-current"),"page");
      await page.waitForFunction(()=>document.activeElement.matches(".about-panel .panel-heading h2"));
      const changelog = fs.readFileSync(path.join(root,"CHANGELOG.md"),"utf8");
      const headings = [...changelog.matchAll(/^#{1,4}\s+(.+)$/gm)].map(m=>m[1]);
      assert.deepEqual(await page.locator("#about-archive :is(h3,h4,h5,h6)").allTextContents(),headings);
      assert.ok(await page.locator("#about-archive").getByText(/TheCreatorJames \/ TotalTechGeek/).count());
      assert.ok(await page.locator("#about-archive").getByRole("link",{name:"original shelter-editor repository"}).count());
      assert.equal(await page.locator(".credit-line").count(),0);
      // Every shipped notice must be readable locally, including in native
      // bundles. Compare full text so a credit alone cannot replace the license.
      await page.locator("#about-licenses > summary").click();
      await visible(page.getByText("Included document: Editor: GNU AGPL v3 or later.",{exact:true}));
      assert.equal(await page.locator("#license-text").textContent(),fs.readFileSync(path.join(root,"LICENSE"),"utf8"));
      assert.match(await page.locator("#license-text").textContent(),/Remote Network Interaction/);
      const noticeFiles=await page.locator("#license-document option").evaluateAll(options=>options.map(option=>option.value));
      if(width===1440){
        const bundledNotices=fs.readdirSync(path.join(root,"LICENSES")).filter(name=>name.endsWith(".txt")).map(name=>"LICENSES/"+name).sort();
        assert.deepEqual(noticeFiles.filter(name=>name.startsWith("LICENSES/")).sort(),bundledNotices,"Every bundled license must be available in About");
        for(const file of noticeFiles){
          await page.locator("#license-document").selectOption(file);
          await page.waitForFunction(expected=>document.getElementById("license-text").textContent===expected,fs.readFileSync(path.join(root,file),"utf8"));
        }
      }
      await page.locator("#license-document").selectOption("LICENSES/MobileSam-MIT.txt");
      await page.waitForFunction(()=>document.getElementById("license-text").textContent.includes("Samuel Dionne"));
      assert.match(await page.locator("#license-text").textContent(),/Permission is hereby granted/);
      await noOverflow(page,width+" license documents");
      await page.locator("#about-licenses > summary").click();
      await noOverflow(page,width+" about");
      if(width===1440) await audit(page,"about");
      if(width!==320)await page.screenshot({path:path.join(screenshots,width+"-about.png")});
      await page.getByRole("button",{name:"Return to vault"}).click();
      await visible(page.getByRole("heading",{name:"Welcome, Overseer."}));
      await page.waitForFunction(()=>document.activeElement.matches(".vault-panel .instructions h2"));
      const nativePicker = page.getByLabel("Open save",{exact:true});
      await nativePicker.focus();
      assert.equal(await page.evaluate(()=>document.activeElement.id),"sav_file");
      const [chooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        nativePicker.press("Space")
      ]);
      assert.equal(await chooser.element().getAttribute("id"),"sav_file");
      if(width===1440) await audit(page,"welcome");
      if (width !== 320) await page.screenshot({path:path.join(screenshots,width + "-welcome.png"),fullPage:true});
      // Real encryption and file-input path, rather than injecting Angular save state.
      const preset = JSON.parse(fs.readFileSync(path.join(root,"presets/NewSave.json"),"utf8"));
      // Simulate admission of the first resident for equipment tests.
      preset.dwellerSpawner.dwellersWaiting = preset.dwellerSpawner.dwellersWaiting.filter(w=>w.dwellerId!==preset.dwellers.dwellers[0].serializeId);
      delete preset.dwellers.dwellers[0].equipedWeapon;
      if(width===1440){
        preset.dwellers.dwellers[0].skinColor=0x12000abc;
        delete preset.dwellers.dwellers[0].hairColor;
      }
      const encoded = await page.evaluate(save => {
        const bits = sjcl.codec.utf8String.toBits(JSON.stringify(save));
        return sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(new sjcl.cipher.aes(key),bits,iv));
      }, preset);
      await chooser.setFiles({name:"Vault1.sav",mimeType:"text/plain",buffer:Buffer.from(encoded)});
      await visible(page.getByRole("heading",{name:"Vault 000",exact:true}));
      assert.equal(await page.locator("#presetSaveName").inputValue(),"Vault1.sav");
      // Exercise the actual editor with synthetic current-format metadata before
      // running the historical fixture's other edit tests.
      if(width===1440){
        const modern = JSON.stringify(preset).replace(/"timeSaveDate":\d+/,'"timeSaveDate":638987654321012345').replace(/"timeGameBegin":\d+/,'"timeGameBegin":638987654321012301');
        const modernText = modern.replace('"LunchBoxesByType":[]','"LunchBoxesByType":[1,0,10],"LunchBoxDeckNames":["Normal","Normal","SyntheticFuture"]')
          .replace('"LunchBoxesCount":0','"LunchBoxesCount":3').replace(/^\{/,'{"seasonId":"SyntheticSeason","futureData":{"value":9007199254740993},');
        const encode=async text=>page.evaluate(t=>sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(new sjcl.cipher.aes(key),sjcl.codec.utf8String.toBits(t),iv)),text);
        const decode=async data=>page.evaluate(t=>sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(new sjcl.cipher.aes(key),sjcl.codec.base64.toBits(t),iv)),data);
        await page.locator("#sav_file").setInputFiles({name:"Modern.sav",mimeType:"text/plain",buffer:Buffer.from(await encode(modernText))});
        await page.waitForFunction(()=>angular.element(document.body).scope().fileName==="Modern.sav");
        assert.ok(await page.locator("#field-4").isDisabled());
        assert.ok(await page.locator("#field-5").isDisabled());
        assert.equal(await page.locator("#field-4").inputValue(),"1");
        const saveText=async()=>{
          const pending=page.waitForEvent("download");
          await page.getByRole("button",{name:"Save vault",exact:true}).click();
          const d=await pending;
          return decode(fs.readFileSync(await d.path(),"utf8"));
        };
        const canonical=async text=>page.evaluate(t=>saveJSON.stringify(saveJSON.parse(t)),text);
        assert.equal(await canonical(await saveText()),await canonical(modernText),"No-op export must preserve all fields and exact numeric tokens");
        await page.getByLabel("Caps",{exact:true}).first().fill("4242");
        const expected=await page.evaluate(t=>{const s=saveJSON.parse(t);s.vault.storage.resources.Nuka=4242;return saveJSON.stringify(s);},modernText);
        assert.equal(await canonical(await saveText()),expected,"Caps-only edit must preserve unrelated fields");
        // Retain the established room reset and let the game process completion
        // on reload. Exercise the real upload/button/download path, not a helper.
        const incident=JSON.parse(JSON.stringify(preset));
        incident.appVersion=" 2.7.0";
        incident.seasonId="SyntheticSeason";
        incident.vault.emergencyData={active:true,lastWaveTime:123,failedPreviousWave:false,currentWave:0,graceTimeLeft:-1,cicleTaskId:9001,mode:0,consumedFood:0,consumedEnergy:0,consumedWater:0,emergencyConsumption:"VaultEmergencyConsumption",randomEventTaskId:9003};
        incident.vault.rooms.forEach((room,index)=>{room.currentStateName=index===1?"RoomFixed":index%2===0?"Working":"Idle";});
        incident.vault.rooms[0].currentState={taskId:9002};
        incident.vault.rooms[1].emergencyDone=true;
        incident.taskMgr.tasks=[
          {id:9001,startTime:10,endTime:10.25,paused:false,rescheduleToOldest:true},
          {id:9002,startTime:20,endTime:30,paused:false,rescheduleToOldest:false},
          {id:9003,startTime:40,endTime:50,paused:false,rescheduleToOldest:true}
        ];
        incident.objectiveMgr.slotArray[0].objective.requirements[0].rushCount=2;
        incident.completedQuestDataManager={completedQuests:["SyntheticCompletedQuest"]};
        incident.syntheticSeasonState={progress:2,claimedRewards:["SyntheticReward"],preciseCounter:1};
        const preciseIncidentText=save=>JSON.stringify(save)
          .replace(/"timeSaveDate":\d+/,'"timeSaveDate":638987654321012345')
          .replace('"lastWaveTime":123','"lastWaveTime":638987654321012301')
          .replace('"startTime":10,','"startTime":0.123456789012345678901,')
          .replace('"preciseCounter":1','"preciseCounter":9007199254740993');
        const incidentText=preciseIncidentText(incident);
        const expectedIncident=JSON.parse(JSON.stringify(incident));
        expectedIncident.vault.rooms.forEach(room=>{room.currentStateName="Idle";});
        const expectedIncidentText=preciseIncidentText(expectedIncident);
        await page.locator("#sav_file").setInputFiles({name:"Incident.sav",mimeType:"text/plain",buffer:Buffer.from(await encode(incidentText))});
        await page.waitForFunction(()=>angular.element(document.body).scope().fileName==="Incident.sav");
        await page.getByRole("button",{name:"Clear emergencies on reload",exact:true}).click();
        assert.equal(dialogs[dialogs.length-1],"Emergency-clearing changes prepared. Save vault, then load the exported save in Fallout Shelter to apply them.");
        const incidentExport=await saveText();
        assert.equal(await canonical(incidentExport),await canonical(expectedIncidentText),"Emergency action must change only room state names, preserving emergency records, tasks, objective progress, quests and seasonal data");
        for(const token of ["638987654321012345","638987654321012301","0.123456789012345678901","9007199254740993"]){
          assert.ok(incidentExport.includes(token),"Emergency export lost exact numeric token "+token);
        }
        await page.getByRole("button",{name:"Clear emergencies on reload",exact:true}).click();
        assert.equal(await canonical(await saveText()),await canonical(incidentExport),"Repeating emergency clearing must preserve the prepared save");
        const legacy=JSON.parse(JSON.stringify(preset));
        delete legacy.vault.LunchBoxesByType;
        legacy.vault.LunchBoxesCount=4;
        legacy.vault.ultracite=[{r:4,c:5}];
        legacy.survivalW.collectedThemes={themeList:[
          {id:"SyntheticPartial",type:"Theme",extraData:{partsCollectedCount:3,IsCrafted:false,IsNew:false}},
          {id:"SyntheticFinished",type:"Theme",extraData:{partsCollectedCount:9,IsCrafted:true,IsNew:false}}
        ]};
        await page.locator("#sav_file").setInputFiles({name:"Legacy.sav",mimeType:"text/plain",buffer:Buffer.from(await encode(JSON.stringify(legacy)))});
        await page.waitForFunction(()=>angular.element(document.body).scope().fileName==="Legacy.sav");
        assert.equal(await page.locator("#field-4").inputValue(),"4");
        assert.equal(await page.locator("#field-4").isEnabled(),true);
        for (const id of ["#field-5","#field-6","#field-7"]) assert.equal(await page.locator(id).isDisabled(),true);
        await page.locator("#field-4").fill("6");
        await page.getByRole("button",{name:"Complete saved theme recipes",exact:true}).click();
        await page.getByRole("button",{name:"Remove rocks",exact:true}).click();
        legacy.vault.LunchBoxesCount=6;
        legacy.vault.rocks=[];
        legacy.survivalW.collectedThemes.themeList[0].extraData.partsCollectedCount=9;
        legacy.survivalW.collectedThemes.themeList[0].extraData.IsNew=true;
        assert.equal(await canonical(await saveText()),await canonical(JSON.stringify(legacy)),"Legacy vault actions preserve the box shape, completed themes and reserved terrain");
        await page.locator("#sav_file").setInputFiles({name:"Vault1.sav",mimeType:"text/plain",buffer:Buffer.from(encoded)});
        await page.waitForFunction(()=>angular.element(document.body).scope().fileName==="Vault1.sav");
      }
      await page.getByLabel("Caps",{exact:true}).first().fill("4242");
      await page.getByRole("button",{name:/^Catalog \d+\.\d+\.\d+ \(\d+\)$/}).click();
      assert.ok(dialogs.some(m=>/Existing unlocks preserved/.test(m)), "recipe action did not execute");
      await noOverflow(page,width + " vault");
      if(width===1440) await audit(page,"vault");
      if (width !== 320) await page.screenshot({path:path.join(screenshots,width + "-vault.png"),fullPage:true});
      await page.getByRole("button",{name:/^Dwellers/}).click();
      await visible(page.getByRole("heading",{name:"Dweller registry"}));
      await page.locator(".record-list:visible .list-group-item").first().click();
      await visible(page.getByLabel("First Name",{exact:true}));
      if(width===1440){
        const skin=page.getByLabel("Skin Color",{exact:true}),hair=page.getByLabel("Hair Color",{exact:true});
        assert.equal(await skin.inputValue(),"000ABC","Packed RGB values with leading zeroes have six hex digits");
        assert.equal(await hair.inputValue(),"","An older record with no hair color can still be edited");
        const colors=()=>page.evaluate(()=>{
          const {skinColor,hairColor}=angular.element(document.body).scope().dweller;
          return [skinColor,hairColor];
        });
        await skin.fill("12-not-a-color");
        await skin.blur();
        assert.equal(await skin.getAttribute("aria-invalid"),"true");
        assert.deepEqual(await colors(),[0x12000abc,undefined],"Malformed text must preserve the packed colors");
        await skin.evaluate(input=>{
          input.jscolor.fromString("112233");
          input.dispatchEvent(new Event("change",{bubbles:true}));
        });
        assert.equal(await skin.getAttribute("aria-invalid"),"false");
        await hair.fill("#abc");
        assert.deepEqual(await colors(),[0x12112233,undefined],"A color draft must wait for a change or blur");
        await hair.blur();
        assert.deepEqual(await colors(),[0x12112233,0xffaabbcc],"Picker changes preserve alpha, and shorthand expands to six digits");
      }
      await page.getByLabel("First Name",{exact:true}).fill("Overseer");
      await page.getByLabel("Equipped Weapon",{exact:true}).selectOption({label:".32 Pistol"});
      assert.equal(await page.locator("#special-0").count(),0);
      assert.equal(await page.getByLabel("Level",{exact:true}).getAttribute("max"),"50");
      await page.getByRole("button",{name:"Max Stats"}).click();
      assert.equal(await page.locator("#pet-catalog-select option").count(),131);
      await page.locator("#pet-catalog-select").selectOption({label:await page.locator("#pet-catalog-select option").filter({hasText:"[sphynx_l]"}).textContent()});
      await page.getByRole("button",{name:"Equip selected pet"}).click();
      await visible(page.locator(".pet-name:visible"));
      await page.getByRole("button",{name:"Unequip to storage"}).click();
      await visible(page.getByText("No pet equipped.",{exact:true}));
      await page.getByRole("button",{name:"Equip selected pet"}).click();
      await noOverflow(page,width + " dweller");
      if(width===1440) await audit(page,"dweller");
      if (width !== 320) await page.screenshot({path:path.join(screenshots,width + "-dweller.png"),fullPage:true});
      await page.getByRole("button",{name:/^Others/}).click();
      await visible(page.getByText("No records found.",{exact:true}).filter({visible:true}));
      await page.getByRole("button",{name:"Inventory",exact:true}).click();
      await visible(page.getByRole("heading",{name:"Vault inventory"}));
      await page.locator("#inv-item").selectOption({label:".32 Pistol [032Pistol]"});
      await page.locator("#inv-count").fill("2");
      await page.getByRole("button",{name:"Add to inventory"}).click();
      await visible(page.locator(".terminal-table tbody tr").filter({hasText:"032Pistol"}).first());
      await noOverflow(page,width+" inventory");
      if(width===1440) await audit(page,"inventory");
      await page.getByRole("button",{name:/^Dwellers/}).click();
      await page.getByRole("button",{name:"Add dwellers",exact:true}).click();
      await visible(page.getByRole("heading",{name:"Personnel & records"}));
      await page.getByRole("button",{name:"Create resident"}).click();
      assert.ok(dialogs.some(m=>/entrance queue/.test(m)));
      await page.getByRole("button",{name:"Add missing collection entries"}).click();
      await noOverflow(page,width+" management");
      if(width===1440) await audit(page,"management");
      await page.getByRole("button",{name:"Tools",exact:true}).click();
      await visible(page.getByRole("heading",{name:"Terminal tools"}));
      const aboutURL=page.url();
      await page.getByRole("button",{name:"About",exact:true}).click();
      await visible(page.getByRole("heading",{name:"About",exact:true}));
      assert.equal(page.url(),aboutURL);
      assert.equal(await page.locator("#presetSaveName").inputValue(),"Vault1.sav");
      await page.getByRole("button",{name:"Tools",exact:true}).click();
      await noOverflow(page,width + " tools");
      const resources = page.locator("#our-resources");
      await visible(resources.locator("#our-resources-heading"));
      assert.equal(await resources.locator('a[target="_blank"]').count(), 4);
      if (width === 1440) {
        await audit(page, "tools and our resources");
        const originalURL = page.url();
        const originalVault = await page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save));
        const destinations = [];
        // Test link behavior without contacting project sites or starting a stream.
        await page.context().route("https://**/*", route => {
          if (creatorResources.some(([, href]) => href === route.request().url())) {
            destinations.push(route.request().url());
            return route.fulfill({status:200, contentType:"text/html", body:"<!doctype html><title>Project website fixture</title><p>External project page</p>"});
          }
          return route.abort();
        });
        for (const [name, href] of creatorResources) {
          const link = resources.locator('a[href="' + href + '"]');
          assert.match(await link.innerText(), new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
          const pending = page.context().waitForEvent("page");
          await link.click();
          const external = await pending;
          await external.waitForURL(href);
          assert.equal(external.url(), href, "The resource opens at its own website");
          assert.equal(await external.evaluate(() => window.opener === null), true, "The external page has no access to the editor window");
          assert.equal(page.url(), originalURL, "Opening a resource keeps the editor document open");
          assert.equal(await page.evaluate(() => saveJSON.stringify(angular.element(document.body).scope().save)), originalVault, "Opening a resource preserves unsaved vault edits");
          await external.close();
        }
        assert.deepEqual(destinations, creatorResources.map(([, href]) => href));
        await page.context().unroute("https://**/*");
      }
      // Both utility screens must stay in the same terminal and preserve the active save.
      const documentURL=page.url();
      await page.locator(".tools-grid").getByRole("link",{name:/Disclaimer/}).click();
      await visible(page.getByRole("heading",{name:"Disclaimer and Justification"}));
      assert.equal(page.url(),documentURL);
      assert.equal(await page.locator("#presetSaveName").inputValue(),"Vault1.sav");
      await noOverflow(page,width+" disclaimer");
      if(width!==320)await page.screenshot({path:path.join(screenshots,width+"-disclaimer.png"),fullPage:true});
      await page.getByRole("button",{name:"Return to tools"}).click();
      await page.getByRole("link",{name:/Save decryptor/}).click();
      await visible(page.getByRole("heading",{name:"Convert a save file"}));
      assert.equal(page.url(),documentURL);
      const decryptDownload=page.waitForEvent("download");
      await page.locator("#sav_file2").setInputFiles({name:"fixture.sav",mimeType:"text/plain",buffer:Buffer.from(encoded)});
      const jsonFile=await decryptDownload;
      assert.equal(jsonFile.suggestedFilename(),"fixture.json");
      const jsonText=fs.readFileSync(await jsonFile.path(),"utf8");
      assert.deepEqual(JSON.parse(jsonText),preset);
      const encryptDownload=page.waitForEvent("download");
      await page.locator("#json_file2").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(jsonText)});
      const convertedSave=await encryptDownload;
      assert.equal(convertedSave.suggestedFilename(),"fixture.sav");
      assert.equal(fs.readFileSync(await convertedSave.path(),"utf8"),encoded);
      await visible(page.getByText("[OK] fixture.sav generated. Active vault unchanged.",{exact:true}));
      await noOverflow(page,width+" converter");
      if(width===1440) await audit(page,"converter");
      if(width!==320)await page.screenshot({path:path.join(screenshots,width+"-converter.png"),fullPage:true});
      await page.getByRole("button",{name:"Return to vault"}).click();
      assert.equal(await page.getByLabel("Caps",{exact:true}).first().inputValue(),"4242");
      // Check the download uses the actual editor and round-trips the modified save.
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button",{name:"Save vault",exact:true}).click();
      const download = await downloadPromise;
      assert.equal(download.suggestedFilename(),"Vault1.sav");
      const output = fs.readFileSync(await download.path(),"utf8");
      const decoded = await page.evaluate(data => {
        const bits = sjcl.mode.cbc.decrypt(new sjcl.cipher.aes(key),sjcl.codec.base64.toBits(data),iv);
        return JSON.parse(sjcl.codec.utf8String.fromBits(bits));
      },output);
      assert.equal(decoded.vault.storage.resources.Nuka,4242);
      assert.equal(decoded.dwellers.dwellers[0].name,"Overseer");
      assert.deepEqual(decoded.dwellers.dwellers[0].equipedWeapon,{id:"032Pistol",type:"Weapon",
        hasBeenAssigned:false,hasRandonWeaponBeenAssigned:false});
      if(width===1440){
        assert.equal(decoded.dwellers.dwellers[0].skinColor,0x12112233);
        assert.equal(decoded.dwellers.dwellers[0].hairColor,0xffaabbcc);
      }
      assert.ok(decoded.survivalW.recipes.includes("Vault33Suit"));
      const expectedPet = {id:"sphynx_l",type:"Pet",hasBeenAssigned:false,hasRandonWeaponBeenAssigned:false,extraData:{uniqueName:"Bastet",bonus:"FasterWastelandReturnSpeed",bonusValue:4}};
      assert.deepEqual(decoded.dwellers.dwellers[0].equippedPet,expectedPet);
      assert.deepEqual(decoded.vault.inventory.items[0],expectedPet);
      assert.equal(decoded.vault.inventory.items.filter(x=>x.id==="032Pistol"&&x.type==="Weapon").length,2);
      assert.equal(decoded.dwellers.dwellers.length,10);
      assert.equal(decoded.dwellerSpawner.dwellersWaiting[8].dwellerId,10);
      assert.ok(decoded.survivalW.weapons.includes("N0"));
      // The new persistent file control must allow reopening from Tools.
      await page.locator("#sav_file").setInputFiles({name:"Vault2.sav",mimeType:"text/plain",buffer:Buffer.from(encoded)});
      await visible(page.getByRole("heading",{name:"Vault 000",exact:true}));
      assert.equal(await page.locator("#presetSaveName").inputValue(),"Vault2.sav");
      const damaged = JSON.parse(JSON.stringify(preset));
      damaged.dwellers.dwellers[0].equippedPet = {id:"sphynx_l"};
      const damagedEncoded = await page.evaluate(save => {
        const bits = sjcl.codec.utf8String.toBits(JSON.stringify(save));
        return sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(new sjcl.cipher.aes(key),bits,iv));
      }, damaged);
      await page.locator("#sav_file").setInputFiles({name:"Vault3.sav",mimeType:"text/plain",buffer:Buffer.from(damagedEncoded)});
      await page.waitForFunction(() => document.getElementById("presetSaveName").value === "Vault3.sav" && angular.element(document.body).scope().fileName === "Vault3.sav");
      await page.getByRole("button",{name:/^Dwellers/}).click();
      await page.locator(".record-list:visible .list-group-item").first().click();
      await page.getByRole("button",{name:"Repair pet"}).click();
      await visible(page.locator(".pet-name:visible"));
      await page.getByRole("button",{name:"Tools",exact:true}).click();
      await page.getByRole("link",{name:/Save decryptor/}).click();
      await visible(page.getByRole("heading",{name:"Convert a save file"}));
      await visible(page.locator("#sav_file2"));
      await visible(page.locator("#json_file2"));
      await noOverflow(page,width + " decryptor");
      assert.deepEqual(errors, [], "browser errors at " + width);
      if(width===1440){
        await page.goto(url+"/?view=tools");
        await visible(page.getByRole("heading", {name:"Terminal tools", exact:true}));
        await visible(page.locator("#our-resources"));
        await page.locator("#vault-tab").click();
        const resourcesURL = page.url();
        await page.locator(".footer-links").getByRole("link", {name:"Our resources", exact:true}).click();
        await visible(page.locator("#our-resources"));
        assert.equal(page.url(), resourcesURL, "The resources footer link navigates within the current editor");
        await page.goto(url+"/?view=about");
        await visible(page.getByRole("heading",{name:"About",exact:true}));
        await visible(page.getByText("[OK] Local project archive loaded.",{exact:true}));
        // Treat even unexpected raw HTML as text; reject unsafe link schemes.
        await page.route("**/CHANGELOG.md",route=>route.fulfill({status:200,contentType:"text/plain",body:"# Fallout Shelter Save Editor Changelog\n\n<img src=x onerror=alert(1)>\n\n[Unsafe](javascript:alert(1))"}));
        await page.reload();
        await visible(page.getByText("[OK] Local project archive loaded.",{exact:true}));
        assert.equal(await page.locator("#about-archive img, #about-archive a").count(),0);
        await page.unroute("**/CHANGELOG.md");
        await page.route("**/CHANGELOG.md",route=>route.fulfill({status:404,body:"Not found"}));
        await page.reload();
        await visible(page.getByText(/Local archive unavailable/));
        await visible(page.getByRole("link",{name:"Changelog on GitHub"}));
        await page.unroute("**/CHANGELOG.md");
        await page.goto(url+"/disclaimer.html");
        await visible(page.getByRole("heading",{name:"Disclaimer and Justification"}));
        await page.goto(url+"/SaveDecrypt.html");
        await visible(page.getByRole("heading",{name:"Convert a save file"}));
      }
      console.log("PASS " + width + "px: upload, edit, recipes, navigation, export round-trip, reopen, decryptor, overflow");
      await page.close();
    }
    assert.deepEqual(accessibilityFailures, [], "WCAG accessibility violations in sampled views");
  } finally { await browser.close(); server.close(); }
}
main().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
