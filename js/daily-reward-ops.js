/* Native daily report and seasonal chip schedules in Steam 2.7.0. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.dailyRewardOps = factory(root.saveJSON, root.vaultTasks);
}(typeof globalThis === "object" ? globalThis : this, function (codec, tasks) {
  "use strict";

  const reportLength = 86400;
  const clock = value => Number.isFinite(value) && value >= 0 && value < Number.MAX_SAFE_INTEGER;
  const sample = value => Number.isInteger(value) && value >= 0 && value <= 100;
  const period = (task, seconds) => Math.abs(task.endTime - task.startTime - seconds) < 0.0001;

  function supported(save) {
    return typeof save?.appVersion === "string" && save.appVersion.trim() === "2.7.0";
  }

  function seasonal(save) {
    return typeof save.seasonId === "string" && save.seasonId.trim() !== "";
  }

  function report(save) {
    const manager = save.ratingMgr;
    const registry = tasks.read(save);
    const task = tasks.active(registry, manager, "dayRatingId");
    if (!task || !period(task, reportLength)) {
      return {reason: "A unique running 24-hour report task was not found."};
    }
    const ratings = manager.ratings;
    if (!Array.isArray(ratings) || ratings.length > 7 || !ratings.every(row =>
      sample(row?.rating) && typeof row.collected === "boolean" && clock(row.time) && row.time <= registry.clock)) {
      return {reason: "The saved report history has an unsupported format."};
    }
    // Keep the native 24-hour period on load. Whole-second endpoints have
    // an exact integer difference, including when the saved clock is fractional.
    const savedSecond = Math.floor(registry.clock);
    const remaining = Math.ceil(task.endTime - registry.clock);
    const minimum = Math.max(1, reportLength - savedSecond);
    const maximum = remaining - 1;
    const pending = ratings.filter(row => !row.collected).length;
    const view = {remaining, recorded: ratings.length, pending};
    const sampling = tasks.active(registry, manager, "sampleId");
    let reason = "";
    if (save.tutorialManager?.phase !== "Phase5") reason = "Finish the vault tutorial to adjust the report timer.";
    else if (pending) reason = "Collect the existing report rewards in game before adjusting the timer.";
    else if (!Array.isArray(manager.currentSamples) || !manager.currentSamples.length ||
      !manager.currentSamples.every(sample) || !sampling || !period(sampling, 3600)) {
      reason = "The report needs saved happiness samples and a running hourly sample task.";
    } else if (!clock(save.timeMgr?.time) || Math.abs(save.timeMgr.time - registry.clock) > 1) {
      reason = "The saved game and task clocks differ.";
    } else if (minimum > maximum) reason = "The remaining time cannot be shortened within the saved game clock.";
    return {...view, reason, minimum, maximum, task, savedSecond};
  }

  function chip(save, now) {
    if (save.dayToDayRewardMgr === undefined) return {kind: "chip", ready: true};
    const states = save.dayToDayRewardMgr?.states;
    if (!Array.isArray(states) || states.length > 1 || (states.length === 1 && states[0]?.type !== 14)) {
      return {kind: "chip", reason: "The seasonal chip state has an unsupported format."};
    }
    // With no saved state, the game initializes the configured chip as ready.
    if (!states.length) return {kind: "chip", ready: true};
    const next = states[0].next;
    if (!Number.isSafeInteger(next) || next < -62135596800000 || next > 253402300799999 ||
      codec.numberToken(states[0], "next") !== String(next)) {
      return {kind: "chip", reason: "The seasonal chip date has an unsupported format."};
    }
    return {kind: "chip", ready: next <= now, next};
  }

  function normal(save) {
    return save.vault?.VaultMode === "Normal" &&
      [save.seasonId, save.vault.seasonId].every(id => id == null || id === "");
  }

  function inspect(save, now) {
    if (!supported(save)) return {reason: "Reward schedules support Fallout Shelter 2.7.0 saves."};
    if (seasonal(save)) return chip(save, now);
    if (!normal(save)) return {reason: "Daily report scheduling supports Normal vaults."};
    const {remaining, recorded, pending, reason, minimum, maximum} = report(save);
    return {kind: "report", remaining, recorded, pending, reason, minimum, maximum};
  }

  function prepare(save, seconds) {
    if (!supported(save) || !normal(save)) throw Error("Daily report scheduling supports Normal Fallout Shelter 2.7.0 vaults.");
    const state = report(save);
    if (state.reason) throw Error(state.reason);
    if (!Number.isInteger(seconds) || seconds < state.minimum || seconds > state.maximum) {
      throw Error("Enter a whole number from " + state.minimum + " to " + state.maximum + " seconds.");
    }
    const before = codec.stringify(save);
    const next = codec.parse(before);
    const task = next.taskMgr.tasks[save.taskMgr.tasks.indexOf(state.task)];
    task.endTime = state.savedSecond + seconds;
    task.startTime = task.endTime - reportLength;
    return {before, after: codec.stringify(next), previous: state.remaining, seconds};
  }

  return Object.freeze({inspect, prepare});
}));
