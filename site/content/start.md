+++
title = "Run Murth"
description = "Start Murth OS on your own computer with one command."
+++

You need Node 18 or newer, a browser with WebGL 2, and the [Claude Code](https://claude.com/claude-code) command line tool, signed in. Requests use your own Claude account.

```bash
git clone https://github.com/thevahidal/murth.git
cd murth
node server.js
```

Open [localhost:4747](http://localhost:4747) and click once for sound.

## Talk to it

Press **Talk** once and allow the microphone. After that, say "Murth" to wake it, or type.

English and Persian are included. Chinese, Hindi, Spanish, Arabic, French, German, Bengali, Portuguese and Russian download once, about 30 MB each, the first time you speak them.

## Privacy

Your voice is turned into text on your machine. Your requests, the current scene and what you type into Murth's panels go to Claude, but never password fields. The last 30 exchanges are kept in a file on your computer.
