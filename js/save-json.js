/* Exact numeric token preservation for the legacy number-based Angular editor.
 * All parsing and serialization are local; no dependence on JSON.rawJSON or
 * the optional JSON.parse reviver source argument. */
var saveJSON = (function () {
  "use strict";
  var metadata = new WeakMap(), own = (o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  var numeric = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  var quoted = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
  function parse(source) {
    if(typeof source!=="string")throw Error("Expected JSON text.");
    var i=0, root;
    function bad(){throw Error("Invalid or unsupported JSON at offset "+i+".");}
    function ws(){while(i<source.length&&/[ \t\r\n]/.test(source[i]))i++;}
    function string(){quoted.lastIndex=i;var m=quoted.exec(source);if(!m)bad();i=quoted.lastIndex;return JSON.parse(m[0]);}
    function value(depth,parent,k){
      if(depth>256)throw Error("JSON nesting exceeds safe limit.");
      ws();var ch=source[i],m,o,meta;
      if(ch==="{"||ch==="["){
        var array=ch==="[",end=array?"]":"}";o=array?[]:{};meta={numbers:new Map(),originalHash:false,arraySnapshot:null};metadata.set(o,meta);i++;ws();
        if(source[i]!==end){
          for(;;){
            var key=array?String(o.length):string();
            if(!array){if(own(o,key))throw Error("Duplicate JSON key: "+key);ws();if(source[i++]!==":")bad();}
            var v=value(depth+1,o,key);
            Object.defineProperty(o,key,{value:v,writable:true,enumerable:true,configurable:true});
            ws();if(source[i]===end)break;if(source[i++]!==",")bad();ws();
          }
        }
        i++;meta.originalHash=own(o,"$$hashKey");
        if(array&&meta.numbers.size)meta.arraySnapshot=o.slice();
        return o;
      }
      if(ch==='"')return string();
      for(var literal of ["true","false","null"]){if(source.startsWith(literal,i)){i+=literal.length;return JSON.parse(literal);}}
      numeric.lastIndex=i;m=numeric.exec(source);if(!m)bad();i=numeric.lastIndex;
      var raw=m[0],n=Number(raw);if(!Number.isFinite(n))throw Error("Number exceeds editor range.");
      if(JSON.stringify(n)!==raw||(Number.isInteger(n)&&!Number.isSafeInteger(n))){
        if(!parent)throw Error("Precision-sensitive scalar root is unsupported.");
        metadata.get(parent).numbers.set(k,{raw:raw,value:n});
      }
      return n;
    }
    root=value(0,null,null);ws();if(i!==source.length)bad();return root;
  }
  function numberToken(parent,key,value){
    var meta=parent&&metadata.get(parent),record=meta&&meta.numbers.get(String(key));
    if(record&&Object.is(record.value,value))return record.raw;
    if(!Number.isFinite(value))throw Error("Cannot export a non-finite number.");
    if(Number.isInteger(value)&&!Number.isSafeInteger(value))throw Error("Unsafe integer edit; use an exact integer operation.");
    return JSON.stringify(value);
  }
  function exactInteger(parent,key){
    var n=parent[key];if(!Number.isInteger(n))throw Error("Not an integer.");
    var raw=numberToken(parent,key,n);
    if(!/^-?\d+$/.test(raw))throw Error("Unsupported exact integer notation.");
    return BigInt(raw);
  }
  // Read a number through its containing object so exact imported digits are
  // available to read-only comparisons. This does not alter numeric metadata.
  function readNumberToken(parent,key){
    if(!parent||typeof parent!=="object"||!own(parent,key)||typeof parent[key]!=="number")
      throw Error("Expected a numeric JSON property.");
    return numberToken(parent,key,parent[key]);
  }
  function setInteger(parent,key,n){
    if(!parent||Array.isArray(parent)||typeof n!=="bigint")throw Error("Expected an exact object integer.");
    var raw=n.toString(),v=Number(raw);if(!Number.isFinite(v))throw Error("Integer exceeds editor range.");
    var meta=metadata.get(parent);
    if(!meta){meta={numbers:new Map(),originalHash:own(parent,"$$hashKey"),arraySnapshot:null};metadata.set(parent,meta);}
    parent[key]=v;meta.numbers.set(String(key),{raw:raw,value:v});
  }
  function stringify(root,pretty){
    var active=new Set(),indent=pretty?2:0;
    function write(v,parent,key,depth){
      if(depth>256)throw Error("JSON nesting exceeds safe limit.");
      if(v===null)return "null";
      if(typeof v==="number")return numberToken(parent,key,v);
      if(typeof v==="string"||typeof v==="boolean")return JSON.stringify(v);
      if(typeof v==="undefined")return undefined;
      if(typeof v!=="object")throw Error("Unsupported JSON value.");
      if(active.has(v))throw Error("Circular save structure.");
      active.add(v);
      var meta=metadata.get(v),array=Array.isArray(v),parts=[],pad=indent?"\n"+" ".repeat((depth+1)*indent):"",sep=indent?": ":":";
      // Primitive numeric array elements cannot carry object-identity metadata.
      // Refuse structural changes to such arrays rather than attach old tokens
      // to a new index. Ordinary arrays and arrays of objects remain editable.
      if(array&&meta&&meta.arraySnapshot&&(v.length!==meta.arraySnapshot.length||v.some((x,j)=>!Object.is(x,meta.arraySnapshot[j]))))
        throw Error("Precision-sensitive numeric array was modified; export blocked.");
      if(array){
        for(var j=0;j<v.length;j++){var item=write(v[j],v,String(j),depth+1);parts.push(item===undefined?"null":item);}
      }else{
        Object.keys(v).forEach(function(k){
          // Angular's internal identity marker is not save data unless imported.
          if(k==="$$hashKey"&&(!meta||!meta.originalHash))return;
          var item=write(v[k],v,k,depth+1);if(item!==undefined)parts.push(JSON.stringify(k)+sep+item);
        });
      }
      active.delete(v);
      return (array?"[":"{")+(parts.length?pad+parts.join(","+pad)+(indent?"\n"+" ".repeat(depth*indent):""):"")+(array?"]":"}");
    }
    return write(root,null,null,0);
  }
  return {parse:parse,stringify:stringify,exactInteger:exactInteger,setInteger:setInteger,numberToken:readNumberToken};
})();
