(async function () {
  'use strict';
  const T = THREE, F = window.Flora;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = F.mobile;
  gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);

  const loader = $('.loader'), num = $('.loader-num');
  const step = async n => { num.textContent = n; await new Promise(r => setTimeout(r, 30)); };
  await Promise.all(['italic 500 40px Cormorant', '300 40px Unbounded', '600 40px Unbounded', '400 16px Manrope'].map(f => document.fonts.load(f, 'Мальва')));
  await step(20);

  let renderer = null;
  try {
    renderer = new T.WebGLRenderer({ canvas: $('#stage'), antialias: true, alpha: true });
    renderer.toneMapping = T.NeutralToneMapping;
  } catch (e) { document.body.classList.add('no-webgl'); }

  const camera = new T.PerspectiveCamera(30, 1, 0.1, 100);
  const DIST = 12, visibleH = 2 * DIST * Math.tan(15 * Math.PI / 180);
  camera.position.set(0, 0, DIST);

  /* ---------- карточки: картинки букетов и цветов снимаются с тех же 3D-моделей ---------- */
  function snapshot(object, w, h, dist) {
    const scene = F.lights(new T.Scene());
    scene.add(object);
    const cam = new T.PerspectiveCamera(30, w / h, .1, 100);
    cam.position.set(0, 0, dist);
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL('image/png');
    object.traverse(o => { if (o.geometry && o.geometry !== F.keep()) o.geometry.dispose(); });
    return url;
  }

  const rail = $('.rail'), select = $('select[name=bouquet]');
  for (let i = 0; i < F.PALETTES.length; i++) {
    const p = F.PALETTES[i];
    let src = '';
    if (renderer) {
      const b = F.bouquet(p);
      b.rotation.set(.3, i * 1.3, 0);
      b.position.y = -.02;
      src = snapshot(b, mobile ? 480 : 640, mobile ? 540 : 720, 8.6);
    }
    rail.insertAdjacentHTML('beforeend', `<article class="card" style="--bg:${p.bg};--fg:${p.fg}">
      <img src="${src}" alt="Букет «${p.name}»"><h3>${p.name}</h3><p>${p.text}</p>
      <div><strong>${p.price}</strong><button type="button" data-b="${p.name}">Выбрать</button></div></article>`);
    select.add(new Option(`${p.name}, ${p.price}`, p.name));
    await step(30 + i * 9);
  }
  select.add(new Option('Соберите на ваш вкус', 'Свой'));

  const SEASON = [
    ['peony', 0, 'Пион', 'Пышный, с тонким ароматом. Раскрывается за два дня.', 'от 450 ₽'],
    ['rose', 2, 'Роза', 'Плотные сорта, которые держат форму около недели.', 'от 220 ₽'],
    ['ranunculus', 3, 'Ранункулюс', 'Десятки тонких лепестков в маленькой головке.', 'от 260 ₽'],
    ['tulip', 4, 'Тюльпан', 'Тянется к свету и меняет изгиб прямо в вазе.', 'от 150 ₽'],
    ['daisy', 0, 'Ромашка', 'Лёгкость и воздух для любого букета.', 'от 120 ₽']
  ];
  for (const [type, pi, name, text, price] of SEASON) {
    let src = '';
    if (renderer) {
      const h = F.head(F.headGeometry(type, ...F.PALETTES[pi].f[type]), type);
      h.rotation.x = 1.05;
      src = snapshot(h, 260, 260, type === 'tulip' ? 2.7 : 2.4);
    }
    $('.list').insertAdjacentHTML('beforeend', `<li><img src="${src}" alt=""><b>${name}</b><p>${text}</p><span>${price}</span></li>`);
  }
  await step(80);

  /* ---------- три сцены общего холста, каждая привязана к своему слоту в вёрстке ---------- */
  const state = { open: 0, build: 0, intro: reduce ? 1 : 0, mx: 0, my: 0 };
  const zones = [];
  if (renderer) {
    const hero = F.bouquet(F.PALETTES[0]);
    const flower = F.bloomFlower();
    const build = F.bouquet(F.PALETTES[4]);

    const petals = [], pGeo = F.petal({ len: .24, wid: .2, cup: .4, base: '#e8344e', tip: '#ffb0a0' });
    const falling = new T.InstancedMesh(pGeo, F.petalMat, mobile ? 14 : 34);
    for (let i = 0; i < falling.count; i++) petals.push({ x: (Math.random() - .5) * 11, y: Math.random() * 9, z: (Math.random() - .5) * 4, s: .5 + Math.random() * .8, v: .25 + Math.random() * .35, r: Math.random() * 6 });
    const dummy = new T.Object3D();

    const make = (name, obj, size, update) => {
      const scene = F.lights(new T.Scene()), holder = new T.Group();
      holder.add(obj); scene.add(holder);
      zones.push({ el: $(`[data-slot=${name}]`), scene, holder, size, update });
      return scene;
    };

    const heroScene = make('hero', hero, 4.1, t => {
      const i = state.intro;
      hero.rotation.set(.34 + state.my * .12, t * .22 + state.mx * .35 + (1 - i) * 3, 0);
      hero.scale.setScalar(.55 + .45 * i);
      petals.forEach((p, k) => {
        const y = ((p.y - t * p.v) % 9 + 9) % 9 - 4.5;
        dummy.position.set(p.x + Math.sin(t * .6 + p.r) * .4, y, p.z);
        dummy.rotation.set(t * p.v * 2 + p.r, p.r + t * .4, p.r);
        dummy.scale.setScalar(p.s * i);
        dummy.updateMatrix();
        falling.setMatrixAt(k, dummy.matrix);
      });
      falling.instanceMatrix.needsUpdate = true;
    });
    heroScene.add(falling);
    falling.frustumCulled = false;

    make('bloom', flower.root, 3.7, t => {
      flower.open(state.open);
      flower.root.rotation.set(.35 + state.open * .6, t * .12 + state.open * 1.6, 0);
      flower.root.position.y = .35 - state.open * .25;
    });

    const clamp01 = v => Math.min(1, Math.max(0, v));
    const ease = v => 1 - Math.pow(1 - clamp01(v), 3);
    make('build', build, 4.1, t => {
      const p = state.build, u = build.userData;
      let shown = 0;
      /* сначала главные цветы, затем остальное */
      const order = u.order || (u.order = [...u.stems.filter(s => s.userData.main), ...u.stems.filter(s => !s.userData.main)]);
      const mains = u.stems.filter(s => s.userData.main).length;
      order.forEach((s, i) => {
        const start = i < mains ? i / mains * .2 : .24 + (i - mains) / (order.length - mains) * .28;
        const k = ease((p - start) / .1);
        s.visible = k > 0;
        s.position.copy(s.userData.dir).multiplyScalar((1 - k) * 3.4);
        s.rotation.y = (1 - k) * 1.8;
        if (k > .5) shown++;
      });
      const w = ease((p - .56) / .16), r = ease((p - .77) / .14);
      u.paper.visible = w > 0;
      u.paper.position.y = (1 - w) * -3.2;
      u.paper.rotation.y = (1 - w) * 3.2;
      u.paper.scale.set(1 + (1 - w) * .7, 1, 1 + (1 - w) * .7);
      u.ribbon.visible = r > 0;
      u.ribbon.scale.setScalar(.001 + r * (1 + Math.sin(r * Math.PI) * .25));
      build.rotation.set(.32, p * 5 + t * .08, 0);
      $('#stemCount').textContent = shown;
    });
  }

  /* ---------- размеры и рендер ---------- */
  let W = 0, H = 0;
  function resize() {
    W = document.documentElement.clientWidth;
    H = $('#stage').clientHeight || innerHeight;
    if (!renderer) return;
    const budget = mobile ? 1.1e6 : 3.2e6; /* ограничение числа пикселей на 4K */
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.6 : 2, Math.sqrt(budget / (W * H))));
    renderer.setSize(W, H, false);
  }

  function drawStage(t) {
    if (!renderer) return;
    renderer.setScissorTest(false);
    renderer.clear();
    for (const z of zones) {
      const r = z.el.getBoundingClientRect();
      if (r.bottom < -r.height * .15 || r.top > H + r.height * .15) continue;
      const px = Math.min(r.width, r.height, 940);
      z.holder.scale.setScalar(px / (H / visibleH) / z.size);
      camera.aspect = W / H;
      camera.setViewOffset(W, H, W / 2 - (r.left + r.width / 2), H / 2 - (r.top + r.height / 2), W, H);
      z.update(t);
      renderer.clearDepth();
      renderer.render(z.scene, camera);
    }
  }

  /* ---------- коробка ---------- */
  let boxDraw = () => {};
  const boxCanvas = $('#boxCanvas');
  if (renderer) {
    const r = new T.WebGLRenderer({ canvas: boxCanvas, antialias: true, alpha: true });
    r.toneMapping = T.NeutralToneMapping;
    const scene = F.lights(new T.Scene()), cam = new T.PerspectiveCamera(30, 1, .1, 100);
    const box = F.hatbox();
    scene.add(box.root);
    const ui = { lid: 0, spin: 0, drag: 0, vel: 0, down: null };
    let bw = 0, bh = 0;
    boxDraw = t => {
      const rect = boxCanvas.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > H) return;
      if (rect.width !== bw || rect.height !== bh) {
        bw = rect.width; bh = rect.height;
        r.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.6 : 2));
        r.setSize(bw, bh, false);
        cam.aspect = bw / bh;
        const d = 11.6 * Math.max(1, .95 / cam.aspect);
        cam.position.set(0, d * .44, d * .9); cam.lookAt(0, .05, 0);
        cam.updateProjectionMatrix();
      }
      if (ui.down === null) { ui.drag += ui.vel; ui.vel *= .93; }
      box.root.rotation.y = ui.drag + t * .18;
      const l = ui.lid;
      box.lid.position.set((1 - l) * -.75, .16 + (1 - l) * 1.35 + Math.sin(l * Math.PI) * .5, (1 - l) * -.9);
      box.lid.rotation.set((1 - l) * .55, 0, (1 - l) * .28);
      box.flowers.scale.setScalar(1 - l * .5);
      box.flowers.position.y = -l * .55;
      box.flowers.visible = l < .97;
      r.render(scene, cam);
    };
    boxCanvas.addEventListener('pointerdown', e => { ui.down = e.clientX; ui.vel = 0; boxCanvas.setPointerCapture(e.pointerId); });
    boxCanvas.addEventListener('pointermove', e => { if (ui.down === null) return; ui.vel = (e.clientX - ui.down) * .008; ui.drag += ui.vel; ui.down = e.clientX; });
    ['pointerup', 'pointercancel'].forEach(n => boxCanvas.addEventListener(n, () => { ui.down = null; }));
    $$('.swatches button').forEach(b => b.addEventListener('click', () => {
      $$('.swatches button').forEach(x => x.setAttribute('aria-pressed', x === b));
      box.recolor(b.dataset.c);
      gsap.fromTo(ui, { drag: ui.drag }, { drag: ui.drag + Math.PI * 2, duration: 1.1, ease: 'power3.inOut' });
    }));
    let closed = false;
    $('#lidBtn').addEventListener('click', e => {
      closed = !closed;
      e.target.textContent = closed ? 'Открыть крышку' : 'Закрыть крышку';
      gsap.to(ui, { lid: closed ? 1 : 0, duration: 1.2, ease: 'power3.inOut' });
    });
  }

  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', e => { gsap.to(state, { mx: e.clientX / W - .5, my: e.clientY / H - .5, duration: .8, overwrite: 'auto' }); }, { passive: true });

  /* ---------- плавный скролл на десктопе ---------- */
  let lenis = null;
  if (!mobile && !reduce) {
    lenis = new Lenis({ lerp: .11 });
    lenis.on('scroll', ScrollTrigger.update);
  }
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(t => {
    if (lenis) lenis.raf(t * 1000);
    if (window.__freeze) return;
    drawStage(reduce ? 0 : t);
    boxDraw(reduce ? 0 : t);
  });
  window.__draw = () => { drawStage(2); boxDraw(2); };

  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const to = $(a.getAttribute('href'));
    if (!to || !lenis) return;
    e.preventDefault();
    lenis.scrollTo(to, { duration: 1.6 });
  }));

  /* ---------- скролл-анимации ---------- */
  const stages = $$('.stage-txt');
  gsap.set(stages[0], { autoAlpha: 1 });
  const bt = gsap.timeline({ scrollTrigger: { trigger: '.bloom', start: 'top top', end: 'bottom bottom', scrub: .4 } });
  bt.to(state, { open: 1, ease: 'none', duration: 9 }, .3)
    .to('.meter i', { scaleX: 1, ease: 'none', duration: 9.3 }, 0);
  [3.1, 6.3].forEach((at, i) => {
    bt.to(stages[i], { autoAlpha: 0, y: -40, duration: .5 }, at)
      .fromTo(stages[i + 1], { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: .5, immediateRender: false }, at + .5);
  });

  const lis = $$('.steps li');
  const setStep = p => {
    const n = p < .24 ? 0 : p < .56 ? 1 : p < .77 ? 2 : 3;
    lis.forEach((li, i) => { li.classList.toggle('on', i <= n); li.classList.toggle('cur', i === n); });
  };
  setStep(0);
  gsap.to(state, { build: 1, ease: 'none', scrollTrigger: { trigger: '.build', start: 'top 30%', end: 'bottom bottom', scrub: .4, onUpdate: s => setStep(s.progress) } });

  if (!reduce) {
    $$('h2').forEach(h => {
      if (h.closest('.stage-txt')) return;
      const s = new SplitText(h, { type: 'words', mask: 'words' });
      gsap.from(s.words, { yPercent: 110, duration: .9, stagger: .07, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 88%' } });
    });
    $$('.band-track').forEach((track, i) => {
      track.innerHTML = track.innerHTML.repeat(6);
      gsap.fromTo(track, { xPercent: i ? -40 : 0 }, { xPercent: i ? 0 : -40, ease: 'none', scrollTrigger: { trigger: track.parentElement, start: 'top bottom', end: 'bottom top', scrub: .5 } });
    });
    $$('.panel').forEach(p => {
      gsap.fromTo(p, { clipPath: 'inset(0% 6% 0% 6% round 80px 80px 0px 0px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0px 0px)', ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'top 15%', scrub: true } });
    });
    gsap.from('.list li', { x: -60, autoAlpha: 0, stagger: .1, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '.list', start: 'top 80%' } });
    gsap.from('.giant', { yPercent: 60, scale: .8, ease: 'none', scrollTrigger: { trigger: '.giant', start: 'top bottom', endTrigger: 'footer', end: 'bottom bottom', scrub: .4 } });
  }

  const rt = { trigger: '.route', start: 'top 80%', end: 'bottom 55%', scrub: .5 };
  gsap.from('.route-line', { drawSVG: 0, ease: 'none', scrollTrigger: rt });
  gsap.from('.route li', { y: 40, autoAlpha: 0, stagger: .15, duration: .7, scrollTrigger: { trigger: '.route ol', start: 'top 92%' } });

  gsap.matchMedia().add('(min-width: 821px) and (max-width: 2199px)', () => {
    const dist = () => Math.max(0, rail.scrollWidth - rail.parentElement.clientWidth);
    gsap.to(rail, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.collection', start: 'top top', end: 'bottom bottom', scrub: .4, invalidateOnRefresh: true } });
  });

  let last = 0;
  ScrollTrigger.create({ onUpdate: () => {
    const y = scrollY;
    $('.top').classList.toggle('hide', y > last && y > 300);
    last = y;
  } });

  /* ---------- форма (демо) ---------- */
  rail.addEventListener('click', e => {
    const b = e.target.closest('button[data-b]');
    if (!b) return;
    select.value = b.dataset.b;
    lenis ? lenis.scrollTo('#order') : $('#order').scrollIntoView({ behavior: 'smooth' });
  });
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const bad = $$('input[required]', e.target).filter(i => {
      const ok = i.name === 'phone' ? i.value.replace(/\D/g, '').length >= 10 : i.value.trim().length > 1;
      i.setAttribute('aria-invalid', !ok);
      return !ok;
    });
    $('.form-msg').textContent = bad.length ? 'Заполните имя и телефон (не меньше 10 цифр).' : 'Всё заполнено верно. Это демо, поэтому заявка никуда не отправлена.';
    if (bad.length) bad[0].focus();
  });

  /* ---------- вступление ---------- */
  await step(100);
  ScrollTrigger.refresh();
  if (reduce) loader.remove();
  else {
    gsap.timeline()
      .fromTo(loader, { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 100% 0%)', duration: .9, ease: 'power4.inOut', onComplete: () => loader.remove() })
      .to(state, { intro: 1, duration: 1.8, ease: 'power3.out' }, .2)
      .from('.hero-text > *', { y: 50, autoAlpha: 0, stagger: .1, duration: .9, ease: 'power3.out' }, .35);
  }
  window.__ready = true;
})();
