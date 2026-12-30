// A restless tangle that becomes a slow breath, five seconds in and five out. u.x is how calm it is
float A = aspect, S = min(0.62, 0.95*A), k = smoothstep(0.0, 1.0, u.x), b = 0.5 - 0.5*cos(t*TAU/10.0);
float i = floor(r.x*9.0), a = fract(r.x*9.0)*TAU, h = i/8.0, f = fract(r.w*613.0);
float open_ = mix(0.45, 1.0, b)*(0.28 + 0.72*h), petal = 1.0 + 0.16*(0.4 + b)*cos(a*8.0 + i*PI + t*0.05);
vec3 calm = vec3(cos(a), sin(a), 0.0)*S*open_*petal; calm.z = 0.25*(1.0 - h)*b + (r.z - 0.5)*0.03; calm.xy *= rot(h*0.5 + t*0.02);
vec3 d = ball(r.xz), wild = d*S*0.55; wild += drift(d*2.2 + vec3(t*0.5, i, 0.0))*0.42 + drift(d*7.0 + t*1.1)*0.12;
p = mix(wild, calm + (ball(r.zy))*0.010, k);
vec3 cool = mix(vec3(1.0,0.86,0.62), mix(vec3(0.62,0.93,0.86), vec3(0.38,0.6,1.0), h), smoothstep(0.0,0.4,h));
c.rgb = mix(mix(vec3(1.0,0.42,0.22), vec3(0.75,0.8,0.95), f), cool, k);
c.a = mix(0.35, (0.35 + 0.5*b)*(1.0 - 0.45*h), k);
