// TinyASR and TinyLID (github.com/dkaraush/tinyasr, Apache-2.0) turning microphone audio into text, on this machine
const SETS = { en: 'en-fa', fa: 'en-fa', zh: 'zh', hi: 'hi-mr-ur', es: 'en-es-it-pt', pt: 'en-es-it-pt', ar: 'ar', fr: 'fr-de', de: 'fr-de', bn: 'bn', ru: 'en-ru-uk' }
const NAMES = { fa: 'مورث', ar: 'مورث', zh: '默斯', hi: 'मर्थ', bn: 'মার্থ', ru: 'Мёрт' }
const loaded = new Map()
let x, vadBytes, session = 0, lang = 'en', done = '', open = ''
const bytes = () => new Uint8Array(x.memory.buffer)
const put = b => { const p = x.tinyasr_alloc(b.length); bytes().set(b, p); return p }
const str = p => { if (!p) return ''; const m = bytes(); return new TextDecoder().decode(m.slice(p, m.indexOf(0, p))) }
const words = list => list.map(w => w.text).join(' ').replace(/(?<=[\u3000-\u9fff\uff00-\uffef])\s+(?=[\u3000-\u9fff\uff00-\uffef])/g, '')

function openModel(file, data) {
  const model = new Uint8Array(data), a = put(model), v = put(vadBytes), err = x.tinyasr_alloc(256)
  bytes()[err] = 0
  const m = x.tinyasr_load(a, model.length, v, vadBytes.length, err, 256), why = str(err)
  x.tinyasr_dealloc(a, model.length); x.tinyasr_dealloc(v, vadBytes.length); x.tinyasr_dealloc(err, 256)
  if (!m) throw Error(why || 'The speech model did not load')
  loaded.set(file, m)
  return m
}
// The model for a language, fetched the first time it is heard. Audio waits in the queue meanwhile.
function need(code) {
  const file = SETS[code]
  if (loaded.has(file)) return loaded.get(file)
  postMessage({ learning: code })
  try {
    const r = new XMLHttpRequest()
    r.open('GET', `/voice/${file}.tzf.gz`, false); r.responseType = 'arraybuffer'; r.send()
    if (r.status !== 200) return 0
    // Each takes about 40 MB, so only a few stay in memory
    if (loaded.size > 2) {
      const old = [...loaded.keys()].find(f => f !== 'en-fa' && !pair.some(l => SETS[l] === f))
      if (old) { x.tinyasr_free(loaded.get(old)); loaded.delete(old) }
    }
    return openModel(file, r.response)
  } catch { return 0 }
}

function begin() {
  const code = new TextEncoder().encode(lang + '\0'), l = put(code), err = x.tinyasr_alloc(512)
  bytes()[err] = 0
  session = x.tinyasr_session_new(need(lang), l, x.tinyasr_clock(), 0, 0, err, 512)
  const why = str(err)
  x.tinyasr_dealloc(l, code.length); x.tinyasr_dealloc(err, 512)
  done = open = ''
  if (session) { // expect to hear its name
    const name = new TextEncoder().encode((NAMES[lang] || 'Murth') + '\0'), p = put(name)
    x.tinyasr_session_set_context(session, p, 0, 0, 4)
    x.tinyasr_dealloc(p, name.length)
  }
  if (!session) throw Error(why || 'Speech recognition could not start')
}
function read(json) {
  let ended = false
  for (const e of JSON.parse(json || '[]')) {
    if (e.type === 'commit') done = `${done} ${words(e.words)}`.trim()
    if (e.type === 'replace') done = words(e.words)
    if (e.type === 'partial') open = `${words(e.open || [])} ${words(e.tail || [])}`.trim()
    if (e.type === 'eou' && e.p > .5) ended = true
  }
  return ended
}
function end() {
  if (!session) return ''
  open = ''
  read(str(x.tinyasr_session_finish(session)))
  x.tinyasr_session_free(session); session = 0
  return `${done} ${open}`.trim()
}
function floats(a, use) {
  const p = x.tinyasr_alloc(a.length * 4)
  new Float32Array(x.memory.buffer, p, a.length).set(a)
  const out = use(p, a.length)
  x.tinyasr_dealloc(p, a.length * 4)
  return out
}
const push = a => floats(a, (p, n) => read(str(x.tinyasr_session_push(session, p, n))))

/* ---------- which language: TinyLID ---------- */
const RATE = 16000
let lid, auto = true, clip = [], size = 0, tick = 0, checks = 0, voiced = 0
function keep(a) {
  clip.push(a); size += a.length
  // Before anyone speaks only the last seconds matter
  const max = done || open || voiced ? 30 * RATE : 3 * RATE
  while (size - clip[0].length > max) size -= clip.shift().length
}
function sound() { const a = new Float32Array(size); let n = 0; for (const c of clip) { a.set(c, n); n += c.length } return a }
const fresh = () => { clip = []; size = tick = checks = voiced = 0 }
const spoken = a => floats(a, (p, n) => { const o = x.tinyasr_alloc(n * 4), k = Number(x.tinylid_speech(lid, p, n, o)); x.tinyasr_dealloc(o, n * 4); return k / RATE })
// How likely each of our languages is in this audio, judged on the speech alone
function hear(a) {
  const n = x.tinylid_num_languages(lid), out = x.tinyasr_alloc(n * 4), odds = {}
  floats(a, (p, len) => {
    const o = x.tinyasr_alloc(len * 4), k = Number(x.tinylid_speech(lid, p, len, o))
    if (k > 0 && x.tinylid_predict(lid, o, k, RATE, 0, out) === 0) {
      const probs = new Float32Array(x.memory.buffer, out, n).slice()
      probs.forEach((v, i) => { const code = str(x.tinylid_language(lid, i)); if (SETS[code]) odds[code] = v })
    }
    x.tinyasr_dealloc(o, len * 4)
  })
  x.tinyasr_dealloc(out, n * 4)
  return odds
}
// The two languages used last are easy to switch between. A new one has to beat both clearly, so an accent alone doesn't switch.
let pair = ['en', 'fa']
function use(l) { lang = l; pair = [l, ...pair.filter(k => k !== l)].slice(0, 2) }
const lead = (odds, l, over) => (odds[l] || 0) / Math.max(.02, ...over.map(k => odds[k] || 0))
function newcomer(odds, long) {
  const best = Object.keys(odds).sort((a, b) => odds[b] - odds[a])[0]
  return long > 1.1 && best && !pair.includes(best) && odds[best] > .3 && lead(odds, best, pair) > (long > 2 ? 3 : 4) && need(best) ? best : ''
}
function better(a, long) {
  const odds = hear(a), l = pair.find(k => k !== lang)
  return newcomer(odds, long) || (lead(odds, l, [lang]) > 2.3 && odds[l] > .1 ? l : '')
}
function readIn(l, a) { lang = l; begin(); push(a); return end() }

function finish() {
  if (!session) return
  let text = end(), also = ''
  if (auto && size) {
    const a = sound(), long = spoken(a), was = lang, odds = hear(a), novel = newcomer(odds, long), l = novel || pair.find(k => k !== was), ahead = lead(odds, l, [was]), differs = ahead > 1 && odds[l] > .1
    if (novel || (differs && ahead > 9 && long > 2)) {
      const next = readIn(l, a)
      if (next) { also = text; text = next; use(l) } else lang = was
    }
    // Short speech is hard to place, so read it both ways and compare
    else if (long > .25 && (long < 2 || differs || !text)) {
      also = readIn(l, a)
      if (also && (!text || (differs && ahead > 1.5) || also.length > text.length * 1.8)) { [text, also] = [also, text]; use(l) }
      else lang = was
    }
  }
  fresh()
  if (text) postMessage({ final: text, also, lang })
}
onmessage = ({ data: m }) => {
  try {
    if (m.wasm) {
      x = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), { env: { now: () => performance.now() / 1000 } }).exports
      const vad = vadBytes = new Uint8Array(m.vad)
      openModel('en-fa', m.model)
      const l = put(new Uint8Array(m.lid)), w = put(vad)
      lid = x.tinylid_load(l, m.lid.byteLength)
      if (lid) x.tinylid_set_vad(lid, w, vad.length)
      x.tinyasr_dealloc(l, m.lid.byteLength); x.tinyasr_dealloc(w, vad.length)
      if (!lid) throw Error('The language model did not load')
      postMessage({ ready: true })
    }
    if (m.start) { finish(); fresh(); use(m.start); auto = !!m.auto; begin() }
    if (m.cut) { finish(); begin() }
    if (m.stop) finish()
    if (m.audio && session) {
      let ended = push(m.audio)
      if (auto) {
        keep(m.audio)
        // Check early, so the words on screen switch while the person still speaks
        if ((checks < 2 || !(done || open)) && (tick += m.audio.length) > RATE / 2) {
          tick = 0
          const a = sound(), k = spoken(a), over = k > .25 && k - voiced < .05
          voiced = k > .25 ? k : 0
          // Someone spoke and stopped, and this language made nothing of it
          if (over && !(done || open)) { finish(); begin() }
          else if (checks < 2 && k > (checks ? 2.2 : 1)) { checks++; const l = better(a, k); if (l) { end(); use(l); begin(); ended = push(a) } }
        }
      }
      postMessage({ partial: `${done} ${open}`.trim(), ended, lang })
    }
  } catch (e) { postMessage({ error: e.message }) }
}
