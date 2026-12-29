const http = require('node:http'), fs = require('node:fs'), path = require('node:path')
const { spawn } = require('node:child_process')

const PORT = +process.env.PORT || 4747, MODEL = process.env.WISP_MODEL || 'sonnet'
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`]
const VOICE = { 'worker.js': 'text/javascript', 'mic.js': 'text/javascript', 'tinyasr.wasm': 'application/wasm', 'en-fa.tzf.gz': 'application/octet-stream', 'silero_vad.onnx.gz': 'application/octet-stream', 'tinylid.bin.gz': 'application/octet-stream' }
// Other languages come from TinyASR the first time they are spoken, then stay in voice/
const MODELS = 'https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/'
for (const f of ['zh', 'hi-mr-ur', 'en-es-it-pt', 'ar', 'fr-de', 'bn', 'en-ru-uk']) VOICE[f + '.tzf.gz'] = 'application/octet-stream'
const coming = {}
function download(name) {
  const to = path.join(__dirname, 'voice', name)
  if (fs.existsSync(to)) return
  return coming[name] ??= (async () => {
    const r = await fetch(MODELS + name)
    if (!r.ok) throw Error(`Could not download ${name}: ${r.status}`)
    fs.writeFileSync(to + '.part', Buffer.from(await r.arrayBuffer()))
    fs.renameSync(to + '.part', to)
  })().finally(() => delete coming[name])
}
const file = name => fs.readFileSync(path.join(__dirname, name))

/* ---------- page link ---------- */
const pages = new Set(), waiting = new Map()
let seq = 0
const send = msg => pages.forEach(res => res.write(`data: ${JSON.stringify(msg)}\n\n`))
function command(cmd, wait = 8000) {
  if (!pages.size) return Promise.resolve({ ok: false, error: 'No Murth OS page is open' })
  const n = ++seq
  return new Promise(resolve => {
    const timer = setTimeout(() => done({ ok: false, error: 'The page did not answer' }), wait)
    const done = result => { clearTimeout(timer); waiting.delete(n); resolve(result) }
    waiting.set(n, done)
    send({ n, cmd })
  })
}

/* ---------- agent ---------- */
let agent, turn, queue = []
// The last exchanges, so a restart doesn't wipe the conversation
const MEMORY = process.env.MURTH_MEMORY || path.join(__dirname, 'memory.json')
let memory = []
try { memory = JSON.parse(fs.readFileSync(MEMORY, 'utf8')) } catch {}
const saveMemory = () => fs.writeFileSync(MEMORY, JSON.stringify(memory.slice(-30), null, 1), { mode: 0o600 })
function startAgent() {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('CLAUDECODE') && !k.startsWith('CLAUDE_CODE_')))
  const proc = spawn('claude', ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--include-partial-messages', '--verbose',
    '--safe-mode', '--strict-mcp-config', '--tools', '', '--no-session-persistence', '--effort', 'low', '--model', MODEL,
    '--system-prompt-file', path.join(__dirname, 'agent.md')], { env, stdio: ['pipe', 'pipe', 'pipe'] })
  const me = { proc, fresh: true }
  let buf = '', err = ''
  proc.stdout.on('data', d => {
    buf += d
    const lines = buf.split('\n')
    buf = lines.pop()
    for (const line of lines) { try { onEvent(JSON.parse(line)) } catch (e) { console.error('agent output:', e.message) } }
  })
  proc.stderr.on('data', d => err = (err + d).slice(-500))
  proc.stdin.on('error', () => {})
  proc.on('error', e => err = e.message)
  proc.on('close', code => {
    if (agent === me) agent = null
    if (turn) { console.error('agent stopped', code, err); finish('The agent stopped. Check the terminal running server.js.') }
  })
  return me
}

function onEvent(e) {
  if (!turn) return
  if (e.type === 'stream_event' && e.event?.delta?.type === 'text_delta') {
    turn.text += e.event.delta.text
    const lines = turn.text.split('\n')
    turn.text = lines.pop()
    lines.forEach(run)
  } else if (e.type === 'result') {
    run(turn.text)
    turn.text = ''
    e.is_error ? (console.error(e.result), finish(String(e.result || 'The agent failed').slice(0, 160))) : settle()
  }
}
function run(line) {
  line = line.trim()
  // A newer request is waiting, so stop polishing the old one
  if (!line.startsWith('{') || ((turn.review || turn.notice) && queue.length)) return
  let cmd
  try { cmd = JSON.parse(line) } catch (e) { return turn.results.push(Promise.resolve({ ok: false, error: `Invalid JSON (${e.message}): ${line.slice(0, 120)}` })) }
  console.log(`  ${((Date.now() - turn.at) / 1000).toFixed(1)}s`, cmd.op, cmd.id || cmd.text || '')
  if (cmd.op === 'ok') return
  if (cmd.op === 'forget') { memory = []; saveMemory(); turn.ask = null; return }
  turn.did.push(cmd.op === 'say' ? cmd.text ? `said: ${cmd.text}` : 'restyled its words' : [cmd.op, cmd.id, cmd.label].filter(Boolean).join(' '))
  if (cmd.op === 'set' && (cmd.glsl || cmd.path)) turn.drew = true
  turn.results.push(command(cmd))
}
async function settle() {
  const now = turn, errors = (await Promise.all(now.results)).filter(r => !r.ok).map(r => r.error)
  if (turn !== now) return
  if (errors.length) console.log('  errors:', errors)
  if (!errors.length || now.tries >= 2 || !agent) {
    if (now.drew && !now.notice && !now.review && !queue.length && agent) return review(now)
    return finish(errors.length && !now.review ? 'Part of that didn’t form.' : '')
  }
  now.tries++; now.results = []
  tell(`These commands failed and were not applied. Send corrected versions only:\n${errors.join('\n')}`)
}
// Let the agent see what it drew, once, and fix what looks wrong
async function review(now) {
  now.review = true; now.results = []; now.tries = 2
  send({ busy: false }); send({ review: true })
  await new Promise(r => setTimeout(r, 3500))
  const shot = queue.length ? { ok: false } : await command({ op: 'look', small: true }, 15000)
  if (turn !== now) return
  if (!shot.ok || !agent || queue.length) return finish('')
  now.looking = true
  console.log('  looking')
  tell([
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: shot.value.split(',')[1] } },
    { type: 'text', text: '<look>This is your scene right now (particles only, html text is not in the picture). Judge it like an art director: would a person recognise it at once, and is it beautiful? Fix stiff straight parts, flat cut-off ends, empty or blown-out areas, wrong proportions, or anything off centre by sending improved commands for the same ids, with "say" left out. If it is already good, reply {"op":"ok"}.</look>' },
  ])
}
function finish(message) {
  if (turn?.ask || (turn?.notice && turn.did.length)) { memory.push({ at: new Date().toLocaleString(), person: turn.ask || '(did something by hand)', murth: turn.did }); saveMemory() }
  turn = null
  send({ busy: false, say: message || undefined })
  if (queue.length) begin(queue.shift())
}
// The person did something without asking. Look once things settle, and mostly stay silent.
let lookTimer, lookedAt = 0
function notice() {
  clearTimeout(lookTimer)
  const wait = lookedAt + 6000 - Date.now()
  if (wait > 0) return lookTimer = setTimeout(notice, wait)
  if (turn || !pages.size) return
  lookedAt = Date.now()
  begin('', true)
}
const NOTICE = `<notice>They asked nothing; you just noticed what they did (personDid, fields). Usually reply only {"op":"ok"}. Act only when it truly helps now: they are stuck or made a mistake the object did not already explain, they just got right what you were helping with, or your own words on screen are out of date (replace them, or send say with text ""). Then one short line, nothing drawn, no sound. Never narrate what they do, never mention watching, never repeat yourself.</notice>`
const tell = text => agent.proc.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: text } }) + '\n')
async function begin(text, look) {
  const now = turn = { ask: text, notice: look, did: [], text: '', results: [], tries: 0, at: Date.now() }
  if (!look) send({ busy: true })
  agent ??= startAgent()
  const state = await command({ op: 'state', full: agent.fresh, take: true })
  if (!agent || turn !== now) return
  if (look && (!state.ok || !state.value.personDid.length || queue.length)) return finish('')
  const before = agent.fresh && memory.length ? `<memory>${JSON.stringify(memory.slice(-30))}</memory>\n` : ''
  agent.fresh = false
  console.log(look ? 'noticed: ' + state.value.personDid.at(-1) : 'ask: ' + text)
  tell(`${before}<scene>${JSON.stringify(state.value || {})}</scene>\n${look ? NOTICE : text}`)
}

/* ---------- http ---------- */
const read = req => new Promise((resolve, reject) => {
  let s = ''
  req.on('data', d => { s += d; if (s.length > 2e7) req.destroy() })
  req.on('end', () => { try { resolve(JSON.parse(s)) } catch (e) { reject(e) } })
})
http.createServer(async (req, res) => {
  const reply = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(body) : body) }
  // Other websites must not be able to drive the agent
  const origin = req.headers.origin
  if (!HOSTS.includes(req.headers.host) || (origin && !HOSTS.some(h => origin === `http://${h}`))) return reply(403, { error: 'Local use only' })
  try {
    const route = `${req.method} ${req.url.split('?')[0]}`
    if (route === 'GET /') return reply(200, file('index.html'), 'text/html; charset=utf-8')
    const voice = req.method === 'GET' && VOICE[req.url.replace('/voice/', '')]
    if (voice) {
      const name = req.url.replace('/voice/', '')
      await download(name)
      res.writeHead(200, { 'content-type': voice, ...(name.endsWith('.gz') && { 'content-encoding': 'gzip' }) })
      return fs.createReadStream(path.join(__dirname, 'voice', name)).pipe(res)
    }
    if (route === 'GET /guide') return reply(200, file('agent.md'), 'text/plain; charset=utf-8')
    if (route === 'GET /state') return reply(200, await command({ op: 'state', full: true }))
    if (route === 'GET /look') {
      const r = await command({ op: 'look' }, 20000)
      return r.ok ? reply(200, Buffer.from(r.value.split(',')[1], 'base64'), 'image/png') : reply(503, r)
    }
    if (route === 'GET /events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      res.write(`data: ${JSON.stringify({ busy: !!turn })}\n\n`)
      pages.add(res)
      return req.on('close', () => pages.delete(res))
    }
    if (route === 'POST /ack') { const b = await read(req); waiting.get(b.n)?.(b); return reply(200, {}) }
    if (route === 'POST /do') {
      const b = await read(req)
      return reply(200, await Promise.all([b].flat().map(c => command(c))))
    }
    if (route === 'POST /notice') { notice(); return reply(200, { ok: true }) }
    if (route === 'POST /ask') {
      const text = String((await read(req)).text || '').slice(0, 4000)
      if (text) turn ? queue.push(text) : begin(text)
      // A request beats admiring the last drawing
      if (text && turn?.review && !turn.looking) finish('')
      return reply(200, { queued: queue.length })
    }
    reply(404, { error: 'Not found' })
  } catch (e) { reply(400, { error: e.message }) }
}).listen(PORT, '127.0.0.1', () => { console.log(`Murth OS: http://localhost:${PORT}  (agent: ${MODEL})`); agent = startAgent() })
process.on('exit', () => agent?.proc.kill())
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit())
