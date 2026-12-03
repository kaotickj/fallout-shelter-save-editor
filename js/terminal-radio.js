/* Optional live radio. This controller never reads or writes vault data. */
(function () {
  "use strict";
  var stations = {
    goodneighbor: {name: "Goodneighbor Blues", url: "https://goodneighborblues.com/radio-stream"},
    plague: {name: "Plague Radio", url: "https://metalfixradio.com/radio-stream"}
  };
  var audio = document.getElementById("radio-audio");
  var panel = document.getElementById("radio-panel");
  var tab = document.getElementById("radio-tab");
  var toggle = document.getElementById("radio-toggle");
  var selector = document.getElementById("radio-station");
  var stationName = document.getElementById("radio-station-name");
  var volume = document.getElementById("radio-volume");
  var volumeValue = document.getElementById("radio-volume-value");
  var status = document.getElementById("radio-status");
  var readout = document.getElementById("radio-state-readout");
  if (!audio || !panel || !toggle || !selector || !volume) return;

  var storageKey = "vas-terminal-radio-v1";
  var preferences = {station: "goodneighbor", volume: 0.4};
  var requested = false;
  var generation = 0;
  var timer;
  var state = "off";
  var readouts = {off: "RECEIVER OFF", connecting: "TUNING IN", playing: "ON AIR", buffering: "BUFFERING", error: "SIGNAL LOST"};

  try {
    var saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Object.prototype.hasOwnProperty.call(stations, saved.station)) preferences.station = saved.station;
    if (saved && typeof saved.volume === "number" && isFinite(saved.volume)) preferences.volume = Math.max(0, Math.min(1, saved.volume));
  } catch (_) {}

  function persist() {
    // Playback intent is never stored. Every new page starts disconnected.
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch (_) {}
  }
  function render(next, message) {
    state = next;
    panel.dataset.radioState = next;
    if (tab) tab.dataset.radioState = next;
    toggle.setAttribute("aria-pressed", String(requested));
    toggle.querySelector("[data-radio-toggle-label]").textContent = requested ? "Stop radio" : "Play radio";
    stationName.textContent = stations[preferences.station].name;
    readout.textContent = readouts[next];
    status.textContent = message;
  }
  function clearTimer() {
    window.clearTimeout(timer);
    timer = null;
  }
  function release() {
    // Removing src and reloading releases the live connection, unlike pause alone.
    try { audio.pause(); } catch (_) {}
    audio.removeAttribute("src");
    try { audio.load(); } catch (_) {}
  }
  function stop(message, next) {
    requested = false;
    generation += 1;
    clearTimer();
    release();
    render(next || "off", message || "Radio off.");
  }
  function fail(message) { stop(message, "error"); }
  function armTimeout() {
    if (timer) return;
    var attempt = generation;
    timer = window.setTimeout(function () {
      timer = null;
      if (requested && attempt === generation && state !== "playing") fail("The station is taking too long to respond. Press Play radio to retry.");
    }, 25000);
  }
  function start() {
    requested = false;
    generation += 1;
    clearTimer();
    release();
    var attempt = generation;
    requested = true;
    render("connecting", "Tuning in to " + stations[preferences.station].name + "...");
    armTimeout();
    audio.volume = preferences.volume;
    audio.src = stations[preferences.station].url;
    // Keep play() in the click/change gesture. No fetch, embed or audio service.
    try {
      var pending = audio.play();
      if (pending && pending.catch) pending.catch(function (error) {
        if (!requested || attempt !== generation) return;
        fail(error && error.name === "NotAllowedError" ? "Playback was blocked. Press Play radio to try again." : "Unable to play this station. Check your connection or choose another station.");
      });
    } catch (_) {
      if (requested && attempt === generation) fail("Unable to play this station. Check your connection or choose another station.");
    }
  }
  function buffer() {
    if (!requested) return;
    if (state !== "connecting") render("buffering", "Buffering " + stations[preferences.station].name + "...");
    armTimeout();
  }

  toggle.addEventListener("click", function () {
    if (requested) stop();
    else start();
  });
  selector.addEventListener("change", function () {
    if (!Object.prototype.hasOwnProperty.call(stations, selector.value)) return;
    var resume = requested;
    preferences.station = selector.value;
    persist();
    if (resume) start();
    else render("off", "Radio off. " + stations[preferences.station].name + " selected.");
  });
  volume.addEventListener("input", function () {
    preferences.volume = Math.max(0, Math.min(1, Number(volume.value) / 100));
    audio.volume = preferences.volume;
    volumeValue.value = Math.round(preferences.volume * 100) + "%";
    persist();
  });
  audio.addEventListener("playing", function () {
    if (!requested || audio.paused || audio.readyState < 2 || audio.currentSrc !== stations[preferences.station].url) return;
    clearTimer();
    render("playing", "Playing " + stations[preferences.station].name + ".");
  });
  audio.addEventListener("waiting", buffer);
  audio.addEventListener("stalled", function () { if (audio.readyState < 3) buffer(); });
  audio.addEventListener("error", function () {
    if (requested && audio.error) fail("Station unavailable. Check your connection, then press Play radio or choose another station.");
  });
  audio.addEventListener("ended", function () {
    if (requested) fail("The broadcast ended. Press Play radio to reconnect.");
  });
  audio.addEventListener("pause", function () {
    if (requested && audio.paused) stop("Radio paused. Press Play radio to reconnect.");
  });
  window.addEventListener("offline", function () {
    if (requested) fail("Connection lost. Press Play radio when you are back online.");
  });
  window.addEventListener("pagehide", function () { stop(); });

  selector.value = preferences.station;
  audio.volume = preferences.volume;
  volume.value = String(Math.round(preferences.volume * 100));
  volumeValue.value = volume.value + "%";
  selector.disabled = false;
  volume.disabled = false;
  toggle.disabled = typeof audio.play !== "function";
  render("off", toggle.disabled ? "Radio playback is unavailable in this browser." : "Radio off.");
})();
