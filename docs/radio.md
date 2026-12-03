# Pip-Boy radio

The Radio tab is available before or after opening a vault, including through `?view=radio`.

## Stations

| Order | Station | Direct stream |
| --- | --- | --- |
| 1, default | Goodneighbor Blues | https://goodneighborblues.com/radio-stream |
| 2 | Plague Radio | https://metalfixradio.com/radio-stream |

Both endpoints were checked on December 3, 2026. Each returned HTTP 200 without redirects, with `audio/mpeg` content, a continuous chunked response and the expected station name. Bounded samples identified MP3 audio at 44.1 kHz, stereo, 192 kbps. These observations describe the streams at verification time; station availability is external to the editor.

## Controls and playback

- Press **Play radio** to connect to the selected station. **Stop radio** pauses, removes the source and resets the media element to release the live connection.
- Changing station while playing or connecting cancels the previous request and tunes to the new station. Selecting a station while off does not connect.
- Radio volume starts at 40% and is independent of the six interface sound effects. The existing Sound toggle affects those effects only.
- Changing editor sections keeps radio playing. Leaving or reloading the page stops it. There is no automatic playback or automatic reconnect loop.
- Only station and volume are stored under `vas-terminal-radio-v1`. Playback intent and vault contents are never stored in that preference.
- Visible status distinguishes tuning, playing, buffering, stopped and failed connections. Connection/buffering attempts time out after 25 seconds and can be retried explicitly.
- The receiver graphic is decorative, not a measured waveform or signal-strength meter. Animation is suppressed by reduced-motion, increased-contrast and CRT-effects preferences.

## Online and offline behavior

The audio element starts with `preload="none"` and no source. Neither station is contacted simply by loading the page, opening Radio, choosing a station while stopped or restoring preferences. A normal media GET begins only after Play, or an explicit retune while already playing.

Radio is an optional online feature. Save editing, artwork and synthesized interface effects remain local and available offline. There is no station iframe, script, metadata request, analytics service or save upload. The player uses the browser's media element without a cross-origin fetch or Web Audio graph.

Desktop and Android permit only the two exact HTTPS stream URLs through a media-specific CSP. Desktop request filtering additionally requires GET and the media resource type. Android requires INTERNET permission and a user playback gesture, while its request filter permits only GET subresources for those exact URLs. Other remote requests, scripts, frames and navigation remain restricted. See [native builds](native-builds.md).

## Verification

`tests/radio.browser.test.js` intercepts both station URLs and serves generated WAV audio, so CI tests real media decoding without contacting the broadcasts. Coverage includes explicit start/stop, retuning, cancelled pending requests, error/retry, independent volume, silent restored preferences, responsive controls and encrypted save preservation. Live stream playback is checked separately in the browser; CI and packaged smoke checks do not establish physical-device audio behavior or station uptime.
