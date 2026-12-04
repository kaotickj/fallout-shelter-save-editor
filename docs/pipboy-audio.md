# Terminal sound resources

The Pip-Boy-inspired terminal uses six short, original synthesized effects. These are mathematical waveforms authored for this project, with no game recordings, licensed music, or external audio service. The generator and resulting assets retain their GNU GPL v3 grant; the complete terms are preserved in [LICENSES/GPL-3.0.txt](../LICENSES/GPL-3.0.txt). The combined editor is distributed under the AGPL terms described in [NOTICE.md](../NOTICE.md).

## Resources

All files are mono, 22,050 Hz, signed 16-bit PCM WAV. Together they occupy 67,078 bytes. Short fades suppress abrupt waveform edges. The controller applies a further default gain of 20%.

| API name | Local file | Length | Intended interaction |
| --- | --- | --- | --- |
| `rotary` | `assets/audio/rotary.wav` | 45 ms | Dial or option adjustment |
| `select` | `assets/audio/select.wav` | 150 ms | Control activation |
| `power` | `assets/audio/power.wav` | 630 ms | Explicitly enabling sound |
| `save` | `assets/audio/save.wav` | 320 ms | Successful save export |
| `error` | `assets/audio/error.wav` | 260 ms | An operation reports an error |
| `tab` | `assets/audio/tab.wav` | 110 ms | Editor section change |

Regenerate the exact files with Python 3.10 or newer, using only the standard library:

```sh
python3 scripts/generate-terminal-audio.py
```

The noise seed is fixed independently for each effect. There are no synthesis tools or Python dependencies required at runtime.

## Browser interface

Load `js/pipboy-audio.js` before the UI script. The module deliberately does not change the DOM, bind editor actions, or read save data.

```js
// In the explicit Sound on button's trusted click handler:
PipboyAudio.setEnabled(true);
PipboyAudio.play('power');

// From an editor section's activation handler:
PipboyAudio.play('tab');

// From the volume control:
PipboyAudio.setVolume(0.20);

// From the Sound off button:
PipboyAudio.setEnabled(false);
```

`setEnabled` and `setVolume` return the current state. `play` returns a promise resolving to `true` if playback starts, or `false` when muted, unavailable, rate-limited, superseded, hidden, or otherwise unable to play. Errors are contained within the module.

`getState()` returns:

```js
{
  enabled: false,
  volume: 0.20,
  available: true,
  availability: 'idle' // 'idle', 'ready', or 'unavailable'
}
```

Sound is off for new visitors. Preferences are stored under `vas-terminal-audio-v1` when local storage is available. An enabled preference never causes autoplay: a trusted interaction is still required before initializing or resuming the audio context. No audio file is fetched until enabled sound is requested after that interaction. The six files are loaded and decoded individually, then reused in memory.

The packaged Android app serves local files through `WebViewAssetLoader` at its HTTPS asset origin. The desktop app uses the privileged `vault://editor` origin with Fetch API support. Both use the same relative, bundled audio paths. Manually opening a static copy through `file://` uses an XMLHttpRequest array-buffer fallback; status zero is accepted only for a nonempty local-file response. Browsers that prohibit local file reads leave audio silent. No file-access permission or WebView security setting is relaxed.

Muting stops current sources and suspends the audio context. Hiding or leaving the page also stops playback. Returning to the page does not resume playback on its own. Rapid requests are rate-limited; slow or superseded loads are discarded instead of producing a delayed sequence of beeps. At most two brief effects can overlap. There is no continuous hum, oscillator, ambient loop, or hover noise.

The sounds supplement visible UI feedback. They must never be the sole indication that an operation succeeded or failed. Save-complete sounds should be connected to an actual success indication, rather than the initial download button press. Exclude sound and volume controls from generic activation handlers to avoid duplicate feedback.

## Verification

The implementation was checked with Node syntax validation and an isolated Web Audio/DOM harness covering silent initialization, restored-preference gesture gating, duplicate suppression, local asset resolution, mute and page-hide behavior, clamped volume, and browsers without AudioContext. WAV headers, sample counts and peak values were inspected. Browser and native-wrapper listening checks remain part of interface validation.
