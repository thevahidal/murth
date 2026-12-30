// A day from morning to evening. Meetings are ember, the free hours are gold. u.x guards them
float A = aspect, Rx = 0.86, Ry = 1.0*A, x, w = r.w, e = fract(w*613.0); vec3 gold = vec3(1.0,0.82,0.48), ember = vec3(1.0,0.4,0.2), blue = vec3(0.42,0.68,1.0);
float from = 0.56, to = 0.78; vec3 O = vec3(0.0, -0.52*A, 0.0);
if (w < 0.16) {
  float s = r.x, g = PI*(1.0 - s); p = O + vec3(cos(g)*Rx, sin(g)*Ry, 0.0) + ball(r.yz)*0.004;
  c = vec4(blue, 0.45*sin(PI*s));
} else if (w < 0.56) {
  int i = int(r.x*6.999); float at[7] = float[7](0.07,0.17,0.255,0.38,0.485,0.835,0.93), len[7] = float[7](0.03,0.045,0.02,0.055,0.045,0.03,0.02);
  float s = at[i] + (fract(r.x*6.999) - 0.5)*len[i]*1.6, g = PI*(1.0 - s), R = 0.030 + 0.45*len[i]; vec3 d = ball(r.yz);
  p = O + vec3(cos(g)*Rx, sin(g)*Ry, 0.0) + d*R*(1.0 + 0.12*noise(d*3.0 + t*0.4 + float(i)*5.0));
  c = vec4(mix(ember, vec3(1.0,0.62,0.4), e), (0.2 + 0.6*pow(1.0 - abs(d.z), 2.0))*(1.0 - 0.72*u.x));
} else if (w < 0.8) {
  float s = mix(from, to, r.x), g = PI*(1.0 - s), v = r.y*TAU, R = (0.022 + 0.05*u.x)*pow(sin(PI*r.x), 0.6);
  p = O + vec3(cos(g)*Rx, sin(g)*Ry, 0.0) + vec3(cos(v)*cos(g), cos(v)*sin(g), sin(v))*R*sqrt(e);
  c = vec4(mix(vec3(1.0,0.95,0.85), gold, e), 0.6);
} else {
  float s = mix(from, to, r.x), g = PI*(1.0 - s), f = fract(r.y + t*0.05), rise = 0.10 + 0.32*u.x;
  p = O + vec3(cos(g)*Rx, sin(g)*Ry, 0.0)*(1.0 + (r.z < 0.5 ? 1.0 : -1.0)*f*rise*pow(sin(PI*r.x), 1.5)) + drift(vec3(r.xz*4.0, t*0.1))*0.05*f;
  c = vec4(gold, (0.15 + 0.45*u.x)*sin(PI*f)*sin(PI*r.x));
}
