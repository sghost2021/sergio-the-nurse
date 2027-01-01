{
const $ = s => document.querySelector(s), N = PROJECTS.length, STEP = Math.PI * 2 / N;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = $('#stage'), info = $('#info'), ring = $('#ring');
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const mod = i => ((i % N) + N) % N;

// Which project is in front
let rot = still ? 0 : -2.6, target = 0, vel = 0, front = -1, auto = !still, last = performance.now(), nextRotation = performance.now() + 5200;
const setFront = i => {
  if (i === front) return; front = i; const p = PROJECTS[i];
  stage.style.setProperty('--bg', p.bg); stage.style.setProperty('--ink', p.ink);
  $('meta[name=theme-color]').content = p.bg;
};
// The caption shows where the ring is heading, so it doesn't flicker past every project
let shown = -1;
const caption = i => {
  if (i === shown) return; shown = i; const p = PROJECTS[i];
  info.children[0].textContent = p.name;
  info.children[1].textContent = p.text + (p.tag ? ` ${p.tag}.` : '');
  const a = info.children[2]; a.hidden = !p.url; a.style.display = p.url ? '' : 'none';
  if (p.url) { a.href = p.url; a.textContent = p.link; } else a.removeAttribute('href');
  info.classList.remove('in'); void info.offsetWidth; info.classList.add('in');
  $('#flat').src = `img/${p.img}.jpg`;
};
const paintPlay = () => { $('#play').setAttribute('aria-label', auto ? 'Pause rotation' : 'Play rotation'); $('#play path').setAttribute('d', auto ? 'M9 6v12M15 6v12' : 'M8 5l11 7-11 7z'); };
const stop = () => { auto = false; paintPlay(); };
const go = d => { target += d; if (!gl) { setFront(mod(target)); caption(mod(target)); } };
$('#prev').onclick = () => { stop(); go(-1); };
$('#next').onclick = () => { stop(); go(1); };
$('#play').onclick = () => { auto = !auto; nextRotation = performance.now() + 300; paintPlay(); };
stage.addEventListener('keydown', e => { 
  if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(-1); } });

// 3D
let gl = false;
const start = () => {
  const T = THREE, W = 3.2, H = 1.8, R = N * 3.5 / (Math.PI * 2);
  const small = () => innerWidth <= 760;
  const r = new T.WebGLRenderer({ canvas: ring, alpha: true, antialias: true });
  const s = new T.WebGLRenderer({ canvas: $('#sky') });
  gl = true;
  const cam = new T.PerspectiveCamera(35, 1, .1, 80), scene = new T.Scene(), group = new T.Group(); scene.add(group);
  const cur = { a: hex(PROJECTS[0].bg), b: hex(PROJECTS[0].glow) };
  const shared = { uT: { value: 0 }, uV: { value: 0 }, uFog: { value: new T.Vector3(...cur.a) } };

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false,
    uniforms: { uT: shared.uT, uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uM: { value: new T.Vector2() }, uK: { value: 1 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform float uT,uK;uniform vec3 uA,uB;uniform vec2 uM;
      void main(){vec2 p=(v-.5)*vec2(uK,1.)*2.6+uM*.35;float t=uT*.22;
      for(int i=0;i<4;i++){float f=float(i)+1.;p+=vec2(sin(p.y*1.3*f+t+f),cos(p.x*1.1*f-t*1.2))*.42/f;}
      float n=.5+.5*sin(p.x*1.4+p.y*1.8);float k=smoothstep(.35,1.,n);
      vec3 c=mix(uA,uB,k*.62);c*=1.-.16*smoothstep(.45,0.,n);gl_FragColor=vec4(c,1.);}` }));
  const sky = new T.Scene(); sky.add(quad); const flatCam = new T.Camera();

  const geo = new T.PlaneGeometry(1, 1, 36, 10), loader = new T.TextureLoader(), cards = [];
  const vs = `uniform float uA,uV,uT,uR,uFlip;varying vec2 v;varying float d,h;
    void main(){v=uv;float a=uA+position.x*${W.toFixed(1)}/uR;
    float y=position.y*${H.toFixed(1)}+sin(a*2.+uT*.7)*.09+sin(position.x*3.1416+position.y)*uV*.28;
    float r=uR+cos(position.y*3.1416)*uV*uV*.8;
    h=position.y+.5;if(uFlip>.5)y=-2.16-y;
    d=cos(a);gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,y,d*r,1.);}`;
  const fs = `uniform sampler2D uX;uniform float uV,uFlip,uC,uOn;uniform vec3 uFog;varying vec2 v;varying float d,h;
    vec3 tx(vec2 u){u.x=(u.x-.5)*uC+.5;return texture2D(uX,u).rgb;}
    void main(){vec2 u=v;bool f=gl_FrontFacing;if(uFlip>.5)f=!f;if(!f)u.x=1.-u.x;
    vec2 q=abs(v-.5)*vec2(${W.toFixed(1)},${H.toFixed(1)})-vec2(${(W / 2 - .1).toFixed(2)},${(H / 2 - .1).toFixed(2)});
    float e=length(max(q,0.))-.1;float aa=max(fwidth(e),.0001);float al=1.-smoothstep(-aa,aa,e);
    float k=clamp(uV*.016,-.014,.014);vec3 c=vec3(tx(u+vec2(k,0.)).r,tx(u).g,tx(u-vec2(k,0.)).b);
    c=mix(c,uFog,(1.-smoothstep(-.9,.95,d))*.78);
    if(uFlip>.5)al*=.3*(1.-smoothstep(0.,.55,h));
    if(al<.01)discard;gl_FragColor=vec4(c,al*uOn);}`;
  PROJECTS.forEach((p, i) => {
    const tex = { value: null }, on = { value: 0 }, A = { value: 0 }, C = { value: 1 };
    loader.load( `img/${p.img}.jpg`, t => { t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; C.value = Math.min(1, (16 / 9) / (t.image.width / t.image.height)); tex.value = t; on.go = true; });
    for (const flip of [0, 1]) {
      const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: T.DoubleSide,
        uniforms: { ...shared, uA: A, uX: tex, uOn: on, uC: C, uR: { value: R }, uFlip: { value: flip } } }));
      m.frustumCulled = false; group.add(m); cards.push({ m, A, on, i, flip });
    }
  });

  let mx = 0, my = 0, sx = 0, sy = 0, frac = .5;
  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight, t = Math.tan(35 * Math.PI / 360) * 2;
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(w, h, false);
    s.setPixelRatio(1); s.setSize(Math.ceil(w / 4), Math.ceil(h / 4), false);
    cam.aspect = w / h; quad.material.uniforms.uK.value = w / h;
    frac = small() ? .86 : w < h ? .74 : .44;
    const dist = Math.max(W / (frac * t * cam.aspect), H / (.44 * t));
    cam.position.set(0, 1.1, R + dist); cam.lookAt(0, 0, R); cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size); ro.observe(stage); size();

  // Drag, swipe and click
  let down = null;
  const pick = e => { const b = stage.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width - .5) / frac; return Math.abs(x) < .5 ? 0 : Math.sign(x); };
  ring.onpointerdown = e => { down = { x: e.clientX, t: target, moved: 0 }; ring.setPointerCapture(e.pointerId); };
  ring.onpointermove = e => {
    const b = stage.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width - .5; my = (e.clientY - b.top) / b.height - .5;
    if (!down) { ring.classList.toggle('hot', pick(e) !== 0 || !!PROJECTS[mod(target)].url); return; }
    const dx = e.clientX - down.x; down.moved = Math.max(down.moved, Math.abs(dx));
    if (down.moved > 6) { stop(); ring.classList.add('drag'); target = down.t - dx / (b.width * frac) * 1.1; }
  };
  const up = e => { if (!down) return; ring.classList.remove('drag');
    if (down.moved > 6) { const dx = e.clientX - down.x, n = Math.round(target); target = n === down.t && Math.abs(dx) > 40 ? down.t - Math.sign(dx) : n; }
    else if (e.type === 'pointerup') { const k = pick(e); stop(); if (k) go(k); else if (PROJECTS[mod(target)].url) open(PROJECTS[mod(target)].url, '_blank', 'noopener'); }
    down = null; };
  ring.onpointerup = up; ring.onpointercancel = up;

  let seen = true, clock = 0;
  const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); io.observe(stage);
  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!seen || document.hidden) return;
    if (!still) clock += dt;
    if (auto && !down && now >= nextRotation) { target++; nextRotation = now + 3800; }
    const before = rot; rot += (target * STEP - rot) * (still ? 1 : 1 - Math.exp(-dt * 4.2));
    const v = dt ? (rot - before) / dt : 0; vel += (Math.max(-1.6, Math.min(1.6, v)) - vel) * Math.min(1, dt * 8);
    shared.uV.value = still ? 0 : vel * .55; shared.uT.value = clock;
    setFront(mod(Math.round(rot / STEP))); caption(mod(Math.round(target)));
    const p = PROJECTS[front], k = still ? 1 : 1 - Math.exp(-dt * 5), A = hex(p.bg), B = hex(p.glow);
    for (let i = 0; i < 3; i++) { cur.a[i] += (A[i] - cur.a[i]) * k; cur.b[i] += (B[i] - cur.b[i]) * k; }
    quad.material.uniforms.uA.value.set(...cur.a); quad.material.uniforms.uB.value.set(...cur.b); shared.uFog.value.set(...cur.a);
    if (!still) { sx += (mx - sx) * Math.min(1, dt * 4); sy += (my - sy) * Math.min(1, dt * 4); }
    quad.material.uniforms.uM.value.set(sx, -sy); group.rotation.set(sy * .07, sx * .12, sx * -.02);
    for (const c of cards) { c.A.value = c.i * STEP - rot; c.m.renderOrder = Math.cos(c.A.value) * 10 - c.flip * .01;
      if (!c.flip && c.on.go) c.on.value = Math.min(1, c.on.value + dt * 2.5); }
    s.render(sky, flatCam); r.render(scene, cam);
  };
  requestAnimationFrame(frame);
};
const flat = () => { gl = false; auto = false; ring.hidden = true; ring.style.display = 'none'; $('#flat').hidden = false; paintPlay(); setInterval(() => { if (auto && !document.hidden) go(1); }, 3800); setFront(mod(target)); caption(mod(target)); };
const boot = () => { try { start(); } catch (e) { console.warn('3D is not available', e); flat(); } };
setFront(0); caption(0); paintPlay();
if (window.THREE) boot(); else flat();
}
