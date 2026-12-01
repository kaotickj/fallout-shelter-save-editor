/* Android-only adapter: standard web saveAs calls route to ACTION_CREATE_DOCUMENT. */
(function () {
 "use strict";
 if (!window.AndroidVaultExport) return;
 window.saveAs=function(blob,name){
   const bridge=window.AndroidVaultExport;
   const reader=new FileReader();
   reader.onerror=()=>alert("Unable to read the generated file.");
   reader.onload=()=>{
     let begun=false;
     try{
       if(!bridge.begin(String(name),String(blob.type||"")))throw Error("An export is already open or the filename is invalid.");
       begun=true;
       const text=String(reader.result);
       for(let i=0;i<text.length;i+=32768)if(!bridge.append(text.slice(i,i+32768)))throw Error("Export exceeds the supported size.");
       if(!bridge.finish())throw Error("Unable to open the document picker.");
     }catch(error){if(begun)bridge.abort();alert(error.message);}
   };
   reader.readAsText(blob,"UTF-8");
 };
})();
