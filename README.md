# Murth OS

![Murth: a storm of light being tamed into waves](site/dist/img/murth.webp)

A dark space of 90,000 particles of light with nothing built in. You type or talk, and an agent called Murth becomes what you ask for: drawings, clocks, lists, words, music.

[thevahidal.github.io/murth](https://thevahidal.github.io/murth/), built with [Jake](https://github.com/thevahidal/jake) from `site/`.

## Run

Needs Node 18+, a browser with WebGL 2, and the [Claude Code](https://claude.com/claude-code) CLI signed in.

```bash
node server.js
```

Open http://localhost:4747. Click once for sound, and press Talk once to allow the microphone. After that, say "Murth" to wake it.

`PORT` changes the port and `WISP_MODEL` the model (default `sonnet`).

## Spaces

Scroll, or press Page Up and Page Down, to move between spaces. Each holds its own things, and scrolling past the last one opens an empty one. Pinch, or hold Ctrl and scroll, to zoom an object.

## Languages

English, Chinese, Hindi, Spanish, Arabic, French, German, Bengali, Portuguese, Russian and Persian, detected from the voice. English and Persian are included. The others download once, about 30 MB each, the first time they are spoken.

## Files

- `index.html`: particle engine, music, voice and touch
- `server.js`: local server between the page and the agent
- `agent.md`: the agent's manual, which is also its system prompt
- `voice/`: speech recognition, running on your machine
- `v1.html`: the first version

## Privacy

Speech is turned into text locally. Requests and the current scene go to Claude, including what you type into the panels Murth makes (never password fields). A few seconds after you use such a panel, Murth takes a look by itself, which is also a Claude request. The last 30 exchanges are kept in `memory.json`, which is not in this repository.

## Credits

Speech recognition and language detection by [TinyASR](https://github.com/dkaraush/tinyasr) (Apache-2.0, see `voice/LICENSE`). Voice activity detection by [Silero VAD](https://github.com/snakers4/silero-vad) (MIT).
