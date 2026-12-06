/* Look up tasks through their saved native callback owners. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.vaultTasks = factory(root.saveJSON);
}(typeof globalThis === "object" ? globalThis : this, function (codec) {
  "use strict";

  const referenceKeys = new Set([
    "taskID", "taskId", "rushTask", "rushTaskId", "skipTimeTaskId", "breedingTaskId", "recoveryTaskId",
    "taskIdOnline", "taskIDShutDown", "sampleId", "dayRatingId", "randomEventTaskId", "cicleTaskId",
    "deathclawCooldownID", "SerializeUnlockTask", "ptask", "rtask", "dtask", "newGameTask", "globalTimerTask",
    "spawnDwellerDuringScorchedAttackTaskId"
  ]);
  const isTime = value => Number.isFinite(value) && value >= 0 && value < Number.MAX_SAFE_INTEGER;

  function referenceId(value) {
    const id = typeof value === "string" && /^[+-]?\d+$/.test(value.trim()) ? Number(value) : value;
    return Number.isSafeInteger(id) && id >= 0 ? id : null;
  }

  function exactId(owner, key, id) {
    return typeof owner[key] === "number" && codec.numberToken(owner, key) === String(id);
  }

  function read(save) {
    const manager = save?.taskMgr;
    const tasks = new Map();
    const owners = new Map();
    const clock = isTime(manager?.time) ? manager.time : null;
    if (!Array.isArray(manager?.tasks) || !Array.isArray(manager.pausedTasks) || clock === null)
      return {clock, tasks, owners};

    for (const task of manager.tasks) {
      const id = referenceId(task?.id);
      if (id !== null) tasks.set(id, tasks.has(id) || !exactId(task, "id", id) ? null : task);
    }
    for (const task of manager.pausedTasks) tasks.delete(referenceId(task?.id));

    function register(owner, key) {
      const id = referenceId(owner?.[key]);
      if (tasks.has(id)) owners.set(id, owners.has(id) ? null : {owner, key});
    }

    // Native task IDs share one namespace, including room, expedition and manager callbacks.
    const remaining = [save];
    const visited = new Set();
    while (remaining.length) {
      const value = remaining.pop();
      if (!value || typeof value !== "object" || visited.has(value)) continue;
      visited.add(value);
      for (const key of Object.keys(value)) {
        if (referenceKeys.has(key) || (value === save.tutorialManager && /^(Male|Female)Task\d+$/.test(key)))
          register(value, key);
        else if (value[key] && typeof value[key] === "object") remaining.push(value[key]);
      }
    }
    register(save.refugeeSpawner, "succeed");
    const rooms = save.vault?.rooms;
    if (Array.isArray(rooms)) for (const room of rooms) {
      if (Array.isArray(room?.partners)) for (const partner of room.partners) register(partner, "t");
    }
    return {clock, tasks, owners};
  }

  function active(registry, owner, key) {
    const id = referenceId(owner?.[key]);
    if (id === null || !exactId(owner, key, id)) return null;
    const reference = registry.owners.get(id);
    const task = registry.tasks.get(id);
    if (reference?.owner !== owner || reference.key !== key || task?.paused !== false ||
        !isTime(task.startTime) || !isTime(task.endTime) || task.startTime > registry.clock || task.endTime <= registry.clock)
      return null;
    return task;
  }

  return Object.freeze({read, active});
}));
