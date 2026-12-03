// Copy only the web runtime into the packaging directories.
"use strict";
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const platform=process.argv[2];
if(!["desktop","android"].includes(platform))throw Error("Usage: node scripts/stage-platform.js desktop|android");
const target=platform==="desktop"?path.join(root,"platforms/desktop/web"):path.join(root,"platforms/android/app/src/main/assets");
fs.rmSync(target,{recursive:true,force:true});fs.mkdirSync(target,{recursive:true});
for(const name of ["index.html","SaveDecrypt.html","disclaimer.html","favicon.ico","bg.png","fallout-shelter-save-editor.png","LICENSE","CHANGELOG.md","css","fonts","js","presets"]){
 fs.cpSync(path.join(root,name),path.join(target,name),{recursive:true});
}
if(platform==="android"){
 fs.copyFileSync(path.join(root,"platforms/android/native-save.js"),path.join(target,"js/native-save.js"));
 const file=path.join(target,"index.html"),html=fs.readFileSync(file,"utf8"),anchor='<script src="js/FileSaver.js"></script>';
 if(!html.includes(anchor))throw Error("FileSaver script anchor missing");
 fs.writeFileSync(file,html.replace(anchor,anchor+'\n  <script src="js/native-save.js"></script>'));
}
console.log("Staged "+platform+" runtime: "+target);
