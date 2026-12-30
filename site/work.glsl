// A company's systems, live. Orders run through them and pile up at the one that broke. u.x rolls it back
// text 1 -0.78 0.33 15 Shop
// text 1 -0.32 0.33 15 Gateway
// text 1 0.22 1.03 15 Stock
// text 2 0.22 0.33 17 Payments
// text 1 0.22 -0.21 15 Email
// text 1 0.80 0.33 15 Bank
// text 3 0.52 0.68 15 312 waiting
// text 4 0.52 0.68 15 Flowing
// text 2 0.02 -0.50 14 Release 14:02
float A = aspect, w = r.w, e = fract(w*613.0), k = smoothstep(0.0, 1.0, u.x), back = 1.0 - k;
vec3 mint = vec3(0.40,0.95,0.82), blue = vec3(0.32,0.62,1.0), red = vec3(1.0,0.20,0.16), white = vec3(0.92,1.0,0.98);
vec2 N[6] = vec2[6](vec2(-0.78,0.52), vec2(-0.32,0.52), vec2(0.22,0.88), vec2(0.22,0.52), vec2(0.22,-0.02), vec2(0.80,0.52));
if (w < 0.34) {
  p = vec3(q.xy, 0.0) + drift(vec3(q.xy*3.0, t*0.25))*0.006;
  c = vec4(white, 0.62);
  if (q.w == 2.0) c.rgb = mix(vec3(1.0,0.42,0.36), white, k);
  if (q.w == 3.0) { c = vec4(1.0,0.42,0.36, 0.62*back); p += ball(r.xy)*0.22*k; }
  if (q.w == 4.0) { c = vec4(mint, 0.62*k); p += ball(r.xy)*0.22*back; }
  c.a *= mix(0.35, 1.0, smoothstep(0.5, 1.1, A));
} else if (w < 0.52) {
  int i = int(r.x*6.0); bool bad = i == 3; vec3 d = ball(fract(vec2(r.x*6.0, r.y)));
  float beat = bad ? 1.0 + 0.16*back*sin(t*7.0) : 1.0 + 0.04*sin(t*1.6 + float(i)), R = (bad ? 0.078 : 0.058)*min(1.0, 0.25 + A*0.6)*beat;
  if (e < 0.25) R *= 1.35 + 0.5*r.z*r.z;
  p = vec3(N[i]*vec2(1.0, A), 0.0) + d*R*(1.0 + 0.25*(noise(d*3.0 + t*0.5) - 0.5));
  c = vec4(mix(mix(blue, mint, float(i)*0.2), red, bad ? back : 0.0), (e < 0.25 ? 0.10 : 0.16) + 0.50*pow(1.0 - abs(d.z), 2.0));
} else if (w < 0.86) {
  int j = int(r.x*5.0); int a = j == 0 ? 0 : j == 4 ? 3 : 1, b = j == 0 ? 1 : j == 1 ? 2 : j == 2 ? 3 : j == 3 ? 4 : 5; bool jam = j == 2, dry = j == 4;
  float order = floor(r.y*9.0), s = fract(order/9.0 + t*(0.16 + 0.02*float(j)) + float(j)*0.13), row = fract(r.z*7.0);
  vec2 P = N[a]*vec2(1.0, A), Q = N[b]*vec2(1.0, A); float turn = smoothstep(0.0, 1.0, s);
  bool rail = e < 0.35; if (rail) { s = r.y; turn = smoothstep(0.0, 1.0, s); }
  vec3 at = vec3(mix(P.x, Q.x, s), mix(P.y, Q.y, turn), 0.0), bead = ball(vec2(fract(r.z*7.0), fract(r.z*91.0)));
  p = at + bead*(rail ? 0.004 : 0.015)*min(1.0, 0.3 + A*0.6); c = vec4(rail ? blue : mix(mint, white, 0.4), rail ? 0.16 : 0.62*sin(PI*s));
  if (jam && !rail) {
    // The pile: orders press against the broken door, restless
    vec3 heap = ball(fract(r.yz*vec2(9.0, 13.0))); float push = pow(fract(r.y*37.0), 0.5); heap = vec3(Q.x - 0.11 - 0.20*(1.0 - push), Q.y, 0.0) + heap*vec3(0.05, 0.10*push, 0.10*push) + drift(heap*3.0 + t*0.9)*0.035;
    p = mix(p, heap, back); c = mix(c, vec4(mix(red, vec3(1.0,0.62,0.30), push*0.5), 0.55), back);
  }
  if (jam && rail) c.rgb = mix(c.rgb, red, back);
  if (dry && !rail) c.a *= k;
} else {
  // Failed payments over the day: calm, then the release
  float x = r.x*2.0 - 1.0, z = 0.02, after = smoothstep(z, z + 0.10, x)*(1.0 - k*smoothstep(0.42, 0.55, x)), n = noise(vec3(x*26.0, 3.0, t*0.4));
  float h = 0.05 + 0.03*n + after*(0.24 + 0.10*n); float y = -0.97 + h; bool fill = e > 0.42;
  p = vec3(x*0.92, A*(fill ? mix(-0.97, y, r.y) : y), 0.0); c = vec4(mix(blue, red, after), fill ? 0.13*r.y : 0.62); c.a *= smoothstep(1.0, 0.86, abs(x));
  if (e > 0.96) { p = vec3(z*0.92, A*mix(-0.97, -0.58, r.y), 0.0); c = vec4(1.0,0.42,0.36, 0.40*step(0.4, fract(r.y*14.0))*mix(1.0, 0.5, k)); }
}
