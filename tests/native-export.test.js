"use strict";
// Exercise the production desktop navigation/download handlers and Android byte adapter with
// synthetic content. Native dialog rendering is covered by device testing.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"..");

async function testDesktopDownloads(){
  const events=new Map(),navigation=new Map(),opened=[];
  let boot,openWindow,request;
  const electron={
    app:{
      whenReady(){return {then(callback){boot=Promise.resolve().then(callback);return boot;}};},
      getPath(name){assert.equal(name,"documents");return path.join(root,"synthetic-documents");},
      on(){},quit(){},exit(code){throw Error("Unexpected desktop exit: "+code);}
    },
    protocol:{registerSchemesAsPrivileged(){},handle(){}},
    session:{defaultSession:{
      setPermissionRequestHandler(){},setPermissionCheckHandler(){},
      webRequest:{onBeforeRequest(callback){request=callback;}},on(name,callback){events.set(name,callback);}
    }},
    shell:{openExternal(url){opened.push(url);}},
    BrowserWindow:class{
      constructor(){this.webContents={setWindowOpenHandler(callback){openWindow=callback;},on(name,callback){navigation.set(name,callback);}};}
      removeMenu(){}
      async loadURL(url){assert.equal(url,"vault://editor/index.html");}
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(root,"platforms/desktop/main.cjs"),"utf8"),{
    require(name){return name==="electron"?electron:require(name);},
    __dirname:path.join(root,"platforms/desktop"),process:{argv:[]},URL,Response,console
  });
  await boot;
  assert.deepEqual(opened,[],"Starting the editor must not open a website");
  const allowed=[
    "https://github.com/kaotickj/plagues-voice-studio",
    "https://plagued-mods.com/","https://goodneighborblues.com/","https://metalfixradio.com/",
    "https://github.com/kaotickj/fallout-shelter-save-editor",
    "https://robot9706.github.io/FSSE/"
  ];
  const blocked=[
    "http://plagued-mods.com/","https://plagued-mods.com/mods",
    "https://plagued-mods.com/?redirect=https://example.com/",
    "https://plagued-mods.com/#other","https://www.plagued-mods.com/",
    "https://plagued-mods.com.example.com/","https://plagued-mods.com:8443/",
    "https://user@plagued-mods.com/","https://user:password@goodneighborblues.com/",
    "https://goodneighborblues.com/radio-stream","https://metalfixradio.com/radio-stream",
    "https://metalfixradio.com/scripts/app.js","https://example.com/",
    "https://user@github.com/kaotickj/plagues-voice-studio",
    "https://robot9706.github.io/other/","file:///tmp/resource.html","javascript:alert(1)","invalid URL"
  ];
  for(const url of allowed.concat(blocked)){
    const expected=allowed.includes(url)?[url]:[];
    let prior=opened.length;
    assert.equal(openWindow({url}).action,"deny","External links must not create an editor window");
    assert.deepEqual(opened.slice(prior),expected,"New-window link handoff: "+url);
    prior=opened.length;
    let prevented=false;
    navigation.get("will-navigate")({preventDefault(){prevented=true;}},url);
    assert.equal(prevented,true,"External navigation must not replace the editor: "+url);
    assert.deepEqual(opened.slice(prior),expected,"Top-level link handoff: "+url);
  }
  let prevented=false,prior=opened.length;
  navigation.get("will-navigate")({preventDefault(){prevented=true;}},"vault://editor/index.html?view=decryptor");
  assert.equal(prevented,false,"Local utility navigation remains available");
  assert.equal(opened.length,prior);
  navigation.get("will-redirect")({preventDefault(){prevented=true;}},allowed[1]);
  assert.equal(prevented,true,"A redirect must not become an external-browser handoff");
  assert.equal(opened.length,prior);
  function cancelled(url,resourceType="mainFrame",method="GET"){
    let result;
    request({url,resourceType,method},value=>{result=value.cancel;});
    return result;
  }
  for(const url of allowed){
    assert.equal(cancelled(url),true,"Website HTML must remain blocked inside the editor");
    assert.equal(cancelled(url,"script"),true,"Website exception must not permit remote code");
    assert.equal(cancelled(url,"xhr","POST"),true,"Website exception must not permit uploads");
  }
  for(const url of ["https://goodneighborblues.com/radio-stream","https://metalfixradio.com/radio-stream"]){
    assert.equal(cancelled(url,"media"),false,"Existing radio media request remains available");
    assert.equal(cancelled(url),true,"Radio stream cannot become an editor page");
    assert.equal(cancelled(url,"script"),true);
    assert.equal(cancelled(url,"media","POST"),true);
  }
  const download=events.get("will-download");
  assert.equal(typeof download,"function");
  function inspect(filename){
    const result={cancelled:false,options:null};
    download({}, {
      getFilename(){return filename;},cancel(){result.cancelled=true;},
      setSaveDialogOptions(options){result.options=options;}
    });
    return result;
  }
  for(const name of ["spd.dat","spd-edited.dat","SPD.DAT","Vault1.sav","Vault1.sav.bkp","spd.dat.bkp","vault.json","vault-dwellers.csv","ultracite-free-lunchbox.zip","ultracite-free-caps.zip","ultracite-free-uniform.zip","ultracite-pass-reward.zip"]){
    const result=inspect(name);
    assert.equal(result.cancelled,false,"Supported export cancelled: "+name);
    assert.equal(result.options.defaultPath,path.join(root,"synthetic-documents",name));
  }
  for(const name of ["spd.dat.exe","Vault1.bkp.exe","page.html","code.js","notes.txt","other.zip","ultracite-free-lunchbox.zip.exe","ultracite-free-caps.zip.exe","ultracite-free-uniform.zip.exe","no-extension"]){
    const result=inspect(name);
    assert.equal(result.cancelled,true,"Unsupported export accepted: "+name);
    assert.equal(result.options,null);
  }
  assert.equal(inspect(path.join("nested","spd-edited.dat")).options.defaultPath,
    path.join(root,"synthetic-documents","spd-edited.dat"),"Download must use the basename");
  assert.equal(inspect("sp\u0000d.dat").options.defaultPath,
    path.join(root,"synthetic-documents","sp_d.dat"),"Control characters must remain sanitized");
}

async function runAndroidAdapter(blob,name,failure){
  const result={begins:[],chunks:[],bytes:[],finished:0,aborted:0,alerts:[]};
  let reading;
  const window={AndroidVaultExport:{
    begin(){assert.fail("Original downloads must never use the lossy text bridge");},
    beginBinary(filename,type){result.begins.push({filename,type});return failure!=="begin";},
    append(chunk){
      result.chunks.push(chunk);
      if(failure==="append")return false;
      // Decode independently, as the Java bridge does for each complete group.
      const bytes=Buffer.from(chunk,"base64");
      assert.equal(bytes.toString("base64"),chunk,"Bridge chunks must be canonical independent base64");
      result.bytes.push(bytes);
      return true;
    },
    finish(){result.finished++;return failure!=="finish";},
    abort(){result.aborted++;}
  }};
  if(failure==="legacy")delete window.AndroidVaultExport.beginBinary;
  class FileReader{
    readAsText(){assert.fail("Reading as text would strip a BOM and replace invalid UTF-8");}
    readAsDataURL(file){
      reading=file.arrayBuffer().then(bytes=>{
        if(failure==="read"){this.onerror();return;}
        this.result=failure==="url"?"invalid URL":"data:"+(file.type||"application/octet-stream")+";base64,"+Buffer.from(bytes).toString("base64");
        this.onload();
      });
    }
  }
  vm.runInNewContext(fs.readFileSync(path.join(root,"platforms/android/native-save.js"),"utf8"),{
    window,FileReader,alert(message){result.alerts.push(message);}
  });
  window.saveAs(blob,name);
  await reading;
  return result;
}

async function testAndroidTransport(){
  // Longer than multiple bridge chunks; include every base64 symbol.
  const payload=Buffer.from(Array.from({length:100001},(_,i)=>i%256)).toString("base64");
  const blob=new Blob([payload],{type:"application/octet-stream"});
  const exported=await runAndroidAdapter(blob,"spd-edited.dat");
  assert.deepEqual(exported.begins,[{filename:"spd-edited.dat",type:"application/octet-stream"}]);
  assert.ok(exported.chunks.length>2);
  assert.ok(exported.chunks.every(chunk=>chunk.length<=32768));
  assert.ok(exported.chunks.every(chunk=>chunk.length%4===0));
  assert.deepEqual(Buffer.concat(exported.bytes),Buffer.from(payload),"Chunking must preserve the encrypted text exactly");
  assert.equal(exported.finished,1);
  assert.equal(exported.aborted,0);
  assert.deepEqual(exported.alerts,[]);
  for(const [name,type,content] of [
    ["Vault1.sav","text/plain",payload],
    ["vault.json","application/json",'{"name":"Café 测试 😀"}'],
    ["vault-dwellers.csv","text/csv","\ufeffname,level\r\nCafé,50\r\n"],
    ["Vault1.sav.bkp","application/octet-stream",Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from('{"name":"测试"}\r\n')])],
    ["original.bkp","application/octet-stream",Buffer.from(Array.from({length:100003},(_,i)=>i%256))],
    ["empty.json","application/json",Buffer.alloc(0)],
    ["ultracite-free-lunchbox.zip","application/zip",Buffer.from([0x50,0x4b,0x03,0x04,0,0xff])],
    ["ultracite-free-caps.zip","application/zip",Buffer.from([0x50,0x4b,0x03,0x04,0xff,0])],
    ["ultracite-free-uniform.zip","application/zip",Buffer.from([0x50,0x4b,0x03,0x04,0xff,0xff])],
    ["ultracite-pass-reward.zip","application/zip",Buffer.from([0x50,0x4b,0x03,0x04,0x10,0x00])]
  ]){
    const result=await runAndroidAdapter(new Blob([content],{type}),name);
    assert.deepEqual(result.begins,[{filename:name,type}]);
    assert.deepEqual(Buffer.concat(result.bytes),Buffer.from(content),"Native bytes differ for "+name);
    assert.equal(result.finished,1);
    assert.deepEqual(result.alerts,[]);
  }
  for(const length of [1,2,3,24575,24576,24577,49152,49153]){
    const bytes=Buffer.alloc(length,0xff);
    const result=await runAndroidAdapter(new Blob([bytes]),"boundary.bkp");
    assert.deepEqual(Buffer.concat(result.bytes),bytes,"Chunk boundary changed original bytes at "+length);
    assert.equal(result.finished,1);
    assert.deepEqual(result.alerts,[]);
  }
  for(const failure of ["begin","append","finish"]){
    const result=await runAndroidAdapter(blob,"spd-edited.dat",failure);
    assert.equal(result.alerts.length,1,"A rejected bridge operation must report failure");
    assert.equal(result.aborted,failure==="begin"?0:1);
    if(failure==="begin")assert.equal(result.chunks.length,0);
    if(failure!=="finish")assert.equal(result.finished,0);
  }
  for(const failure of ["legacy","read","url"]){
    const result=await runAndroidAdapter(blob,"Vault1.sav.bkp",failure);
    assert.equal(result.alerts.length,1);
    assert.equal(result.begins.length,0);
    assert.equal(result.chunks.length,0);
    assert.equal(result.finished,0);
    assert.equal(result.aborted,0,"A failed preflight must not abort another active export");
  }
}

(async()=>{
  await testDesktopDownloads();
  await testAndroidTransport();
  console.log("PASS: exact website handoffs, unchanged remote-resource restrictions, native export formats, exact Android binary chunks and failed-transfer handling");
})().catch(error=>{console.error(error);process.exitCode=1;});
