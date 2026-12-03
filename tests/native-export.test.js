"use strict";
// Exercise the production download handler and Android text adapter with
// synthetic content. Native dialog rendering is covered by device testing.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"..");

async function testDesktopDownloads(){
  const events=new Map();
  let boot;
  const electron={
    app:{
      whenReady(){return {then(callback){boot=Promise.resolve().then(callback);return boot;}};},
      getPath(name){assert.equal(name,"documents");return path.join(root,"synthetic-documents");},
      on(){},quit(){},exit(code){throw Error("Unexpected desktop exit: "+code);}
    },
    protocol:{registerSchemesAsPrivileged(){},handle(){}},
    session:{defaultSession:{
      setPermissionRequestHandler(){},setPermissionCheckHandler(){},
      webRequest:{onBeforeRequest(){}},on(name,callback){events.set(name,callback);}
    }},
    shell:{openExternal(){throw Error("Unexpected external navigation");}},
    BrowserWindow:class{
      constructor(){this.webContents={setWindowOpenHandler(){},on(){}};}
      removeMenu(){}
      async loadURL(url){assert.equal(url,"vault://editor/index.html");}
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(root,"platforms/desktop/main.cjs"),"utf8"),{
    require(name){return name==="electron"?electron:require(name);},
    __dirname:path.join(root,"platforms/desktop"),process:{argv:[]},URL,Response,console
  });
  await boot;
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
  for(const name of ["spd.dat","spd-edited.dat","SPD.DAT","Vault1.sav","vault.json","vault-dwellers.csv"]){
    const result=inspect(name);
    assert.equal(result.cancelled,false,"Supported export cancelled: "+name);
    assert.equal(result.options.defaultPath,path.join(root,"synthetic-documents",name));
  }
  for(const name of ["spd.dat.exe","spd.dat.bkp","page.html","code.js","notes.txt","no-extension"]){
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
  const result={begins:[],chunks:[],finished:0,aborted:0,alerts:[]};
  let reading;
  const window={AndroidVaultExport:{
    begin(filename,type){result.begins.push({filename,type});return failure!=="begin";},
    append(chunk){result.chunks.push(chunk);return failure!=="append";},
    finish(){result.finished++;return failure!=="finish";},
    abort(){result.aborted++;}
  }};
  class FileReader{
    readAsText(file,encoding){
      assert.equal(encoding,"UTF-8");
      reading=file.text().then(text=>{this.result=text;this.onload();});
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
  assert.equal(exported.chunks.join(""),payload,"Chunking must preserve the encrypted text exactly");
  assert.equal(exported.finished,1);
  assert.equal(exported.aborted,0);
  assert.deepEqual(exported.alerts,[]);
  for(const [name,type,content] of [
    ["Vault1.sav","text/plain",payload],
    ["vault.json","application/json",'{"name":"Café 测试 😀"}'],
    ["vault-dwellers.csv","text/csv","name,level\nCafé,50\n"]
  ]){
    const result=await runAndroidAdapter(new Blob([content],{type}),name);
    assert.deepEqual(result.begins,[{filename:name,type}]);
    assert.equal(result.chunks.join(""),content);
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
}

(async()=>{
  await testDesktopDownloads();
  await testAndroidTransport();
  console.log("PASS: native .dat export handling, existing formats, rejected extensions, and exact Android chunk transport");
})().catch(error=>{console.error(error);process.exitCode=1;});
