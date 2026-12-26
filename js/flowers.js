/* Процедурные цветы, букет и коробка. Модели и текстуры строятся кодом. */
(function () {
  'use strict';
  const T = THREE;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const mobile = matchMedia('(max-width: 820px)').matches;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /* прожилки лепестка */
  const veins = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w;
      g.strokeStyle = `rgba(120,60,70,${0.04 + rnd() * 0.09})`;
      g.lineWidth = 0.5 + rnd() * 1.4;
      g.beginPath(); g.moveTo(w / 2 + (x - w / 2) * 0.15, h);
      g.quadraticCurveTo(x, h * 0.55, x + (rnd() - 0.5) * 30, 0); g.stroke();
    }
  });
  const petalMat = new T.MeshStandardMaterial({ map: veins, vertexColors: true, side: T.DoubleSide, roughness: 0.72 });
  const plainMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8 });
  const stemMat = new T.MeshStandardMaterial({ color: '#3f6b3a', roughness: 0.85 });
  const coreMat = new T.MeshStandardMaterial({ color: '#f2b632', roughness: 0.9 });

  /* Лепесток: основание в нуле, растёт по +Y, чаша выгнута к -Z (к центру цветка) */
  function petal(o) {
    const { len, wid, cup = 0.3, side = 0.35, lip = 0, ruffle = 0, base, tip, point = 0 } = o;
    const nu = mobile ? 8 : 12, nv = mobile ? 9 : 12;
    const pos = [], col = [], uv = [], idx = [];
    const a = new T.Color(base), b = new T.Color(tip), c = new T.Color();
    const ph = rnd() * 6.28;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const round = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, v - 0.55) / 0.45, 3)));
      const half = wid / 2 * (0.16 + 0.84 * Math.sin(Math.min(v / 0.55, 1) * Math.PI / 2)) * (point ? 1 - Math.pow(Math.max(0, v - 0.45) / 0.55, 1.4) : round * 0.74 + 0.26);
      for (let i = 0; i <= nu; i++) {
        const u = i / nu * 2 - 1;
        const wave = ruffle * len * Math.sin(u * 4.2 + ph) * v * v * v;
        const x = u * half;
        const y = len * v + wave * 0.6 - (point ? 0 : 0.17 * len * u * u * Math.pow(v, 5));
        const z = -cup * len * v * v + lip * len * Math.pow(Math.max(0, v - 0.65), 2) * 6 - side * u * u * half + wave;
        pos.push(x, y, z);
        uv.push(i / nu, v);
        c.copy(a).lerp(b, Math.pow(v, 1.3));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p = j * (nu + 1) + i, q = p + nu + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function merge(list) {
    const attrs = { position: 3, normal: 3, uv: 2, color: 3 };
    const out = new T.BufferGeometry(), idx = [];
    let base = 0;
    for (const g of list) {
      for (let i = 0; i < g.index.count; i++) idx.push(g.index.array[i] + base);
      base += g.attributes.position.count;
    }
    for (const k in attrs) {
      const arr = new Float32Array(base * attrs[k]);
      let off = 0;
      for (const g of list) { arr.set(g.attributes[k].array, off); off += g.attributes[k].array.length; }
      out.setAttribute(k, new T.BufferAttribute(arr, attrs[k]));
    }
    out.setIndex(idx);
    list.forEach(g => g.dispose());
    return out;
  }

  /* Слои: [число лепестков, длина, ширина, наклон от оси, радиус посадки, чаша] */
  const SPECIES = {
    peony: { layers: [[9, .62, .56, 1.28, .08, .18], [8, .56, .5, 1.0, .07, .28], [8, .49, .42, .72, .06, .34], [7, .42, .34, .46, .045, .38], [6, .33, .26, .22, .03, .42]], ruffle: .028 },
    rose: { layers: [[5, .5, .5, 1.12, .07, .1, .14], [5, .48, .46, .8, .06, .22, .06], [4, .45, .42, .52, .045, .3], [4, .4, .36, .3, .032, .36], [3, .33, .3, .12, .018, .44]], ruffle: .012 },
    ranunculus: { layers: [[11, .37, .28, 1.3, .06, .3], [11, .34, .25, 1.02, .055, .4], [10, .3, .22, .76, .045, .46], [9, .26, .19, .52, .035, .5], [8, .2, .15, .28, .022, .52]], ruffle: .008 },
    tulip: { layers: [[3, .66, .48, .34, .09, .34], [3, .68, .46, .24, .06, .3]], ruffle: 0 },
    daisy: { layers: [[18, .46, .11, 1.42, .09, .05], [14, .38, .1, 1.3, .08, .04]], ruffle: 0, core: .13, point: 1 }
  };

  /* Один лепесток = матрица «поворот вокруг оси → отступ → наклон» */
  function headGeometry(type, base, tip) {
    const s = SPECIES[type], parts = [], o = new T.Object3D();
    o.rotation.order = 'YXZ';
    s.layers.forEach((l, li) => {
      const [n, len, wid, tilt, r, cup, lip] = l;
      for (let i = 0; i < n; i++) {
        const az = (i / n) * Math.PI * 2 + li * 0.7 + (rnd() - 0.5) * 0.25;
        const g = petal({ len: len * (0.92 + rnd() * 0.16), wid, cup, lip: lip || 0, ruffle: s.ruffle, base, tip, point: s.point });
        o.position.set(Math.sin(az) * r, li * 0.012, Math.cos(az) * r);
        o.rotation.set(tilt + (rnd() - 0.5) * 0.18, az, 0);
        o.updateMatrix();
        g.applyMatrix4(o.matrix);
        parts.push(g);
      }
    });
    return merge(parts);
  }

  const sphere = new T.SphereGeometry(1, 18, 12);
  function head(geo, type) {
    const g = new T.Group();
    g.add(new T.Mesh(geo, petalMat));
    const core = SPECIES[type].core;
    if (core) {
      const m = new T.Mesh(sphere, coreMat);
      m.scale.set(core, core * 0.6, core); m.position.y = 0.04; g.add(m);
    } else {
      const m = new T.Mesh(sphere, stemMat);
      m.scale.set(0.1, 0.08, 0.1); m.position.y = -0.03; g.add(m);
    }
    return g;
  }

  function tube(points, r, mat, seg = 16) {
    return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), seg, r, 6, false), mat);
  }

  /* Веточка эвкалипта */
  let leafGeoCache;
  function leafGeo() {
    return leafGeoCache || (leafGeoCache = petal({ len: .3, wid: .27, cup: .12, side: .25, base: '#476b55', tip: '#8fb29a' }));
  }
  function sprig(len) {
    const g = new T.Group();
    const bend = (rnd() - 0.5) * 0.4;
    g.add(tube([V(0, 0, 0), V(bend * .3, len * .5, 0), V(bend, len, 0)], 0.012, stemMat, 10));
    const leaves = [], o = new T.Object3D();
    for (let i = 2; i < 10; i++) {
      const t = i / 10, leaf = leafGeo().clone();
      o.position.set(bend * t * t, len * t, 0);
      o.rotation.set((rnd() - .5) * 1.2, rnd() * 3, (i % 2 ? 1 : -1) * (0.9 + rnd() * .4));
      o.scale.setScalar(1.15 - t * .45);
      o.updateMatrix();
      leaf.applyMatrix4(o.matrix);
      leaves.push(leaf);
    }
    g.add(new T.Mesh(merge(leaves), plainMat));
    return g;
  }

  const PALETTES = [
    { name: 'Заря', text: 'Коралловые пионы, персиковые розы, ромашки', price: '4 200 ₽', bg: '#3c1029', fg: '#f4ebdc',
      f: { peony: ['#e8344e', '#ff9d8a'], rose: ['#f0693f', '#ffc09a'], ranunculus: ['#ff5a3c', '#ffb25c'], tulip: ['#d8265a', '#ff7f9c'], daisy: ['#f7e7cf', '#ffffff'] } },
    { name: 'Молоко', text: 'Белые пионы и розы, тюльпаны цвета сливок', price: '4 800 ₽', bg: '#1f3d31', fg: '#f4ebdc',
      f: { peony: ['#f0d9b8', '#fffaf0'], rose: ['#eee2c2', '#fffdf4'], ranunculus: ['#d9dfa0', '#fbfae6'], tulip: ['#e9e3b5', '#fffef2'], daisy: ['#f4f0e0', '#ffffff'] } },
    { name: 'Слива', text: 'Винные розы, сиреневые ранункулюсы', price: '5 300 ₽', bg: '#f3b6c4', fg: '#170d15',
      f: { peony: ['#6d1248', '#c4478c'], rose: ['#4a0b2c', '#a0214f'], ranunculus: ['#6b3f9e', '#c7a5ea'], tulip: ['#3d1240', '#8c3a80'], daisy: ['#c9b2e6', '#efe6ff'] } },
    { name: 'Полдень', text: 'Жёлтые тюльпаны, ромашки, солнечные розы', price: '3 600 ₽', bg: '#ff6a55', fg: '#170d15',
      f: { peony: ['#f29a1f', '#ffe08a'], rose: ['#eab010', '#ffe970'], ranunculus: ['#ff7a14', '#ffc13d'], tulip: ['#f2b705', '#fff06a'], daisy: ['#fff6d6', '#ffffff'] } },
    { name: 'Нежность', text: 'Пудровые пионы и розы с эвкалиптом', price: '4 500 ₽', bg: '#d9ee6b', fg: '#170d15',
      f: { peony: ['#e8688f', '#ffd3df'], rose: ['#ee8fa0', '#ffe0e2'], ranunculus: ['#f27ba8', '#ffc9dc'], tulip: ['#e85d8a', '#ffb8cd'], daisy: ['#ffe4ec', '#ffffff'] } }
  ];

  const paperTex = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#ead9bd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(110,75,40,${rnd() * .12})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1); }
    g.fillStyle = 'rgba(90,18,48,.55)'; g.font = 'italic 500 44px Cormorant, serif';
    for (let y = 40, r = 0; y < h; y += 84, r++) for (let x = (r % 2) * 100 - 40; x < w; x += 205) g.fillText('Мальва', x, y);
  });
  const paperMat = new T.MeshStandardMaterial({ map: paperTex, side: T.DoubleSide, roughness: 0.95 });
  const innerMat = new T.MeshStandardMaterial({ color: '#8d2444', side: T.DoubleSide, roughness: 0.9 });
  const ribbonMat = new T.MeshStandardMaterial({ color: '#ff6a55', roughness: 0.45 });

  function wrapCone(rTop, rBot, y0, y1, mat, phase) {
    const g = new T.CylinderGeometry(rTop, rBot, y1 - y0, 56, 10, true);
    const p = g.attributes.position, H = y1 - y0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), k = (p.getY(i) + H / 2) / H;
      const a = Math.atan2(x, z);
      const fold = 1 + 0.07 * Math.sin(a * 7 + phase) * k;
      const front = Math.cos(a) * 0.34;               /* спереди ниже, сзади выше */
      p.setXYZ(i, x * fold, p.getY(i) + (y0 + H / 2) + (Math.sin(a * 4 + phase) * 0.14 - front) * k * k, z * fold);
    }
    g.computeVertexNormals();
    return new T.Mesh(g, mat);
  }

  function ribbon() {
    const g = new T.Group();
    const band = new T.Mesh(new T.TorusGeometry(0.36, 0.06, 8, 40), ribbonMat);
    band.rotation.x = Math.PI / 2; g.add(band);
    for (const s of [-1, 1]) {
      g.add(tube([V(0, 0, .42), V(s * .36, .24, .52), V(s * .56, .04, .5), V(s * .3, -.08, .48), V(0, 0, .44)], 0.055, ribbonMat, 30));
      g.add(tube([V(0, 0, .44), V(s * .16, -.35, .55), V(s * .34, -.72, .5)], 0.042, ribbonMat));
    }
    const knot = new T.Mesh(sphere, ribbonMat); knot.scale.setScalar(.1); knot.position.z = .44; g.add(knot);
    return g;
  }

  /* Букет: головки по куполу, стебли сходятся в узле */
  function bouquet(pal, count) {
    seed = 41;
    const root = new T.Group(), stems = [], geos = {};
    const order = ['peony', 'peony', 'rose', 'peony', 'rose', 'rose', 'tulip', 'ranunculus', 'tulip', 'ranunculus', 'daisy', 'ranunculus', 'daisy', 'rose', 'daisy', 'ranunculus', 'tulip'];
    const n = count || (mobile ? 13 : 17);
    const knot = V(0, -0.85, 0), up = V(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const type = order[i % order.length];
      geos[type] = geos[type] || headGeometry(type, ...pal.f[type]);
      const t = (i + 0.35) / n, phi = Math.sqrt(t) * 1.02, th = i * 2.39996;
      const dir = V(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      const pos = dir.clone().multiplyScalar(1.78 + (rnd() - .5) * .22).add(knot);
      const s = new T.Group();
      const h = head(geos[type], type);
      h.position.copy(pos);
      h.quaternion.setFromUnitVectors(up, dir.clone().multiplyScalar(1).add(V(0, .25, .3)).normalize());
      h.rotateY(rnd() * 6.28);
      h.scale.setScalar(type === 'peony' ? .93 : type === 'daisy' ? .8 : .9);
      s.add(h);
      s.add(tube([knot.clone().add(V(dir.x * -.14, -.75, dir.z * -.14)), knot.clone().add(V(dir.x * .08, 0, dir.z * .08)), pos.clone().lerp(knot, .45), pos], 0.022, stemMat, 12));
      s.userData = { dir, main: i < 6 };
      root.add(s); stems.push(s);
    }
    const sprigs = mobile ? 7 : 11;
    for (let i = 0; i < sprigs; i++) {
      const th = i / sprigs * 6.283 + .3;
      const dir = V(Math.cos(th) * .86, .62, Math.sin(th) * .86).normalize();
      const s = new T.Group(), sp = sprig(1.55 + rnd() * .5);
      sp.position.copy(knot);
      sp.quaternion.setFromUnitVectors(up, dir);
      s.add(sp); s.userData = { dir, main: false };
      root.add(s); stems.push(s);
    }
    const paper = new T.Group();
    paper.add(wrapCone(1.24, .3, -1.75, .22, paperMat, 0));
    paper.add(wrapCone(1.33, .33, -1.8, -.02, innerMat, 2.1));
    const rib = ribbon(); rib.position.y = -0.95;
    root.add(paper, rib);
    root.userData = { stems, paper, ribbon: rib, total: n + sprigs };
    return root;
  }

  /* Одиночный пион с анимацией раскрытия */
  function bloomFlower() {
    seed = 99;
    const root = new T.Group(), petals = [];
    const layers = [[11, 1.3, 1.12, 1.45, .2], [10, 1.2, 1.02, 1.2, .18], [9, 1.08, .9, .96, .15], [8, .94, .76, .72, .12], [7, .8, .62, .5, .09], [6, .64, .48, .3, .06], [4, .46, .34, .14, .03]];
    const tints = [['#a8123c', '#ff8f94'], ['#b8163f', '#ff969a'], ['#c51c43', '#ff9e9c'], ['#d42649', '#ffa89e'], ['#de3050', '#ffb39f'], ['#e83f55', '#ffbe9e'], ['#f06050', '#ffd28f']];
    layers.forEach(([n, len, wid, tilt, r], li) => {
      for (let i = 0; i < n; i++) {
        const piv = new T.Group();
        piv.rotation.order = 'YXZ';
        const az = i / n * 6.283 + li * .55 + (rnd() - .5) * .2;
        const m = new T.Mesh(petal({ len: len * (.93 + rnd() * .14), wid, cup: .2 + li * .045, ruffle: .026, base: tints[li][0], tip: tints[li][1] }), petalMat);
        piv.add(m); root.add(piv);
        petals.push({ piv, az, tilt: tilt + (rnd() - .5) * .14, r, li });
      }
    });
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, rr = Math.sqrt(i / 34) * .16;
      const s = new T.Mesh(sphere, coreMat);
      s.scale.set(.026, .05, .026); s.position.set(Math.cos(a) * rr, .2 + rnd() * .1, Math.sin(a) * rr); root.add(s);
    }
    root.add(tube([V(0, -2.3, .1), V(.12, -1.2, 0), V(0, -.05, 0)], .06, stemMat, 24));
    for (const s of [-1, 1]) {
      const leaf = new T.Mesh(petal({ len: 1.15, wid: .6, cup: -.2, side: .3, point: 1, base: '#23452f', tip: '#5f9160' }), plainMat);
      leaf.position.set(.08, -1.3 + s * .12, 0); leaf.rotation.set(.35, 0, s * 1.15); root.add(leaf);
    }
    function open(p) {
      for (const q of petals) {
        const local = Math.min(1, Math.max(0, p * 1.35 - q.li * .05));
        const e = local * local * (3 - 2 * local);
        const closed = .06 + (6 - q.li) * .035;
        q.piv.position.set(Math.sin(q.az) * q.r * (.4 + .6 * e), 0, Math.cos(q.az) * q.r * (.4 + .6 * e));
        q.piv.rotation.set(closed + (q.tilt - closed) * e, q.az + (1 - e) * .5, 0);
        q.piv.scale.setScalar(.72 + .28 * e);
      }
    }
    open(0);
    return { root, open };
  }

  /* Шляпная коробка с упаковкой, нарисованной на canvas */
  function hatbox() {
    seed = 123;
    const root = new T.Group();
    function label(g, w, h, color) {
      const light = color === '#e8b7a8';
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .06})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      const gold = light ? '#5a1230' : '#e9c98a';
      g.strokeStyle = gold; g.lineWidth = 3;
      for (const y of [26, h - 26]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = gold; g.textAlign = 'center';
      for (let i = 0; i < 2; i++) {
        const x = w * (i * .5 + .25);
        g.font = 'italic 500 150px Cormorant, serif'; g.fillText('Мальва', x, h / 2 + 34);
        g.font = '400 26px Manrope, sans-serif'; g.fillText('цветочная мастерская', x, h / 2 + 92);
        g.save(); g.translate(x + w * .25, h / 2);
        for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, -44, 17, 40, 0, 0, 7); g.stroke(); }
        g.restore();
      }
    }
    const tex = canvasTex(2048, 512, (g, w, h) => label(g, w, h, '#5a1230'));
    tex.offset.x = .25; tex.wrapS = T.RepeatWrapping;
    const side = new T.MeshStandardMaterial({ map: tex, roughness: .6 });
    const plain = new T.MeshStandardMaterial({ color: '#5a1230', roughness: .6 });
    const gold = new T.MeshStandardMaterial({ color: '#d9b36c', roughness: .35, metalness: .45 });
    const body = new T.Mesh(new T.CylinderGeometry(1.25, 1.2, 1.35, 64, 1, true), side);
    body.position.y = -.68; root.add(body);
    const bottom = new T.Mesh(new T.CircleGeometry(1.2, 64), plain);
    bottom.rotation.x = Math.PI / 2; bottom.position.y = -1.355; root.add(bottom);
    const rim = new T.Mesh(new T.TorusGeometry(1.25, .035, 8, 80), gold);
    rim.rotation.x = Math.PI / 2; root.add(rim);

    const flowers = new T.Group(), pal = PALETTES[0].f, geos = {};
    const types = ['peony', 'rose', 'ranunculus', 'rose', 'peony', 'ranunculus', 'rose', 'daisy', 'ranunculus', 'rose', 'daisy', 'peony', 'ranunculus', 'rose', 'daisy', 'ranunculus', 'rose', 'ranunculus', 'daisy'];
    types.forEach((type, i) => {
      geos[type] = geos[type] || headGeometry(type, ...pal[type]);
      const r = Math.sqrt((i + .2) / types.length) * 1.02, a = i * 2.39996;
      const h = head(geos[type], type);
      h.position.set(Math.cos(a) * r, .34 - r * r * .22, Math.sin(a) * r);
      h.rotation.set(Math.sin(a) * r * .45, rnd() * 6, -Math.cos(a) * r * .45);
      h.scale.setScalar(.8);
      flowers.add(h);
    });
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.283, m = new T.Mesh(leafGeo(), plainMat);
      m.position.set(Math.cos(a) * .95, .04, Math.sin(a) * .95);
      m.rotation.order = 'YXZ'; m.rotation.set(1.25, Math.PI / 2 - a, 0); m.scale.setScalar(1.5);
      flowers.add(m);
    }
    root.add(flowers);

    const lid = new T.Group();
    const lidSide = new T.Mesh(new T.CylinderGeometry(1.31, 1.31, .34, 64, 1, true), plain);
    const lidTop = new T.Mesh(new T.CircleGeometry(1.31, 64), plain);
    lidTop.rotation.x = -Math.PI / 2; lidTop.position.y = .17;
    const lidRim = new T.Mesh(new T.TorusGeometry(1.31, .025, 8, 80), gold);
    lidRim.rotation.x = Math.PI / 2; lidRim.position.y = -.17;
    const bow = ribbon(); bow.scale.setScalar(.95); bow.rotation.x = -Math.PI / 2; bow.position.set(0, -.22, 0);
    bow.children[0].visible = false;
    lid.add(lidSide, lidTop, lidRim, bow);
    root.add(lid);

    function recolor(color) {
      const g = tex.image.getContext('2d');
      seed = 123;
      label(g, tex.image.width, tex.image.height, color);
      tex.needsUpdate = true;
      plain.color.set(color);
    }
    return { root, lid, flowers, recolor };
  }

  function lights(scene) {
    scene.add(new T.HemisphereLight('#fff4ea', '#4a2038', 1.7));
    const key = new T.DirectionalLight('#fff0dc', 2.1); key.position.set(3, 5, 4);
    const rim = new T.DirectionalLight('#ff7fa0', 1.4); rim.position.set(-4, 1, -3);
    const fill = new T.DirectionalLight('#cfe0ff', 0.5); fill.position.set(-3, -1, 4);
    scene.add(key, rim, fill);
    return scene;
  }

  window.Flora = { keep: () => leafGeoCache, PALETTES, SPECIES, bouquet, bloomFlower, hatbox, head, headGeometry, petal, petalMat, lights, mobile };
})();
