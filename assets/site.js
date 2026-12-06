/* Dexter Photos: builds the whole site from the Instagram (Behold) feed. */
(function () {
  'use strict';

  const C = window.SITE_CONFIG || {};
  const HANDLE = C.instagramHandle || 'dexheaney';
  const IG = 'https://www.instagram.com/' + HANDLE + '/';
  const DM = 'https://ig.me/m/' + HANDLE;
  const app = document.getElementById('app');
  const nav = document.getElementById('nav');
  if (C.grade !== false) document.body.classList.add('graded');

  /* ---------------- helpers ---------------- */
  const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  // Instagram post code from its link, e.g. DgOIPTjkaPM. Used as the shoot's id.
  const codeOf = p => ((p && p.permalink || '').match(/\/(?:p|reels?|tv)\/([^/?#]+)/) || [])[1] || '';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmt = d => d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
  const fmtLong = d => d.getDate() + ' ' + MONTH[d.getMonth()] + ' ' + d.getFullYear();
  const clean = s => String(s || '').replace(EMOJI, '').replace(/\s+/g, ' ').trim();
  const CATS = { cars: 'Cars', landscapes: 'Landscapes', places: 'Places' };
  const catName = c => CATS[c] || 'Landscapes';
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const article = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

  /* ---------------- reading captions ---------------- */
  const CAM_LINE = /(?:📸|📷|📱|🎥|\bcamera\b)[ \t]*[:\-–][ \t]*([^\n#|]+)/iu;
  const SHOT_ON = /\bshot on (?:my |an? |the )?([^\n#|.,!]+)/i;
  const KNOWN = [
    [/canon\s*power\s*shot\s*a80|canonpowershota80/i, () => 'Canon PowerShot A80'],
    [/\biphone\s?(\d{1,2})\s?(pro max|pro|plus|mini)?/i, m => 'iPhone ' + m[1] + (m[2] ? ' ' + m[2].replace(/\b\w/g, c => c.toUpperCase()) : '')]
  ];
  const FIX = { iphone: 'iPhone', powershot: 'PowerShot', eos: 'EOS', gopro: 'GoPro', dslr: 'DSLR', ipad: 'iPad', dji: 'DJI' };

  function normCamera(raw) {
    const s = clean(raw).replace(/[.,;:\-]+$/, '');
    if (!s || s.length > 40) return null;
    return s.split(' ').map(w => {
      const f = FIX[w.toLowerCase()];
      if (f) return f;
      if (/\d/.test(w)) return w.toUpperCase();
      return w[0].toUpperCase() + w.slice(1).toLowerCase();
    }).join(' ').replace(/^Iphone/, 'iPhone');
  }
  function camera(caption, tags) {
    const m = caption.match(CAM_LINE) || caption.match(SHOT_ON);
    const fromLine = m && normCamera(m[1]);
    const text = (fromLine || '') + ' ' + caption + ' ' + tags;
    for (const [re, name] of KNOWN) { const k = text.match(re); if (k) return name(k); }
    return fromLine || null;
  }
  const CAR_TAG = /car|porsche|ford|escort|cobra|bmw|audi|merc|amg|ferrari|lambo|mclaren|aston|jaguar|mustang|corvette|nissan|toyota|honda|subaru|mazda|volkswagen|vw|golf|gti|rover|tesla|v8|v12|jdm|911|gt3|motor|supercar|hypercar|rally/i;
  const CAR_WORD = /\b(cars?|porsches?|ford|escort|cobra|bmw|audi|mercedes|ferrari|lamborghini|mclaren|jaguar|mustang|supercars?|motors?)\b/i;
  const isCar = (caption, tags) => (tags || []).some(t => CAR_TAG.test(t)) || CAR_WORD.test(caption);

  function descLines(t) {
    return String(t || '').split('\n')
      .filter(l => !/(?:📸|📷|📱|🎥|\bcamera\b)[ \t]*[:\-–]/iu.test(l))
      .map(l => clean(l.replace(/#[\w]+/g, '').replace(/^[\s•\-–—|*]+/, '')))
      .filter(l => l && !/^[-–—|•.]+$/.test(l));
  }
  function autoTitle(l) {
    if (!l) return '';
    let t = l.replace(/[.!?:,;]+$/, '');
    if (t.length > 46) t = t.slice(0, 46).replace(/\s+\S*$/, '') + '…';
    return t[0].toUpperCase() + t.slice(1);
  }

  /* ---------------- data ---------------- */
  let D = null;

  function frameOf(item, shoot) {
    const z = item.sizes || {};
    const u = k => (z[k] && z[k].mediaUrl) || item.thumbnailUrl || item.mediaUrl;
    const big = z.full || z.large || z.medium || {};
    if (!u('medium')) return null;
    const srcset = ['small', 'medium', 'large', 'full']
      .filter(k => z[k] && z[k].mediaUrl && z[k].width)
      .map(k => z[k].mediaUrl + ' ' + z[k].width + 'w');
    const unique = new Set(srcset.map(x => x.split(' ')[0])).size > 1;
    return { s: u('small'), m: u('medium'), l: u('large'), f: u('full'), w: big.width || 4, h: big.height || 3, set: unique ? srcset.join(', ') : '', shoot };
  }

  // A retouched version of one photo, set in config.js (shoots[id].edits).
  function editedFrame(e, shoot) {
    const sm = e.small || e.src;
    return { s: sm, m: sm, l: e.src, f: e.src, w: e.w, h: e.h, set: e.small ? `${e.small} ${e.smallW}w, ${e.src} ${e.w}w` : '', shoot };
  }

  function build(json) {
    const posts = (Array.isArray(json) ? json : (json.posts || [])).filter(p => p && p.id);
    const O = C.shoots || {};
    const chrono = posts.slice().sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const num = {}; chrono.forEach((p, i) => { num[p.id] = i + 1; });

    const shoots = posts.map(p => {
      const code = codeOf(p);
      // Per-post details: archive.json's meta first, config.js overrides on top.
      const o = Object.assign({}, p.meta || {}, O[code] || O[p.id] || {});
      const cap = p.caption || '';
      const isVideo = p.mediaType === 'VIDEO';
      const s = { id: code || p.id, mid: p.id, n: num[p.id], permalink: p.permalink || IG, date: new Date(p.timestamp), isVideo };
      s.camera = o.camera || camera(cap, (p.hashtags || []).join(' '));
      s.category = o.category || (isCar(cap, p.hashtags) ? 'cars' : 'landscapes');
      s.location = o.location || '';
      const lines = descLines(p.prunedCaption || cap);
      s.desc = o.description ? [o.description] : lines;
      s.title = o.title || autoTitle(lines[0]) || 'Shoot ' + pad(s.n);
      const items = p.mediaType === 'CAROUSEL_ALBUM' ? (p.children || []) : [p];
      const ed = o.edits || {};
      s.frames = isVideo ? [] : items.filter(c => c.mediaType !== 'VIDEO').map((c, i) => ed[i + 1] ? editedFrame(ed[i + 1], s) : frameOf(c, s)).filter(Boolean);
      s.cover = isVideo ? frameOf(p, s) : (s.frames[(o.cover || 1) - 1] || s.frames[0]);
      return s;
    }).filter(s => s.cover).sort((a, b) => b.date - a.date);

    const frames = [].concat(...shoots.map(s => s.frames));
    const camMap = new Map();
    frames.forEach(f => {
      const c = f.shoot.camera; if (!c) return;
      if (!camMap.has(c)) camMap.set(c, []);
      camMap.get(c).push(f);
    });
    const cams = [...camMap].sort((a, b) => b[1].length - a[1].length);
    return { shoots, frames, cams };
  }

  async function getJSON(url, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  // Live feed (newest posts, kept in sync by Behold) + saved archive of every
  // older post. A post in both counts once and the live copy wins.
  function merge(live, arch) {
    const out = (live || []).slice();
    (arch || []).forEach(a => {
      const c = codeOf(a), t = +new Date(a.timestamp);
      const dup = out.some(p => {
        const pc = codeOf(p);
        return c && pc ? pc === c : Math.abs(+new Date(p.timestamp) - t) < 120000;
      });
      if (!dup) out.push(a);
    });
    return out;
  }
  const postsOf = j => (j ? (Array.isArray(j) ? j : j.posts || []) : []);
  async function load() {
    const [live, arch] = await Promise.all([
      C.instagramFeedUrl ? getJSON(C.instagramFeedUrl, 8000).catch(e => { console.warn('Live Instagram feed unavailable.', e); return null; }) : null,
      C.archive ? getJSON(C.archive, 8000).catch(() => null) : null
    ]);
    const d = build(merge(postsOf(live), postsOf(arch)));
    if (d.shoots.length) return d;
    return build(await getJSON('data/snapshot.json', 8000));
  }

  /* ---------------- building blocks ---------------- */
  const LB = {};
  const reg = (key, list) => { LB[key] = list; return key; };

  // size = how wide the photo shows on screen, so the browser fetches a right-sized file
  const SIZES = { hero: '100vw', card: '(max-width:560px) 100vw, (max-width:900px) 50vw, 33vw', half: '(max-width:760px) 100vw, 50vw', grid: '(max-width:900px) 50vw, 33vw', thumb: '160px', frame: '(max-width:860px) 100vw, 70vw' };
  const FALLBACK = { hero: 'f', card: 'm', half: 'l', grid: 'l', thumb: 's', frame: 'f' };
  const img = (f, use, eager, alt) =>
    `<img src="${esc(f[FALLBACK[use]] || f.l || f.m)}"${f.set ? ` srcset="${esc(f.set)}" sizes="${SIZES[use]}"` : ''} width="${f.w}" height="${f.h}" alt="${esc(alt == null ? f.shoot.title : alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;

  const landscape = f => f.w >= f.h * 1.15;

  function pick(list, used, test) {
    const f = list.find(x => !used.has(x) && (!test || test(x))) || list.find(x => !used.has(x)) || list[0];
    if (f) used.add(f);
    return f;
  }

  const head = (n, title, href, linkText) =>
    `<div class="head rv"><span class="num">${n}</span><h2>${title}</h2>${href ? `<a href="${href}">${linkText} →</a>` : ''}</div>`;

  const chips = s =>
    `<div class="chips">${s.camera ? `<span class="chip"><i></i>${esc(s.camera)}</span>` : ''}${s.location ? `<span class="chip loc"><i></i>${esc(s.location)}</span>` : ''}</div>`;

  function card(s) {
    const badge = s.isVideo ? '<span class="badge play">▶ Film</span>' : (s.frames.length > 1 ? `<span class="badge r">${s.frames.length} frames</span>` : '');
    return `<a class="card rv" href="#/shoot/${s.id}">
      <div class="ph g">${img(s.cover, 'card')}${badge}</div>
      <div class="meta"><span>${s.isVideo ? 'Film' : catName(s.category)}</span><span>${fmt(s.date)}</span></div>
      <h3>${esc(s.title)}</h3>${chips(s)}</a>`;
  }

  function gearHTML() {
    if (!D.cams.length) return '<p style="color:var(--mute)">Camera details appear here when posts mention the camera used.</p>';
    return `<div class="gear">${D.cams.map(([name, fr], ci) => {
      const info = (C.cameraInfo || {})[name] || {};
      const k = reg('cam' + ci, fr);
      const shootsN = new Set(fr.map(f => f.shoot)).size;
      return `<div class="cam rv"><span class="k">${esc([info.type || 'Camera', info.year].filter(Boolean).join(' · '))}</span>
        <h3>${esc(name)}</h3>
        <div class="count"><b>${fr.length}</b><span>${fr.length === 1 ? 'Frame' : 'Frames'} · ${plural(shootsN, 'shoot')}</span></div>
        <div class="thumbs">${fr.slice(0, 4).map((f, i) => `<button class="g" data-lb="${k}" data-i="${i}" aria-label="Open ${esc(f.shoot.title)}">${img(f, 'thumb')}</button>`).join('')}</div></div>`;
    }).join('')}</div>`;
  }

  function aboutHTML(used, n) {
    const names = D.cams.map(c => c[0]);
    const gear = names.length ? 'Right now I shoot on ' + names.map(article).join(names.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1') + '.' : '';
    const paras = (C.about || []).map(p => `<p>${esc(p.replace('{gear}', gear)).trim()}</p>`).join('');
    const photo = C.aboutImage
      ? `<img src="${esc(C.aboutImage)}" alt="Photo by Dexter" loading="lazy">`
      : img(pick(D.frames, used, f => f.shoot.category === 'landscapes'), 'half');
    return `<div class="about">
      <div class="g rv">${photo}</div>
      <div class="rv">${n ? `<span class="eyebrow">${n}</span>` : ''}
        <h3>Hi, I'm Dexter</h3>${paras}
        <div class="facts">
          <div><b>${D.shoots.length}</b><span>Shoots</span></div>
          <div><b>${D.frames.length}</b><span>Frames</span></div>
          <div><b>${esc(C.region || 'UK')}</b><span>Based</span></div>
        </div>
        <div class="actions"><a class="btn" href="${DM}" target="_blank" rel="noopener">Message me on Instagram</a><a class="btn line" href="${IG}" target="_blank" rel="noopener">Follow @${esc(HANDLE)}</a></div>
      </div></div>`;
  }

  function band(used) {
    // always a car photo here; reuse one if every car shot is already on the page
    const carsWide = D.frames.filter(x => x.shoot.category === 'cars' && landscape(x));
    const cars = D.frames.filter(x => x.shoot.category === 'cars');
    const f = carsWide.find(x => !used.has(x)) || carsWide[carsWide.length - 1] || cars[0] || D.frames[0];
    return `<section class="band">
      ${f ? `<div class="g">${img(f, 'hero', false, '')}</div>` : ''}<div class="scrim"></div>
      <div class="band-in on-photo rv"><span class="eyebrow">Book a shoot</span>
        <h2>Want your car<br>photographed?</h2>
        <p>Show car, weekend toy or daily driver: send me a message on Instagram and let's sort a shoot.</p>
        <div class="actions"><a class="btn" href="${DM}" target="_blank" rel="noopener">Message me on Instagram</a><a class="btn ghost" href="#/shoots">See my shoots</a></div>
      </div></section>`;
  }

  function pageHead(eyebrow, title, text) {
    return `<header class="pagehead wrap"><span class="eyebrow rv">${eyebrow}</span><h1 class="rv">${title}</h1>${text ? `<p class="rv">${text}</p>` : ''}</header>`;
  }

  /* ---------------- views ---------------- */
  let heroTimer = null;

  function viewHome() {
    const used = new Set();
    const slides = [];
    for (const s of D.shoots) { const f = s.frames.find(landscape); if (f) slides.push(f); }
    const firstCar = slides.findIndex(f => f.shoot.category === 'cars');
    if (firstCar > 0) slides.unshift(slides.splice(firstCar, 1)[0]);
    if (!slides.length) D.shoots.forEach(s => slides.push(s.cover));
    const hs = slides.slice(0, C.heroSlides || 5);
    hs.forEach(f => used.add(f));
    reg('hero', hs);

    const tile = cat => {
      const list = D.frames.filter(f => f.shoot.category === cat);
      if (!list.length) return '';
      const want = (C.tiles || {})[cat];
      const f = (want && list.find(x => x.f === want || x.l === want)) || pick(list, used, landscape);
      used.add(f);
      const sh = new Set(list.map(x => x.shoot)).size;
      return `<a class="tile rv" href="#/${cat}"><div class="g">${img(f, 'half', false, '')}</div><div class="scrim"></div>
        <div class="tile-in on-photo"><span class="eyebrow">Gallery</span><h3>${catName(cat)}</h3>
        <p>${plural(list.length, 'frame')} from ${plural(sh, 'shoot')}</p><span class="go">View gallery →</span></div></a>`;
    };
    const cams = D.cams.length;

    return `
    <section class="hero" id="hero">
      ${hs.map((f, i) => `<div class="slide g${i === 0 ? ' on' : ''}">${img(f, 'hero', i === 0, '')}</div>`).join('')}
      <div class="scrim"></div>
      <div class="hero-in wrap on-photo">
        <div>
          <span class="eyebrow">Car &amp; nature photography · ${esc(C.region || 'UK')}</span>
          <h1>DEXTER<br>PHOTOS</h1>
          <p class="lede">Classic cars, performance cars and the wild places in between, photographed by Dexter.</p>
          <div class="actions"><a class="btn" href="#/shoots">View shoots</a><a class="btn ghost" href="${DM}" target="_blank" rel="noopener">Book a shoot</a></div>
        </div>
        <div class="stats">
          <div><b>${D.shoots.length}</b><span>Shoots</span></div>
          <div><b>${D.frames.length}</b><span>Frames</span></div>
          ${cams ? `<div><b>${cams}</b><span>${cams === 1 ? 'Camera' : 'Cameras'}</span></div>` : ''}
        </div>
      </div>
      <div class="hero-foot"><div class="wrap on-photo">
        <a class="slide-cap" id="slidecap" href="#/"></a>
        <div class="dots">${hs.length > 1 ? hs.map((_, i) => `<button data-slide="${i}" aria-label="Show photo ${i + 1}"${i === 0 ? ' class="on"' : ''}></button>`).join('') : ''}</div>
      </div></div>
    </section>

    <section class="sec wrap">${head('01', 'Latest shoots', '#/shoots', 'All shoots')}
      <div class="cards">${D.shoots.slice(0, 3).map(card).join('')}</div></section>

    <section class="sec wrap">${head('02', 'Portfolio')}
      <div class="tiles">${tile('cars')}${tile('landscapes')}${tile('places')}</div></section>

    <section class="sec wrap">${head('03', 'Gear', '#/gear', 'Gear')}${gearHTML()}</section>

    <section class="sec wrap">${head('04', 'About', '#/about', 'More')}${aboutHTML(used)}</section>

    ${band(used)}`;
  }

  function viewShoots() {
    const hasFilm = D.shoots.some(s => s.isVideo);
    return `${pageHead('Archive', 'Shoots', `Every shoot, straight from Instagram: ${plural(D.shoots.length, 'shoot')} and counting.`)}
      <div class="wrap"><div class="filters rv" id="filters">
        <button class="on" data-f="all">All</button><button data-f="cars">Cars</button><button data-f="landscapes">Landscapes</button>${D.shoots.some(s => s.category === 'places') ? '<button data-f="places">Places</button>' : ''}${hasFilm ? '<button data-f="film">Films</button>' : ''}
      </div>
      <div class="cards pagebody" id="shootgrid">${D.shoots.map(card).join('')}</div></div>
      ${band(new Set())}`;
  }

  function viewGallery(cat) {
    const list = D.frames.filter(f => f.shoot.category === cat);
    const k = reg(cat, list);
    const sh = new Set(list.map(f => f.shoot)).size;
    return `${pageHead('Gallery', catName(cat), `${plural(list.length, 'frame')} from ${plural(sh, 'shoot')}. Tap any photo to view it full size.`)}
      <div class="wrap pagebody"><div class="ggrid">${list.map((f, i) =>
        `<button class="gitem g rv" data-lb="${k}" data-i="${i}" aria-label="Open ${esc(f.shoot.title)}">${img(f, 'grid')}<span class="lab">${esc(f.shoot.title)}${f.shoot.camera ? ' · ' + esc(f.shoot.camera) : ''}</span></button>`).join('') || '<p style="color:var(--mute)">No photos here yet.</p>'}
      </div></div>${band(new Set(list.slice(0, 1)))}`;
  }

  function viewShoot(id) {
    const i = D.shoots.findIndex(s => s.id === id || s.mid === id);
    if (i < 0) return null;
    const s = D.shoots[i];
    const newer = D.shoots[i - 1], older = D.shoots[i + 1];
    const k = reg('shoot', s.frames);
    const heroF = s.isVideo ? s.cover : (s.frames.find(landscape) || s.cover);
    const rows = [
      ['Date', fmtLong(s.date)],
      ['Camera', s.camera],
      ['Category', s.isVideo ? 'Film' : catName(s.category)],
      ['Location', s.location],
      [s.isVideo ? 'Type' : 'Frames', s.isVideo ? 'Video' : String(s.frames.length)]
    ].filter(r => r[1]);
    const body = s.isVideo
      ? `<a class="film g rv" href="${esc(s.permalink)}" target="_blank" rel="noopener" style="aspect-ratio:${s.cover.w}/${s.cover.h}">${img(s.cover, 'half')}<div class="scrim"></div><span class="playbtn">▶</span></a>`
      : `<div class="frames">${s.frames.map((f, j) =>
          `<button class="frame g rv${landscape(f) ? ' wide' : ''}" style="aspect-ratio:${f.w}/${f.h}" data-lb="${k}" data-i="${j}" aria-label="Open frame ${j + 1}">${img(f, 'frame', j === 0)}</button>`).join('')}</div>`;
    return `
      <section class="shero"><div class="g${landscape(heroF) ? '' : ' tall'}">${img(heroF, 'hero', true, '')}</div><div class="scrim"></div>
        <div class="shero-in wrap on-photo">
          <a class="back" href="#/shoots">← All shoots</a><br>
          <span class="eyebrow">Shoot ${pad(s.n)} · ${s.isVideo ? 'Film' : catName(s.category)}</span>
          <h1>${esc(s.title)}</h1>
        </div></section>
      <section class="sec wrap"><div class="sdetail">
        <aside class="sinfo rv">
          <dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
          <div class="sdesc">${s.desc.map(l => `<p>${esc(l)}</p>`).join('')}</div>
          <a class="btn line" href="${esc(s.permalink)}" target="_blank" rel="noopener">${s.isVideo ? 'Watch on Instagram' : 'View on Instagram'}</a>
        </aside>
        <div>${body}</div>
      </div>
      <nav class="pn" aria-label="More shoots">
        ${older ? `<a href="#/shoot/${older.id}"><small>← Previous shoot</small><b>${esc(older.title)}</b></a>` : '<span></span>'}
        ${newer ? `<a class="next" href="#/shoot/${newer.id}"><small>Next shoot →</small><b>${esc(newer.title)}</b></a>` : '<span></span>'}
      </nav></section>
      ${band(new Set([heroF]))}`;
  }

  function viewGear() {
    return `${pageHead('Gear', 'What I shoot on', 'Every frame on this site, grouped by the camera that took it.')}
      <div class="wrap pagebody">${gearHTML()}</div>${band(new Set())}`;
  }

  function viewAbout() {
    return `${pageHead('About', 'Behind the lens', '')}<div class="wrap pagebody">${aboutHTML(new Set())}</div>${band(new Set())}`;
  }

  /* ---------------- hero slideshow ---------------- */
  function startHero() {
    const hero = document.getElementById('hero');
    if (!hero) return;
    const slides = hero.querySelectorAll('.slide');
    const dots = hero.querySelectorAll('.dots button');
    const cap = document.getElementById('slidecap');
    const list = LB.hero;
    let i = 0;
    const show = n => {
      i = n;
      slides.forEach((s, j) => s.classList.toggle('on', j === n));
      dots.forEach((d, j) => d.classList.toggle('on', j === n));
      const s = list[n].shoot;
      cap.href = '#/shoot/' + s.id;
      cap.innerHTML = `<b>${esc(s.title)}</b>${s.camera ? ' · ' + esc(s.camera) : ''}`;
    };
    show(0);
    const next = () => show((i + 1) % slides.length);
    if (slides.length > 1) heroTimer = setInterval(next, 6500);
    dots.forEach(d => d.addEventListener('click', () => {
      clearInterval(heroTimer); show(+d.dataset.slide); heroTimer = setInterval(next, 6500);
    }));
  }

  /* ---------------- router ---------------- */
  let transparentTop = true;
  const TITLES = { shoots: 'Shoots', cars: 'Cars', landscapes: 'Landscapes', places: 'Places', gear: 'Gear', about: 'About' };

  function route() {
    if (!D) return;
    clearInterval(heroTimer);
    closeMenu();
    const [a = '', b] = location.hash.replace(/^#\/?/, '').split('/');
    let html = null, title = '';
    if (a === 'shoots') html = viewShoots();
    else if (a === 'cars' || a === 'landscapes' || a === 'places') html = viewGallery(a);
    else if (a === 'gear') html = viewGear();
    else if (a === 'about') html = viewAbout();
    else if (a === 'shoot') { html = viewShoot(b); const s = D.shoots.find(x => x.id === b || x.mid === b); title = s ? s.title : ''; }
    if (!html) { html = viewHome(); }
    title = title || TITLES[a] || '';
    const isPhotoTop = !TITLES[a] || a === 'shoot';
    transparentTop = isPhotoTop;
    app.innerHTML = html;
    document.title = (title ? title + ' | ' : '') + 'Dexter Photos | Car & Landscape Photography';
    document.querySelectorAll('[data-r]').forEach(l => l.classList.toggle('on', l.dataset.r === (a === 'shoot' ? 'shoots' : a)));
    window.scrollTo(0, 0);
    onScroll();
    startHero();
    bindFilters();
    reveal();
  }

  function bindFilters() {
    const f = document.getElementById('filters');
    if (!f) return;
    f.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      f.querySelector('.on').classList.remove('on'); b.classList.add('on');
      const v = b.dataset.f;
      const list = D.shoots.filter(s => v === 'all' || (v === 'film' ? s.isVideo : (!s.isVideo && s.category === v)));
      const g = document.getElementById('shootgrid');
      g.innerHTML = list.map(card).join('') || '<p style="color:var(--mute)">Nothing here yet.</p>';
      g.querySelectorAll('.rv').forEach(el => el.classList.add('in'));
    });
  }

  /* ---------------- reveal on scroll ---------------- */
  let io = null;
  function reveal() {
    const els = app.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    if (io) io.disconnect();
    io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    els.forEach(e => io.observe(e));
  }

  /* ---------------- nav + mobile menu ---------------- */
  function onScroll() { nav.classList.toggle('solid', window.scrollY > 60 || !transparentTop); }
  window.addEventListener('scroll', onScroll, { passive: true });

  const burger = document.querySelector('.burger');
  const mmenu = document.getElementById('mmenu');
  function closeMenu() {
    document.body.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Open menu');
    mmenu.setAttribute('aria-hidden', 'true');
  }
  burger.addEventListener('click', () => {
    const open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mmenu.setAttribute('aria-hidden', String(!open));
  });
  mmenu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });

  /* ---------------- lightbox ---------------- */
  const lb = document.getElementById('lb');
  const lbImg = lb.querySelector('.lb-stage img');
  let cur = [], idx = 0;
  function showLB() {
    const f = cur[idx], s = f.shoot;
    lbImg.src = f.f || f.l; lbImg.alt = s.title;
    lb.querySelector('.lb-title').textContent = s.title;
    lb.querySelector('.lb-meta').textContent = [s.camera, fmt(s.date)].filter(Boolean).join(' · ');
    lb.querySelector('.lb-count').textContent = (idx + 1) + ' / ' + cur.length;
    const link = lb.querySelector('.lb-link');
    link.href = '#/shoot/' + s.id;
    link.style.display = location.hash === '#/shoot/' + s.id ? 'none' : '';
    const nx = cur[(idx + 1) % cur.length]; if (nx) { const p = new Image(); p.src = nx.f || nx.l; }
    const multi = cur.length > 1;
    lb.querySelector('.lb-prev').style.display = multi ? '' : 'none';
    lb.querySelector('.lb-next').style.display = multi ? '' : 'none';
  }
  function openLB(key, i) {
    cur = LB[key] || []; if (!cur.length) return;
    idx = Math.max(0, Math.min(i, cur.length - 1));
    showLB(); lb.classList.add('open'); document.body.classList.add('lb-open');
  }
  function closeLB() { lb.classList.remove('open'); document.body.classList.remove('lb-open'); }
  const step = d => { idx = (idx + d + cur.length) % cur.length; showLB(); };
  lb.querySelector('.lb-close').addEventListener('click', closeLB);
  lb.querySelector('.lb-prev').addEventListener('click', () => step(-1));
  lb.querySelector('.lb-next').addEventListener('click', () => step(1));
  lb.querySelector('.lb-link').addEventListener('click', closeLB);
  lb.querySelector('.lb-stage').addEventListener('click', e => { if (e.target === e.currentTarget) closeLB(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeLB(); closeMenu(); }
    if (!lb.classList.contains('open')) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  let tx = null;
  lb.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (tx == null) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 45 && cur.length > 1) step(dx < 0 ? 1 : -1);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lb]');
    if (b) { e.preventDefault(); openLB(b.dataset.lb, +b.dataset.i); }
  });

  /* ---------------- start ---------------- */
  document.getElementById('yr').textContent = new Date().getFullYear();
  document.querySelectorAll('.js-dm').forEach(a => { a.href = DM; });
  document.querySelectorAll('.js-ig').forEach(a => { a.href = IG; });

  load().then(d => {
    D = d;
    document.querySelectorAll('.js-count').forEach(el => { el.textContent = pad(D.shoots.length); });
    route();
    window.addEventListener('hashchange', route);
  }).catch(err => {
    console.error(err);
    app.innerHTML = `<div class="loading"><span>Photos unavailable right now. <a href="${IG}" style="color:var(--accent)">See them on Instagram</a></span></div>`;
  });
})();
