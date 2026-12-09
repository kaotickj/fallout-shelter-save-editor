/* Fallout Shelter Save Editor: independent draft plans; not a .sav mutation layer. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.vaultPlan = factory();
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const cols = 26, rows = 25, schema = "fsse-vault-plan-v1";
  const catalog = Object.freeze({
    entrance: Object.freeze({label:"Vault entrance", tiles:6, maxSize:1, maxLevel:1}),
    elevator: Object.freeze({label:"Elevator", tiles:1, maxSize:1, maxLevel:1}),
    living: Object.freeze({label:"Living quarters", tiles:3, maxSize:3, maxLevel:3}),
    power: Object.freeze({label:"Power generator", tiles:3, maxSize:3, maxLevel:3}),
    reactor: Object.freeze({label:"Nuclear reactor", tiles:3, maxSize:3, maxLevel:3}),
    water: Object.freeze({label:"Water treatment", tiles:3, maxSize:3, maxLevel:3}),
    purification: Object.freeze({label:"Water purification", tiles:3, maxSize:3, maxLevel:3}),
    diner: Object.freeze({label:"Diner", tiles:3, maxSize:3, maxLevel:3}),
    garden: Object.freeze({label:"Garden", tiles:3, maxSize:3, maxLevel:3}),
    bottler: Object.freeze({label:"Nuka-Cola bottler", tiles:3, maxSize:3, maxLevel:3}),
    medbay: Object.freeze({label:"Medbay", tiles:3, maxSize:3, maxLevel:3}),
    science: Object.freeze({label:"Science lab", tiles:3, maxSize:3, maxLevel:3}),
    storage: Object.freeze({label:"Storage room", tiles:3, maxSize:3, maxLevel:3}),
    weight: Object.freeze({label:"Weight room", trainingStat:"Strength", tiles:3, maxSize:3, maxLevel:3}),
    armory: Object.freeze({label:"Armory", trainingStat:"Perception", tiles:3, maxSize:3, maxLevel:3}),
    fitness: Object.freeze({label:"Fitness room", trainingStat:"Endurance", tiles:3, maxSize:3, maxLevel:3}),
    lounge: Object.freeze({label:"Lounge", trainingStat:"Charisma", tiles:3, maxSize:3, maxLevel:3}),
    classroom: Object.freeze({label:"Classroom", trainingStat:"Intelligence", tiles:3, maxSize:3, maxLevel:3}),
    athletics: Object.freeze({label:"Athletics room", trainingStat:"Agility", tiles:3, maxSize:3, maxLevel:3}),
    game: Object.freeze({label:"Game room", trainingStat:"Luck", tiles:3, maxSize:3, maxLevel:3}),
    weapon: Object.freeze({label:"Weapon workshop", tiles:3, minSize:3, maxSize:3, maxLevel:3}),
    outfit: Object.freeze({label:"Outfit workshop", tiles:3, minSize:3, maxSize:3, maxLevel:3}),
    theme: Object.freeze({label:"Theme workshop", tiles:3, minSize:3, maxSize:3, maxLevel:3}),
    barber: Object.freeze({label:"Barbershop", tiles:3, minSize:2, maxSize:2, maxLevel:2}),
    decoration: Object.freeze({label:"Decoration workshop", tiles:3, minSize:3, maxSize:3, maxLevel:3}),
    radio: Object.freeze({label:"Radio studio", tiles:3, maxSize:3, maxLevel:3}),
    overseer: Object.freeze({label:"Overseer's Office", tiles:3, minSize:2, maxSize:2, maxLevel:3})
  });
  const entrance = Object.freeze({id:1, type:"entrance", row:0, col:3, size:1, level:1});
  const width = room => catalog[room.type].tiles * room.size;
  function optionLabel(type) {
    const {label, trainingStat} = catalog[type];
    return trainingStat ? label + " (" + trainingStat + ")" : label;
  }
  const newPlan = () => ({schema, rooms:[{...entrance}]});
  function check(condition, message) { if (!condition) throw new Error(message); }
  function strictKeys(value, keys) {
    return value && typeof value === "object" && !Array.isArray(value) &&
      Object.keys(value).length === keys.length &&
      keys.every(key => Object.hasOwn(value, key));
  }
  function validate(plan) {
    check(strictKeys(plan, ["schema","rooms"]) && plan.schema === schema &&
      Array.isArray(plan.rooms) && plan.rooms.length >= 1 && plan.rooms.length <= rows * cols,
      "Not a supported Vault Planner file.");
    const ids = new Set(), cells = new Map();
    for (const r of plan.rooms) {
      check(strictKeys(r, ["id","type","row","col","size","level"]) &&
        typeof r.type === "string" && Object.hasOwn(catalog,r.type), "Unsupported room record.");
      const rule = catalog[r.type];
      check(Number.isSafeInteger(r.id) && r.id >= 1 && !ids.has(r.id), "Room IDs must be unique positive integers.");
      ids.add(r.id);
      check(Number.isInteger(r.size) && r.size >= (rule.minSize ?? 1) && r.size <= rule.maxSize &&
        Number.isInteger(r.level) && r.level >= 1 && r.level <= rule.maxLevel, "Invalid room size or upgrade level.");
      check(Number.isInteger(r.row) && Number.isInteger(r.col) && r.row >= 0 &&
        r.row < rows && r.col >= 0 && r.col + width(r) <= cols, "The room would extend beyond the planning grid.");
      check((r.id === 1 || r.type === "entrance") ?
        Object.keys(entrance).every(k => r[k] === entrance[k]) : true, "The vault entrance is fixed.");
      for (let c = r.col; c < r.col+width(r); c++) {
        const key = r.row*cols+c;
        check(!cells.has(key),"Rooms overlap on floor "+(r.row+1)+", column "+(c+1)+".");
        cells.set(key,r);
      }
    }
    check(ids.has(1),"The vault entrance is required.");
    const seen = new Set([1]), queue = [plan.rooms.find(r=>r.id===1)];
    for (let i=0;i<queue.length;i++) {
      const r=queue[i], cell=r.row*cols+r.col, next=[];
      if(r.col>0) next.push(cells.get(cell-1));
      if(r.col+width(r)<cols) next.push(cells.get(cell+width(r)));
      if(r.type==="elevator") {
        for (const key of [cell-cols,cell+cols]) {
          const adjacent=cells.get(key);
          if(adjacent?.type==="elevator") next.push(adjacent);
        }
      }
      for (const n of next) if(n&&!seen.has(n.id)) { seen.add(n.id); queue.push(n); }
    }
    return {disconnected:plan.rooms.filter(r=>!seen.has(r.id)).map(r=>r.id)};
  }
  function edit(plan, operation) {
    validate(plan);
    const next = {schema, rooms:plan.rooms.map(r=>({...r}))};
    const a = next.rooms.find(r=>r.id===operation.id);
    if (operation.action === "add") {
      check(operation.room?.type !== "entrance","The vault entrance is fixed.");
      let id = 2;
      const ids = new Set(next.rooms.map(r=>r.id));
      while (ids.has(id)) id++;
      const {type,row,col,size,level} = operation.room;
      next.rooms.push({id,type,row,col,size,level});
    } else {
      check(a && a.id !== 1, "Select a room other than the vault entrance.");
      if (operation.action === "remove") {
        next.rooms = next.rooms.filter(r=>r.id!==a.id);
      } else if (operation.action === "move") {
        a.row = operation.row; a.col = operation.col;
      } else if (operation.action === "level") {
        a.level = operation.level;
      } else if (operation.action === "merge") {
        const b = next.rooms.find(r=>r.id===operation.other);
        check(b && b.id!==a.id && b.row===a.row && b.type===a.type &&
          b.level===a.level && (a.col+width(a)===b.col || b.col+width(b)===a.col),
          "Merge requires adjacent rooms on the same floor with matching type and level.");
        a.col=Math.min(a.col,b.col); a.size+=b.size;
        next.rooms=next.rooms.filter(r=>r.id!==b.id);
      } else throw new Error("Unknown plan operation.");
    }
    validate(next);
    return next;
  }
  function decode(text) {
    check(typeof text==="string" && text.length<=128*1024,"Plan exceeds the 128 KiB limit.");
    const plan=JSON.parse(text);
    validate(plan);
    return plan;
  }
  return Object.freeze({cols,rows,catalog,optionLabel,newPlan,validate,edit,decode,width});
}));
