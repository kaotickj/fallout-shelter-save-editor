// Keep license notices and the exact corresponding source with native artifacts.
"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,".."),argument=process.argv[2];
if(!argument||process.argv.length!==3)throw Error("Usage: node scripts/prepare-distribution.js <artifact-directory>");
const target=path.resolve(root,argument),relative=path.relative(root,target);
if(!relative||relative===".."||relative.startsWith(".."+path.sep)||path.isAbsolute(relative))throw Error("Artifact directory must be inside the repository and separate from its root");
if(!fs.existsSync(target)||!fs.statSync(target).isDirectory())throw Error("Collect native packages into the artifact directory first");
function git(args){return execFileSync("git",args,{cwd:root,encoding:"utf8"});}
const commit=git(["rev-parse","HEAD"]).trim();
if(!/^[a-f0-9]{40}$/.test(commit))throw Error("Cannot identify the source commit");
// Refuse to identify an archive as the build's source after tracked inputs change.
git(["diff","--quiet","HEAD","--"]);
for(const name of ["LICENSE","NOTICE.md","THIRD_PARTY_NOTICES.md","LICENSES"]){
 git(["cat-file","-e",commit+":"+name]);
 const destination=path.join(target,name);
 fs.rmSync(destination,{recursive:true,force:true});
 fs.cpSync(path.join(root,name),destination,{recursive:true});
}
const archive="Corresponding-Source.zip";
git(["archive","--format=zip","--prefix=fallout-shelter-save-editor/","--output="+path.join(target,archive),commit]);
const repository="https://github.com/kaotickj/fallout-shelter-save-editor";
const instructions=[
 "Fallout Shelter Save Editor corresponding source",
 "Source commit: "+commit,
 "Archive: "+archive,
 "The archive contains the complete tracked repository used for this build, including native wrappers and build scripts.",
 "Pinned source: "+repository+"/tree/"+commit,
 "Build instructions: "+repository+"/blob/"+commit+"/docs/native-builds.md",
 "See LICENSE, NOTICE.md, THIRD_PARTY_NOTICES.md and LICENSES/ for the applicable terms and attribution."
];
if(fs.existsSync(path.join(target,"npm-lock.json")))instructions.push("Desktop build dependency versions are in npm-lock.json. Copy it to platforms/desktop/package-lock.json in the unpacked source before installing dependencies.");
fs.writeFileSync(path.join(target,"SOURCE.txt"),instructions.join("\n")+"\n");
function files(directory){
 return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
  const file=path.join(directory,entry.name);
  if(entry.isDirectory())return files(file);
  if(!entry.isFile())throw Error("Unexpected artifact entry: "+entry.name);
  return [file];
 });
}
const sums=files(target).filter(file=>path.relative(target,file)!=="SHA256SUMS.txt").sort().map(file=>{
 const name=path.relative(target,file).split(path.sep).join("/");
 return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")+"  "+name;
});
fs.writeFileSync(path.join(target,"SHA256SUMS.txt"),sums.join("\n")+"\n");
console.log("Prepared native distribution notices and source for "+commit);
