/* In-terminal conversion, using the editor's existing AES and FileSaver libraries.
 * Never calls edit(), changes the active vault, or accesses a network service. */
(function () {
  "use strict";
  var status=document.getElementById("conversion-status"), busy=false;
  function report(message,error){status.textContent=message;status.classList.toggle("terminal-error",!!error);}
  function convert(event){
    var input=event.currentTarget,file=input.files&&input.files[0], decrypting=input.id==="sav_file2";
    input.value="";
    if(!file)return;
    if(busy){report("[BUSY] Wait for the current conversion to finish.",true);return;}
    if(file.size>30000000){report("[ERROR] File exceeds 30 MB.",true);return;}
    busy=true;report("[WORKING] "+file.name);
    var reader=new FileReader();
    reader.onerror=function(){busy=false;report("[ERROR] Could not read the file.",true);};
    reader.onload=function(){
      try{
        var result,filename,mime;
        if(decrypting){
          var bits=sjcl.mode.cbc.decrypt(new sjcl.cipher.aes(key),sjcl.codec.base64.toBits(reader.result),iv);
          result=saveJSON.stringify(saveJSON.parse(sjcl.codec.utf8String.fromBits(bits)),true);
          filename=file.name.replace(/\.sav$/i,"")+".json";mime="application/json";
        }else{
          var compact=saveJSON.stringify(saveJSON.parse(reader.result));
          result=sjcl.codec.base64.fromBits(sjcl.mode.cbc.encrypt(new sjcl.cipher.aes(key),sjcl.codec.utf8String.toBits(compact),iv));
          filename=file.name.replace(/\.json$/i,"")+".sav";mime="text/plain";
        }
        saveAs(new Blob([result],{type:mime}),filename);
        report("[OK] "+filename+" generated. Active vault unchanged.");
      }catch(e){report("[ERROR] "+(e.message||String(e)),true);}
      finally{busy=false;}
    };
    reader.readAsText(file);
  }
  document.getElementById("sav_file2").addEventListener("change",convert);
  document.getElementById("json_file2").addEventListener("change",convert);
})();
