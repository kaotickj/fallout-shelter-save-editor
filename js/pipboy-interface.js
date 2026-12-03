/* Presentation-only preferences and UI feedback. Never reads or writes save data. */
(function () {
  "use strict";
  var root = document.documentElement;
  var screen = document.querySelector(".terminal-screen");
  var soundButton = document.getElementById("pipboy-sound");
  var effectsButton = document.getElementById("pipboy-effects");
  var palette = document.getElementById("pipboy-palette");
  var volume = document.getElementById("pipboy-volume");
  var volumeValue = document.getElementById("pipboy-volume-value");
  var status = document.getElementById("pipboy-control-status");
  var settings = document.querySelector(".device-settings");
  var audio = window.PipboyAudio;
  var storageKey = "vas-terminal-display-v1";
  var preferences = {palette: "green", effects: true};
  var motion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var contrast = window.matchMedia ? window.matchMedia("(prefers-contrast: more)") : null;
  var sweepTimer;

  try {
    var saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && ["green", "amber", "white"].indexOf(saved.palette) !== -1) preferences.palette = saved.palette;
    if (saved && typeof saved.effects === "boolean") preferences.effects = saved.effects;
  } catch (_) {}

  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch (_) {}
  }
  function announce(message) { if (status) status.textContent = message; }
  function play(name) {
    if (!audio) return;
    try { var promise = audio.play(name); if (promise && promise.catch) promise.catch(function () {}); } catch (_) {}
  }
  function reduced() { return !!((motion && motion.matches) || (contrast && contrast.matches)); }
  function renderDisplay() {
    root.dataset.pipboyPalette = preferences.palette;
    root.dataset.pipboyEffects = preferences.effects ? "on" : "off";
    palette.value = preferences.palette;
    effectsButton.setAttribute("aria-pressed", String(preferences.effects));
    effectsButton.textContent = "CRT effects: " + (preferences.effects ? "on" : "off");
    effectsButton.title = reduced() ? "Your system preference suppresses screen effects." : "Toggle scanlines, glow and screen transitions";
    if (!preferences.effects || reduced()) screen.classList.remove("screen-transition");
  }
  function renderAudio() {
    var state = audio ? audio.getState() : {enabled: false, volume: .2, available: false};
    soundButton.disabled = !state.available;
    soundButton.setAttribute("aria-pressed", String(state.enabled && state.available));
    soundButton.querySelector("[data-sound-label]").textContent = state.available ? "Sound: " + (state.enabled ? "on" : "off") : "Sound unavailable";
    volume.value = String(Math.round(state.volume * 100));
    volumeValue.value = volume.value + "%";
    volume.disabled = !state.available;
  }
  function sweep() {
    if (!screen || !preferences.effects || reduced() || document.hidden) return;
    // A short single pass, without flashing, delays or input-blocking overlays.
    screen.classList.remove("screen-transition");
    void screen.offsetWidth;
    screen.classList.add("screen-transition");
    window.clearTimeout(sweepTimer);
    sweepTimer = window.setTimeout(function () { screen.classList.remove("screen-transition"); }, 520);
  }
  soundButton.addEventListener("click", function () {
    if (!audio) return;
    var next = !audio.getState().enabled;
    audio.setEnabled(next);
    renderAudio();
    announce(next ? "Interface sounds enabled." : "Interface sounds muted.");
    if (next) play("power");
  });
  effectsButton.addEventListener("click", function () {
    preferences.effects = !preferences.effects;
    persist(); renderDisplay(); play("select");
    announce(reduced() ? "System preferences keep screen effects suppressed." : "CRT effects " + (preferences.effects ? "enabled." : "disabled."));
    if (preferences.effects) sweep();
  });
  palette.addEventListener("change", function () {
    preferences.palette = palette.value;
    persist(); renderDisplay(); play("rotary"); sweep();
    announce("Display color set to " + palette.options[palette.selectedIndex].text + ".");
  });
  volume.addEventListener("input", function () {
    if (audio) audio.setVolume(Number(volume.value) / 100);
    volumeValue.value = volume.value + "%";
  });
  volume.addEventListener("change", function () { play("select"); });
  window.addEventListener("terminal:export", function () { play("save"); });
  document.addEventListener("focusin", function (event) {
    if (settings.open && !settings.contains(event.target)) settings.open = false;
  });
  settings.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && settings.open) {
      settings.open = false;
      settings.querySelector("summary").focus();
      event.preventDefault();
    }
  });
  document.addEventListener("click", function (event) {
    if (settings.open && !settings.contains(event.target)) settings.open = false;
    var target = event.target.closest("button, a, summary");
    if (!target || target.disabled || target.closest(".hardware-controls") || target.matches(".skip-link")) return;
    if (target.matches(".tabs button, [ng-click*='section ='], [ng-click*='section=']")) { play("tab"); sweep(); }
    else if (target.matches("button, a.btn")) play("select");
  });
  document.addEventListener("change", function (event) {
    if (event.target.matches("select.form-control")) play("rotary");
  });
  // Read only the rendered status, so successful imports and conversions sound
  // different from opening a picker. No wrapping of Angular or file functions.
  if (window.MutationObserver) {
    var fileStatus = document.querySelector(".file-status");
    var lastFileStatus = fileStatus ? fileStatus.textContent.trim() : "";
    if (fileStatus) new MutationObserver(function () {
      var text = fileStatus.textContent.trim();
      if (text && text !== lastFileStatus && text !== "No save loaded" && text.indexOf("{{") === -1) { play("power"); sweep(); }
      lastFileStatus = text;
    }).observe(fileStatus, {childList: true, subtree: true, characterData: true});
    var converterStatus = document.getElementById("conversion-status");
    if (converterStatus) new MutationObserver(function () {
      var text = converterStatus.textContent;
      if (text.indexOf("[ERROR]") === 0) play("error");
      else if (text.indexOf("[OK]") === 0) play("save");
    }).observe(converterStatus, {childList: true, subtree: true, characterData: true});
  }
  if (motion && motion.addEventListener) motion.addEventListener("change", renderDisplay);
  if (contrast && contrast.addEventListener) contrast.addEventListener("change", renderDisplay);
  effectsButton.disabled = false;
  palette.disabled = false;
  renderDisplay(); renderAudio();
})();
