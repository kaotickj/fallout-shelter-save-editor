/* Android-only adapter: preserve Blob bytes through ACTION_CREATE_DOCUMENT. */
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
       const data=String(reader.result),comma=data.indexOf(",");
       if(comma<0||!/^data:[^,]*;base64,$/.test(data.slice(0,comma+1)))throw Error("Unable to encode the generated file.");
       if(typeof bridge.beginBinary!=="function")throw Error("This app needs an update to export files without changing their bytes.");
       if(!bridge.beginBinary(String(name),String(blob.type||"")))throw Error("An export is already open or the filename is invalid.");
       begun=true;
       const base64=data.slice(comma+1);
       // Each full chunk contains whole base64 groups for native decoding.
       for(let i=0;i<base64.length;i+=32768)if(!bridge.append(base64.slice(i,i+32768)))throw Error("Export exceeds the supported size or contains invalid data.");
       if(!bridge.finish())throw Error("Unable to open the document picker.");
     }catch(error){if(begun)bridge.abort();alert(error.message);}
   };
   reader.readAsDataURL(blob);
 };
})();
