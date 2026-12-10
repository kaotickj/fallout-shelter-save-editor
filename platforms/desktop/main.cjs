"use strict";
const {app,BrowserWindow,protocol,session,shell}=require("electron");
const fs=require("node:fs/promises"),path=require("node:path");
const origin="vault://editor", smoke=process.argv.includes("--smoke-test");
const radioStreams=["https://goodneighborblues.com/radio-stream","https://metalfixradio.com/radio-stream"];
// These links open in the system browser, never as remote editor resources.
const creatorWebsites=["https://plagued-mods.com/","https://goodneighborblues.com/","https://metalfixradio.com/"];
protocol.registerSchemesAsPrivileged([{scheme:"vault",privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
const types={".md":"text/plain; charset=utf-8",".txt":"text/plain; charset=utf-8",".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"application/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".png":"image/png",".webp":"image/webp",".wav":"audio/wav",".ico":"image/x-icon",".svg":"image/svg+xml",".woff":"font/woff",".woff2":"font/woff2",".ttf":"font/ttf",".eot":"application/vnd.ms-fontobject"};
const csp="default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' "+radioStreams.join(" ")+"; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
function trusted(raw){try{const u=new URL(raw);return u.protocol==="vault:"&&u.hostname==="editor"&&!u.port&&!u.username&&!u.password;}catch{return false;}}
function radioMedia(request){return request.method==="GET"&&request.resourceType==="media"&&radioStreams.includes(request.url);}
function external(raw){try{const u=new URL(raw);if(u.protocol==="https:"&&(u.hostname==="github.com"||(u.hostname==="robot9706.github.io"&&u.pathname.startsWith("/FSSE/"))||creatorWebsites.includes(u.href))&&!u.username&&!u.password&&!u.port)void shell.openExternal(u.href);}catch{}}
app.whenReady().then(async()=>{
 const root=path.join(__dirname,"web");
 protocol.handle("vault",async request=>{
  try{
   if(!trusted(request.url)||request.method!=="GET")return new Response("Forbidden",{status:403});
   const u=new URL(request.url),relative=decodeURIComponent(u.pathname).replace(/^\/+/, "")||"index.html";
   if(!/^(?:index\.html|SaveDecrypt\.html|disclaimer\.html|CHANGELOG\.md|LICENSE|NOTICE\.md|THIRD_PARTY_NOTICES\.md|LICENSES\/[A-Za-z0-9_.-]+\.txt|favicon\.ico|bg\.png|fallout-shelter-save-editor\.png|(?:css|js|fonts|presets|assets)\/[A-Za-z0-9_./-]+)$/.test(relative)||relative.split("/").some(p=>p===".."||p==="."))return new Response("Not found",{status:404});
   const file=path.resolve(root,relative);if(!file.startsWith(root+path.sep))return new Response("Forbidden",{status:403});
   return new Response(await fs.readFile(file),{headers:{"Content-Type":relative==="LICENSE"?"text/plain; charset=utf-8":types[path.extname(file)]||"application/octet-stream","Content-Security-Policy":csp,"X-Content-Type-Options":"nosniff"}});
  }catch{return new Response("Not found",{status:404});}
 });
 const ses=session.defaultSession;
 ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
 ses.setPermissionCheckHandler(()=>false);
 ses.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!(trusted(details.url)||radioMedia(details)||details.url.startsWith("blob:"+origin+"/")||details.url.startsWith("data:"))}));
 ses.on("will-download",(_event,item)=>{
  const name=path.basename(item.getFilename()).replace(/[\x00-\x1f]/g,"_");
  if(!/\.(sav|dat|json|csv|bkp)$/i.test(name)&&!/^ultracite-(?:free-(?:lunchbox|caps|uniform)|pass-reward)\.zip$/.test(name)){item.cancel();return;}
  item.setSaveDialogOptions({title:"Export vault file",defaultPath:path.join(app.getPath("documents"),name)});
 });
 const win=new BrowserWindow({width:1280,height:900,minWidth:360,minHeight:480,show:!smoke,autoHideMenuBar:true,backgroundColor:"#040904",webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false}});
 win.removeMenu();
 win.webContents.setWindowOpenHandler(({url})=>{external(url);return {action:"deny"};});
 win.webContents.on("will-navigate",(event,url)=>{if(!trusted(url)){event.preventDefault();external(url);}});
 win.webContents.on("will-redirect",(event,url)=>{if(!trusted(url))event.preventDefault();});
 win.webContents.on("will-attach-webview",event=>event.preventDefault());
 win.webContents.on("render-process-gone",()=>{if(smoke)app.exit(1);});
 if(smoke)setTimeout(()=>app.exit(1),30000).unref();
 await win.loadURL(origin+"/index.html");
 if(smoke){
  const result=await win.webContents.executeJavaScript(`(async()=>{
   const f=await document.fonts.load('20px "Vault CRT"',"TERMINAL");
   const s=angular.element(document.body).scope();
   const end=Date.now()+8000;
   while(!document.getElementById("about-archive").querySelector("h3")&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,100));
   const archive=document.getElementById("about-archive");
   // Verify the local protocol serves the artwork, audio and radio module,
   // without starting either public stream during the packaged smoke test.
   const media=await Promise.all([
    ["assets/images/wasteland-vault.webp","image/webp"],
    ["assets/audio/power.wav","audio/wav"],
    ["js/terminal-radio.js","application/javascript; charset=utf-8"],
    ["css/terminal-radio.css","text/css; charset=utf-8"],
    ["LICENSE","text/plain; charset=utf-8"],
    ["NOTICE.md","text/plain; charset=utf-8"],
    ["THIRD_PARTY_NOTICES.md","text/plain; charset=utf-8"],
    ["LICENSES/MobileSam-MIT.txt","text/plain; charset=utf-8"]
   ].map(async([file,type])=>{
    const response=await fetch(file);
    return response.ok&&response.headers.get("Content-Type")===type&&(await response.arrayBuffer()).byteLength>0;
   }));
   const licenses=document.getElementById("about-licenses"),selection=document.getElementById("license-document");
   selection.value="LICENSES/MobileSam-MIT.txt";
   licenses.open=true;
   const licenseEnd=Date.now()+8000;
   while(!document.getElementById("license-text").textContent.includes("Samuel Dionne")&&Date.now()<licenseEnd)await new Promise(resolve=>setTimeout(resolve,100));
   const notice=document.getElementById("license-text").textContent;
   return !!(media.every(Boolean)&&notice.includes("Samuel Dionne")&&notice.includes("Permission is hereby granted")&&archive.textContent.includes("MobileSam")&&archive.textContent.includes("v0.1.0 Native Preview")&&f.length&&s&&s.section==="vault"&&typeof encrypt==="function"&&typeof saveAs==="function"&&document.getElementById("sav_file2")&&document.getElementById("json_file2"));
  })()`);
  console.log("Packaged desktop smoke: "+result);app.exit(result?0:1);
 }
}).catch(error=>{console.error(error);app.exit(1);});
app.on("window-all-closed",()=>app.quit());
