// Resamples the microphone to 16 kHz mono in 40 ms pieces, as TinyASR expects
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.at = 0; this.a = 0; this.last = 0; this.out = [] }
  process([[c]]) {
    if (!c) return true
    const n = c.length, wide = this.step >= 2
    const soft = i => wide ? ((i > 0 ? c[i - 1] : this.a) + c[i] + (i + 1 < n ? c[i + 1] : c[i])) / 3 : c[i]
    let t = this.at
    for (; t < n - 1; t += this.step) {
      const k = Math.floor(t), v = k < 0 ? this.last : soft(k)
      this.out.push(v + (soft(k + 1) - v) * (t - k))
    }
    this.at = t - n; this.last = soft(n - 1); this.a = c[n - 1]
    if (this.out.length >= 640) { const o = Float32Array.from(this.out); this.out = []; this.port.postMessage(o, [o.buffer]) }
    return true
  }
}
registerProcessor('mic', Mic)
