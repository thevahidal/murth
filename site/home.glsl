// The day at a glance. Every word is in q: q.w says whose it is (0 the clock, 1 to 4 the list, -1 to -4 its rings, 8 the ending, 9 captions)
// u holds how far each of the four things is done
float A = aspect, w = r.w, e = fract(w*613.0), S = 0.14*A, X = 0.667, Y = -0.13*A, done = dot(u, vec4(0.25));
vec3 mint = vec3(0.45,0.95,0.85), sun = vec3(1.0,0.72,0.34), rain = vec3(0.45,0.70,1.0), rose = vec3(1.0,0.52,0.50), white = vec3(0.95,1.0,0.98);
if (w < 0.70) {
  int id = int(round(q.w)); float k = id == 0 || id > 7 ? 0.0 : smoothstep(0.0, 1.0, u[abs(id) - 1]), mid = sin(PI*k), T = t*0.25;
  if (id < 0) {
    // A ring that fills when its thing is done
    float a = r.x*TAU + 2.5*mid, R = q.z*mix(1.0 + 0.05*(r.y - 0.5), e < 0.45 ? 1.0 : 0.62*sqrt(r.y), k) + mid*0.10*r.z*r.z;
    p = vec3(q.x + cos(a)*R, q.y + sin(a)*R, 0.0); c = vec4(mix(vec3(0.62,0.80,0.82), mint, k), mix(0.42, 0.85, k));
  } else {
    p = vec3(q.xy, 0.0) + drift(vec3(q.xy*3.0, T))*(id == 0 ? 0.010 : 0.004); c = vec4(mix(white, vec3(0.62,0.92,0.86), e), 0.75);
    if (id == 0) c.rgb = mix(c.rgb, vec3(1.0,0.86,0.62), 0.7*done*e);
    else if (id < 5) {
      // Half the word's light leaves to cross it out
      if (e < 0.40) { p.y = mix(p.y, q.y - q.z + 0.004*sin(q.x*30.0 + t), k); c.rgb = mix(c.rgb, mint, k); } else c.a *= mix(1.0, 0.22, k);
      p += (ball(r.xy)*0.07 + drift(p*6.0 + t)*0.12)*mid*r.z;
    } else if (id == 8) { float f = smoothstep(0.93, 1.0, done); p += (ball(r.xy)*0.5 + vec3(0.0,0.25,0.0))*(1.0 - f)*(0.3 + r.z); c = vec4(vec3(1.0,0.90,0.72), 0.8*f); }
    else c = vec4(vec3(0.66,0.76,0.76), 0.5);
    if (id != 0) c.a *= mix(0.45, 1.0, smoothstep(0.5, 1.1, A));
  }
} else if (w < 0.78) {
  vec3 d = ball(r.xy); float a = r.x*TAU;
  if (e < 0.30) { p = vec3(0.22, 0.20, -0.3) + d*0.40; c = vec4(mix(sun, vec3(1.0,0.95,0.82), max(0.0, d.y)), 0.20 + 0.45*pow(1.0 - abs(d.z), 2.0)); }
  else if (e < 0.42) { float g = 0.42 + 0.65*r.z*r.z; p = vec3(0.22 + cos(a)*g, 0.20 + sin(a)*g, -0.3); c = vec4(sun, 0.16*(1.0 - r.z)); }
  else { float i = floor(r.z*5.0), x = r.x*2.0 - 1.0, y = (r.y - 0.5)*0.05; p = vec3(x*(1.0 - 0.10*i) + 0.10*sin(i*2.4 + t*0.35), -0.06 - 0.13*i + 0.055*sin(x*3.6 + i*1.7 - t*0.7) + y, 0.35); c = vec4(mix(rain, vec3(0.95,0.98,1.0), 0.5 + 0.5*sin(x*3.6 + i*1.7 - t*0.7)), 0.50*(1.0 - x*x)); }
  p = p*S + vec3(-X, Y, 0.0);
} else if (w < 0.86) {
  float i = floor(r.x*11.0), n = i - 5.0, beat = 0.16 + 0.74*exp(-n*n*0.055)*(0.35 + 0.65*abs(sin(t*(1.1 + 0.17*mod(i*3.0, 5.0)) + i*1.9)));
  float a = r.z*TAU; p = vec3(n*0.17 + 0.030*cos(a), (r.y*2.0 - 1.0)*beat, 0.030*sin(a))*S + vec3(0.0, Y, 0.0);
  c = vec4(mix(mix(vec3(0.55,0.40,1.0), rose, r.x), vec3(1.0), 0.35*abs(r.y*2.0 - 1.0)), 0.55);
} else if (w < 0.94) {
  float f = r.x, a = PI*0.5 - f*TAU, done = step(f, 0.72), b = r.y*TAU, run = exp(-40.0*pow(fract(f/0.72 - t*0.16) - 0.5, 2.0));
  float th = done > 0.5 ? 0.070 : 0.018; p = vec3(cos(a), sin(a), 0.0)*(0.80 + th*cos(b)) + vec3(0.0, 0.0, th*sin(b)); p = p*S + vec3(X, Y, 0.0);
  c = vec4(mix(mint, vec3(1.0), 0.6*run*done), done > 0.5 ? 0.42 + 0.7*run : 0.16);
} else {
  float x = r.x*2.0 - 1.0, lit = smoothstep(0.02, -0.02, r.x - done*1.04); p = vec3(x*min(0.9, 1.05*A), -0.47*A + 0.004*sin(x*7.0 + t*0.6) + (r.y - 0.5)*0.006*lit, 0.0);
  c = vec4(mix(vec3(0.6,0.85,0.9), mix(mint, vec3(1.0), 0.3), lit), mix(0.16, 0.95, lit)*(1.0 - 0.7*x*x*(1.0 - lit)));
}
