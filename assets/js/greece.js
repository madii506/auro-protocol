// AURO · the gate: a marble temple on its rock above the Aegean at golden hour. Ships under sail, gulls, fire in the
// braziers, banners in the wind, and a slow camera. Built from geometry in the browser: no images, no video.
import * as T from './vendor/three.module.min.js';

export function greece(canvas, { small = false, reduce = false } = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02; R.outputColorSpace = T.SRGBColorSpace;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(small ? 50 : 38, 1, .5, 4000);
  const HOR = new T.Color('#f0d6b4'), ZEN = new T.Color('#6f9bcf'), MID = new T.Color('#b9cfe6');
  S.fog = new T.Fog(HOR, 260, 1500);
  const sunDir = new T.Vector3(.36, .2, .91).normalize();

  // ---------------------------------------------------------------- sky: a dome that follows the camera
  const sky = new T.Mesh(new T.SphereGeometry(1800, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, toneMapped: false, fog: false,
    uniforms: { uZen: { value: ZEN }, uMid: { value: MID }, uHor: { value: HOR }, uSun: { value: sunDir } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uZen,uMid,uHor,uSun; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(uHor, uMid, smoothstep(.0, .16, y)); c = mix(c, uZen, smoothstep(.16, .7, y)); c = mix(c, uHor * .96, smoothstep(0., -.12, y));
        float s = max(dot(d, uSun), 0.); c += vec3(1., .86, .62) * pow(s, 12.) * .22;
        gl_FragColor = vec4(c, 1.); }` }));
  sky.renderOrder = -1; S.add(sky);

  // ---------------------------------------------------------------- light
  const sun = new T.DirectionalLight('#ffd9a8', 3.1); sun.position.copy(sunDir).multiplyScalar(220); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 520 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
  S.add(sun, new T.HemisphereLight('#cfe0f5', '#b39572', 1.15));

  // ---------------------------------------------------------------- the Aegean
  const seaU = { uTime: { value: 0 }, uSun: { value: sunDir }, uHor: { value: HOR }, uSky: { value: MID }, uFogNear: { value: 300 }, uFogFar: { value: 1700 } };
  const sea = new T.Mesh(new T.PlaneGeometry(4200, 4200, small ? 120 : 220, small ? 120 : 220), new T.ShaderMaterial({
    toneMapped: false, fog: false, uniforms: seaU,
    vertexShader: `uniform float uTime; varying vec3 vW; varying vec3 vN;
      float h(vec2 p){ return sin(p.x*.045+uTime*.55)*.55 + sin(p.y*.06-uTime*.7)*.45 + sin((p.x+p.y)*.1+uTime*1.1)*.22; }
      void main(){ vec4 w = modelMatrix * vec4(position,1.); w.y += h(w.xz);
        float e = 1.5; vN = normalize(vec3(-(h(w.xz+vec2(e,0.))-h(w.xz-vec2(e,0.)))/(2.*e), 1., -(h(w.xz+vec2(0.,e))-h(w.xz-vec2(0.,e)))/(2.*e)));
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime,uFogNear,uFogFar; uniform vec3 uSun,uHor,uSky; varying vec3 vW; varying vec3 vN;
      void main(){ vec3 V = normalize(cameraPosition - vW); vec3 n = vN; vec2 q = vW.xz * .3;
        n.x += .05*sin(q.x*1.7+uTime*1.9) + .035*sin(q.y*2.6-uTime*1.4); n.z += .05*cos(q.y*1.9+uTime*1.6) + .035*cos(q.x*2.9+uTime*1.2); n = normalize(n);
        float fr = pow(1. - max(dot(n, V), 0.), 4.); vec3 Rf = reflect(-V, n);
        vec3 deep = vec3(.07,.24,.42), shal = vec3(.12,.42,.55);
        vec3 c = mix(deep, shal, clamp(.5 + .5*n.x, 0., 1.) * .5);
        vec3 sk = mix(uHor, uSky, clamp(Rf.y * 3., 0., 1.)); c = mix(c, sk, .12 + .7 * fr);
        float sp = max(dot(Rf, uSun), 0.); c += vec3(1., .9, .7) * (pow(sp, 260.) * 2.2 + pow(sp, 24.) * .12);
        float d = length(vW - cameraPosition); c = mix(c, uHor, smoothstep(uFogNear, uFogFar, d));
        gl_FragColor = vec4(c, 1.); }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -32; S.add(sea);

  // ---------------------------------------------------------------- the rock (an acropolis), faceted limestone
  const rand = (a => () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)(7);
  const rockG = new T.CylinderGeometry(74, 104, 36, 72, 8);
  { const p = rockG.attributes.position, col = []; const c0 = new T.Color('#d6bb8e'), c1 = new T.Color('#b8956a'), c2 = new T.Color('#e3cfa8');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), top = y > 17.9;
      if (!top) { const a = Math.atan2(z, x), k = 1 + .09 * Math.sin(a * 7 + y * .3) + .06 * Math.sin(a * 19 + y * .7) + (rand() - .5) * .05; p.setXYZ(i, x * k, y + (rand() - .5) * 1.6, z * k); }
      const c = top ? c2.clone().lerp(c0, rand() * .5) : c0.clone().lerp(c1, rand()); col.push(c.r, c.g, c.b); }
    rockG.setAttribute('color', new T.Float32BufferAttribute(col, 3)); rockG.computeVertexNormals(); }
  const rock = new T.Mesh(rockG.toNonIndexed(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  rock.geometry.computeVertexNormals(); rock.position.y = -18; rock.receiveShadow = true; rock.castShadow = true; S.add(rock);

  // ---------------------------------------------------------------- the temple: six columns by thirteen, Doric, on three steps
  const marble = new T.MeshStandardMaterial({ color: '#f1e9da', roughness: .55 }), marble2 = new T.MeshStandardMaterial({ color: '#e4d8c2', roughness: .7 }), shade = new T.MeshStandardMaterial({ color: '#cdbfa6', roughness: .8 });
  const box = (w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const temple = new T.Group(); S.add(temple);
  const NW = 6, ND = 13, SP = 4.5, CH = 10.6, CR = .84, w = (NW - 1) * SP, d = (ND - 1) * SP, base = 1.8;
  for (let i = 0; i < 3; i++) temple.add(box(w + 6.4 - i * 1.5, .6, d + 6.4 - i * 1.5, marble2, 0, .3 + i * .6, 0));
  function merge(list) { const pos = [], nor = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g; }
  function column(h, r, broken = 0) {
    const sh = new T.CylinderGeometry(r * .82, r, h, 60, 10, true), p = sh.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = (y + h / 2) / h, k = (1 + .035 * Math.sin(Math.PI * t)) * (1 - .055 * Math.pow(Math.abs(Math.cos(a * 10)), .7)); p.setXYZ(i, x * k, y, z * k); }
    sh.computeVertexNormals(); sh.translate(0, h / 2, 0);
    const parts = [sh];
    if (!broken) { const e = new T.CylinderGeometry(r * 1.2, r * .84, .6, 40); e.translate(0, h + .3, 0); const a = new T.BoxGeometry(r * 2.6, .42, r * 2.6); a.translate(0, h + .81, 0); parts.push(e, a); }
    else { const top = new T.CylinderGeometry(r * .83, r * .83, .01, 40); top.translate(0, h, 0); parts.push(top); }
    return merge(parts);
  }
  const ring = []; for (let i = 0; i < NW; i++) { ring.push([-w / 2 + i * SP, -d / 2], [-w / 2 + i * SP, d / 2]); } for (let j = 1; j < ND - 1; j++) { ring.push([-w / 2, -d / 2 + j * SP], [w / 2, -d / 2 + j * SP]); }
  const cols = new T.InstancedMesh(column(CH, CR), marble, ring.length); cols.castShadow = cols.receiveShadow = true;
  const m4 = new T.Matrix4(); ring.forEach(([x, z], i) => { m4.makeTranslation(x, base, z); cols.setMatrixAt(i, m4); }); temple.add(cols);
  const top = base + CH + 1.02;
  temple.add(box(w - 5.2, CH, d - 9, marble2, 0, base + CH / 2, 0));                                // the cella
  temple.add(box(w + 2.4, 1.25, d + 2.4, marble, 0, top + .62, 0));                                 // architrave
  temple.add(box(w + 2.2, 1.35, d + 2.2, marble2, 0, top + 1.25 + .67, 0));                         // frieze
  const tri = []; const fy = top + 1.92;                                                            // triglyphs all round the frieze
  for (let x = -w / 2 - .9; x <= w / 2 + .95; x += SP / 2) tri.push([x, d / 2 + 1.12, 0], [x, -d / 2 - 1.12, 0]);
  for (let z = -d / 2 - .9; z <= d / 2 + .95; z += SP / 2) tri.push([w / 2 + 1.12, z, 1], [-w / 2 - 1.12, z, 1]);
  const tg = new T.InstancedMesh(new T.BoxGeometry(.75, 1.3, .14), shade, tri.length); tg.castShadow = true;
  tri.forEach(([a, b, side], i) => { const q = new T.Object3D(); if (side) { q.position.set(a, fy, b); q.rotation.y = Math.PI / 2; } else q.position.set(a, fy, b); q.updateMatrix(); tg.setMatrixAt(i, q.matrix); }); temple.add(tg);
  temple.add(box(w + 3.4, .5, d + 3.4, marble, 0, top + 2.85, 0));                                  // cornice
  const ped = new T.Shape(); ped.moveTo(-(w + 3.4) / 2, 0); ped.lineTo((w + 3.4) / 2, 0); ped.lineTo(0, 3.6); ped.closePath();
  const pedG = new T.ExtrudeGeometry(ped, { depth: d + 3.4, bevelEnabled: false }); pedG.translate(0, 0, -(d + 3.4) / 2);
  const roof = new T.Mesh(pedG, marble); roof.position.y = top + 3.1; roof.castShadow = roof.receiveShadow = true; temple.add(roof);
  const tymp = new T.Shape(); tymp.moveTo(-(w + 1.6) / 2, .25); tymp.lineTo((w + 1.6) / 2, .25); tymp.lineTo(0, 3.05); tymp.closePath();
  for (const s of [1, -1]) { const t2 = new T.Mesh(new T.ShapeGeometry(tymp), shade); t2.position.set(0, top + 3.1, s * (d / 2 + 1.72)); if (s < 0) t2.rotation.y = Math.PI; temple.add(t2); }
  temple.rotation.y = .22; temple.position.set(-4, 0, -8);
  { const pv = new T.Mesh(new T.BoxGeometry(w + 26, .3, d + 30), new T.MeshStandardMaterial({ color: '#e6d6b6', roughness: .95 })); pv.position.set(-4, .12, -6); pv.rotation.y = .22; pv.receiveShadow = true; S.add(pv);
    const sl = new T.InstancedMesh(new T.BoxGeometry(3.6, .34, 3.6), new T.MeshStandardMaterial({ color: '#dccaa6', roughness: 1 }), 120); let n = 0; const q = new T.Object3D();
    for (let i = 0; i < 120; i++) { const x = (rand() - .5) * (w + 24), z = (rand() - .5) * (d + 28); if (Math.abs(x) < w / 2 + 3.5 && Math.abs(z) < d / 2 + 3.5) continue; q.position.set(x, .16, z); q.rotation.y = rand() * .1; q.updateMatrix(); sl.setMatrixAt(n++, q.matrix); }
    sl.count = n; sl.receiveShadow = true; const gp = new T.Group(); gp.add(sl); gp.position.set(-4, 0, -6); gp.rotation.y = .22; S.add(gp); }
  // islands on the horizon, hazed by distance
  { const isl = new T.MeshBasicMaterial({ color: '#b3b8b2', fog: true });
    for (const [x, z, r, hgt] of [[-760, -1050, 300, 46], [-1250, -420, 240, 32], [700, -1250, 360, 58], [1150, -620, 220, 28], [-150, -1450, 280, 40]]) {
      const g = new T.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x0 = p.getX(i), z0 = p.getZ(i), y0 = p.getY(i); p.setY(i, y0 * (1 + .25 * Math.sin(x0 * 5 + z0 * 3))); }
      const m = new T.Mesh(g, isl); m.scale.set(r, hgt, r * .45); m.position.set(x, -33, z); S.add(m); } }
  // shrubs, loose stones and a path from the steps to the cliff
  { const sh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: '#77864a', roughness: 1, flatShading: true }), 90), q = new T.Object3D(); let n = 0;
    for (let i = 0; i < 90; i++) { const a = rand() * Math.PI * 2, r = 28 + rand() * 42; q.position.set(Math.cos(a) * r, .3, Math.sin(a) * r); const k = .5 + rand() * .9; q.scale.set(k * 1.3, k * .7, k); q.rotation.y = rand() * 3; q.updateMatrix(); sh.setMatrixAt(n++, q.matrix); }
    sh.castShadow = sh.receiveShadow = true; S.add(sh);
    const st = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: '#cbbb9c', roughness: 1, flatShading: true }), 60); n = 0;
    for (let i = 0; i < 60; i++) { const a = rand() * Math.PI * 2, r = 20 + rand() * 52; q.position.set(Math.cos(a) * r, .2, Math.sin(a) * r); const k = .25 + rand() * .6; q.scale.set(k, k * .6, k); q.rotation.set(rand(), rand(), rand()); q.updateMatrix(); st.setMatrixAt(n++, q.matrix); }
    st.castShadow = st.receiveShadow = true; S.add(st);
    const pa = new T.InstancedMesh(new T.BoxGeometry(2.6, .2, 1.6), new T.MeshStandardMaterial({ color: '#e2d2b0', roughness: 1 }), 30); n = 0;
    for (let i = 0; i < 30; i++) { const t2 = i / 29, x = -4 + 6 * t2 + Math.sin(t2 * 5) * 2.2, z = 32 + t2 * 40; q.position.set(x + (rand() - .5) * .6, .12, z); q.rotation.set(0, rand() * .3 - .15, 0); q.scale.set(1, 1, 1); q.updateMatrix(); pa.setMatrixAt(n++, q.matrix); }
    pa.receiveShadow = true; S.add(pa); }

  // ---------------------------------------------------------------- ruins, olive trees, cypresses
  const ruins = [[24, 30, 5.6], [31, 22, 3.4], [18, 39, 7.8], [-30, 34, 4.2], [38, 9, 2.6]];
  for (const [x, z, h] of ruins) { const c = new T.Mesh(column(h, .78, 1), marble); c.position.set(x, 0, z); c.castShadow = c.receiveShadow = true; S.add(c); }
  for (const [x, z, r] of [[27, 33, .3], [-24, 41, 1.2]]) { const dr = new T.Mesh(new T.CylinderGeometry(.8, .8, 1.5, 30), marble2); dr.rotation.set(Math.PI / 2, r, 0); dr.position.set(x, .8, z); dr.castShadow = dr.receiveShadow = true; S.add(dr); }
  const leaf = new T.MeshStandardMaterial({ color: '#7f8f4e', roughness: .9, flatShading: true }), bark = new T.MeshStandardMaterial({ color: '#6b5440', roughness: 1 }), cyp = new T.MeshStandardMaterial({ color: '#3f5631', roughness: .95, flatShading: true });
  const trees = [];
  const olive = (x, z, s) => { const g = new T.Group(); const tr = new T.Mesh(new T.CylinderGeometry(.22 * s, .38 * s, 2.4 * s, 6), bark); tr.position.y = 1.2 * s; g.add(tr);
    for (let i = 0; i < 5; i++) { const b = new T.Mesh(new T.IcosahedronGeometry((1 + rand() * .6) * s, 0), leaf); b.position.set((rand() - .5) * 2.2 * s, (2.5 + rand() * 1.3) * s, (rand() - .5) * 2.2 * s); b.castShadow = true; g.add(b); }
    tr.castShadow = true; g.position.set(x, 0, z); g.userData.ph = rand() * 9; S.add(g); trees.push(g); };
  const cypress = (x, z, s) => { const g = new T.Group(); const c = new T.Mesh(new T.ConeGeometry(1.1 * s, 9 * s, 7), cyp); c.position.y = 4.8 * s; c.castShadow = true; g.add(c); g.position.set(x, 0, z); g.userData.ph = rand() * 9; S.add(g); trees.push(g); };
  for (let i = 0; i < (small ? 12 : 22); i++) { const a = rand() * Math.PI * 2, r = 46 + rand() * 22, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 18 && Math.abs(x - 26) < 18) continue; olive(x, z, .9 + rand() * .5); }
  for (const [x, z] of [[-44, -18], [-48, -6], [-40, 12], [44, -30], [50, -16], [-20, -48], [10, -56]]) cypress(x, z, .9 + rand() * .4);

  // ---------------------------------------------------------------- braziers with fire, banners with the mark
  const fires = [];
  const bronze = new T.MeshStandardMaterial({ color: '#8a6a3a', roughness: .45, metalness: .6 });
  function brazier(x, z) {
    const g = new T.Group();
    for (let i = 0; i < 3; i++) { const l = new T.Mesh(new T.CylinderGeometry(.06, .06, 2.6, 6), bronze); const a = i / 3 * Math.PI * 2; l.position.set(Math.cos(a) * .45, 1.25, Math.sin(a) * .45); l.rotation.set(Math.sin(a) * .25, 0, -Math.cos(a) * .25); g.add(l); }
    const bowl = new T.Mesh(new T.SphereGeometry(.85, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bronze); bowl.position.y = 2.7; g.add(bowl);
    const fl = []; for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.ConeGeometry(.5 - i * .08, 1.8 - i * .25, 10, 1, true), new T.MeshBasicMaterial({ color: ['#ff9a3c', '#ffb54d', '#ffd27a', '#fff0c0'][i], transparent: true, opacity: .85 - i * .1, depthWrite: false, fog: false })); f.position.y = 3.3 + i * .05; g.add(f); fl.push(f); }
    const pl = new T.PointLight('#ff9b45', 16, 18, 1.8); pl.position.y = 4; g.add(pl);
    g.position.set(x, 1.8, z); temple.add(g); fires.push({ fl, pl, ph: rand() * 9 });
  }
  brazier(-w / 2 - .4, d / 2 + 5.2); brazier(w / 2 + .4, d / 2 + 5.2);
  const mark = new Image(); mark.src = '/assets/img/mark-white.svg';
  const banCv = document.createElement('canvas'); banCv.width = 256; banCv.height = 640; const bc = banCv.getContext('2d');
  const paintBanner = () => { bc.fillStyle = '#1d3d73'; bc.fillRect(0, 0, 256, 640); bc.strokeStyle = '#d9b46a'; bc.lineWidth = 10; bc.strokeRect(14, 14, 228, 612); bc.lineWidth = 3; bc.strokeRect(30, 30, 196, 580);
    for (let y = 560; y < 600; y += 20) for (let x = 40; x < 216; x += 20) { bc.beginPath(); bc.moveTo(x, y); bc.lineTo(x + 10, y); bc.lineTo(x + 10, y + 10); bc.lineTo(x + 5, y + 10); bc.stroke(); }
    if (mark.complete && mark.naturalWidth) bc.drawImage(mark, 48, 150, 160, 160); banTex.needsUpdate = true; };
  const banTex = new T.CanvasTexture(banCv); banTex.colorSpace = T.SRGBColorSpace; mark.onload = paintBanner; paintBanner();
  const banners = [];
  for (const s of [-1, 1]) {
    const pole = new T.Mesh(new T.CylinderGeometry(.09, .12, 14, 8), bronze); pole.position.set(s * (w / 2 + 3.6), 8.2, d / 2 + 3.4); pole.castShadow = true; temple.add(pole);
    const g = new T.PlaneGeometry(2.4, 6, 12, 24); g.translate(1.2, -3, 0);
    const b = new T.Mesh(g, new T.MeshStandardMaterial({ map: banTex, side: T.DoubleSide, roughness: .9 })); b.position.set(s * (w / 2 + 3.6) + .1, 14.6, d / 2 + 3.4); b.castShadow = true; temple.add(b);
    banners.push({ b, base: g.attributes.position.array.slice(), ph: s });
  }

  // ---------------------------------------------------------------- ships under sail
  const hullM = new T.MeshStandardMaterial({ color: '#5b3a24', roughness: .8 }), sailCv = document.createElement('canvas'); sailCv.width = 128; sailCv.height = 128;
  { const c = sailCv.getContext('2d'); c.fillStyle = '#efe3c8'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#a8432c'; c.fillRect(0, 40, 128, 16); c.fillRect(0, 74, 128, 8); }
  const sailT = new T.CanvasTexture(sailCv); sailT.colorSpace = T.SRGBColorSpace;
  const ships = [];
  for (const [x, z, s, v] of [[-260, 210, 1.3, .9], [140, 330, 1, .7], [-520, -40, 1.6, 1.1], [420, 120, .9, .8]]) {
    const g = new T.Group(); const hull = new T.Mesh(new T.CylinderGeometry(1.6, .8, 15, 10, 1), hullM); hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, .55); hull.position.y = .6; g.add(hull);
    const mast = new T.Mesh(new T.CylinderGeometry(.12, .15, 9, 6), hullM); mast.position.y = 5; g.add(mast);
    const sail = new T.Mesh(new T.PlaneGeometry(6.5, 5.2, 4, 4), new T.MeshStandardMaterial({ map: sailT, side: T.DoubleSide, roughness: .9 })); sail.position.set(0, 6, .2); sail.rotation.y = Math.PI / 2; g.add(sail);
    g.scale.setScalar(s); g.position.set(x, -31.5, z); g.rotation.y = .1; S.add(g); ships.push({ g, v, x0: x, ph: rand() * 9 });
  }

  // ---------------------------------------------------------------- gulls
  const gullM = new T.MeshBasicMaterial({ color: '#fbf7ee', side: T.DoubleSide, fog: true });
  const wingG = new T.BufferGeometry(); wingG.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.35, 0, 0, .35, 1.9, .1, 0], 3));
  const gulls = [];
  for (let i = 0; i < (small ? 8 : 14); i++) { const g = new T.Group(), l = new T.Mesh(wingG, gullM), r = new T.Mesh(wingG, gullM); r.scale.x = -1; g.add(l, r); g.userData = { r: 30 + rand() * 60, h: 22 + rand() * 28, sp: (.06 + rand() * .07) * (rand() < .5 ? -1 : 1), a: rand() * 6.28, ph: rand() * 6, l, rr: r }; S.add(g); gulls.push(g); }

  // ---------------------------------------------------------------- clouds: soft painted sprites far away
  const cloudCv = document.createElement('canvas'); cloudCv.width = 256; cloudCv.height = 128;
  { const c = cloudCv.getContext('2d'); for (let i = 0; i < 26; i++) { const x = 40 + rand() * 176, y = 50 + rand() * 40, r = 18 + rand() * 30; const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,248,238,.8)'); gr.addColorStop(.6, 'rgba(255,240,222,.35)'); gr.addColorStop(1, 'rgba(255,240,222,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
  const cloudT = new T.CanvasTexture(cloudCv); cloudT.colorSpace = T.SRGBColorSpace; const clouds = [];
  for (let i = 0; i < 7; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: cloudT, transparent: true, depthWrite: false, opacity: .55, fog: false })); const a = -1.2 + rand() * 2.8, r = 520 + rand() * 520; sp.position.set(-Math.cos(a) * r * .9 - 120, 150 + rand() * 140, -Math.abs(Math.sin(a)) * r - 220); sp.scale.set(150 + rand() * 150, 46 + rand() * 30, 1); S.add(sp); clouds.push(sp); }

  // ---------------------------------------------------------------- the camera: a slow descent, then a slow drift; your hand steers it a little
  const shot = { pos: new T.Vector3(86, 21, 112), look: new T.Vector3(-4, 36, -8) };
  const start = { pos: new T.Vector3(150, 120, 230), look: new T.Vector3(-30, 30, -10) };
  if (small) { shot.pos.set(44, 21, 108); shot.look.set(-4, 43, -8); start.pos.set(90, 110, 260); }
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }, look = new T.Vector3(), pos = new T.Vector3();
  let t0 = performance.now(), leaving = null, last = t0;
  addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  size(); addEventListener('resize', size);
  const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  function frame(now) {
    if (document.hidden) { last = now; return requestAnimationFrame(frame); }
    const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
    mouse.x += (mouse.tx - mouse.x) * .04; mouse.y += (mouse.ty - mouse.y) * .04;
    const k = reduce ? 1 : ease(t / 3.4);
    pos.lerpVectors(start.pos, shot.pos, k); look.lerpVectors(start.look, shot.look, k);
    const drift = reduce ? 0 : Math.sin(t * .11) * 6;
    pos.x += drift + mouse.x * -5; pos.y += Math.sin(t * .23) * .8 - mouse.y * 2.5; pos.z += Math.cos(t * .11) * 4;
    if (leaving) { const lt = ease((now - leaving.at) / 1100); const door = new T.Vector3(-4, 7, 22); pos.lerp(door, lt * .9); look.lerp(new T.Vector3(-4, 7, -10), lt); }
    cam.position.copy(pos); cam.lookAt(look); sky.position.copy(cam.position);
    seaU.uTime.value = t;
    for (const f of fires) { const fl = 1 + Math.sin(t * 13 + f.ph) * .12 + Math.sin(t * 29 + f.ph * 2) * .08; f.fl.forEach((m, i) => { m.scale.set(1 - i * .03 + Math.sin(t * 17 + i) * .05, fl * (1 + Math.sin(t * 9 + i * 1.7) * .1), 1); m.rotation.y = t * (1 + i * .4); }); f.pl.intensity = 13 + 5 * fl; }
    for (const bn of banners) { const p = bn.b.geometry.attributes.position, a = p.array; for (let i = 0; i < p.count; i++) { const x = bn.base[i * 3], y = bn.base[i * 3 + 1]; a[i * 3 + 2] = Math.sin(x * 1.9 - t * 3.2 + bn.ph) * .28 * (x / 2.4) + Math.sin(y * .8 - t * 2.1) * .12 * (x / 2.4); } p.needsUpdate = true; bn.b.geometry.computeVertexNormals(); }
    for (const s of ships) { s.g.position.x = s.x0 + ((t * s.v * 2) % 900); s.g.rotation.z = Math.sin(t * .9 + s.ph) * .04; s.g.rotation.x = Math.sin(t * .7 + s.ph) * .03; s.g.position.y = -31.6 + Math.sin(t * .8 + s.ph) * .25; }
    for (const g of gulls) { const u = g.userData; u.a += u.sp * dt * 6; g.position.set(Math.cos(u.a) * u.r - 6, u.h + Math.sin(t * .7 + u.ph) * 2, Math.sin(u.a) * u.r - 8); g.rotation.y = -u.a + (u.sp > 0 ? 0 : Math.PI); const fl = Math.sin(t * 7 + u.ph) * .55; u.l.rotation.z = fl; u.rr.rotation.z = -fl; }
    for (const tr of trees) tr.rotation.z = Math.sin(t * 1.1 + tr.userData.ph) * .012;
    for (const c of clouds) c.position.x += dt * 2.2;
    R.render(S, cam);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { enter() { leaving = { at: performance.now() }; }, renderer: R };
}
