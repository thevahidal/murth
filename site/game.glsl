// A game made on the spot: an arc of light, a comet and a ribbon to catch it with. game.js keeps the score in g
float U = g[3], w = r.w, e = fract(w*613.0), low = g[4]; vec3 d = ball(fract(r.zy*vec2(1.0, 57.3)));
vec3 mint = vec3(0.40,0.95,0.84), blue = vec3(0.26,0.48,1.0), rose = vec3(1.0,0.50,0.50), white = vec3(0.97,1.0,0.99);
if (w < 0.74) {
  float id = floor(r.x*24.0), f = fract(r.x*24.0), ring = floor(id/8.0), seg = mod(id, 8.0), age = g[16 + int(id)];
  float a = radians(10.0 + 20.0*(seg + 0.05 + 0.90*f)), rim = pow(abs(2.0*r.y - 1.0), 5.0), R = 0.55 + 0.16*ring + (r.y - 0.5)*0.10;
  p = vec3(cos(a)*R, g[5] + sin(a)*R, (r.z - 0.5)*0.10); p += drift(vec3(p.xy*3.0, t*0.3))*0.02;
  c = vec4(mix(mix(mix(rose, vec3(0.50,0.38,1.0), smoothstep(0.3, 1.1, a + 0.25*ring)), mix(blue, mint, smoothstep(1.7, 2.9, a)), smoothstep(0.9, 1.9, a + 0.2*ring)), white, 0.45*rim + 0.25*pow(0.5 + 0.5*sin(a*5.0 - t*1.4 + ring), 6.0)), (0.24 - 0.05*ring) + 0.55*rim);
  if (age > 0.0) { float k = 1.0 - exp(-age*2.4); p += d*(0.06 + 0.55*e*e)*k + drift(p*4.0 + t*0.3)*0.3*k; p.y -= 0.30*age*age*(0.3 + e); c.a *= exp(-age*1.7)*1.6; }
  if (age < 0.0) { p += d*0.9*e*age*age; c.a *= 1.0 + age; }
} else if (w < 0.83) {
  float x = r.x*2.0 - 1.0; p = vec3(g[2] + x*0.21, low - 0.035*x*x, 0.0) + d*vec3(0.010, 0.016*(1.0 - x*x) + 0.004, 0.016); snap = 1.0;
  c = vec4(mix(mint, white, 0.35 + 0.65*g[14]), 0.55 + 0.6*g[14]);
} else if (w < 0.87) {
  p = vec3(g[0], g[1], 0.0) + d*0.034*(e < 0.3 ? 1.0 + r.y : 1.0); snap = 1.0; c = vec4(white, e < 0.3 ? 0.25 : 0.9);
} else if (w < 0.96) {
  float s = r.y*4.0; int i = int(min(s, 3.0)); vec2 a = i == 0 ? vec2(g[0], g[1]) : vec2(g[4 + 2*i], g[5 + 2*i]), b = vec2(g[6 + 2*i], g[7 + 2*i]);
  p = vec3(mix(a, b, s - float(i)), 0.0) + d*0.030*(0.35 + r.y)*(e < 0.2 ? 2.2 : 1.0); snap = 1.0; c = vec4(mix(white, mix(mint, blue, r.y), min(1.0, r.y*2.0)), 0.55*(1.0 - r.y));
} else {
  p = vec3((r.x*2.0 - 1.0)*1.1, mix(low, aspect/U, r.y), r.z - 0.7); p += drift(p*2.0 + t*0.15)*0.3; c = vec4(blue, 0.25*r.z);
}
p *= U;
