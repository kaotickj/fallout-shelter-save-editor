/* Optional, local terminal sounds. No editor state or save data is accessed. */
(function (window, document) {
  "use strict";

  var STORAGE_KEY = "vas-terminal-audio-v1";
  var SOUND_NAMES = ["rotary", "select", "power", "save", "error", "tab"];
  var Context = window.AudioContext || window.webkitAudioContext;
  var enabled = false;
  var volume = 0.20;
  var context = null;
  var master = null;
  var unavailable = !Context;
  var unlocked = false;
  var gestureActive = false;
  var gestureTimer;
  var generation = 0;
  var requestSequence = 0;
  var lastRequestedAt = -Infinity;
  var active = [];
  var buffers = Object.create(null);
  var script = document.currentScript;
  var base;

  try {
    base = new window.URL("../assets/audio/", script && script.src ? script.src : new window.URL("js/pipboy-audio.js", document.baseURI)).href;
  } catch (_) {
    base = "assets/audio/";
  }

  function limit(value) {
    value = Number(value);
    return isFinite(value) ? Math.max(0, Math.min(1, value)) : volume;
  }

  try {
    var saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      enabled = saved.enabled === true;
      if (typeof saved.volume === "number") volume = limit(saved.volume);
    }
  } catch (_) {
    // Storage is optional, including private browsing and packaged WebViews.
  }

  function persist() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({enabled: enabled, volume: volume})); } catch (_) {}
  }

  function userGesture() {
    try {
      return gestureActive || !!(window.navigator.userActivation && window.navigator.userActivation.isActive);
    } catch (_) { return gestureActive; }
  }

  function observeGesture(event) {
    if (!event.isTrusted) return;
    gestureActive = true;
    window.clearTimeout(gestureTimer);
    gestureTimer = window.setTimeout(function () { gestureActive = false; }, 0);
  }

  ["pointerdown", "mousedown", "touchend", "keydown", "click"].forEach(function (name) {
    document.addEventListener(name, observeGesture, {capture: true, passive: true});
  });

  function applyVolume() {
    if (!master) return;
    try {
      if (master.gain.setTargetAtTime) master.gain.setTargetAtTime(volume, context.currentTime, 0.012);
      else master.gain.value = volume;
    } catch (_) {}
  }

  function stopActive() {
    active.slice().forEach(function (source) {
      try { source.stop(); } catch (_) {}
      try { source.disconnect(); } catch (_) {}
    });
    active.length = 0;
  }

  function suspend() {
    stopActive();
    if (context && typeof context.suspend === "function") {
      try {
        var result = context.suspend();
        if (result && result.catch) result.catch(function () {});
      } catch (_) {}
    }
  }

  function readyContext() {
    if (!enabled || unavailable || document.hidden) return Promise.resolve(false);
    var gesture = userGesture();
    // Remembered preference alone must never initialize or start audio.
    if (!unlocked && !gesture) return Promise.resolve(false);
    if (gesture) unlocked = true;
    try {
      if (!context) {
        context = new Context();
        master = context.createGain();
        master.gain.value = volume;
        master.connect(context.destination);
      }
      if (context.state === "closed") return Promise.resolve(false);
      if (context.state === "suspended" || context.state === "interrupted") {
        if (!gesture || typeof context.resume !== "function") return Promise.resolve(false);
        return Promise.resolve(context.resume()).then(function () {
          if (!enabled || document.hidden) { suspend(); return false; }
          return context.state === "running";
        }, function () { return false; });
      }
      return Promise.resolve(context.state === "running" || typeof context.state === "undefined");
    } catch (_) {
      unavailable = true;
      suspend();
      return Promise.resolve(false);
    }
  }

  function requestSound(url) {
    // Native wrappers use local HTTPS/custom origins with fetch support. A
    // manually opened file:// copy may instead require XMLHttpRequest.
    var isFile = /^file:/i.test(url);
    if (!isFile && typeof window.fetch === "function") {
      return window.fetch(url, {credentials: "same-origin"}).then(function (response) {
        if (!response.ok) throw new Error("Sound unavailable");
        return response.arrayBuffer();
      });
    }
    return new Promise(function (resolve, reject) {
      if (typeof window.XMLHttpRequest !== "function") { reject(new Error("Sound unavailable")); return; }
      var xhr = new window.XMLHttpRequest();
      xhr.open("GET", url, true);
      xhr.responseType = "arraybuffer";
      xhr.timeout = 4000;
      xhr.onload = function () {
        var success = (xhr.status >= 200 && xhr.status < 300) || (isFile && xhr.status === 0);
        if (success && xhr.response && xhr.response.byteLength > 0) resolve(xhr.response);
        else reject(new Error("Sound unavailable"));
      };
      xhr.onerror = xhr.onabort = xhr.ontimeout = function () { reject(new Error("Sound unavailable")); };
      xhr.send();
    });
  }

  function load(name) {
    if (buffers[name]) return buffers[name];
    var pending = requestSound(base + name + ".wav")
      .then(function (data) {
        if (!enabled || document.hidden) { delete buffers[name]; return null; }
        return new Promise(function (resolve, reject) {
          var result = context.decodeAudioData(data, resolve, reject);
          if (result && typeof result.then === "function") result.then(resolve, reject);
        });
      })
      .catch(function () { delete buffers[name]; return null; });
    buffers[name] = pending;
    return pending;
  }

  function getState() {
    return {
      enabled: enabled,
      volume: volume,
      available: !unavailable,
      availability: unavailable ? "unavailable" : (context && context.state === "running" ? "ready" : "idle")
    };
  }

  function setEnabled(value) {
    enabled = value === true;
    generation += 1;
    lastRequestedAt = -Infinity;
    persist();
    if (!enabled) suspend();
    // This call is expected in a button handler. It only unlocks, never plays.
    else readyContext();
    return getState();
  }

  function setVolume(value) {
    volume = limit(value);
    persist();
    applyVolume();
    if (volume === 0) stopActive();
    return getState();
  }

  function play(name) {
    if (!enabled || unavailable || volume === 0 || document.hidden || SOUND_NAMES.indexOf(name) < 0) return Promise.resolve(false);
    var requestedAt = Date.now();
    if (requestedAt - lastRequestedAt < 55) return Promise.resolve(false);
    lastRequestedAt = requestedAt;
    var requestedGeneration = generation;
    var sequence = ++requestSequence;
    return readyContext().then(function (ready) {
      if (!ready || !enabled || document.hidden || requestedGeneration !== generation) return null;
      return load(name);
    }).then(function (buffer) {
      // Discard slow or superseded requests instead of queuing a burst of beeps.
      if (!buffer || !enabled || document.hidden || volume === 0 || requestedGeneration !== generation || sequence !== requestSequence || Date.now() - requestedAt > 1500) return false;
      if (context.state && context.state !== "running") return false;
      if (active.length >= 2) {
        var oldest = active.shift();
        try { oldest.stop(); oldest.disconnect(); } catch (_) {}
      }
      var source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(master);
      source.onended = function () {
        var index = active.indexOf(source);
        if (index >= 0) active.splice(index, 1);
        try { source.disconnect(); } catch (_) {}
      };
      active.push(source);
      source.start(0);
      return true;
    }).catch(function () { return false; });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      generation += 1;
      gestureActive = false;
      suspend();
    }
    // Returning to the page does not restart audio. A new gesture can resume it.
  });
  window.addEventListener("pagehide", function () { generation += 1; suspend(); });

  window.PipboyAudio = {
    setEnabled: setEnabled,
    setVolume: setVolume,
    play: play,
    getState: getState
  };
})(window, document);
