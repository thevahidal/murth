// TinyASR and TinyLID (github.com/dkaraush/tinyasr, Apache-2.0) turning microphone audio into text, on this machine
let x, models, session = 0, lang = 'en', done = '', open = ''
const bytes = () => new Uint8Array(x.memory.buffer)
const put = b => { const p = x.tinyasr_alloc(b.length); bytes().set(b, p); return p }
const str = p => { if (!p) return ''; const m = bytes(); return new TextDecoder().decode(m.slice(p, m.indexOf(0, p))) }
const words = list => list.map(w => w.text).join(' ')

function begin() {
  const code = new TextEncoder().encode(lang + '\0'), l = put(code), err = x.tinyasr_alloc(512)
  bytes()[err] = 0
  session = x.tinyasr_session_new(models, l, x.tinyasr_clock(), 0, 0, err, 512)
  const why = str(err)
  x.tinyasr_dealloc(l, code.length); x.tinyasr_dealloc(err, 512)
  done = open = ''
  if (session) { // expect to hear its name
    const name = new TextEncoder().encode((lang === 'fa' ? 'مورث' : 'Murth') + '\0'), p = put(name)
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
function detect(a) {
  const c = put(new TextEncoder().encode('en,fa\0')), o = x.tinyasr_alloc(32), q = x.tinyasr_alloc(4)
  const ok = floats(a, (p, n) => x.tinylid_detect(lid, p, n, c, o, 32, q))
  const found = { lang: ok === 1 ? str(o) : '', p: new DataView(x.memory.buffer).getFloat32(q, true) }
  x.tinyasr_dealloc(c, 6); x.tinyasr_dealloc(o, 32); x.tinyasr_dealloc(q, 4)
  return found
}
// Stay with the current language unless the other is clearly spoken
function other(a) { const d = detect(a); return d.lang && d.lang !== lang && d.p > .7 }
const swap = () => { lang = lang === 'fa' ? 'en' : 'fa' }
function again(a) { swap(); begin(); push(a); return end() }

function finish() {
  if (!session) return
  let text = end(), also = ''
  if (auto && size) {
    const a = sound(), long = spoken(a), d = detect(a), differs = d.lang && d.lang !== lang
    if (differs && d.p > .9 && long > 2) { also = text; text = again(a) || also }
    // Short speech is hard to place, so read it both ways and compare
    else if (long > .25 && (long < 2 || differs || !text)) {
      also = again(a)
      if (also && (!text || (differs && d.p > .6) || also.length > text.length * 1.8)) [text, also] = [also, text]
      else swap()
    }
  }
  fresh()
  if (text) postMessage({ final: text, also, lang })
}
onmessage = ({ data: m }) => {
  try {
    if (m.wasm) {
      x = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), { env: { now: () => performance.now() / 1000 } }).exports
      const model = new Uint8Array(m.model), vad = new Uint8Array(m.vad), a = put(model), v = put(vad), err = x.tinyasr_alloc(256)
      bytes()[err] = 0
      models = x.tinyasr_load(a, model.length, v, vad.length, err, 256)
      const why = str(err)
      x.tinyasr_dealloc(a, model.length); x.tinyasr_dealloc(v, vad.length); x.tinyasr_dealloc(err, 256)
      const l = put(new Uint8Array(m.lid)), w = put(vad)
      lid = x.tinylid_load(l, m.lid.byteLength)
      if (lid) x.tinylid_set_vad(lid, w, vad.length)
      x.tinyasr_dealloc(l, m.lid.byteLength); x.tinyasr_dealloc(w, vad.length)
      if (!lid) throw Error('The language model did not load')
      if (!models) throw Error(why || 'The speech model did not load')
      postMessage({ ready: true })
    }
    if (m.start) { finish(); fresh(); lang = m.start; auto = !!m.auto; begin() }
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
          else if (checks < 2 && k > (checks ? 2.2 : 1)) { checks++; if (other(a)) { end(); swap(); begin(); ended = push(a) } }
        }
      }
      postMessage({ partial: `${done} ${open}`.trim(), ended, lang })
    }
  } catch (e) { postMessage({ error: e.message }) }
}
