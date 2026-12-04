/* Planner state stays separate from the editor and has no game-save writer. */
(function () {
  "use strict";
  const panel=document.getElementById("vault-planner");
  if (!panel || !window.vaultPlan) return;
  const core=window.vaultPlan, el=id=>document.getElementById("plan-"+id);
  let plan=core.newPlan(), history=[];
  function option(label,value) {
    const e=document.createElement("option");e.textContent=label;e.value=value;return e;
  }
  function describe(r) {
    return core.catalog[r.type].label+" · floor "+(r.row+1)+", col "+(r.col+1)+" · level "+r.level+" / size "+r.size;
  }
  function render() {
    const selected=el("selected").value, selectedOther=el("other").value;
    const {disconnected}=core.validate(plan), bad=new Set(disconnected);
    const rooms=[...plan.rooms].sort((a,b)=>a.row-b.row || a.col-b.col);
    for(const [id,current] of [["selected",selected],["other",selectedOther]]) {
      const select=el(id);select.replaceChildren(option("Choose a room",""));
      for(const r of rooms) if(r.id!==1) select.add(option(describe(r),String(r.id)));
      if(rooms.some(r=>String(r.id)===current)) select.value=current;
    }
    el("summary").textContent=(rooms.length-1)+" planned rooms or elevators; "+disconnected.length+" disconnected."+
      (disconnected.length?" Disconnected rooms must be linked to the entrance before a playable export could pass validation.":"");
    el("undo").disabled=history.length===0;
    const grid=el("grid"), f=document.createDocumentFragment();
    for(const r of rooms) {
      const b=document.createElement("button");b.type="button";b.className="plan-room";
      if(bad.has(r.id)) b.classList.add("plan-unlinked");
      b.style.gridColumn=(r.col+1)+" / span "+core.width(r);b.style.gridRow=String(r.row+1);
      b.textContent=r.type==="elevator"?"E":core.catalog[r.type].label;
      b.title=describe(r);b.setAttribute("aria-label",describe(r)+(bad.has(r.id)?", disconnected":""));
      if(r.id===1) b.disabled=true;
      else b.addEventListener("click",()=>{
        el("selected").value=String(r.id);
        el("row").value=String(r.row+1);el("col").value=String(r.col+1);
        el("level").value=String(r.level);
        el("status").textContent=describe(r)+" selected.";
      });
      f.appendChild(b);
    }
    grid.replaceChildren(f);
  }
  function go(next,msg) {
    history=[...history.slice(-39),plan];plan=next;render();el("status").textContent=msg;
  }
  function attempt(fn) {try {fn();} catch(e) {el("status").textContent="Not applied: "+e.message;}}
  const n=id=>el(id).value.trim()===""?NaN:Number(el(id).value);
  for(const [type,r] of Object.entries(core.catalog)) if(type!=="entrance") el("type").add(option(r.label,type));
  el("add").addEventListener("click",()=>attempt(()=>{
    const level=n("level"), size=n("size"), type=el("type").value;
    go(core.edit(plan,{action:"add",room:{type,row:n("row")-1,col:n("col")-1,size,level}}),"Room added to the draft plan.");
  }));
  for(const [id,action] of [["move","move"],["remove","remove"],["apply-level","level"],["merge","merge"]]) {
    el(id).addEventListener("click",()=>attempt(()=>go(core.edit(plan,{action,id:n("selected"),other:n("other"),row:n("row")-1,col:n("col")-1,level:n("level")}),"Draft plan updated.")));
  }
  el("undo").addEventListener("click",()=>{
    if(history.length){plan=history.pop();render();el("status").textContent="Previous plan restored.";}
  });
  el("reset").addEventListener("click",()=>go(core.newPlan(),"Fresh draft started. Undo can recover the previous plan."));
  el("download").addEventListener("click",()=>{
    const blob=new Blob([JSON.stringify(plan,null,2)+"\n"],{type:"application/json"});
    // FileSaver is already bundled; Android's native bridge patches the same entry point.
    window.saveAs(blob,"vault-plan.json");
    el("status").textContent="Plan export requested. This is not a game save.";
  });
  let importGeneration=0;
  el("import").addEventListener("change",async event=>{
    const file=event.target.files[0], generation=++importGeneration, before=plan;
    event.target.value="";
    if(!file)return;
    try{
      if(file.size>128*1024)throw new Error("Plan exceeds the 128 KiB limit.");
      const next=core.decode(await file.text());
      if(generation!==importGeneration)return;
      if(plan!==before)throw new Error("The draft changed while the file was being read. Open the plan again.");
      go(next,"Plan loaded. Undo can recover your previous draft.");
    }catch(e){if(generation===importGeneration)el("status").textContent="Plan not loaded: "+e.message;}
  });
  render();
}());
