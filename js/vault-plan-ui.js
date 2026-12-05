/* Planner state and New Vault exports stay separate from the open editor session. */
(function () {
  "use strict";
  const panel = document.getElementById("vault-planner");
  if (!panel || !window.vaultPlan) return;

  const core = window.vaultPlan;
  const newVault = window.newVault;
  const el = id => document.getElementById("plan-" + id);
  const playableStatus = el("playable-status");
  const roomActions = {move:"move", remove:"remove", "apply-level":"level", merge:"merge"};
  let plan = core.newPlan();
  let history = [];
  let importGeneration = 0;
  let starterText;
  let starterRules;

  function option(label, value) {
    const item = document.createElement("option");
    item.textContent = label;
    item.value = value;
    return item;
  }

  function describe(room) {
    return core.catalog[room.type].label + " · floor " + (room.row + 1) + ", col " + (room.col + 1) +
      " · level " + room.level + " / size " + room.size;
  }

  function revealRoom(button) {
    const map = panel.querySelector(".plan-scroll");
    const bounds = map.getBoundingClientRect();
    const room = button.getBoundingClientRect();
    if (room.left < bounds.left + map.clientLeft) {
      map.scrollLeft += room.left - bounds.left - map.clientLeft;
    } else if (room.right > bounds.left + map.clientLeft + map.clientWidth) {
      map.scrollLeft += room.right - bounds.left - map.clientLeft - map.clientWidth;
    }
    if (room.top < bounds.top + map.clientTop) {
      map.scrollTop += room.top - bounds.top - map.clientTop;
    } else if (room.bottom > bounds.top + map.clientTop + map.clientHeight) {
      map.scrollTop += room.bottom - bounds.top - map.clientTop - map.clientHeight;
    }
  }

  function chooseRoom(id, reveal) {
    const room = plan.rooms.find(item => item.id === id && item.id !== 1);
    el("selected").value = room ? String(room.id) : "";
    for (const action of Object.keys(roomActions)) el(action).disabled = !room;
    for (const button of el("grid").querySelectorAll("[aria-pressed]")) {
      const selected = !!room && button.dataset.planRoom === String(room.id);
      button.setAttribute("aria-pressed", String(selected));
      if (selected && reveal) revealRoom(button);
    }
    if (!room) return;
    el("row").value = String(room.row + 1);
    el("col").value = String(room.col + 1);
    el("level").value = String(room.level);
    if (reveal) el("status").textContent = describe(room) + " selected.";
  }

  const roomsInMapOrder = () => [...plan.rooms].sort((a, b) => a.row - b.row || a.col - b.col);

  function showWarnings(rooms, issues) {
    const byRoom = new Map();
    const list = document.createDocumentFragment();

    for (const {roomId, message} of issues) {
      if (roomId === null) {
        const item = document.createElement("li");
        item.textContent = message;
        list.appendChild(item);
      } else {
        if (!byRoom.has(roomId)) byRoom.set(roomId, []);
        byRoom.get(roomId).push(message);
      }
    }

    for (const room of rooms) {
      const messages = byRoom.get(room.id);
      if (!messages) continue;
      const item = document.createElement("li");
      const select = document.createElement("button");
      const reasons = document.createElement("span");
      reasons.id = "plan-issue-" + room.id;
      reasons.textContent = messages.join(" ");
      select.type = "button";
      select.className = "btn btn-link plan-warning-room";
      select.textContent = describe(room);
      select.setAttribute("aria-describedby", reasons.id);
      select.addEventListener("click", () => {
        chooseRoom(room.id, true);
        el("grid").querySelector('[data-plan-room="' + room.id + '"]').focus();
      });
      item.append(select, reasons);
      list.appendChild(item);
    }

    const count = byRoom.size;
    const status = count === 1 ? "1 room blocks playable export." : count + " rooms block playable export.";
    el("warning-summary").textContent = count ? status :
      (issues.length ? "The starter layout needs attention." : "No layout blockers.");
    el("warning-list").replaceChildren(list);
    return byRoom;
  }

  function drawMap(rooms, selectedId) {
    const review = starterRules ? starterRules.review(plan) : core.validate(plan);
    const disconnected = new Set(review.disconnected);
    const byRoom = starterRules ? showWarnings(rooms, review.issues) : new Map();
    el("summary").textContent = (rooms.length - 1) + " planned rooms or elevators; " + disconnected.size + " disconnected.";

    const fragment = document.createDocumentFragment();
    for (const tile of starterRules?.terrain ?? []) {
      const terrain = document.createElement("span");
      terrain.className = "plan-terrain plan-" + tile.kind;
      terrain.style.gridRow = String(tile.row + 1);
      terrain.style.gridColumn = String(tile.col + 1);
      terrain.setAttribute("aria-hidden", "true");
      fragment.appendChild(terrain);
    }
    for (const room of rooms) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "plan-room";
      button.classList.toggle("plan-unlinked", disconnected.has(room.id));
      button.style.gridColumn = (room.col + 1) + " / span " + core.width(room);
      button.style.gridRow = String(room.row + 1);
      button.textContent = room.type === "elevator" ? "E" : core.catalog[room.type].label;
      let label = describe(room);
      button.title = label;
      if (disconnected.has(room.id)) label += ", disconnected";
      if (byRoom.has(room.id)) {
        button.classList.add("plan-blocked");
        const mark = document.createElement("span");
        mark.className = "plan-blocker-mark";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = "!";
        button.appendChild(mark);
        button.title += " · " + byRoom.get(room.id).join(" ");
        label += ", blocks playable export";
        button.setAttribute("aria-describedby", "plan-issue-" + room.id);
      }
      button.setAttribute("aria-label", label);
      button.dataset.planRoom = String(room.id);
      if (room.id === 1) {
        button.disabled = true;
      } else {
        button.setAttribute("aria-pressed", String(room.id === selectedId));
        button.addEventListener("click", () => chooseRoom(room.id, true));
      }
      fragment.appendChild(button);
    }
    el("grid").replaceChildren(fragment);
  }

  function render(selectedId, otherId, reveal) {
    const rooms = roomsInMapOrder();
    for (const id of ["selected", "other"]) {
      const select = el(id);
      select.replaceChildren(option("Choose a room", ""));
      for (const room of rooms) {
        if (room.id !== 1) select.add(option(describe(room), String(room.id)));
      }
    }
    if (rooms.some(room => room.id === otherId)) el("other").value = String(otherId);
    el("undo").disabled = history.length === 0;
    playableStatus.textContent = "";
    drawMap(rooms, selectedId);
    chooseRoom(selectedId, reveal);
  }

  function go(next, message, selectedId, otherId) {
    history = [...history.slice(-39), plan];
    plan = next;
    render(selectedId, otherId, true);
    el("status").textContent = message;
  }

  function attempt(edit) {
    try {
      edit();
    } catch (error) {
      el("status").textContent = "Not applied: " + error.message;
    }
  }

  const n = id => el(id).value.trim() === "" ? NaN : Number(el(id).value);
  for (const [type, room] of Object.entries(core.catalog)) {
    if (type !== "entrance") el("type").add(option(room.label, type));
  }
  el("selected").addEventListener("change", () => chooseRoom(n("selected"), true));
  el("add").addEventListener("click", () => attempt(() => {
    const room = {type:el("type").value, row:n("row") - 1, col:n("col") - 1, size:n("size"), level:n("level")};
    const next = core.edit(plan, {action:"add", room});
    go(next, "Room added to the draft plan.", next.rooms[next.rooms.length - 1].id);
  }));
  for (const [control, action] of Object.entries(roomActions)) {
    el(control).addEventListener("click", () => attempt(() => {
      const id = n("selected");
      const other = n("other");
      const next = core.edit(plan, {action, id, other, row:n("row") - 1, col:n("col") - 1, level:n("level")});
      go(next, "Draft plan updated.", id, other);
    }));
  }
  el("undo").addEventListener("click", () => {
    if (!history.length) return;
    plan = history.pop();
    render();
    el("status").textContent = "Previous plan restored.";
  });
  el("reset").addEventListener("click", () => go(core.newPlan(), "Fresh draft started. Undo can recover the previous plan."));
  el("download").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(plan, null, 2) + "\n"], {type:"application/json"});
    window.saveAs(blob, "vault-plan.json");
    el("status").textContent = "Blueprint download requested.";
  });

  async function openPlan(file) {
    if (!file) return;
    const generation = ++importGeneration;
    const before = plan;
    try {
      if (file.size > 128 * 1024) throw new Error("Plan exceeds the 128 KiB limit.");
      const next = core.decode(await file.text());
      if (generation !== importGeneration) return;
      if (plan !== before) throw new Error("The draft changed while the file was being read. Open the plan again.");
      go(next, "Plan loaded. Undo can recover your previous draft.");
    } catch (error) {
      if (generation === importGeneration) el("status").textContent = "Plan not loaded: " + error.message;
    }
  }

  el("import").addEventListener("change", event => {
    const file = event.target.files[0];
    event.target.value = "";
    openPlan(file);
  });
  panel.addEventListener("dragover", event => {
    if (document.getElementById("existing-room-workspace")) return;
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
  }, true);
  panel.addEventListener("drop", event => {
    if (document.getElementById("existing-room-workspace")) return;
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.dataTransfer.files.length === 1) openPlan(event.dataTransfer.files[0]);
    else el("status").textContent = "Plan not loaded: Drop one plan file at a time.";
  }, true);

  async function loadBundledStarter() {
    try {
      const response = await fetch("presets/PlannerStarter.json");
      if (!response.ok) throw new Error("The bundled starter could not be loaded.");
      const text = await response.text();
      starterRules = newVault.layoutRules(text);
      starterText = text;
      el("legend").hidden = false;
      el("warnings").hidden = false;
      drawMap(roomsInMapOrder(), n("selected"));
      el("load-starter").disabled = false;
      el("playable").disabled = false;
    } catch (error) {
      playableStatus.textContent = "New Vault unavailable: " + error.message;
    }
  }
  el("load-starter").addEventListener("click", () => attempt(() => {
    go(newVault.starterPlan(starterText), "Starter layout loaded. Undo can recover your previous draft.");
  }));
  el("new-vault").addEventListener("submit", event => {
    event.preventDefault();
    if (!starterText) return;
    try {
      const {filename, save} = newVault.compile(starterText, plan, {
        vaultNumber:el("vault-number").value,
        slot:el("vault-slot").value
      });
      window.validateVault(save);
      window.encrypt(filename, save);
      playableStatus.textContent = filename + " download requested for the selected Normal vault slot.";
    } catch (error) {
      playableStatus.textContent = "Vault not exported: " + error.message;
    }
  });
  render();
  loadBundledStarter();
}());
