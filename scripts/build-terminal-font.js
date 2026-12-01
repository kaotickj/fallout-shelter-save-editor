// Build a compact scalable terminal font from public-domain VGA bitmaps.
// Source: https://github.com/dhepper/font8x8/blob/master/font8x8_basic.h
// Source blob 125cf165c93f0bcf954d570aa6e3c84d9b6bacf4; Daniel Hepper,
// Marcel Sondaar and IBM public-domain VGA font attribution.
// Rebuild: node scripts/build-terminal-font.js > css/terminal-font.css
const bitmaps=[[0,0,0,0,0,0,0,0],[24,60,60,24,24,0,24,0],[54,54,0,0,0,0,0,0],[54,54,127,54,127,54,54,0],[12,62,3,30,48,31,12,0],[0,99,51,24,12,102,99,0],[28,54,28,110,59,51,110,0],[6,6,3,0,0,0,0,0],[24,12,6,6,6,12,24,0],[6,12,24,24,24,12,6,0],[0,102,60,255,60,102,0,0],[0,12,12,63,12,12,0,0],[0,0,0,0,0,12,12,6],[0,0,0,63,0,0,0,0],[0,0,0,0,0,12,12,0],[96,48,24,12,6,3,1,0],[62,99,115,123,111,103,62,0],[12,14,12,12,12,12,63,0],[30,51,48,28,6,51,63,0],[30,51,48,28,48,51,30,0],[56,60,54,51,127,48,120,0],[63,3,31,48,48,51,30,0],[28,6,3,31,51,51,30,0],[63,51,48,24,12,12,12,0],[30,51,51,30,51,51,30,0],[30,51,51,62,48,24,14,0],[0,12,12,0,0,12,12,0],[0,12,12,0,0,12,12,6],[24,12,6,3,6,12,24,0],[0,0,63,0,0,63,0,0],[6,12,24,48,24,12,6,0],[30,51,48,24,12,0,12,0],[62,99,123,123,123,3,30,0],[12,30,51,51,63,51,51,0],[63,102,102,62,102,102,63,0],[60,102,3,3,3,102,60,0],[31,54,102,102,102,54,31,0],[127,70,22,30,22,70,127,0],[127,70,22,30,22,6,15,0],[60,102,3,3,115,102,124,0],[51,51,51,63,51,51,51,0],[30,12,12,12,12,12,30,0],[120,48,48,48,51,51,30,0],[103,102,54,30,54,102,103,0],[15,6,6,6,70,102,127,0],[99,119,127,127,107,99,99,0],[99,103,111,123,115,99,99,0],[28,54,99,99,99,54,28,0],[63,102,102,62,6,6,15,0],[30,51,51,51,59,30,56,0],[63,102,102,62,54,102,103,0],[30,51,7,14,56,51,30,0],[63,45,12,12,12,12,30,0],[51,51,51,51,51,51,63,0],[51,51,51,51,51,30,12,0],[99,99,99,107,127,119,99,0],[99,99,54,28,28,54,99,0],[51,51,51,30,12,12,30,0],[127,99,49,24,76,102,127,0],[30,6,6,6,6,6,30,0],[3,6,12,24,48,96,64,0],[30,24,24,24,24,24,30,0],[8,28,54,99,0,0,0,0],[0,0,0,0,0,0,0,255],[12,12,24,0,0,0,0,0],[0,0,30,48,62,51,110,0],[7,6,6,62,102,102,59,0],[0,0,30,51,3,51,30,0],[56,48,48,62,51,51,110,0],[0,0,30,51,63,3,30,0],[28,54,6,15,6,6,15,0],[0,0,110,51,51,62,48,31],[7,6,54,110,102,102,103,0],[12,0,14,12,12,12,30,0],[48,0,48,48,48,51,51,30],[7,6,102,54,30,54,103,0],[14,12,12,12,12,12,30,0],[0,0,51,127,127,107,99,0],[0,0,31,51,51,51,51,0],[0,0,30,51,51,51,30,0],[0,0,59,102,102,62,6,15],[0,0,110,51,51,62,48,120],[0,0,59,110,102,6,15,0],[0,0,62,3,30,48,31,0],[8,12,62,12,12,44,24,0],[0,0,51,51,51,51,110,0],[0,0,51,51,51,30,12,0],[0,0,99,107,127,127,54,0],[0,0,99,54,28,54,99,0],[0,0,51,51,51,62,48,31],[0,0,63,25,12,38,63,0],[56,12,12,7,12,12,56,0],[24,24,24,0,24,24,24,0],[7,12,12,56,12,12,7,0],[110,59,0,0,0,0,0,0]];
const u16=n=>[(n>>>8)&255,n&255],u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
const b=(...parts)=>parts.flat(Infinity), tag=s=>Array.from(s,c=>c.charCodeAt(0));
const pad=a=>b(a,Array((4-a.length%4)%4).fill(0));
const sum=a=>{let s=0;const p=pad(a);for(let i=0;i<p.length;i+=4)s=(s+((p[i]<<24)|(p[i+1]<<16)|(p[i+2]<<8)|p[i+3]))>>>0;return s;};
const glyph=bitmap=>{
 const rects=[];for(let y=0;y<8;y++){let x=0;while(x<8){if(!(bitmap[y]&(1<<x))){x++;continue;}let begin=x;while(x<8&&(bitmap[y]&(1<<x)))x++;rects.push([begin*76,(6-y)*112,x*76,(7-y)*112]);}}
 if(!rects.length)return b(u16(0),u16(0),u16(0),u16(0),u16(0),u16(0));
 const points=rects.flatMap(([x1,y1,x2,y2])=>[[x1,y1],[x1,y2],[x2,y2],[x2,y1]]);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 let lastX=0,lastY=0;const dx=xs.map(x=>{let d=x-lastX;lastX=x;return u16(d);}),dy=ys.map(y=>{let d=y-lastY;lastY=y;return u16(d);});
 return b(u16(rects.length),u16(Math.min(...xs)),u16(Math.min(...ys)),u16(Math.max(...xs)),u16(Math.max(...ys)),rects.map((_,i)=>u16(i*4+3)),u16(0),points.map(()=>1),dx,dy);
};
const glyphs=[glyph([126,66,66,66,66,66,126,0]),...bitmaps.map(glyph)].map(pad);
let off=0;const offsets=[0];for(const g of glyphs){off+=g.length;offsets.push(off);}
const n=glyphs.length, tables={};
tables.glyf=b(glyphs);tables.loca=b(offsets.map(u32));
tables.hmtx=b(glyphs.map(g=>b(u16(648),g.slice(2,4))));
tables.head=b(u32(0x10000),u32(0x10000),u32(0),u32(0x5f0f3cf5),u16(3),u16(1024),Array(16).fill(0),u16(0),u16(-112),u16(608),u16(784),u16(0),u16(8),u16(2),u16(1),u16(0));
tables.hhea=b(u32(0x10000),u16(896),u16(-224),u16(0),u16(648),u16(0),u16(40),u16(608),u16(1),u16(0),u16(0),Array(8).fill(0),u16(0),u16(n));
tables.maxp=b(u32(0x10000),u16(n),u16(256),u16(64),u16(0),u16(0),u16(1),Array(16).fill(0));
tables["OS/2"]=b(u16(0),u16(648),u16(400),u16(5),u16(0),Array(20).fill(0),u16(0),[2,11,5,9,2,2,3,2,2,4],u32(1),u32(0),u32(0),u32(0),tag("VLT0"),u16(0x40),u16(32),u16(126),u16(896),u16(-224),u16(0),u16(896),u16(224));
tables.cmap=b(u16(0),u16(1),u16(3),u16(1),u32(12),u16(4),u16(32),u16(0),u16(4),u16(4),u16(1),u16(0),u16(126),u16(65535),u16(0),u16(32),u16(65535),u16(-31),u16(1),u16(0),u16(0));
tables.post=b(u32(0x30000),u32(0),u16(-100),u16(50),u32(1),Array(16).fill(0));
const names=[[1,"Vault CRT"],[2,"Regular"],[4,"Vault CRT Regular"],[6,"VaultCRT-Regular"],[0,"Public-domain VGA bitmap source; see attribution."]];let str=[],rec=[];
for(const [id,s] of names){const bytes=b(Array.from(s,c=>u16(c.charCodeAt(0))));rec.push(b(u16(3),u16(1),u16(0x409),u16(id),u16(bytes.length),u16(str.length)));str=b(str,bytes);}
tables.name=b(u16(0),u16(names.length),u16(6+12*names.length),rec,str);
const keys=Object.keys(tables).sort(),count=keys.length,pow=2**Math.floor(Math.log2(count));let pos=12+count*16,dir=[],data=[],head=0;
for(const k of keys){const a=tables[k];dir.push(b(tag(k),u32(sum(a)),u32(pos),u32(a.length)));if(k==="head")head=pos;const p=pad(a);data.push(p);pos+=p.length;}
const font=b(u32(0x10000),u16(count),u16(pow*16),u16(Math.log2(pow)),u16(count*16-pow*16),dir,data);
font.splice(head+8,4,...u32((0xb1b0afba-sum(font))>>>0));
if(sum(font)!==0xb1b0afba)throw Error("checksum mismatch");
const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let base64="";for(let i=0;i<font.length;i+=3){const v=(font[i]<<16)|((font[i+1]||0)<<8)|(font[i+2]||0);base64+=chars[(v>>>18)&63]+chars[(v>>>12)&63]+(i+1<font.length?chars[(v>>>6)&63]:"=")+(i+2<font.length?chars[v&63]:"=");}
const css="/* Generated by scripts/build-terminal-font.js; public-domain VGA-derived bitmap outlines. */\n@font-face { font-family: 'Vault CRT'; font-style: normal; font-weight: 400; font-display: swap; src: url(data:font/ttf;base64,"+base64+") format('truetype'); unicode-range: U+0020-007E; }\n";
if(typeof module!=="undefined")process.stdout.write(css);
