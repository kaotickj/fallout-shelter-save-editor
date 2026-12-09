// Copy only the web runtime into the packaging directories.
"use strict";
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const platform=process.argv[2];
if(!["desktop","android"].includes(platform))throw Error("Usage: node scripts/stage-platform.js desktop|android");
const target=platform==="desktop"?path.join(root,"platforms/desktop/web"):path.join(root,"platforms/android/app/src/main/assets");
fs.rmSync(target,{recursive:true,force:true});fs.mkdirSync(target,{recursive:true});
for(const name of ["index.html","SaveDecrypt.html","disclaimer.html","favicon.ico","bg.png","fallout-shelter-save-editor.png","LICENSE","NOTICE.md","THIRD_PARTY_NOTICES.md","LICENSES","CHANGELOG.md","css","fonts","js","presets","assets"]){
 fs.cpSync(path.join(root,name),path.join(target,name),{recursive:true});
}
// These assets are also needed when the terminal runs without a network in a
// native wrapper. Fail staging rather than ship a partially themed interface.
const terminalAssets=["css/vault-plan.css","js/vault-plan.js","js/new-vault-assignments.js","js/new-vault.js","js/vault-plan-ui.js","presets/PlannerStarter.json","css/pipboy.css","js/pipboy-interface.js","js/pipboy-audio.js","js/terminal-licenses.js",
 "js/vault-room-capacity.js","js/vault-room-move.js","js/vault-room-move-controller.js",
 "css/terminal-radio.css","js/terminal-radio.js",
 "css/seasonal.css","js/season-catalog.js","js/ultracite-season-catalog.js","js/season-ops.js","js/season-controller.js",
 "css/edit-session.css","js/backup-files.js","js/edit-history.js","js/edit-session.js",
 "js/vault-json.js","js/vault-json-controller.js",
 "css/handy.css","js/handy-ops.js","js/handy-controller.js",
 "css/family.css","js/family-ops.js","js/family-controller.js",
 "js/vault-tasks.js","js/family-timers.js","js/family-timers-controller.js",
 "js/activity-timer-data.js","js/activity-timer-ops.js","js/activity-timer-controller.js",
 "css/dweller-batch.css","js/dweller-batch.js","js/dweller-batch-catalog.js","js/dweller-batch-controller.js",
 "js/dweller-admission.js","js/dweller-admission-controller.js",
 "js/legacy-number.js",
 "js/dweller-loadouts.js","js/dweller-loadouts-controller.js",
 "js/gear-favorites.js",
 "js/pet-customization.js","js/pet-customization-controller.js",
 "js/inventory-batch.js","js/inventory-batch-controller.js",
 "js/quest-paths.js","js/quest-paths-controller.js",
 "js/save-health.js","js/save-health-controller.js",
 "js/dweller-carry.js","js/dweller-carry-controller.js",
 "js/wasteland-travel.js","js/wasteland-travel-controller.js",
 "js/quest-travel-catalog.js","js/quest-travel.js",
 "js/daily-reward-ops.js","js/daily-reward-controller.js",
 "js/dweller-location.js",
 "js/objective-catalog.js",
 "assets/images/wasteland-vault.webp","assets/images/vault-technician.webp",
 ...["power","select","error","save","rotary","tab"].map(name=>"assets/audio/"+name+".wav")];
for(const name of terminalAssets){
 const staged=path.join(target,name);
 if(!fs.existsSync(staged)||fs.statSync(staged).size===0)throw Error("Missing terminal asset: "+name);
}
if(platform==="android"){
 fs.copyFileSync(path.join(root,"platforms/android/native-save.js"),path.join(target,"js/native-save.js"));
 const file=path.join(target,"index.html"),html=fs.readFileSync(file,"utf8"),anchor='<script src="js/FileSaver.js"></script>';
 if(!html.includes(anchor))throw Error("FileSaver script anchor missing");
 fs.writeFileSync(file,html.replace(anchor,anchor+'\n  <script src="js/native-save.js"></script>'));
}
console.log("Staged "+platform+" runtime: "+target);
