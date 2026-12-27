const abs = u => (typeof u === 'string' && !/^(https?:|\/|data:)/.test(u)) ? '/' + u : u;
const slugLama = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const slugAsli = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SITE = Object.assign({mode: '21'}, window.KV_SITE || {});
const DATA = (window.SHINI || []).map(x => ({...x, img: abs(x.img), slug: x.slug || slugAsli(x.t), slugLama: slugLama(x.t)})).filter(x => SITE.mode !== 'umum' || !x.adult);
if (window.CHAPTERS) for (const sl in window.CHAPTERS) for (const c in window.CHAPTERS[sl]) window.CHAPTERS[sl][c] = window.CHAPTERS[sl][c].map(abs);
/* akses awal chapter baru — N chapter terbaru khusus Vault Pass (saat promo gratis: dibuka semua) */
const AWAL_VIP = 1;
const chAwal = (n, total) => AWAL_VIP > 0 && n > total - AWAL_VIP;
const chKunci = (n, total) => chAwal(n, total) && !SESI.gratis && !vipAktif();
const app = document.getElementById('app');
const LS = {
  get(k, d){ try{ return JSON.parse(localStorage.getItem(k)) ?? d; }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} }
};
/* ---------- sesi & API (backend FastAPI di /api) ---------- */
const SESI = { user: null, vip: null, bookmarks: [], readlist: [], google: false, gratis: false, komentar: null };
async function muatKomentarSaya(){
  try { const j = await api('/akun/komentar'); SESI.komentar = j.komentar || []; } catch(e){ SESI.komentar = []; }
  const isi = document.getElementById('ptabIsi');
  const aktif = document.querySelector('.ptabs [data-ptab].on');
  if (isi && aktif && aktif.dataset.ptab === 'kom') isi.innerHTML = pTabIsi('kom');
}
async function api(path, method = 'GET', body){
  let r;
  try {
    r = await fetch('/api' + path, { method, credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined });
  } catch(e){ throw new Error('Nggak bisa terhubung ke server. Coba lagi.'); }
  let j = null; try { j = await r.json(); } catch(e){}
  if (!r.ok || (j && j.ok === false)){
    const e = new Error((j && j.pesan) || 'Terjadi kesalahan.'); e.status = r.status; throw e;
  }
  return j || {};
}
async function muatSesi(){
  try {
    const j = await api('/me');
    SESI.user = j.user || null;
    SESI.vip = normVip(j.vip);
    SESI.gratis = !!j.premium_gratis;
    if (SESI.user){
      const [b, r] = await Promise.all([api('/bookmarks'), api('/readlist')]);
      SESI.bookmarks = b.daftar || []; SESI.readlist = r.daftar || [];
    } else { SESI.bookmarks = []; SESI.readlist = []; }
  } catch(e){ /* server tidak terjangkau */ }
}
const AUTH = { user: () => SESI.user, keluar: async () => { try{ await api('/logout', 'POST'); }catch(e){} SESI.user = null; SESI.vip = null; SESI.bookmarks = []; SESI.readlist = []; } };
function segarkanMasuk(){
  const pill = document.getElementById('btnPremium');
  if (pill){ const vip = vipAktif(); pill.textContent = vip ? 'VIP' : 'Premium'; pill.classList.toggle('vip', vip); }
  const u = AUTH.user(), b = document.getElementById('btnMasuk');
  if (!b) return;
  if (u){
    b.classList.add('is-masuk');
    b.innerHTML = `<span class="av-mini">${esc(String(u.nama || 'P').trim().slice(0, 1).toUpperCase())}</span><span class="nm">${esc(u.nama || 'Pembaca')}</span>`;
    b.title = u.email || '';
  } else {
    b.classList.remove('is-masuk');
    b.textContent = 'Masuk';
    b.title = '';
  }
}
const BENDERA = {
  Manhwa:`<img src="/img/flags/kr.png" alt="Korea" loading="lazy">`,
  Manhua:`<img src="/img/flags/cn.png" alt="China" loading="lazy">`,
  Manga:`<img src="/img/flags/jp.png" alt="Jepang" loading="lazy">`
};
var heroTimer = null, heroRaf = 0;
const badge = x => `<span class="srcbadge flag" title="${x.ty}">${BENDERA[x.ty]||""}</span>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = n => n >= 1000 ? (n/1000).toFixed(n >= 10000 ? 0 : 1).replace('.0','') + 'k' : String(n);
const bySlug = s => DATA.find(x => x.slug === s) || DATA.find(x => x.slugLama === s);
const cocokCari = (x, q) => (x.t + ' ' + (x.alts || []).map(a => a.t).join(' ')).toLowerCase().includes(q);

/* ---------- state ---------- */
const state = {
  q: '', sort: 'update', order: 'desc', status: 'all', type: 'all', minch: '', genres: [], page: 1,
  tab: 'chapter'
};

function toast(t){
  const el = document.getElementById('toast');
  el.textContent = t; el.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 1700);
}
const bookmarks = () => SESI.bookmarks;
const readlist = () => SESI.readlist;
async function toggleBookmark(slug){
  if (!SESI.user){ toast('Masuk dulu buat simpan bookmark'); go('/masuk'); return false; }
  try {
    const j = await api('/bookmarks', 'POST', { slug });
    if (j.aktif && !SESI.bookmarks.includes(slug)) SESI.bookmarks.push(slug);
    if (!j.aktif) SESI.bookmarks = SESI.bookmarks.filter(s => s !== slug);
    toast(j.aktif ? 'Ditambahkan ke bookmark' : 'Dihapus dari bookmark');
    return !!j.aktif;
  } catch(e){ toast(e.message); return bookmarks().includes(slug); }
}
async function toggleReadlist(slug){
  if (!SESI.user){ toast('Masuk dulu buat simpan readlist'); go('/masuk'); return false; }
  try {
    const j = await api('/readlist', 'POST', { slug });
    if (j.aktif && !SESI.readlist.includes(slug)) SESI.readlist.push(slug);
    if (!j.aktif) SESI.readlist = SESI.readlist.filter(s => s !== slug);
    toast(j.aktif ? 'Ditambahkan ke readlist' : 'Dihapus dari readlist');
    return !!j.aktif;
  } catch(e){ toast(e.message); return readlist().includes(slug); }
}

/* ---------- komponen ---------- */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>';
let filterTipe = null, page = 1;
const perPage = () => window.innerWidth < 600 ? 18 : 20;
const cocok = x => !filterTipe || (filterTipe === '21+' ? x.adult : x.ty === filterTipe);
const homeList = () => DATA.filter(cocok);
const totalPages = () => Math.max(1, Math.ceil(homeList().length / perPage()));
const gridHTML = () => homeList().slice((page - 1) * perPage(), page * perPage()).map((x,i)=>card(x,i)).join('');
function pagerHTML(){
  const tp = totalPages();
  if (tp <= 1) return '';
  const nums = Array.from({length: tp}, (_,i) => i + 1);
  return `<button class="pg-arrow" data-pg="prev" aria-label="Halaman sebelumnya"${page === 1 ? ' disabled' : ''}>‹</button>` +
    nums.map(n => `<button class="pg-num${n === page ? ' on' : ''}" data-pg="${n}"${n === page ? ' aria-current="page"' : ''}>${n}</button>`).join('') +
    `<button class="pg-arrow" data-pg="next" aria-label="Halaman berikutnya"${page === tp ? ' disabled' : ''}>›</button>`;
}
function repaintGrid(scrollTo){
  const g = document.getElementById('homegrid');
  if (g) g.innerHTML = gridHTML();
  const p = document.getElementById('pager');
  if (p) p.innerHTML = pagerHTML();
  if (scrollTo && g){
    const y = g.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({top: y, behavior: 'smooth'});
  }
}
const pillRow = x => `<div class="crow">
      <span class="cpill ch-pill">Chapter ${x.ch || '—'}</span>
      ${x.rating ? `<span class="cpill rate-pill">${STAR}${x.rating.toFixed(1)}</span>` : ''}
    </div>`;
function card(x, i = 0){
  const baru = i < 8;
  const rating = x.rating ? x.rating.toFixed(1) : '—';
  return `<a class="card" href="/manga/${x.slug}">
    <div class="cv">
      <img src="${x.img}" alt="${esc(x.t)}" loading="lazy">
      ${badge(x)}
      ${baru ? '<span class="baru">BARU</span>' : ''}
    </div>
    <h3 title="${esc(x.t)}">${esc(x.t)}</h3>
    ${pillRow(x)}
  </a>`;
}
function cards(list){ return `<div class="grid">${list.map((x,i)=>card(x,i)).join('')}</div>`; }

/* ---------- iklan (konfigurasi di ads.js) ---------- */
function iklanSlot(nama){
  const A = window.ADS;
  if (!A || !A.aktif || vipAktif()) return '';
  let isi = (A.slot || {})[nama];
  if (typeof isi === 'function') isi = isi();
  if (isi && typeof isi === 'object'){
    const w = typeof isi.w === 'function' ? isi.w() : isi.w, h = typeof isi.h === 'function' ? isi.h() : isi.h;
    const doc = `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:transparent">${typeof isi.html === 'function' ? isi.html() : isi.html}</body></html>`;
    return `<div class="ad-slot ad-${nama}" data-ad="${nama}" aria-label="Iklan"><iframe title="Iklan" width="${w}" height="${h}" style="border:0;display:block;width:${w}px;height:${h}px;max-width:100%" scrolling="no" srcdoc="${esc(doc)}"></iframe></div>`;
  }
  if (!isi && !A.placeholder) return '';
  return `<div class="ad-slot" data-ad="${nama}" aria-label="Iklan">${isi || `<span>Slot iklan · ${nama}</span>`}</div>`;
}
function hidupkanScript(wadah){
  wadah.querySelectorAll('script').forEach(s => {
    const b = document.createElement('script');
    [...s.attributes].forEach(a => b.setAttribute(a.name, a.value));
    b.text = s.textContent; s.replaceWith(b);
  });
}
function aktifkanIklan(){
  document.querySelectorAll('.ad-slot').forEach(w => {
    if (w.dataset.on) return; w.dataset.on = '1';
    hidupkanScript(w);
  });
  if (window.adsbygoogle){ try { document.querySelectorAll('.ad-slot ins.adsbygoogle').forEach(() => (window.adsbygoogle = window.adsbygoogle || []).push({})); } catch(e){} }
}
function iklanGlobal(){
  const A = window.ADS;
  if (!A || !A.aktif || vipAktif() || window.__iklanGlobal) return;
  window.__iklanGlobal = 1;
  const w = document.createElement('div'); w.id = 'ads-global'; w.hidden = true;
  w.innerHTML = (A.popunder || '') + (A.social || '');
  document.body.appendChild(w);
  hidupkanScript(w);
}

/* ---------- deteksi adblock (lunak di halaman biasa, keras di reader) ---------- */
let __halamanIni = '';
function cekAdblock(){
  return new Promise(res => {
    const bait = document.createElement('div');
    bait.className = 'adsbox ad-banner ad-placement';
    bait.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:300px;height:250px';
    document.body.appendChild(bait);
    setTimeout(() => {
      let blok = bait.offsetHeight === 0 || bait.clientHeight === 0;
      bait.remove();
      if (blok) return res(true);
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
      fetch('https://bauval.org/22/ba17902494663b26a5b2af47e483ea0f', {mode: 'no-cors', cache: 'no-store', signal: ctl.signal})
        .then(() => { clearTimeout(t); res(false); })
        .catch(() => { clearTimeout(t); res(true); });
    }, 900);
  });
}
function cekUlangAdblock(tombol){
  const asli = tombol ? tombol.textContent : '';
  if (tombol){ tombol.disabled = true; tombol.textContent = 'Mengecek…'; }
  cekAdblock().then(blok => {
    if (!blok){
      window.__adblock = false;
      terapkanAdblock(__halamanIni);
      toast('Makasih — adblock mati, selamat baca 🙏');
    } else {
      toast('Masih terdeteksi — matikan adblock buat situs ini dulu ya');
      if (tombol){ tombol.disabled = false; tombol.textContent = asli; }
    }
  });
}
function terapkanAdblock(page){
  __halamanIni = page || '';
  if (document.__adbScroll){ window.removeEventListener('scroll', document.__adbScroll); document.__adbScroll = null; }
  if (document.__adbTimer){ clearTimeout(document.__adbTimer); document.__adbTimer = null; }
  document.querySelectorAll('.adb-tutup,.adb-bar').forEach(e => e.remove());
  document.documentElement.classList.remove('adb-lock');
  if (!window.__adblock || vipAktif() || !window.ADS || !window.ADS.aktif) return;
  if (page === 'read'){
    const tampil = () => {
      if (document.__adbTampil) return;
      document.__adbTampil = 1;
      const d = document.createElement('div');
      d.className = 'adb-tutup';
      d.innerHTML = `<div class="adb-box" role="dialog" aria-modal="true" aria-label="Adblock terdeteksi">
          <span class="adb-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg></span>
          <h2>Adblock terdeteksi</h2>
          <p>Iklan bantu KomikVault 21+ tetap gratis. Matikan adblock buat <b>komikvault.my.id</b> dulu, terus lanjut baca.</p>
          <div class="adb-act">
            <button type="button" class="adb-btn primary" id="adbCek">Saya sudah matikan</button>
            ${SESI.gratis ? '' : '<a class="adb-btn" href="/premium">Pakai Vault Pass</a>'}
          </div>
          <p class="adb-note">${SESI.gratis ? 'Vault Pass lagi gratis — pemiliknya bebas iklan.' : 'Vault Pass bebas iklan, tanpa perlu matikan adblock.'}</p>
        </div>`;
      document.body.appendChild(d);
      document.documentElement.classList.add('adb-lock');
      document.getElementById('adbCek').addEventListener('click', e => cekUlangAdblock(e.currentTarget));
    };
    document.__adbTampil = 0;
    const lepas = () => {
      if (document.__adbScroll){ window.removeEventListener('scroll', document.__adbScroll); document.__adbScroll = null; }
      if (document.__adbTimer){ clearTimeout(document.__adbTimer); document.__adbTimer = null; }
    };
    document.__adbScroll = () => { if (window.scrollY > innerHeight * 1.4){ lepas(); tampil(); } };
    window.addEventListener('scroll', document.__adbScroll, {passive: true});
    document.__adbTimer = setTimeout(() => { lepas(); tampil(); }, 15000);
    return;
  }
  if (sessionStorage.getItem('adb-ok')) return;
  const bar = document.createElement('div');
  bar.className = 'adb-bar';
  bar.innerHTML = `<span>Eh, adblock-nya nyala 🙏 Iklan bantu KomikVault 21+ tetap gratis.</span>
    <span class="adb-bar-act"><button type="button" class="adb-mini" id="adbBarCek">Matikan adblock</button><button type="button" class="adb-mini dim" id="adbBarLan">Lanjut</button></span>`;
  document.body.appendChild(bar);
  document.getElementById('adbBarCek').addEventListener('click', e => cekUlangAdblock(e.currentTarget));
  document.getElementById('adbBarLan').addEventListener('click', () => {
    try { sessionStorage.setItem('adb-ok', '1'); } catch(e){}
    bar.remove();
  });
}

/* ---------- hero coverflow (gaya shini) ---------- */
const kocok = arr => { const a=[...arr]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const heroList = () => kocok(DATA).slice(0,16);
const grad = t => { const h = hue(t); return `linear-gradient(150deg,hsl(${h} 42% 34%),hsl(${(h+38)%360} 48% 16%) 72%,#141414)`; };
const hue = str => { let h=0; for (const c of str) h=(h*31+c.charCodeAt(0))%360; return h; };
function heroSlide(x){
  const glow = `hsl(${hue(x.t)} 78% 58%)`;
  return `<div class="cf-slide"><a class="cf-inner" href="/manga/${x.slug}">
    <span class="cf-glow" style="--glow:${glow}"></span>
    <div class="cf-media" style="--g:linear-gradient(150deg,#1c2333,#0f1420)">
      <img src="${x.img}" alt="${esc(x.t)}" loading="lazy" decoding="async">
      ${badge(x)}
    </div>
    <div class="cf-caption"><b>${esc(x.t)}</b>${pillRow(x)}</div>
  </a></div>`;
}

/* ---------- ranking 4 tab (dari shini) ---------- */
const fmtNum = n => n>=1000 ? (n/1000).toFixed(n>=10000?0:1).replace('.0','')+'k' : String(n);
const RANK_TABS = ['Rekomendasi','Rank Harian','Rank Mingguan','Rank All Time'];
function rankList(tab){
  if (tab === 'Rekomendasi') return kocok(DATA).slice(0,10);
  if (tab === 'Rank Harian') return [...DATA].sort((a,b)=> (b.updated||'').localeCompare(a.updated||'') || b.rating-a.rating).slice(0,10);
  if (tab === 'Rank Mingguan') return [...DATA].sort((a,b)=> (b.rating-a.rating) || (b.follows-a.follows)).slice(0,10);
  return [...DATA].sort((a,b)=> (b.follows-a.follows) || (b.ch-a.ch)).slice(0,10);
}
const rankInfo = (b, tab) => tab==='Rank Harian' ? (b.updated ? 'Update '+b.updated : 'Ch. '+b.ch)
  : tab==='Rank Mingguan' ? '★ '+(b.rating ? b.rating.toFixed(1) : '—')
  : (b.follows ? fmtNum(b.follows)+' follower' : 'Ch. '+b.ch);

function segarRankNav(){
  const row = document.getElementById('rankRow');
  const kiri = document.querySelector('.rank-nav .rnav[data-r="-1"]');
  const kanan = document.querySelector('.rank-nav .rnav[data-r="1"]');
  if (!row || !kiri || !kanan) return;
  kiri.disabled = row.scrollLeft < 8;
  kanan.disabled = row.scrollLeft + row.clientWidth >= row.scrollWidth - 8;
}

function rankRow(tab){
  return rankList(tab).map((b,i)=>`<a class="rcard" href="/manga/${b.slug}">
    <div class="rcover" style="--g:${grad(b.t)}"><img src="${b.img}" alt="${esc(b.t)}" loading="lazy">${badge(b)}</div>
    <div class="rmeta"><span class="rnum">${i+1}</span>
    <div class="rtext"><b>${esc(b.t)}</b>${pillRow(b)}</div></div></a>`).join('');
}

/* ---------- view: home ---------- */
function viewHome(){
  const latest = DATA.slice(0, 12);
  const popular = [...DATA].sort((a,b) => b.follows - a.follows).slice(0, 12);
  const trending = [...DATA].sort((a,b) => (b.rating*b.ch) - (a.rating*a.ch)).slice(0, 8);
  const hero = heroList();
  const heroHTML = [0,1,2].map(() => hero.map(heroSlide).join('')).join('');
  return `
    <h1 class="sr-only">KomikVault 21+ — baca komik 21+ bahasa Indonesia</h1>
    <h2 class="sr-only">Pilihan utama</h2>
    <section class="hero-wrap">
      <div class="cf">${[0,1,2].map(() => hero.map(heroSlide).join('')).join('')}</div>
      <div class="hero-dots" id="dots">${hero.map((_,i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
    </section>
    <section class="sec ranksec">
      <div class="chips rank-tabs" id="rankTabs">${RANK_TABS.map((c,i) =>
        `<button class="chip${i ? '' : ' on'}" data-rank="${c}">${c}</button>`).join('')}</div>
      <div class="rank-row" id="rankRow">${rankRow('Rekomendasi')}</div>
      <div class="rank-nav">
        <button class="rnav" data-r="-1" aria-label="Sebelumnya" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
        <button class="rnav" data-r="1" aria-label="Berikutnya"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>
    </section>
    ${iklanSlot('home')}
    <section class="sec">
      <div class="chips rank-tabs tipo" id="tipoTabs">
        <button class="chip is-on" data-f="" aria-pressed="true">Semua</button>
        <button class="chip" data-f="Manhwa"><img src="/img/flags/kr.png" alt="" loading="lazy">Manhwa</button>
        <button class="chip" data-f="Manhua"><img src="/img/flags/cn.png" alt="" loading="lazy">Manhua</button>
        <button class="chip" data-f="Manga"><img src="/img/flags/jp.png" alt="" loading="lazy">Manga</button>
      </div>
    </section>
    <div class="grid" id="homegrid">${gridHTML()}</div>
    <nav class="pager" id="pager" aria-label="Halaman daftar komik">${pagerHTML()}</nav>
    ${iklanSlot('native')}
    <section class="sec is-off">
      <div class="sechead"><h2>Populer</h2><span class="more">Berdasarkan follower</span></div>
      ${cards(popular)}
    </section>
    <section class="sec is-off">
      <div class="sechead"><h2>Trending <em>Hari Ini</em></h2><span class="more">Rating × chapter</span></div>
      <div class="trows">${trending.map((x,i)=>`
        <a class="trow" href="/manga/${x.slug}">
          <span class="num">${i+1}</span>
          <span class="th"><img src="${x.img}" alt="${esc(x.t)}" loading="lazy"></span>
          <span class="tt"><b>${esc(x.t)}</b><span>Ch. ${x.ch}${x.rating ? ` · ★ ${x.rating.toFixed(1)}` : ''} · ${x.ty}</span></span>
        </a>`).join('')}</div>
    </section>`;
}

/* ---------- view: browse ---------- */
const perBrowse = () => window.innerWidth < 600 ? 18 : 20;
const ABAIKAN_TAG = ['Long Strip','Web Comic','Full Color','Adaptation'];
const GENRE_LIST = (() => {
  const c = {};
  DATA.forEach(x => (x.tags || []).forEach(t => { if (!ABAIKAN_TAG.includes(t)) c[t] = (c[t] || 0) + 1; }));
  return Object.keys(c).sort((a,b) => a.localeCompare(b, 'id', {sensitivity: 'base'}));
})();
function filtered(){
  const q = state.q.trim().toLowerCase();
  const min = Number(state.minch);
  let list = DATA.filter(x => {
    if (state.type === '21+' && !x.adult) return false;
    if (state.type !== 'all' && state.type !== '21+' && x.ty.toLowerCase() !== state.type) return false;
    if (state.status !== 'all' && (x.status || '') !== state.status) return false;
    if (min && (x.ch || 0) < min) return false;
    if (state.genres.length && !state.genres.every(g => (x.tags || []).includes(g))) return false;
    if (q && !cocokCari(x, q)) return false;
    return true;
  });
  const asc = state.order === 'asc' ? 1 : -1;
  const s = state.sort;
  if (s === 'popular') list.sort((a,b) => (b.follows - a.follows) * asc);
  else if (s === 'rating') list.sort((a,b) => (b.rating - a.rating) * asc);
  else if (s === 'az') list.sort((a,b) => a.t.localeCompare(b.t) * asc);
  else if (s === 'newest') list.sort((a,b) => ((b.year||0) - (a.year||0)) * asc);
  else list.sort((a,b) => (b.ch - a.ch) * asc);
  return list;
}
function browsePager(tp){
  if (tp <= 1) return '';
  const cur = state.page, out = [];
  out.push(`<button class="pg-arrow" data-bp="prev" aria-label="Halaman sebelumnya"${cur === 1 ? ' disabled' : ''}>‹</button>`);
  const tambah = n => out.push(`<button class="pg-num${n === cur ? ' on' : ''}" data-bp="${n}"${n === cur ? ' aria-current="page"' : ''}>${n}</button>`);
  if (tp <= 7){ for (let i = 1; i <= tp; i++) tambah(i); }
  else if (cur <= 3){ tambah(1); tambah(2); tambah(3); out.push('<span class="pg-ell">…</span>'); tambah(tp); }
  else if (cur >= tp - 2){ tambah(1); out.push('<span class="pg-ell">…</span>'); tambah(tp-2); tambah(tp-1); tambah(tp); }
  else { tambah(1); out.push('<span class="pg-ell">…</span>'); tambah(cur-1); tambah(cur); tambah(cur+1); out.push('<span class="pg-ell">…</span>'); tambah(tp); }
  out.push(`<button class="pg-arrow" data-bp="next" aria-label="Halaman berikutnya"${cur === tp ? ' disabled' : ''}>›</button>`);
  return out.join('');
}
const dsel = (key, opts, cur) => {
  const lbl = (opts.find(o => o[0] === cur) || opts[0])[1];
  return `<div class="dwrap" data-d="${key}">
    <button type="button" class="gbtn" aria-haspopup="listbox" aria-expanded="false"><span class="dval">${esc(lbl)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    <div class="dpop" role="listbox">${opts.map(([v, l]) => `<button type="button" class="dopt${v === cur ? ' on' : ''}" data-v="${esc(v)}" role="option" aria-selected="${v === cur}">${esc(l)}</button>`).join('')}</div>
  </div>`;
};
function viewBrowse(){
  const semua = filtered();
  const tp = Math.max(1, Math.ceil(semua.length / perBrowse()));
  if (state.page > tp) state.page = tp;
  const list = semua.slice((state.page - 1) * perBrowse(), state.page * perBrowse());
  const adaStatus = new Set(DATA.map(x => (x.status || 'ongoing').toLowerCase()));
  const statuses = [['all','Semua'],['ongoing','Ongoing'],['completed','Completed'],['hiatus','Hiatus']]
    .filter(([v]) => v === 'all' || adaStatus.has(v));
  if (!statuses.some(([v]) => v === state.status)) state.status = 'all';
  const types = [['all','Semua'],['manhwa','Manhwa'],['manhua','Manhua'],['manga','Manga']];
  const sorts = [['update','Update Terbaru'],['popular','Popular'],['rating','Rating'],['az','A-Z'],['newest','Terbaru Rilis']];
  return `
    <div class="bhead">
      <h1>Daftar Komik 21+ Dewasa</h1>
      <p>Jelajahi ${DATA.length} series manhwa, manhua, dan manga 21+ bahasa Indonesia — update tiap hari.</p>
    </div>
    ${iklanSlot('browse')}
    <div class="filter-panel">
      <div class="filter-row">
        <div class="ff grow"><label for="bq">Cari Series</label>
          <div class="bsearch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            <input id="bq" placeholder="Ketik judul komik…" value="${esc(state.q)}"></div></div>
        <div class="ff"><label>Urutkan</label>
          <div class="sort-group">
            ${dsel('sort', sorts, state.sort)}
            <button type="button" class="order-btn" id="border" aria-label="Urutan">${state.order === 'asc' ? '↑ Asc' : '↓ Desc'}</button>
          </div></div>
        <div class="ff"><label>Status</label>${dsel('status', statuses, state.status)}</div>
        <div class="ff"><label>Type</label>${dsel('type', types, state.type)}</div>
        <div class="ff ff-genre"><label>Genre</label>
          <div class="gwrap">
            <button type="button" class="gbtn" id="bgenre" aria-haspopup="true" aria-expanded="false">
              <span id="bgenreTxt">Semua</span>
              <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>
            <div class="gpop" id="gpop" role="group" aria-label="Pilih genre">
              <div class="gpop-head"><span>Pilih genre</span><button type="button" id="greset">Reset</button></div>
              <div class="gpop-list" id="gpopList">${GENRE_LIST.map(g => `
                <button type="button" class="gitem${state.genres.includes(g) ? ' on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div>
            </div>
          </div></div>
        <div class="ff ff-min"><label for="bmin">Min Chapter</label>
          <input id="bmin" type="number" min="0" placeholder="0" value="${esc(state.minch)}"></div>
      </div>
    </div>
    <div class="bcount" id="bcount">${semua.length} series ditemukan · halaman ${state.page} dari ${tp}</div>
    <h2 class="sr-only">Hasil daftar komik</h2>
    <div id="bgrid">${cards(list)}</div>
    <nav class="pager" id="bpager" aria-label="Halaman daftar komik">${browsePager(tp)}</nav>`;
}
function repaintBrowse(){
  const semua = filtered();
  const tp = Math.max(1, Math.ceil(semua.length / perBrowse()));
  if (state.page > tp) state.page = tp;
  const list = semua.slice((state.page - 1) * perBrowse(), state.page * perBrowse());
  const g = document.getElementById('bgrid'), c = document.getElementById('bcount'), pg = document.getElementById('bpager');
  if (g) g.innerHTML = cards(list);
  if (c) c.textContent = `${semua.length} series ditemukan · halaman ${state.page} dari ${tp}`;
  if (pg) pg.innerHTML = browsePager(tp);
}

/* ---------- view: detail ---------- */
function viewSeries(slug){
  const x = bySlug(slug);
  if (!x) return `<div class="empty">Komik tidak ditemukan. <a href="/browse">Lihat daftar</a></div>`;
  if (slug !== x.slug) history.replaceState(null, '', '/manga/' + x.slug);
  const marked = bookmarks().includes(slug);
  const inList = readlist().includes(slug);
  const tabs = [['overview', 'Overview'], ['chapter', `Chapter ${x.ch || 1}`], ['comment', 'Comment']];
  if (!tabs.some(([k]) => k === state.tab)) state.tab = 'overview';
  const stLabel = {ongoing: 'Ongoing', completed: 'Completed', hiatus: 'Hiatus', cancelled: 'Cancelled'}[x.status] || '—';
  const genres = GENRE_LIST.filter(g => (x.tags || []).includes(g));
  const totalCh = Math.max(1, x.ch || 1);
  const chapters = Array.from({length: totalCh}, (_, i) => totalCh - i);
  let body = '';
  if (state.tab === 'chapter'){
    body = `<div class="chfilter">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="chq" type="search" inputmode="numeric" placeholder="Cari nomor chapter…" aria-label="Cari chapter">
        <span id="chcount">${totalCh} chapter</span>
      </div>
      <div class="chlist" id="chList">${chapters.map(n =>
      `<a href="/read/${slug}/${n}"${chKunci(n, totalCh) ? ' class="kunci"' : ''}><span>Chapter ${n}</span><span>${chKunci(n, totalCh) ? 'Awal · VIP' : (n === totalCh ? 'Terbaru' : '')}</span></a>`).join('')}</div>`;
  } else if (state.tab === 'overview'){
    body = `<h2 class="dsec">Sinopsis</h2>
      <p class="syn synopsis-text clamp" id="synText">${esc(x.desc_id || x.desc || `${x.t} — ${x.ty} terbaru di KomikVault 21+.`)}</p>
      <button type="button" class="syn-more" id="synMore">View More ▾</button>
      ${genres.length ? `<h2 class="dsec">Genre</h2><div class="gchips">${genres.map(g => `<span class="gpill">${esc(g)}</span>`).join('')}</div>` : ''}
      <div class="dreport"><button type="button" class="report-btn" data-lapor="rusak">⚑ Report</button></div>`;
  } else {
    body = `<div class="comment"><div class="av"></div><div class="cb"><b>Pembaca1</b>Chapter barunya mantap, ditunggu lanjutannya.</div></div>
      <div class="comment"><div class="av"></div><div class="cb"><b>Pembaca2</b>Gambarnya jernih, enak dibaca di HP.</div></div>
      <div class="comment"><div class="av"></div><div class="cb"><b>Pembaca3</b>Kalau ada halaman rusak langsung dilaporin ya.</div></div>`;
  }
  const mirip = DATA.filter(y => y.slug !== slug && y.ty === x.ty)
    .map(y => ({y, skor: (y.tags || []).filter(t => genres.includes(t)).length}))
    .sort((a, b) => b.skor - a.skor || b.y.follows - a.y.follows).slice(0, 10).map(o => o.y);
  const recHTML = mirip.length ? `<div class="drec">
      <div class="drec-head"><div><h2 class="dsec">Rekomendasi Series</h2><p>Pembaca series ini juga menyukai…</p></div>
        <div class="rank-nav"><button class="rnav" data-rec="-1" aria-label="Sebelumnya" disabled><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button>
        <button class="rnav" data-rec="1" aria-label="Berikutnya"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div></div>
      <div class="rank-row" id="recRow">${mirip.map(y => `<a class="rcard" href="/manga/${y.slug}">
        <div class="rcover" style="--g:${grad(y.t)}"><img src="${y.img}" alt="${esc(y.t)}" loading="lazy">${badge(y)}</div>
        <div class="rmeta"><div class="rtext"><b>${esc(y.t)}</b>${pillRow(y)}</div></div></a>`).join('')}</div>
    </div>` : '';
  return `
    <div class="detail-page">
      <div class="dbackdrop" aria-hidden="true"><img src="${x.img}" alt=""></div>
      <div class="detail">
        <aside class="dside">
          <div class="dcover"><img src="${x.img}" alt="${esc(x.t)}">${badge(x)}</div>
          <button class="dbtn solid${marked ? ' on' : ''}" data-bm="${slug}">${marked ? '★ Tersimpan' : 'Bookmark'}</button>
          <button class="dbtn light" data-read="${slug}">Baca Chapter ${totalCh}</button>
          <button class="dbtn" data-read="${slug}" data-ch="1">Baca Chapter 1</button>
          <button class="dbtn${inList ? ' on' : ''}" data-rl="${slug}">${inList ? '✓ Di readlist' : '+ Tambah ke Readlist'}</button>
          <button class="dbtn" data-share="${slug}">Bagikan</button>
          <dl class="dmeta">
            <div><dt>Type</dt><dd>${x.ty}</dd></div>
            <div><dt>Chapter Terbaru</dt><dd>${totalCh}</dd></div>
            ${x.rating ? `<div><dt>Score</dt><dd>★ ${x.rating.toFixed(1)}</dd></div>` : ''}
            <div><dt>Status</dt><dd class="st-${x.status || 'none'}">${stLabel}</dd></div>
            <div><dt>Author</dt><dd>${x.author ? esc(x.author) : '—'}</dd></div>
            <div><dt>Artist</dt><dd>—</dd></div>
          </dl>
        </aside>
        <div class="dmain">
          <h1>${esc(x.t)}</h1>
          <div class="tags">
            <span class="tag gold">${x.ty}</span>
            <span class="tag">${x.adult ? '21+' : 'Semua umur'}</span>
            ${x.year ? `<span class="tag">${x.year}</span>` : ''}
          </div>
          ${(x.alts && x.alts.length) ? `<div class="dalt">
            <span class="dalt-lab">Judul Alternatif</span>
            <ul class="dalt-list">${x.alts.map(a => `<li><span class="dalt-lang">${esc(a.l)}</span><span class="dalt-txt">${esc(a.t)}</span></li>`).join('')}</ul>
          </div>` : ''}
          <div class="tabs" id="dtabs">${tabs.map(([k, l]) =>
            `<button data-tab="${k}" class="${state.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="dbody">${body}</div>
          ${iklanSlot('detail')}
          ${recHTML}
        </div>
      </div>
    </div>`;
}

/* ---------- pengaturan reader (ala komiku) ---------- */
const RSET_DEF = {theme: 'black', fit: 'width', mode: 'strip', klik: true, autonext: false, speed: 3};
let RSET = {...RSET_DEF};
try { Object.assign(RSET, JSON.parse(localStorage.getItem('kvlt:reader') || '{}')); } catch(e){}
const simpanRset = () => { try { localStorage.setItem('kvlt:reader', JSON.stringify(RSET)); } catch(e){} };
const rsetEl = document.createElement('div');
rsetEl.className = 'rset';
rsetEl.innerHTML = `
  <div class="rset-card" role="dialog" aria-modal="true" aria-label="Pengaturan reader">
    <div class="rset-head"><b>Reader Settings</b>
      <button type="button" class="rround" id="rsetTutup" aria-label="Tutup"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="rset-sec"><span class="rset-lab">Background Theme</span>
      <div class="rset-row" data-grup="theme">
        <button type="button" data-v="black">Black</button><button type="button" data-v="dark">Dark</button>
        <button type="button" data-v="paper">Paper</button><button type="button" data-v="light">Light</button></div></div>
    <div class="rset-sec">
      <button type="button" class="rset-toggle" data-tog="klik"><span>Klik untuk Gulir</span><i></i></button>
      <button type="button" class="rset-toggle" data-tog="autonext"><span>Auto Next Chapter</span><i></i></button>
    </div>
    <div class="rset-sec"><label class="rset-lab" for="rsetSpeed">Scroll Speed <b id="rsetSpeedV">3</b></label>
      <input id="rsetSpeed" type="range" min="1" max="10" step="1" value="3"></div>
    <div class="rset-sec"><span class="rset-lab">Keyboard</span>
      <div class="rset-keys"><span><kbd>↑</kbd>/<kbd>↓</kbd> Scroll</span><span><kbd>←</kbd>/<kbd>→</kbd> Chapter</span><span><kbd>Ctrl</kbd>+<kbd>Space</kbd> Auto Scroll</span></div></div>
    <button type="button" class="rset-reset" id="rsetReset">Pengaturan sudah default</button>
  </div>`;
document.body.appendChild(rsetEl);

function terapkanRset(){
  const el = document.querySelector('.reader');
  if (el){
    ['rt-black','rt-dark','rt-paper','rt-light','fit-width','fit-height','fit-original','mode-strip','mode-single','mode-double']
      .forEach(k => el.classList.remove(k));
    el.classList.add('rt-' + RSET.theme, 'fit-width', 'mode-strip');
  }
  document.querySelectorAll('.rset-row').forEach(g => {
    const k = g.dataset.grup;
    g.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === RSET[k]));
  });
  document.querySelectorAll('.rset-toggle').forEach(b => b.classList.toggle('on', !!RSET[b.dataset.tog]));
  const sp = document.getElementById('rsetSpeed'); if (sp) sp.value = RSET.speed;
  const spv = document.getElementById('rsetSpeedV'); if (spv) spv.textContent = RSET.speed;
}
function bukaRset(){ ingatFokus(); terapkanRset(); rsetEl.classList.add('open'); }
rsetEl.addEventListener('click', e => {
  if (e.target === rsetEl || e.target.closest('#rsetTutup')){ rsetEl.classList.remove('open'); return; }
  const bt = e.target.closest('.rset-row button');
  if (bt){ RSET[bt.closest('.rset-row').dataset.grup] = bt.dataset.v; simpanRset(); terapkanRset(); return; }
  const tg = e.target.closest('.rset-toggle');
  if (tg){ RSET[tg.dataset.tog] = !RSET[tg.dataset.tog]; simpanRset(); terapkanRset(); return; }
  if (e.target.closest('#rsetReset')){ RSET = {...RSET_DEF}; simpanRset(); terapkanRset(); return; }
});
rsetEl.querySelector('#rsetSpeed').addEventListener('input', e => {
  RSET.speed = Number(e.target.value); simpanRset(); terapkanRset();
});

/* auto-scroll — kecepatan px/detik, halus, berhenti di akhir & saat disentuh */
let autoTimer = null, autoRaf = 0;
const KEC_AUTO = [30, 50, 80, 110, 150, 190, 240, 300, 360, 430];
function autoScroll(nyala){
  if (nyala && !SESI.gratis && !vipAktif()){ gerbangVip('Auto scroll'); return; }
  cancelAnimationFrame(autoRaf); autoRaf = 0; autoTimer = nyala ? 1 : null;
  const tombol = document.getElementById('rAuto');
  if (tombol) tombol.classList.toggle('on', !!nyala);
  const rd = document.querySelector('.reader');
  if (nyala && rd){
    document.querySelectorAll('.rset.open').forEach(e => e.classList.remove('open'));
    rd.classList.add('chrome-sembunyi');
  } else if (rd){
    rd.classList.remove('chrome-sembunyi');
  }
  if (!nyala) return;
  const grund = document.scrollingElement || document.documentElement;
  let pos = window.scrollY, terakhir = performance.now();
  const langkah = t => {
    if (!autoTimer) return;
    const dt = Math.min(100, t - terakhir); terakhir = t;
    const px = (KEC_AUTO[Math.min(9, Math.max(0, (RSET.speed || 3) - 1))] * dt) / 1000;
    pos = Math.min(grund.scrollHeight - innerHeight, pos + px);
    window.scrollTo({top: pos, behavior: 'instant'});
    if (pos >= grund.scrollHeight - innerHeight - 1){
      const x = (bySlug((document.querySelector('.reader') || {}).dataset?.slug) || {});
      const n = Number((document.querySelector('.reader') || {}).dataset?.ch) || 0;
      autoScroll(false);
      if (RSET.autonext && x.ch && n < x.ch) go(`/read/${x.slug}/${n + 1}`);
      else toast('Auto scroll selesai');
      return;
    }
    autoRaf = requestAnimationFrame(langkah);
  };
  autoRaf = requestAnimationFrame(langkah);
}
/* berhenti sendiri kalau pembaca menyentuh layar / scroll manual */
['wheel','touchstart'].forEach(ev => window.addEventListener(ev, () => { if (autoTimer) autoScroll(false); }, {passive: true}));


/* menu pilih chapter ala komiku (muncul di atas bar bawah) */
const chmEl = document.createElement('div');
chmEl.className = 'chmenu';
chmEl.id = 'chmenu';
chmEl.setAttribute('role', 'listbox');
chmEl.setAttribute('aria-label', 'Daftar chapter');
document.body.appendChild(chmEl);
function tutupChm(){ chmEl.classList.remove('open'); const b = document.getElementById('rChBtn'); if (b) b.setAttribute('aria-expanded', 'false'); }
function bukaChm(slug, n, total, anchor){
  ingatFokus();
  chmEl.innerHTML = `<div class="chm-head"><span>Daftar Chapter</span><i>${total} chapter</i></div>` +
    Array.from({length: total}, (_, i) => total - i)
      .map(c => {
        const aktif = c === n;
        return `<a role="option" href="/read/${slug}/${c}" class="${aktif ? 'on' : ''}"${aktif ? ' aria-selected="true"' : ''}><span>Chapter ${c}</span>${aktif ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</a>`;
      }).join('');
  chmEl.classList.add('open');
  const btn = anchor || document.getElementById('rChBtn');
  [document.getElementById('rChBtn'), document.getElementById('rBbCh')].forEach(x => x && x.setAttribute('aria-expanded', x === btn ? 'true' : 'false'));
  if (btn) chmEl.style.bottom = Math.max(12, Math.round(innerHeight - btn.getBoundingClientRect().top + 10)) + 'px';
  const aktifEl = chmEl.querySelector('.on'); if (aktifEl) aktifEl.scrollIntoView({block: 'center'});
}
document.addEventListener('click', e => {
  if (!chmEl.classList.contains('open')) return;
  if (e.target.closest('#chmenu') || e.target.closest('#rChBtn') || e.target.closest('#rBbCh')) return;
  tutupChm();
});

/* modal bagikan ala komiku */
const shEl = document.createElement('div');
shEl.className = 'rset';
shEl.innerHTML = `<div class="rset-card sh-card" role="dialog" aria-modal="true" aria-label="Bagikan">
  <div class="rset-head"><b>Bagikan</b>
    <button type="button" class="rround" id="shTutup" aria-label="Tutup"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="sh-sos">
    <a class="sh-ico fb" target="_blank" rel="noopener" aria-label="Bagikan ke Facebook"><span><svg viewBox="0 0 24 24"><path d="M14 9h3V6h-3a4 4 0 00-4 4v2H8v3h2v6h3v-6h2.6l.4-3H13v-2a1 1 0 011-1z"/></svg></span><span>Facebook</span></a>
    <a class="sh-ico x" target="_blank" rel="noopener" aria-label="Bagikan ke X"><span><svg viewBox="0 0 24 24"><path d="M4 4l7.5 9.5L4.5 20h2.4l5.6-5.4L16.8 20H20l-7.8-9.9L19.3 4H17l-5.1 4.9L9.2 4z"/></svg></span><span>X</span></a>
    <a class="sh-ico wa" target="_blank" rel="noopener" aria-label="Bagikan ke WhatsApp"><span><svg viewBox="0 0 24 24"><path d="M20 11.7a8 8 0 01-11.9 7L4 20l1.3-4a8 8 0 1114.7-4.3zM9.2 8.4c-.3 0-.8.1-1.1.7-.4.6-.9 1.6.2 3.1 1.1 1.5 2.6 2.9 4.5 3.4 1.6.4 2.2-.1 2.7-.6.4-.4.6-1 .5-1.2l-1.4-.7c-.2-.1-.4 0-.5.2l-.4.6c-.1.2-.3.2-.5.1-.6-.2-1.5-.7-2.1-1.6-.2-.3-.1-.5 0-.6l.4-.5c.1-.2.1-.3 0-.5l-.6-1.2c-.1-.3-.3-.3-.5-.3z"/></svg></span><span>WhatsApp</span></a>
    <a class="sh-ico tg" target="_blank" rel="noopener" aria-label="Bagikan ke Telegram"><span><svg viewBox="0 0 24 24"><path d="M21 4L3 11l5.4 1.9L10.6 19l2.9-3.5 4.1 3zM9 12.9l8.5-6.4-6.6 7.5-.2 3z"/></svg></span><span>Telegram</span></a>
  </div>
  <div class="sh-copy"><input id="shUrl" readonly aria-label="Tautan chapter"><button type="button" id="shSalin">Salin</button></div>
</div>`;
document.body.appendChild(shEl);
shEl.addEventListener('click', e => { if (e.target === shEl || e.target.closest('#shTutup')) shEl.classList.remove('open'); });
function bukaShare(url, judul){
  ingatFokus();
  const u = encodeURIComponent(url), t = encodeURIComponent(judul);
  const peta = {fb: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    x: `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
    wa: `https://wa.me/?text=${t}%20${u}`, tg: `https://t.me/share/url?url=${u}&text=${t}`};
  shEl.querySelectorAll('.sh-ico').forEach(a => a.href = peta[a.classList.contains('fb') ? 'fb' : a.classList.contains('x') ? 'x' : a.classList.contains('wa') ? 'wa' : 'tg']);
  shEl.querySelector('#shUrl').value = url;
  shEl.classList.add('open');
}
shEl.querySelector('#shSalin').addEventListener('click', async () => {
  const inp = shEl.querySelector('#shUrl');
  try { await navigator.clipboard.writeText(inp.value); toast('Tautan disalin'); }
  catch(e){ inp.select(); document.execCommand && document.execCommand('copy'); toast('Tautan disalin'); }
});

/* modal komentar reader — per chapter, wajib login untuk ikut komentar */
const komEl = document.createElement('div');
komEl.className = 'rset';
document.body.appendChild(komEl);
let komAktif = { slug: '', ch: 0 };
function waktuLalu(ts){
  const d = Math.max(0, Date.now() - Number(ts || 0) * (ts > 1e12 ? 1 : 1000)), m = Math.round(d / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} mnt lalu`;
  const j = Math.round(m / 60);
  if (j < 24) return `${j} jam lalu`;
  const h = Math.round(j / 24);
  return h < 30 ? `${h} hari lalu` : new Date(ts > 1e12 ? ts : ts * 1000).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
function htmlKomentar(slug, n, list, memuat){
  const u = AUTH.user();
  const arr = (list || []).slice().sort((x, y) => (Number(!!y.vip) - Number(!!x.vip)) || ((y.waktu || 0) - (x.waktu || 0)));
  const isi = memuat
    ? `<div class="kom-kosong"><span>Memuat komentar…</span></div>`
    : (arr.length
      ? arr.map(k => `<div class="comment"><div class="av">${esc(String(k.nama || 'P').trim().slice(0, 1).toUpperCase())}</div>
        <div class="cb"><b>${esc(k.nama || 'Pembaca')} ${k.vip ? '<i class="kom-vip">VIP</i>' : ''}<i class="kom-waktu">${waktuLalu(k.waktu)}</i></b>${esc(k.teks || '')}</div></div>`).join('')
      : `<div class="kom-kosong"><span>Belum ada komentar di chapter ini.</span><b>Jadi yang pertama!</b></div>`);
  const form = u
    ? `<form class="kom-form" id="komForm" autocomplete="off">
        <span class="av-mini" title="${esc(u.nama || '')}">${esc(String(u.nama || 'P').trim().slice(0, 1).toUpperCase())}</span>
        <input id="komInput" maxlength="400" placeholder="Tulis komentar di chapter ${n}…" aria-label="Tulis komentar">
        <button type="submit" class="kom-kirim" aria-label="Kirim komentar" title="Kirim"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg></button>
      </form><span class="lapor-err" id="komErr" role="alert"></span>`
    : `<div class="kom-masuk"><span>Masuk dulu buat ikut komentar</span>
        <a class="kom-masuk-btn solid" href="/masuk">Masuk</a>
        <a class="kom-masuk-btn" href="/masuk/daftar">Daftar</a></div>`;
  return `<div class="rset-card kom-card" role="dialog" aria-modal="true" aria-label="Komentar chapter">
    <div class="rset-head"><b>Komentar <i class="kom-sub">Chapter ${n}</i></b>
      <button type="button" class="rround" id="komTutup" aria-label="Tutup"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="rchlist kom-list" id="komlist">${isi}</div>
    ${form}
  </div>`;
}
function segarkanBadgeKomentar(jumlah){
  const btn = document.getElementById('rComment');
  if (!btn) return;
  const bd = btn.querySelector('.rbadge');
  if (!bd) return;
  const n = typeof jumlah === 'number' ? jumlah : 0;
  bd.textContent = n ? String(n) : '';
  bd.style.display = n ? '' : 'none';
}
function pasangFormKomentar(slug, n){
  const f = document.getElementById('komForm');
  if (!f) return;
  const inp = document.getElementById('komInput');
  inp.addEventListener('input', () => { inp.classList.remove('galat'); const er = document.getElementById('komErr'); if (er) er.textContent = ''; });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const teks = inp.value.trim(), err = document.getElementById('komErr');
    if (!teks){ err.textContent = 'Tulis komentarnya dulu.'; inp.classList.add('galat'); inp.focus(); return; }
    const tombol = f.querySelector('.kom-kirim');
    if (tombol) tombol.disabled = true;
    try {
      await api('/komentar', 'POST', { slug, ch: n, teks });
      const j = await api(`/komentar?slug=${encodeURIComponent(slug)}&ch=${n}`);
      const list = j.komentar || [];
      segarkanBadgeKomentar(list.length);
      komEl.innerHTML = htmlKomentar(slug, n, list);
      pasangFormKomentar(slug, n);
      toast('Komentar terkirim');
      const li = document.getElementById('komlist'); if (li) li.scrollTop = 0;
      const ni = document.getElementById('komInput'); if (ni) ni.focus();
    } catch(err2){
      if (err) err.textContent = err2.message || 'Gagal mengirim komentar.';
      if (tombol) tombol.disabled = false;
    }
  });
}
async function muatKomentar(slug, n, buka){
  let list = [];
  try { const j = await api(`/komentar?slug=${encodeURIComponent(slug)}&ch=${n}`); list = j.komentar || []; } catch(e){}
  if (komAktif.slug === slug && komAktif.ch === n){
    segarkanBadgeKomentar(list.length);
    if (buka){ komEl.innerHTML = htmlKomentar(slug, n, list); komEl.classList.add('open'); pasangFormKomentar(slug, n); }
  }
  return list;
}
function bukaKomentar(slug, n){
  ingatFokus();
  komAktif = { slug, ch: n };
  komEl.innerHTML = htmlKomentar(slug, n, [], true);
  komEl.classList.add('open');
  muatKomentar(slug, n, true);
}
komEl.addEventListener('click', e => { if (e.target === komEl || e.target.closest('#komTutup')) komEl.classList.remove('open'); });

/* modal daftar chapter */
const clEl = document.createElement('div');
clEl.className = 'rset';
clEl.innerHTML = `<div class="rset-card" role="dialog" aria-modal="true" aria-label="Daftar chapter">
  <div class="rset-head"><b>Daftar Chapter</b>
    <button type="button" class="rround" id="clTutup" aria-label="Tutup"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="rchlist" id="rchlist"></div></div>`;
document.body.appendChild(clEl);
clEl.addEventListener('click', e => { if (e.target === clEl || e.target.closest('#clTutup')) clEl.classList.remove('open'); });
function bukaChList(slug, n){
  ingatFokus();
  const x = bySlug(slug); if (!x) return;
  const total = Math.max(1, x.ch || 1);
  const list = document.getElementById('rchlist');
  list.innerHTML = Array.from({length: total}, (_, i) => total - i)
    .map(c => `<a href="/read/${slug}/${c}" class="${c === n ? 'on' : ''}"${c === n ? ' aria-current="page"' : ''}>Chapter ${c}</a>`).join('');
  clEl.classList.add('open');
  const aktif = list.querySelector('.on'); if (aktif) aktif.scrollIntoView({block: 'center'});
}

/* ---------- view: reader ---------- */
function halamanContoh(x, i, total){
  const h = hue(x.t), v = 16 + (i % 4) * 3;
  const panel = (px, py, w, hh, k) => `<rect x="${px}" y="${py}" width="${w}" height="${hh}" rx="8" fill="hsl(${(h + k * 12) % 360} 22% ${v + k * 4}%)"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200"><rect width="800" height="1200" fill="hsl(${h} 16% ${v - 6}%)"/>
    ${panel(40, 40, 720, 300, 0)}${panel(40, 360, 340, 420, 1)}${panel(420, 360, 340, 420, 2)}
    ${panel(40, 800, 720, 220, 3)}
    <text x="400" y="1120" text-anchor="middle" font-family="Inter,sans-serif" font-size="26" fill="rgba(255,255,255,.5)">Halaman ${i} / ${total} · contoh</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
function viewReader(slug, ch){
  const x = bySlug(slug);
  if (!x) return `<div class="empty">Komik tidak ditemukan. <a href="/browse">Lihat daftar</a></div>`;
  if (slug !== x.slug) history.replaceState(null, '', '/read/' + x.slug + '/' + (ch || 1));
  const total = Math.max(1, x.ch || 1);
  const n = Math.min(total, Math.max(1, Number(ch) || 1));
  const chMinta = String(ch == null ? '' : ch);
  if (chMinta !== '' && String(n) !== chMinta) history.replaceState(null, '', '/read/' + x.slug + '/' + n);
  if (chKunci(n, total)) return `
    <div class="kunci-wrap">
      <div class="kunci-box">
        <span class="kunci-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/></svg></span>
        <span class="vip-badge">AKSES AWAL</span>
        <h1>Chapter ${n} khusus Vault Pass</h1>
        <p>Chapter terbaru dibuka lebih dulu buat pemilik Vault Pass. Chapter sebelumnya bisa dibaca gratis.</p>
        <div class="stact"><a class="prof-btn solid" href="/premium">Lihat Vault Pass</a>${n > 1 ? `<a class="prof-btn" href="/read/${slug}/${n - 1}">Baca Chapter ${n - 1}</a>` : ''}</div>
      </div>
    </div>`;
  const dalam = n > 1 ? n - 1 : null;
  const seterus = n < total ? n + 1 : null;
  const nyata = (window.CHAPTERS || {})[slug] && (window.CHAPTERS[slug])[String(n)];
  const jml = nyata ? nyata.length : 8;
  const pages = nyata
    ? nyata.map((src, i) => `<img src="${src}" alt="Halaman ${i + 1}" loading="lazy" decoding="async">`).join('')
    : Array.from({length: jml}, (_, i) => `<img src="${halamanContoh(x, i + 1, jml)}" alt="Halaman ${i + 1}" loading="lazy" width="800" height="1200">`).join('');
  const opsi = Array.from({length: total}, (_, i) => total - i);
  const opsiHTML = opsi.map(c => `<option value="${c}"${c === n ? ' selected' : ''}>Chapter ${c}</option>`).join('');
  return `
    <div class="reader rt-${RSET.theme} fit-width mode-strip" data-slug="${slug}" data-ch="${n}">
      <div class="rtool">
        <a class="rround rback" href="/manga/${slug}" aria-label="Kembali ke halaman detail" title="Kembali ke detail">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 17l-5-5 5-5"/><path d="M18 17l-5-5 5-5"/></svg></a>
        <div class="rtitle"><h1>${esc(x.t)}</h1><span><i id="rchap">Chapter ${n}</i> · <i id="rpage2">1 / ${jml}</i></span></div>
        <a class="rround rhome" href="/manga/${slug}" aria-label="Halaman detail seri" title="Detail seri">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg></a>
      </div>
      <div class="rrail" aria-label="Alat reader">
        <span class="rpage" id="rpage">1 / ${jml}</span>
        <button class="rround" id="rTop" type="button" aria-label="Kembali ke atas" title="Kembali ke atas"><svg viewBox="0 0 24 24"><path d="M12 19V5"/><path d="M6 11l6-6 6 6"/></svg></button>
        <button class="rround" id="rDown" type="button" aria-label="Scroll ke bawah" title="Scroll ke bawah"><svg viewBox="0 0 24 24"><path d="M12 5v14"/><path d="M6 13l6 6 6-6"/></svg></button>
        <button class="rround" id="rChList" type="button" aria-label="Daftar chapter" title="Daftar chapter"><svg viewBox="0 0 24 24"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg></button>
        <button class="rround" id="rComment" type="button" aria-label="Komentar chapter" title="Komentar chapter"><svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/></svg><span class="rbadge" style="display:none"></span></button>
        <button class="rround" id="rFull" type="button" aria-label="Layar penuh" title="Layar penuh"><svg viewBox="0 0 24 24"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg></button>
        <button class="rround" id="rSet" type="button" aria-label="Pengaturan reader" title="Pengaturan reader"><svg viewBox="0 0 24 24"><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h.1A1.7 1.7 0 0010 3.1V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v.1a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/><circle cx="12" cy="12" r="3"/></svg></button>
        <button class="rround" id="rAuto" type="button" aria-label="Auto scroll (Ctrl+Space)" title="Auto scroll (Ctrl+Space)"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg><span class="rcrown" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 18h18l-1.4-11-5.1 4L12 4 9.5 11 4.4 7z"/></svg></span></button>
        <button class="rround" id="rShare" type="button" aria-label="Bagikan chapter" title="Bagikan chapter"><svg viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7"/><path d="M12 16V4"/><path d="M8 8l4-4 4 4"/></svg></button>
        <button class="rround" id="rLapor" type="button" aria-label="Laporkan chapter" title="Laporkan chapter"><svg viewBox="0 0 24 24"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4"/><path d="M12 17.4v.1"/></svg></button>
      </div>
      <div class="pages" id="rpages">${pages}</div>
      ${iklanSlot('reader')}
      <div class="rend">
        ${dalam ? `<a class="rend-btn" href="/read/${slug}/${dalam}" aria-label="Chapter sebelumnya" title="Chapter sebelumnya"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></a>` : `<span class="rend-kosong" aria-hidden="true"></span>`}
        <div class="rend-tengah">
          <button type="button" class="rend-sel" id="rChBtn" aria-haspopup="listbox" aria-expanded="false" aria-label="Pilih chapter"><span>Chapter ${n}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
          <a class="rend-home" href="/manga/${slug}" aria-label="Kembali ke detail seri" title="Detail seri"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg></a>
        </div>
        ${seterus ? `<a class="rend-btn next" href="/read/${slug}/${seterus}" aria-label="Chapter berikutnya" title="Chapter berikutnya"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : `<span class="rend-kosong" aria-hidden="true"></span>`}
      </div>
      <div class="rbotbar">
        <div class="rbar" aria-hidden="true"><i id="rprog"></i></div>
        ${dalam ? `<a class="rbb-btn" href="/read/${slug}/${dalam}" aria-label="Chapter sebelumnya" title="Chapter sebelumnya"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></a>` : `<span class="rbb-kosong" aria-hidden="true"></span>`}
        <button type="button" class="rbb-ch" id="rBbCh" aria-haspopup="listbox" aria-expanded="false" aria-label="Pilih chapter"><span>Chapter ${n}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        ${seterus ? `<a class="rbb-btn next" href="/read/${slug}/${seterus}" aria-label="Chapter berikutnya" title="Chapter berikutnya"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : `<span class="rbb-kosong" aria-hidden="true"></span>`}
      </div>
      <button class="rfab" id="rfab" type="button" aria-label="Tampilkan menu reader" title="Tampilkan menu">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg></button>
    </div>`;
}

/* ---------- view: bookmarks & profile ---------- */
function viewBookmarks(){
  const list = bookmarks().map(bySlug).filter(Boolean);
  const rl = readlist().map(bySlug).filter(Boolean);
  return `
    <div class="bhead"><h1>Bookmarks</h1><p>Komik yang kamu simpan di perangkat ini.</p></div>
    ${list.length ? cards(list) : `<div class="empty">Belum ada bookmark. Buka halaman komik lalu tekan Bookmark.</div>`}
    <div class="sechead" style="margin-top:34px"><h2>Readlist</h2></div>
    ${rl.length ? cards(rl) : `<div class="empty">Readlist masih kosong.</div>`}`;
}
function pTabIsi(nama){
  if (nama === 'bm'){
    const list = bookmarks().map(bySlug).filter(Boolean);
    return list.length ? cards(list) : `<div class="empty">Belum ada bookmark. Buka halaman komik lalu tekan Bookmark.</div>`;
  }
  if (nama === 'rl'){
    const list = readlist().map(bySlug).filter(Boolean);
    return list.length ? cards(list) : `<div class="empty">Readlist masih kosong.</div>`;
  }
  if (!SESI.komentar) return `<div class="empty">Memuat komentar…</div>`;
  if (!SESI.komentar.length) return `<div class="empty">Belum ada komentar. Buka chapter lalu tulis komentar pertamamu.</div>`;
  return `<div class="pkom">${SESI.komentar.map(k => {
    const x = bySlug(k.slug);
    return `<a class="pkom-row" href="/read/${esc(k.slug)}/${k.ch}">
      <div class="pkom-head"><b>${x ? esc(x.t) : esc(k.slug)}</b><span>Ch. ${k.ch}</span><i>${tglID(k.waktu * 1000)}</i></div>
      <p>${esc(k.teks)}</p></a>`;
  }).join('')}</div>`;
}
function viewProfile(){
  const u = AUTH.user();
  let last = null;
  try { last = JSON.parse(localStorage.getItem('kvlt:last') || 'null'); } catch(e){}
  const lx = last && last.slug ? bySlug(last.slug) : null;
  if (!u){
    const av = 'P';
    return `
    <h1 class="sr-only">Profil Pembaca</h1>
    <div class="prof">
      <div class="av">${av}</div>
      <div class="prof-txt">
        <h2>Pembaca</h2>
        <div class="prof-sub">Belum masuk · bookmark & readlist tersimpan di perangkat ini</div>
      </div>
      <a class="prof-btn solid" href="/masuk">Masuk</a>
    </div>
    <div class="pgrid">
      <div class="pstat"><b>${bookmarks().length}</b><span>Bookmark</span></div>
      <div class="pstat"><b>${readlist().length}</b><span>Readlist</span></div>
    </div>
    ${lx ? `<div class="lanjut"><div><span class="lanjut-lab">Terakhir dibaca</span><b>${esc(lx.t)}</b><span class="lanjut-sub">Chapter ${last.ch}</span></div><a class="prof-btn solid" href="/read/${lx.slug}/${last.ch}">Lanjut</a></div>` : ''}`;
  }
  const av = esc(String(u.nama || 'P').trim().slice(0, 1).toUpperCase());
  const nbm = u.bookmark ?? bookmarks().length, nrl = u.readlist ?? readlist().length, nkom = u.komentar ?? 0;
  return `
    <h1 class="sr-only">Profil Pembaca</h1>
    ${vipAktif() ? `<div class="vip-card" style="margin:0 0 14px;max-width:none"><div class="vip-top"><span class="vip-badge">VIP</span><b>Vault Pass aktif</b></div><div class="vip-meta">Aktif sampai <b>${tglID(vipData().sampai)}</b> · paket ${PAKET[vipData().paket]?.nama || '—'}</div></div>` : ''}
    <div class="prof is-masuk">
      <div class="av">${av}</div>
      <div class="prof-txt">
        <h2>${esc(u.nama || 'Pembaca')} ${u.email_verified ? '<span class="pbadge ok">✓ Terverifikasi</span>' : '<span class="pbadge warn">Belum verifikasi</span>'}</h2>
        <div class="prof-sub">${esc(u.email || '')}${u.dibuat ? ` · Gabung ${tglID(u.dibuat * 1000)}` : ''}</div>
      </div>
      <button type="button" class="prof-btn" id="btnKeluar">Keluar</button>
    </div>
    ${u.email_verified === false ? `<div class="verif-bar"><span>Email <b>${esc(u.email || '')}</b> belum diverifikasi. Cek inbox kamu (atau folder spam).</span><button type="button" class="prof-btn" id="btnVerif">Kirim ulang email</button></div>` : ''}
    <div class="pgrid">
      <div class="pstat"><b>${nbm}</b><span>Bookmark</span></div>
      <div class="pstat"><b>${nrl}</b><span>Readlist</span></div>
      <div class="pstat"><b>${nkom}</b><span>Komentar</span></div>
      <div class="pstat"><b>${vipAktif() ? 'VIP' : '—'}</b><span>Vault Pass</span></div>
    </div>
    ${lx ? `<div class="lanjut"><div><span class="lanjut-lab">Lanjut baca</span><b>${esc(lx.t)}</b><span class="lanjut-sub">Chapter ${last.ch}</span></div><a class="prof-btn solid" href="/read/${lx.slug}/${last.ch}">Lanjut</a></div>` : ''}
    <h2 class="dsec">Aktivitas</h2>
    <div class="ptabs" role="tablist" aria-label="Aktivitas akun">
      <button type="button" role="tab" data-ptab="bm" class="on" aria-selected="true">Bookmark <i>${nbm}</i></button>
      <button type="button" role="tab" data-ptab="rl" aria-selected="false">Readlist <i>${nrl}</i></button>
      <button type="button" role="tab" data-ptab="kom" aria-selected="false">Komentar <i>${nkom}</i></button>
    </div>
    <div id="ptabIsi">${pTabIsi('bm')}</div>
    <h2 class="dsec">Pengaturan akun</h2>
    <div class="pset">
      <form class="pset-row" id="setNama" novalidate>
        <label for="setNamaIn">Nama tampilan</label>
        <div class="pset-act"><input id="setNamaIn" value="${esc(u.nama || '')}" maxlength="40" autocomplete="nickname"><button class="prof-btn" type="submit">Simpan</button></div>
      </form>
      <form class="pset-row" id="setPw" novalidate>
        <label for="setPwBaru">${u.punya_password ? 'Ganti password' : 'Buat password (akun Google)'}</label>
        ${u.punya_password ? '<div class="pset-act"><input id="setPwLama" type="password" placeholder="Password lama" autocomplete="current-password"></div>' : ''}
        <div class="pset-act"><input id="setPwBaru" type="password" placeholder="Password baru (min. 8 karakter)" autocomplete="new-password"><button class="prof-btn" type="submit">${u.punya_password ? 'Ganti' : 'Buat'}</button></div>
        <span class="lapor-err" id="setPwErr" role="alert"></span>
      </form>
      <div class="pset-row">
        <label>Keamanan sesi</label>
        <div class="pset-act"><button type="button" class="prof-btn" id="btnKeluarSemua">Keluar dari semua perangkat</button></div>
        <p class="pset-note">Semua sesi login di perangkat lain langsung keluar.</p>
      </div>
      <div class="pset-row danger">
        <label>Zona bahaya</label>
        <div class="pset-act"><button type="button" class="prof-btn danger" id="btnHapusAkun">Hapus akun</button></div>
        <p class="pset-note">Menghapus akun berarti menghapus permanen data akun, bookmark, readlist, komentar, dan status Vault Pass.</p>
      </div>
    </div>`;
}

/* ---------- Vault Pass (premium) ---------- */
const PAKET = {
  bulan: { nama: 'Bulanan', harga: 15000, hari: 30, hemat: 0 },
  tiga:  { nama: '3 Bulan', harga: 39000, hari: 90, hemat: 13 },
  tahun: { nama: 'Tahunan', harga: 129000, hari: 365, hemat: 28 }
};
const METODE = [['qris', 'QRIS'], ['gopay', 'GoPay'], ['dana', 'DANA'], ['ovo', 'OVO'], ['bca', 'Transfer BCA']];
const normVip = v => v ? { paket: v.paket, mulai: v.mulai * 1000, sampai: v.sampai * 1000, order_id: v.order_id } : null;
function vipData(){ const v = SESI.vip; if (!v || !v.sampai || v.sampai < Date.now()) return null; return v; }
function vipAktif(){ return !!vipData(); }
const rupiah = n => 'Rp' + Number(n).toLocaleString('id-ID');
const tglID = ts => new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
async function segarkanVip(){
  try { const j = await api('/me'); SESI.user = j.user || null; SESI.vip = normVip(j.vip); SESI.gratis = !!j.premium_gratis; } catch(e){}
}
let paketDipilih = 'tiga', metodeDipilih = 'qris';

function tampilkanInvoice(j){
  const pk = PAKET[paketDipilih], wadah = document.getElementById('premBayar');
  if (!wadah) return;
  const label = (METODE.find(m => m[0] === metodeDipilih) || [,'—'])[1];
  const instruksi = metodeDipilih === 'qris'
    ? `<div class="qr" aria-hidden="true">${Array.from({length: 21*21}, (_, i) => (((i * 7 + (i % 21) * 3) % 5) < 2 || i % 17 === 0) ? '<i></i>' : '').join('')}</div><p class="inv-note">Scan QR pakai aplikasi bank / e-wallet apa pun.</p>`
    : metodeDipilih === 'bca'
      ? `<div class="inv-va"><span>Virtual Account</span><b>8808 1234 5678</b></div><p class="inv-note">Transfer tepat sesuai total, a.n. KomikVault 21+.</p>`
      : `<div class="inv-va"><span>Nomor tujuan (${label})</span><b>0812-3456-7890</b></div><p class="inv-note">Kirim ke nomor di atas, a.n. KomikVault 21+.</p>`;
  wadah.innerHTML = `<h2 class="dsec">Selesaikan pembayaran</h2>
    <div class="inv">
      <div class="inv-row"><span>Order</span><b>${esc(j.order_id || '-')}</b></div>
      <div class="inv-row"><span>Paket</span><b>${pk.nama} · ${pk.hari} hari</b></div>
      <div class="inv-row"><span>Metode</span><b>${label}</b></div>
      <div class="inv-row total"><span>Total</span><b>${rupiah(j.total || pk.harga)}</b></div>
      ${instruksi}
      <div class="inv-sisa">Sisa waktu <b id="premSisa">15:00</b></div>
      <p class="inv-note" id="premStatus">Menunggu pembayaran — halaman ini cek status otomatis.</p>
      <div class="stact"><button type="button" class="prof-btn" id="premBatal">Batalkan</button>
        <button type="button" class="auth-kirim prem-selesai" id="premSelesai">Saya sudah bayar</button></div>
    </div>`;
  let sisa = 15 * 60;
  clearInterval(document.__premTimer); clearInterval(document.__premPoll);
  const tulis = () => { const el = document.getElementById('premSisa'); if (el) el.textContent = String(Math.floor(sisa/60)).padStart(2,'0') + ':' + String(sisa%60).padStart(2,'0'); };
  document.__premTimer = setInterval(() => {
    sisa -= 1;
    if (sisa <= 0){ clearInterval(document.__premTimer); clearInterval(document.__premPoll); route(); toast('Waktu pembayaran habis'); return; }
    tulis();
  }, 1000);
  const cek = async () => {
    await segarkanVip();
    if (vipAktif()){
      clearInterval(document.__premTimer); clearInterval(document.__premPoll);
      segarkanMasuk(); route(); toast('Pembayaran berhasil — Vault Pass aktif');
      return true;
    }
    return false;
  };
  document.__premPoll = setInterval(cek, 5000);
  document.getElementById('premBatal').addEventListener('click', () => { clearInterval(document.__premTimer); clearInterval(document.__premPoll); route(); });
  document.getElementById('premSelesai').addEventListener('click', async () => {
    const st = document.getElementById('premStatus');
    if (st) st.textContent = 'Mengecek status pembayaran…';
    const ok = await cek();
    if (!ok && st) st.textContent = 'Belum tercatat — selesaikan pembayaran dulu, status dicek tiap 5 detik.';
  });
}


function viewPremium(){
  const v = vipData(), u = AUTH.user();
  const kartu = Object.entries(PAKET).map(([id, pk]) => `
    <button type="button" class="paket${id === paketDipilih ? ' on' : ''}" data-paket="${id}" aria-pressed="${id === paketDipilih}">
      ${pk.hemat ? `<span class="paket-hemat">Hemat ${pk.hemat}%</span>` : '<span class="paket-hemat kosong">&nbsp;</span>'}
      <span class="paket-nama">${pk.nama}</span>
      <span class="paket-harga">${rupiah(pk.harga)}</span>
      <span class="paket-hari">${rupiah(Math.round(pk.harga / pk.hari))} / hari · aktif ${pk.hari} hari</span>
    </button>`).join('');
  const fitur = [
    ['Baca semua judul & chapter', 1, 1],
    ['Bookmark & readlist', 1, 1],
    ['Komentar per chapter', 1, 1],
    ['Bebas iklan', 0, 1],
    ['Auto-scroll reader & Ctrl+Space', 0, 1],
    ['Badge VIP di komentar', 0, 1],
    ['Prioritas komentar (tampil di atas)', 0, 1],
    ['Akses awal chapter baru', 0, 1]
  ].map(([n, g, p]) => (SESI.gratis && (g = /iklan/i.test(n) ? 0 : 1, p = 1), `<tr><td>${n}</td><td class="ya">${g ? '✓' : '—'}</td><td class="ya"><b>${p ? '✓' : '—'}</b></td></tr>`)).join('');

  const status = v ? `
    <div class="vip-card">
      <div class="vip-top"><span class="vip-badge">VIP</span><b>Vault Pass aktif</b></div>
      <div class="vip-meta">Paket <b>${PAKET[v.paket]?.nama || v.paket}</b> · aktif sampai <b>${tglID(v.sampai)}</b></div>
      <div class="vip-meta">Order ${esc(v.order || '-')} · bayar via ${esc((METODE.find(m => m[0] === v.metode) || [,'—'])[1])}</div>
      <a class="prof-btn" href="/">Mulai baca</a>
    </div>` : '';

  const bayar = v ? '' : (!u ? `
    <div class="prem-login">
      <b>Masuk dulu buat beli Vault Pass</b>
      <p>Akun dipakai buat nyimpen status VIP kamu.</p>
      <div class="stact"><a class="prof-btn solid" href="/masuk">Masuk</a><a class="prof-btn" href="/masuk/daftar">Daftar</a></div>
    </div>` : `
    <div class="prem-bayar" id="premBayar">
      <h2 class="dsec">Pembayaran</h2>
      <p class="met-note">Metode dipilih di halaman pembayaran: QRIS, GoPay, DANA, OVO, atau Transfer VA bank.</p>
      <div class="bayar-total"><span>Total bayar</span><b id="premTotal">${rupiah(PAKET[paketDipilih].harga)}</b></div>
      <button type="button" class="auth-kirim" id="premBayarBtn">Bayar sekarang</button>
      <p class="stnote">Pembayaran diproses lewat mitra pembayaran resmi — status Vault Pass aktif otomatis setelah pembayaran terverifikasi.</p>
    </div>`);

  return `<div class="prem">
    <div class="prem-hero">
      <h1>Baca lebih nyaman, tanpa gangguan.</h1>
      <p>Buka semua fitur premium: bebas iklan, auto-scroll, badge VIP, dan prioritas komentar.</p>
      <span class="vip-badge besar" style="margin-top:14px">VAULT PASS</span>
    </div>
    ${SESI.gratis ? `<div class="vip-card promo-gratis">
      <div class="vip-top"><span class="vip-badge">GRATIS</span><b>Vault Pass lagi dibuka gratis</b></div>
      <div class="vip-meta">Sementara ini fitur premium — auto-scroll reader, badge VIP, dan prioritas komentar — bisa dipakai semua pembaca tanpa bayar. Iklan tetap tampil buat pengunjung; pemilik Vault Pass bebas iklan. Nanti kalau Vault Pass aktif lagi, infonya muncul di halaman ini.</div>
    </div>` : ''}
    ${status}
    ${SESI.gratis ? '' : `${v ? '' : `<div class="paket-grid" role="group" aria-label="Pilih paket">${kartu}</div>`}
    ${bayar}`}
    <div class="prem-fitur">
      <h2 class="dsec">Perbandingan paket</h2>
      <table class="ftabel"><thead><tr><th>Fitur</th><th>Gratis</th><th>Vault Pass</th></tr></thead><tbody>${fitur}</tbody></table>
    </div>
  </div>`;
}

function view404(){
  return `<div class="empty stpage">
    <div class="stnum">404</div>
    <h1>Halaman tidak ditemukan</h1>
    <p>Sepertinya tautan yang kamu buka sudah pindah atau belum pernah ada.</p>
    <div class="stact"><a class="prof-btn solid" href="/">Kembali ke Home</a><a class="prof-btn" href="/browse">Lihat daftar komik</a></div>
  </div>`;
}
function viewTentang(){
  return `<div class="stpage">
    <h1>Tentang KomikVault 21+</h1>
    <p>KomikVault 21+ adalah perpustakaan komik 21+ (manhwa, manhua, manga) bahasa Indonesia — rapi, cepat, dan nyaman dibaca di HP maupun PC.</p>
    <p>Semua judul di sini berupa pratinjau katalog. Hak cipta seluruh karya tetap milik pembuat dan penerbit aslinya; komik tidak kami unggah ulang tanpa izin.</p>
    <h2>Fitur</h2>
    <ul>
      <li>Reader immersive dengan mode scroll vertikal, klik-untuk-gulir, auto-scroll, dan auto next chapter.</li>
      <li>Bookmark dan readlist tersimpan di perangkat.</li>
      <li>Komentar per chapter, lapor chapter rusak, dan request judul.</li>
      <li>Vault Pass untuk pengalaman tanpa iklan dan fitur ekstra.</li>
    </ul>
    <p class="stnote">Akun, komentar, dan status Vault Pass tersimpan aman di server KomikVault 21+.</p>
    <div class="stact"><a class="prof-btn" href="/">Kembali ke Home</a></div>
  </div>`;
}
function viewDmca(){
  return `<div class="stpage">
    <h1>DMCA &amp; Hak Cipta</h1>
    <p>KomikVault 21+ menghormati hak cipta. Kami tidak meng-host file komik; katalog hanya berisi metadata dan pratinjau dari sumber publik.</p>
    <h2>Jika kamu pemegang hak cipta</h2>
    <p>Kirim pemberitahuan resmi berisi: judul karya, URL halaman di KomikVault 21+, bukti kepemilikan atau kuasa, dan informasi kontak yang bisa dihubungi. Kami tindak lanjuti maksimal 2×24 jam kerja.</p>
    <h2>Lapor lebih cepat</h2>
    <p>Gunakan tombol <a href="#" data-lapor="lain">Lapor → Lainnya</a> di footer, atau kirim lewat halaman <a href="/tentang">Tentang</a>.</p>
    
    <div class="stact"><a class="prof-btn" href="/">Kembali ke Home</a></div>
  </div>`;
}

function viewMasuk(tab){
  const daftar = tab === 'daftar';
  return `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-head">
        <span class="auth-logo" aria-hidden="true">KV</span>
        <h1>${daftar ? 'Buat akun Vault' : 'Masuk ke Vault'}</h1>
        <p>${daftar ? 'Simpan bookmark & readlist kamu — baca lanjut kapan aja.' : 'Lanjut baca, simpan bookmark, dan rapiin readlist kamu.'}</p>
      </div>
      <div class="auth-tabs" role="tablist">
        <a href="/masuk" role="tab" aria-selected="${!daftar}" class="${!daftar ? 'on' : ''}">Masuk</a>
        <a href="/masuk/daftar" role="tab" aria-selected="${daftar}" class="${daftar ? 'on' : ''}">Daftar</a>
      </div>
      <form class="auth-form" id="authForm" novalidate>
        ${daftar ? `<div class="lapor-f"><label for="authNama">Nama</label><input id="authNama" placeholder="Nama panggilan" autocomplete="name"></div>` : ''}
        <div class="lapor-f"><label for="authEmail">Email</label><input id="authEmail" type="email" placeholder="nama@email.com" autocomplete="email" inputmode="email"></div>
        <div class="lapor-f"><label for="authPw">Password</label>
          <div class="auth-pw">
            <input id="authPw" type="password" placeholder="Minimal 8 karakter" autocomplete="${daftar ? 'new-password' : 'current-password'}">
            <button type="button" class="auth-mata" id="authMata" aria-label="Tampilkan password" title="Tampilkan password"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg></button>
          </div>
        </div>
        ${daftar ? '' : '<div class="auth-lupa-row"><a class="auth-lupa" href="/masuk/lupa">Lupa password?</a></div>'}
        <span class="lapor-err" id="authErr" role="alert"></span>
        <button type="submit" class="auth-kirim">${daftar ? 'Buat akun' : 'Masuk'}</button>
      </form>
      <div class="auth-alt"><span>atau</span></div>
      <button type="button" class="auth-google" id="authGoogle">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.4a4.6 4.6 0 01-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.2z" fill="#4285f4"/><path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0012 22z" fill="#34a853"/><path d="M6.4 14a6 6 0 010-3.9V7.5H3.1a10 10 0 000 9l3.3-2.5z" fill="#fbbc05"/><path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 003.1 7.5l3.3 2.6C7.2 7.6 9.4 5.9 12 5.9z" fill="#ea4335"/></svg>
        Lanjut dengan Google
      </button>
      <p class="auth-note">Password di-hash, sesi login tersimpan aman di cookie httpOnly.</p>
    </div>
  </div>`;
}


function viewLupa(){
  return `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-head">
        <span class="auth-logo" aria-hidden="true">KV</span>
        <h1>Lupa password?</h1>
        <p>Masukkan email akun kamu — kami kirim tautan buat bikin password baru.</p>
      </div>
      <form class="auth-form" id="lupaForm" novalidate>
        <div class="lapor-f"><label for="lupaEmail">Email</label><input id="lupaEmail" type="email" placeholder="nama@email.com" autocomplete="email" inputmode="email"></div>
        <span class="lapor-err" id="lupaErr" role="alert"></span>
        <button type="submit" class="auth-kirim">Kirim tautan reset</button>
      </form>
      <p class="auth-note"><a href="/masuk">← Kembali ke halaman masuk</a></p>
    </div>
  </div>`;
}
function viewReset(token){
  return `
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="auth-head">
        <span class="auth-logo" aria-hidden="true">KV</span>
        <h1>Bikin password baru</h1>
        <p>Minimal 8 karakter. Setelah diganti, semua sesi lama otomatis keluar.</p>
      </div>
      <form class="auth-form" id="resetForm" novalidate>
        <div class="lapor-f"><label for="resetPw">Password baru</label>
          <div class="auth-pw">
            <input id="resetPw" type="password" placeholder="Minimal 8 karakter" autocomplete="new-password">
            <button type="button" class="auth-mata" id="resetMata" aria-label="Tampilkan password"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg></button>
          </div>
        </div>
        <div class="lapor-f"><label for="resetPw2">Ulangi password</label><input id="resetPw2" type="password" placeholder="Ketik ulang" autocomplete="new-password"></div>
        <span class="lapor-err" id="resetErr" role="alert"></span>
        <button type="submit" class="auth-kirim">Simpan password</button>
      </form>
      <p class="auth-note"><a href="/masuk">← Kembali ke halaman masuk</a></p>
    </div>
  </div>`;
}

const META_DESK = document.querySelector('meta[name="description"]');
const setAttr = (id, val, attr = 'content') => { const el = document.getElementById(id); if (el) el.setAttribute(attr, val); };
const OG_DEFAULT = location.origin + '/img/covers/mangadex-under-the-oak-tree.webp';
function aturMeta(page, p){
  const x = p[1] ? bySlug(p[1]) : null;
  let ttl = 'KomikVault 21+ — Baca Komik 21+ (Manhwa, Manga, Manhua) Dewasa Bahasa Indonesia';
  let desk = 'Baca komik 21+ / manhwa dewasa bahasa Indonesia gratis: manhwa, manhua, manga 21+ update tiap hari di KomikVault 21+.';
  let jenis = 'website', gambar = OG_DEFAULT, ld = null;
  const url = location.origin + location.pathname;
  if (page === 'browse'){
    ttl = 'Browse Komik 21+ — Manhwa, Manga, Manhua Dewasa Bahasa Indonesia | KomikVault 21+';
    desk = `Jelajahi ${DATA.length} judul manhwa, manhua, manga 21+ (dewasa) bahasa Indonesia di KomikVault 21+.`;
    ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Daftar Komik', url };
  } else if (page === 'manga' && x){
    ttl = `${x.t} — Baca ${x.ty} 21+ Dewasa Bahasa Indonesia | KomikVault 21+`;
    desk = (x.desc_id || x.desc || `Baca ${x.t} (${x.ty}) lengkap di KomikVault 21+.`).slice(0, 155);
    jenis = 'article';
    if (x.img) gambar = new URL(x.img, location.origin).href;
    ld = { '@context': 'https://schema.org', '@type': 'Book', name: x.t,
      alternateName: (x.alts || []).map(a => a.t).slice(0, 12),
      description: x.desc_id || x.desc || '', image: gambar,
      genre: x.tags || [], author: x.author ? { '@type': 'Person', name: x.author } : undefined,
      inLanguage: 'id', url, bookFormat: 'https://schema.org/EBook' };
    if (x.rating) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: x.rating, bestRating: 10, ratingCount: Math.max(1, x.follows || 1) };
  } else if (page === 'read' && x){
    const ch = p[2] || 1;
    ttl = `${x.t} Chapter ${ch} — Baca ${x.ty} 21+ Bahasa Indonesia | KomikVault 21+`;
    desk = `Baca ${x.t} chapter ${ch} ${x.ty} 21+ bahasa Indonesia gratis di KomikVault 21+.`;
    jenis = 'article';
    if (x.img) gambar = new URL(x.img, location.origin).href;
    ld = { '@context': 'https://schema.org', '@type': 'Chapter', name: `${x.t} Chapter ${ch}`,
      isPartOf: { '@type': 'Book', name: x.t }, url, inLanguage: 'id' };
  } else if (page === 'bookmarks'){ ttl = 'Bookmarks — KomikVault 21+'; desk = 'Komik yang kamu simpan di KomikVault 21+.'; }
  else if (page === 'profile'){ ttl = 'Profil — KomikVault 21+'; desk = 'Profil pembaca KomikVault 21+.'; }
  else if (page === 'masuk'){ ttl = (p[1] === 'daftar' ? 'Daftar Akun' : p[1] === 'lupa' ? 'Lupa Password' : 'Masuk') + ' — KomikVault 21+'; desk = 'Masuk atau daftar akun KomikVault 21+ buat simpan bookmark & komentar.'; }
  else if (page === 'reset'){ ttl = 'Reset Password — KomikVault 21+'; desk = 'Bikin password baru untuk akun KomikVault 21+ kamu.'; }
  else if (page === 'premium'){ ttl = 'Vault Pass — Fitur Premium | KomikVault 21+'; desk = 'Bebas iklan, auto-scroll reader, badge VIP, dan fitur premium lain di KomikVault 21+.'; }
  else if (page === 'tentang'){ ttl = 'Tentang — KomikVault 21+'; desk = 'Tentang KomikVault 21+.'; }
  else if (page === 'dmca'){ ttl = 'DMCA & Hak Cipta — KomikVault 21+'; desk = 'Kebijakan DMCA dan hak cipta KomikVault 21+.'; }
  else if (page === '404'){ ttl = 'Halaman tidak ditemukan — KomikVault 21+'; desk = 'Halaman yang kamu cari tidak ada.'; }
  document.title = ttl;
  let rm = document.querySelector('meta[name="robots"]');
  if (!rm){ rm = document.createElement('meta'); rm.name = 'robots'; document.head.appendChild(rm); }
  rm.content = page === '404' ? 'noindex,follow' : 'index,follow';
  if (META_DESK) META_DESK.setAttribute('content', desk);
  setAttr('ogTitle', ttl); setAttr('ogDesc', desk); setAttr('ogUrl', url); setAttr('ogType', jenis); setAttr('ogImg', gambar);
  setAttr('twTitle', ttl); setAttr('twDesc', desk); setAttr('twImg', gambar);
  const can = document.getElementById('canon'); if (can) can.setAttribute('href', url);
  let sc = document.getElementById('ldjson');
  if (!sc){ sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.id = 'ldjson'; document.head.appendChild(sc); }
  sc.textContent = JSON.stringify(ld || { '@context': 'https://schema.org', '@type': 'WebSite', name: 'KomikVault 21+', url, inLanguage: 'id' });
}

/* ---------- router ---------- */
function route(){
  document.querySelectorAll('.rset.open').forEach(e => e.classList.remove('open'));
  if (typeof tutupChm === 'function') tutupChm();
  if (document.__rkey){ document.removeEventListener('keydown', document.__rkey); document.__rkey = null; }
  if (document.__rscroll){ window.removeEventListener('scroll', document.__rscroll); document.__rscroll = null; }
  if (typeof autoTimer !== 'undefined' && autoTimer){ cancelAnimationFrame(autoRaf); autoTimer = null; }
  document.__rnextShown = false;
  if (document.__premTimer){ clearInterval(document.__premTimer); document.__premTimer = null; }
  if (document.__premPoll){ clearInterval(document.__premPoll); document.__premPoll = null; }
  const __rEl = document.querySelector('.reader'); if (__rEl && __rEl.__io){ __rEl.__io.disconnect(); }
  if (location.hash.startsWith('#/') || location.hash.startsWith('#!')) history.replaceState(null, '', '/' + location.hash.replace(/^#!?\/?/, ''));
  const hpath = location.pathname.replace(/^\/+|\/+$/g, '');
  document.__hq = new URLSearchParams(location.search);
  const p = hpath ? hpath.split('/').filter(Boolean) : [];
  let html = '', crumb = 'home';
  if (p.length === 0) html = viewHome();
  else if (p[0] === 'browse'){
    let tipenya = false;
    if (p[1]){ const t = decodeURIComponent(p[1]).toLowerCase();
      if (t === '21+' || ['manhwa','manhua','manga'].includes(t)){ state.type = t; state.page = 1; tipenya = true; }
    }
    if (p[1] && !tipenya && !p[1].match(/^\d+$/)){ html = view404(); crumb = ''; p[0] = '404'; }
    else { html = viewBrowse(); crumb = 'browse'; } }
  else if (p[0] === 'bookmarks'){ html = viewBookmarks(); crumb = 'bookmarks'; }
  else if (p[0] === 'profile'){ html = viewProfile(); crumb = 'profile'; }
  else if (p[0] === 'masuk'){ html = p[1] === 'lupa' ? viewLupa() : viewMasuk(p[1]); crumb = ''; }
  else if (p[0] === 'reset'){ html = viewReset(decodeURIComponent(p[1] || '')); crumb = ''; }
  else if (p[0] === 'tentang'){ html = viewTentang(); crumb = ''; }
  else if (p[0] === 'dmca'){ html = viewDmca(); crumb = ''; }
  else if (p[0] === 'premium'){ html = viewPremium(); crumb = ''; }
  else if (p[0] === '404' || (p[0] === 'manga' && !bySlug(p[1])) || (p[0] === 'read' && !bySlug(p[1]))){ html = view404(); crumb = ''; p[0] = '404'; }
  else if (p[0] === 'manga' && p[1]){ if (state.seriesSlug !== p[1]){ state.seriesSlug = p[1]; state.tab = 'overview'; } html = viewSeries(p[1]); crumb = 'browse'; }
  else if (p[0] === 'read' && p[1]){
    if (!(window.CHAPTERS || {})[p[1]] && !(window.__chLoad || {})[p[1]]){
      (window.__chLoad = window.__chLoad || {})[p[1]] = 1;
      fetch('/data/chapters/' + p[1] + '.json').then(r => r.ok ? r.json() : {}).then(j => {
        (window.CHAPTERS = window.CHAPTERS || {})[p[1]] = j;
        if (location.pathname.indexOf('/read/' + p[1]) >= 0 || location.hash.indexOf('/read/' + p[1]) >= 0) route();
      }).catch(() => {});
    }
    html = viewReader(p[1], p[2]); crumb = 'browse';
  }
  else { html = view404(); crumb = ''; p[0] = '404'; }
  app.innerHTML = html;
  aktifkanIklan();
  document.querySelectorAll('#topnav a,#botnav a').forEach(a => { const aktif = a.dataset.r === crumb; a.classList.toggle('on', aktif); if (aktif) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  window.scrollTo({top:0, left:0, behavior:'instant'});
  if (!p.length) wireHero(); else if (heroTimer){ clearInterval(heroTimer); heroTimer = null; }
  segarkanMasuk();
  aturMeta(p[0], p);
  bindView(p[0]);
  terapkanAdblock(p[0]);
}
function bindView(page){
  if (!page){
    const rr = document.getElementById('rankRow');
    if (rr){
      rr.addEventListener('scroll', () => requestAnimationFrame(segarRankNav), {passive: true});
      segarRankNav();
    }
  }
  if (page === 'premium'){
    const segar = () => {
      document.querySelectorAll('.paket').forEach(b => { const on = b.dataset.paket === paketDipilih; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      document.querySelectorAll('.met').forEach(b => { const on = b.dataset.met === metodeDipilih; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      const tt = document.getElementById('premTotal'); if (tt) tt.textContent = rupiah(PAKET[paketDipilih].harga);
    };
    document.querySelectorAll('.paket').forEach(b => b.addEventListener('click', () => { paketDipilih = b.dataset.paket; segar(); }));
    document.querySelectorAll('.met').forEach(b => b.addEventListener('click', () => { metodeDipilih = b.dataset.met; segar(); }));
    const tombolBayar = document.getElementById('premBayarBtn');
    if (tombolBayar) tombolBayar.addEventListener('click', async () => {
      const asalnya = tombolBayar.textContent;
      tombolBayar.disabled = true; tombolBayar.textContent = 'Menyiapkan pembayaran…';
      try {
        const j = await api('/vip/order', 'POST', { paket: paketDipilih, metode: metodeDipilih });
        if (j.redirect_url){ location.href = j.redirect_url; return; }
        tampilkanInvoice(j);
      } catch(e){
        tombolBayar.disabled = false; tombolBayar.textContent = asalnya;
        toast(e.message || 'Gagal membuat order.');
      }
    });
    return;
  }
  if (page === 'masuk'){
    if (!document.getElementById('authForm')){
      const lf = document.getElementById('lupaForm');
      if (lf){
        const em = document.getElementById('lupaEmail'), er = document.getElementById('lupaErr');
        em.addEventListener('input', () => { er.textContent = ''; em.classList.remove('galat'); });
        lf.addEventListener('submit', async e => {
          e.preventDefault(); er.textContent = '';
          const email = em.value.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){ er.textContent = 'Format email belum benar.'; em.classList.add('galat'); em.focus(); return; }
          const b = lf.querySelector('.auth-kirim'); b.disabled = true; b.textContent = 'Mengirim…';
          try {
            await api('/auth/lupa', 'POST', { email });
            lf.innerHTML = `<div class="auth-sukses"><b>Tautan sudah dikirim</b><span>Kalau email itu terdaftar, tautan reset password sudah masuk ke inbox (berlaku 1 jam). Cek folder spam juga ya.</span></div>`;
          } catch(err2){ er.textContent = err2.message || 'Gagal. Coba lagi.'; b.disabled = false; b.textContent = 'Kirim tautan reset'; }
        });
      }
      return;
    }
    const f = document.getElementById('authForm');
    const daftar = !!document.getElementById('authNama');
    const err = document.getElementById('authErr');
    const pw = document.getElementById('authPw');
    const emailInp = document.getElementById('authEmail');
    document.getElementById('authMata').addEventListener('click', () => {
      const lihat = pw.type === 'password';
      pw.type = lihat ? 'text' : 'password';
      document.getElementById('authMata').setAttribute('aria-label', lihat ? 'Sembunyikan password' : 'Tampilkan password');
    });
    pw.addEventListener('input', () => { err.textContent = ''; pw.classList.remove('galat'); });
    emailInp.addEventListener('input', () => { err.textContent = ''; emailInp.classList.remove('galat'); });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const namaInp = daftar ? document.getElementById('authNama') : null;
      const nama = namaInp ? namaInp.value.trim() : '';
      const email = emailInp.value.trim().toLowerCase();
      const pass = pw.value;
      err.textContent = ''; emailInp.classList.remove('galat'); pw.classList.remove('galat');
      if (daftar && nama.length < 2){ err.textContent = 'Nama minimal 2 karakter.'; namaInp.classList.add('galat'); namaInp.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){ err.textContent = 'Format email belum benar.'; emailInp.classList.add('galat'); emailInp.focus(); return; }
      if (pass.length < 8){ err.textContent = 'Password minimal 8 karakter.'; pw.classList.add('galat'); pw.focus(); return; }
      const tombol = f.querySelector('.auth-kirim');
      if (tombol) tombol.disabled = true;
      try {
        await api(daftar ? '/register' : '/login', 'POST', daftar ? { nama, email, password: pass } : { email, password: pass });
        await muatSesi();
        segarkanMasuk();
        toast(daftar ? `Akun dibuat — selamat datang, ${nama}` : `Selamat datang lagi, ${(SESI.user && SESI.user.nama) || ''}`);
        go('/profile');
      } catch(err2){
        err.textContent = err2.message || 'Gagal. Coba lagi.';
        if (tombol) tombol.disabled = false;
        const inpSalah = /email/i.test(err2.message || '') ? emailInp : pw;
        inpSalah.classList.add('galat'); inpSalah.focus();
      }
    });
    const gBtn = document.getElementById('authGoogle');
    if (gBtn){
      if (!SESI.google){
        gBtn.disabled = true;
        gBtn.title = 'Login Google belum aktif — Client ID belum diisi di server';
      }
      gBtn.addEventListener('click', () => { location.href = '/api/auth/google'; });
    }
    return;
  }
  if (page === 'reset'){
    const f = document.getElementById('resetForm'); if (!f) return;
    const token = decodeURIComponent(location.pathname.split('/')[2] || '');
    const pw = document.getElementById('resetPw'), pw2 = document.getElementById('resetPw2'), er = document.getElementById('resetErr');
    document.getElementById('resetMata').addEventListener('click', () => { const s = pw.type === 'password'; pw.type = s ? 'text' : 'password'; pw2.type = pw.type; });
    [pw, pw2].forEach(i => i.addEventListener('input', () => { er.textContent = ''; i.classList.remove('galat'); }));
    f.addEventListener('submit', async e => {
      e.preventDefault(); er.textContent = '';
      if (pw.value.length < 8){ er.textContent = 'Password minimal 8 karakter.'; pw.classList.add('galat'); pw.focus(); return; }
      if (pw.value !== pw2.value){ er.textContent = 'Password ulangan belum sama.'; pw2.classList.add('galat'); pw2.focus(); return; }
      const b = f.querySelector('.auth-kirim'); b.disabled = true; b.textContent = 'Menyimpan…';
      try { await api('/auth/reset', 'POST', { token, password: pw.value }); toast('Password berhasil diganti — silakan masuk'); go('/masuk'); }
      catch(err2){ er.textContent = err2.message || 'Gagal.'; b.disabled = false; b.textContent = 'Simpan password'; }
    });
    return;
  }
  if (page === 'profile'){
    const kl = document.getElementById('btnKeluar');
    if (kl) kl.addEventListener('click', async () => { await AUTH.keluar(); segarkanMasuk(); toast('Kamu sudah keluar'); route(); });
    const bv = document.getElementById('btnVerif');
    if (bv) bv.addEventListener('click', async () => {
      const t = bv.textContent; bv.disabled = true; bv.textContent = 'Mengirim…';
      try { await api('/auth/verify/kirim', 'POST', {}); toast('Email verifikasi dikirim — cek inbox kamu'); bv.textContent = 'Terkirim'; }
      catch(err2){ toast(err2.message || 'Gagal mengirim.'); bv.disabled = false; bv.textContent = t; }
    });
    const ptab = document.querySelector('.ptabs'), pisi = document.getElementById('ptabIsi');
    if (ptab && pisi){
      ptab.addEventListener('click', e => {
        const b = e.target.closest('[data-ptab]'); if (!b) return;
        ptab.querySelectorAll('[data-ptab]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
        pisi.innerHTML = pTabIsi(b.dataset.ptab);
        if (b.dataset.ptab === 'kom' && SESI.user && !SESI.komentar) muatKomentarSaya();
      });
    }
    if (SESI.user) muatKomentarSaya();
    const sn = document.getElementById('setNama');
    if (sn) sn.addEventListener('submit', async e => {
      e.preventDefault();
      const inp = document.getElementById('setNamaIn'), nb = sn.querySelector('button');
      const nama = inp.value.trim();
      if (nama.length < 2){ toast('Nama minimal 2 karakter'); inp.focus(); return; }
      nb.disabled = true;
      try {
        const j = await api('/akun/nama', 'POST', { nama });
        if (SESI.user) SESI.user.nama = j.nama || nama;
        segarkanMasuk(); toast('Nama diperbarui'); route();
      } catch(err2){ toast(err2.message || 'Gagal menyimpan'); nb.disabled = false; }
    });
    const sp = document.getElementById('setPw');
    if (sp) sp.addEventListener('submit', async e => {
      e.preventDefault();
      const er = document.getElementById('setPwErr'), baru = document.getElementById('setPwBaru'), lama = document.getElementById('setPwLama');
      er.textContent = '';
      if (baru.value.length < 8){ er.textContent = 'Password baru minimal 8 karakter.'; baru.focus(); return; }
      const nb = sp.querySelector('button'); nb.disabled = true;
      try {
        await api('/akun/password', 'POST', { lama: lama ? lama.value : '', baru: baru.value });
        if (lama) lama.value = ''; baru.value = '';
        toast('Password diperbarui');
      } catch(err2){ er.textContent = err2.message || 'Gagal.'; }
      nb.disabled = false;
    });
    const ks = document.getElementById('btnKeluarSemua');
    if (ks) ks.addEventListener('click', async () => {
      ks.disabled = true;
      try { await api('/akun/keluar-semua', 'POST', {}); } catch(err2){}
      SESI.user = null; SESI.vip = null; SESI.bookmarks = []; SESI.readlist = []; segarkanMasuk();
      toast('Kamu sudah keluar dari semua perangkat'); go('/masuk');
    });
    const ha = document.getElementById('btnHapusAkun');
    if (ha) ha.addEventListener('click', () => {
      ingatFokus();
      const m = document.getElementById('modal'), v = document.getElementById('veil');
      m.innerHTML = `<div class="modal-box hapus-box">
        <h3>Hapus akun?</h3>
        <p>Tindakan ini permanen. Akun, bookmark, readlist, komentar, dan status Vault Pass akan dihapus.</p>
        <label class="hapus-lab" for="hapusKetik">Ketik <b>HAPUS</b> buat konfirmasi</label>
        <input id="hapusKetik" class="hapus-inp" autocomplete="off" placeholder="HAPUS">
        <div class="row"><button type="button" id="hapusBatal">Batal</button><button type="button" class="danger" id="hapusGo" disabled>Hapus akun</button></div>
      </div>`;
      m.hidden = false; v.hidden = false;
      const inp = document.getElementById('hapusKetik'), goBtn = document.getElementById('hapusGo');
      inp.addEventListener('input', () => { goBtn.disabled = inp.value.trim().toUpperCase() !== 'HAPUS'; });
      document.getElementById('hapusBatal').addEventListener('click', closeModal);
      goBtn.addEventListener('click', async () => {
        goBtn.disabled = true; goBtn.textContent = 'Menghapus…';
        try {
          await api('/akun', 'DELETE');
          closeModal();
          SESI.user = null; SESI.vip = null; SESI.bookmarks = []; SESI.readlist = []; SESI.komentar = null; segarkanMasuk();
          toast('Akun dihapus. Sampai jumpa 👋'); go('/');
        } catch(err2){ toast(err2.message || 'Gagal menghapus.'); goBtn.disabled = false; goBtn.textContent = 'Hapus akun'; }
      });
      inp.focus();
    });
    const q = document.__hq;
    if (q && q.get('verif')){
      toast(q.get('verif') === 'ok' ? 'Email berhasil diverifikasi 🎉' : 'Tautan verifikasi nggak valid atau sudah kedaluwarsa');
      history.replaceState(null, '', '/profile');
      muatSesi().then(segarkanMasuk);
    }
  }
  if (page === 'browse'){
    const q = document.getElementById('bq');
    const mn = document.getElementById('bmin'), od = document.getElementById('border');
    const ubah = () => { state.page = 1; repaintBrowse(); };
    q.addEventListener('input', () => { state.q = q.value; ubah(); });
    document.querySelectorAll('.dwrap').forEach(w => {
      const btn = w.querySelector('.gbtn'), pop = w.querySelector('.dpop'), val = w.querySelector('.dval');
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const buka = !pop.classList.contains('open');
        document.querySelectorAll('.dpop.open, .gpop.open').forEach(o => o.classList.remove('open'));
        document.querySelectorAll('[aria-expanded="true"]').forEach(x => x.setAttribute('aria-expanded', 'false'));
        pop.classList.toggle('open', buka); btn.setAttribute('aria-expanded', String(buka));
      });
      pop.addEventListener('click', e => {
        const o = e.target.closest('.dopt');
        if (!o) return;
        e.stopPropagation();
        const v = o.dataset.v, key = w.dataset.d;
        state[key] = v;
        val.textContent = o.textContent.trim();
        pop.querySelectorAll('.dopt').forEach(x => { x.classList.toggle('on', x === o); x.setAttribute('aria-selected', String(x === o)); });
        pop.classList.remove('open'); btn.setAttribute('aria-expanded', 'false');
        ubah();
      });
    });
    document.addEventListener('click', e => {
      if (e.target.closest('.dwrap') || e.target.closest('.gwrap')) return;
      document.querySelectorAll('.dpop.open, .gpop.open').forEach(o => o.classList.remove('open'));
      document.querySelectorAll('.gbtn[aria-expanded="true"]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    });
    mn.addEventListener('input', () => { state.minch = mn.value; ubah(); });
    const gb = document.getElementById('bgenre'), gp = document.getElementById('gpop');
    const gTxt = document.getElementById('bgenreTxt');
    const tutupGenre = () => { gp.classList.remove('open'); gb.setAttribute('aria-expanded', 'false'); };
    gb.addEventListener('click', e => {
      e.stopPropagation();
      const buka = !gp.classList.contains('open');
      gp.classList.toggle('open', buka); gb.setAttribute('aria-expanded', String(buka));
    });
    gp.addEventListener('click', e => {
      const it = e.target.closest('.gitem');
      if (it){
        const g = it.dataset.g;
        state.genres = state.genres.includes(g) ? state.genres.filter(v => v !== g) : [...state.genres, g];
        it.classList.toggle('on', state.genres.includes(g));
        gTxt.textContent = state.genres.length ? `${state.genres.length} dipilih` : 'Semua';
        state.page = 1; repaintBrowse(); return;
      }
      if (e.target.closest('#greset')){
        state.genres = []; [...gp.querySelectorAll('.gitem')].forEach(b => b.classList.remove('on'));
        gTxt.textContent = 'Semua'; state.page = 1; repaintBrowse();
      }
      e.stopPropagation();
    });
    document.addEventListener('click', e => { if (!e.target.closest('.gwrap')) tutupGenre(); });
    od.addEventListener('click', () => { state.order = state.order === 'asc' ? 'desc' : 'asc';
      od.textContent = state.order === 'asc' ? '↑ Asc' : '↓ Desc'; ubah(); });
    document.getElementById('bpager').addEventListener('click', e => {
      const b = e.target.closest('[data-bp]');
      if (!b || b.disabled) return;
      const tp = Math.max(1, Math.ceil(filtered().length / perBrowse()));
      const v = b.dataset.bp;
      const tujuan = v === 'prev' ? state.page - 1 : v === 'next' ? state.page + 1 : Number(v);
      if (tujuan >= 1 && tujuan <= tp && tujuan !== state.page){
        state.page = tujuan;
        repaintBrowse();
        const y = document.querySelector('.bhead').getBoundingClientRect().top + window.scrollY - 80;
        window.scrollTo({top: y, behavior: 'smooth'});
      }
    });
  }
  if (page === 'read'){
    const el = document.querySelector('.reader');
    if (el){
      const slug = el.dataset.slug, n = Number(el.dataset.ch);
      const x = bySlug(slug);
      try { localStorage.setItem('kvlt:last', JSON.stringify({slug, ch: n, t: Date.now()})); } catch(e){}
      document.querySelectorAll('.reader select.rsel, .reader #rch').forEach(sel => sel.addEventListener('change', () => {
        go(`/read/${slug}/${sel.value}`);
      }));
      const prog = document.getElementById('rprog'), halaman = document.getElementById('rpages');
      const penanda = document.getElementById('rpage');
      const gambar = () => [...document.querySelectorAll('#rpages img')];
      let yLama = window.scrollY, tundaY = 0, naik = 0;
      const ukur = () => {
        const y = window.scrollY;
        if (halaman && prog){
          const r = halaman.getBoundingClientRect(), vh = innerHeight;
          const lewat = Math.min(1, Math.max(0, (-r.top + 40) / Math.max(1, r.height - vh + 40)));
          prog.style.width = Math.round(lewat * 100) + '%';
        }
        if (penanda){
          const im = gambar();
          if (im.length && im[0].complete && im[0].naturalWidth > 0){
            let idx = 1;
            for (let i = 0; i < im.length; i++){ if (im[i].getBoundingClientRect().top <= innerHeight * .5) idx = i + 1; }
            penanda.textContent = `${idx} / ${im.length}`;
            const p2 = document.getElementById('rpage2'); if (p2) p2.textContent = `${idx} / ${im.length}`;
          }
        }
        if (RSET.autonext && x && n < (x.ch || 1) && (window.innerHeight + y) >= document.documentElement.scrollHeight - 6){
          if (!document.__rnextShown){ document.__rnextShown = true; setTimeout(() => { go(`/read/${slug}/${n + 1}`); }, 700); }
        }
        if (y > yLama + 4 && y > 140) el.classList.add('chrome-sembunyi');
        if (y < 24 && !autoTimer) el.classList.remove('chrome-sembunyi');
        yLama = y;
      };
      const setBtn = document.getElementById('rSet');
      if (setBtn) setBtn.addEventListener('click', bukaRset);
      const clBtn = document.getElementById('rChList');
      if (clBtn) clBtn.addEventListener('click', () => bukaChList(slug, n));
      const downBtn = document.getElementById('rDown');
      if (downBtn) downBtn.addEventListener('click', () => window.scrollBy({top: Math.round(innerHeight * .9), behavior: 'smooth'}));
      const totalCh = x ? Math.max(1, x.ch || 1) : 1;
      const toggleChm = (e) => {
        e.stopPropagation();
        chmEl.classList.contains('open') ? tutupChm() : bukaChm(slug, n, totalCh, e.currentTarget);
      };
      const chBtn = document.getElementById('rChBtn');
      if (chBtn) chBtn.addEventListener('click', toggleChm);
      const bbCh = document.getElementById('rBbCh');
      if (bbCh) bbCh.addEventListener('click', toggleChm);
      const comBtn = document.getElementById('rComment');
      if (comBtn){ komAktif = { slug, ch: n }; muatKomentar(slug, n, false); comBtn.addEventListener('click', () => bukaKomentar(slug, n)); }
      const rendEl = document.querySelector('.rend');
      if (rendEl && 'IntersectionObserver' in window){
        new IntersectionObserver(es => el.classList.toggle('rend-kelihatan', es[0].isIntersecting), {threshold: 0.05}).observe(rendEl);
      }
      const autoBtn0 = document.getElementById('rAuto');
      const autoBtn = document.getElementById('rAuto');
      if (autoBtn) autoBtn.addEventListener('click', () => {
        autoScroll(!autoTimer);
        if (autoTimer) toast('Auto scroll aktif');
      });
      terapkanRset();
      const pgEl = document.getElementById('rpages');
      if (pgEl) pgEl.addEventListener('click', e => {
        if (!RSET.klik || !el.classList.contains('mode-strip') || e.target.closest('a,button,.ad-slot')) return;
        const arah = e.clientY < innerHeight / 2 ? -1 : 1;
        window.scrollBy({top: arah * Math.round(innerHeight * .88), behavior: 'smooth'});
      });
      window.addEventListener('scroll', ukur, {passive: true});
      document.__rscroll = ukur;
      gambar().forEach(im => { if (!im.complete) im.addEventListener('load', ukur, {once: true}); });
      ukur();
      const fab = document.getElementById('rfab');
      if (fab) fab.addEventListener('click', () => { naik = 0; el.classList.remove('chrome-sembunyi'); });
      const keAtas = document.getElementById('rTop');
      if (keAtas) keAtas.addEventListener('click', () => window.scrollTo({top: 0, behavior: 'smooth'}));
      const layar = document.getElementById('rFull');
      if (layar) layar.addEventListener('click', () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.();
      });
      const bagikan = document.getElementById('rShare');
      if (bagikan) bagikan.addEventListener('click', () => bukaShare(location.href, `${x ? x.t : ''} · Chapter ${n}`));
      const akhir = document.querySelector('.rend');
      if (akhir && 'IntersectionObserver' in window){
        const io = new IntersectionObserver(es => es.forEach(en => el.classList.toggle('di-akhir', en.isIntersecting)), {threshold: .35});
        io.observe(akhir);
        el.__io = io;
      }
      const lapor = document.getElementById('rLapor');
      if (lapor) lapor.addEventListener('click', () => bukaLapor('rusak', `${x ? x.t : ''} · Chapter ${n}`));
      const kunci = e => {
        if (e.target.closest('input,textarea,select')) return;
        if (e.key === 'ArrowLeft' && x && n > 1) go(`/read/${slug}/${n - 1}`);
        if (e.key === 'ArrowRight' && x && n < (x.ch || 1)) go(`/read/${slug}/${n + 1}`);
        if (e.ctrlKey && e.code === 'Space'){ e.preventDefault(); autoScroll(!autoTimer); toast(autoTimer ? 'Auto scroll aktif' : 'Auto scroll berhenti'); }
      };
      document.addEventListener('keydown', kunci);
      document.__rkey = kunci;
    }
  }
  if (page === 'manga'){
    const cq = document.getElementById('chq'), cl = document.getElementById('chList');
    if (cq && cl){
      const sx = bySlug(state.seriesSlug), tot = Math.max(1, (sx && sx.ch) || 1);
      const semua = Array.from({length: tot}, (_, i) => tot - i);
      const gambar = arr => arr.length
        ? arr.map(n => `<a href="/read/${state.seriesSlug}/${n}"><span>Chapter ${n}</span><span>${n === tot ? 'Terbaru' : ''}</span></a>`).join('')
        : `<div class="chnote" style="grid-column:1/-1">Chapter itu nggak ada — coba nomor lain.</div>`;
      cq.addEventListener('input', () => {
        const q = cq.value.replace(/[^0-9]/g, '');
        const arr = q ? semua.filter(n => String(n).includes(q)) : semua;
        cl.innerHTML = gambar(arr);
        const cc = document.getElementById('chcount');
        if (cc) cc.textContent = arr.length === semua.length ? `${tot} chapter` : `${arr.length} dari ${tot} chapter`;
      });
    }
    document.querySelectorAll('#dtabs button').forEach(b => b.addEventListener('click', () => {
      state.tab = b.dataset.tab; route();
    }));
    const sm = document.getElementById('synMore'), stxt = document.getElementById('synText');
    if (sm && stxt) sm.addEventListener('click', () => {
      const lepas = stxt.classList.toggle('clamp');
      sm.textContent = lepas ? 'View More ▾' : 'Tutup ▴';
    });
    const row = document.getElementById('recRow');
    if (row){
      const cek = () => {
        const kiri = document.querySelector('[data-rec="-1"]'), kanan = document.querySelector('[data-rec="1"]');
        if (kiri) kiri.disabled = row.scrollLeft < 8;
        if (kanan) kanan.disabled = row.scrollLeft + row.clientWidth > row.scrollWidth - 8;
      };
      document.querySelectorAll('.rnav[data-rec]').forEach(b => b.addEventListener('click', () => {
        const card = row.querySelector('.rcard');
        const lebar = (card ? card.getBoundingClientRect().width : 176) + 10;
        row.scrollBy({left: Number(b.dataset.rec) * lebar * 3, behavior: 'smooth'});
        setTimeout(cek, 480);
      }));
      cek();
    }
  }
}



/* ---------- fokus & Esc untuk semua lapisan (modal, sheet, menu) ---------- */
let fokusAwal = null, lapisanTadi = false;
function ingatFokus(){
  const a = document.activeElement;
  if (a && a !== document.body && !a.closest('.lapor,.rset,.sh,.chmenu,#cmdk')){ fokusAwal = a; lapisanTadi = true; }
}
function pulihkanFokus(){
  const a = fokusAwal; fokusAwal = null; lapisanTadi = false;
  if (a && document.contains(a) && a.focus){ try{ a.focus({preventScroll: true}); }catch(e){} }
}
function adaLapisanTerbuka(){
  return !!(document.querySelector('.lapor.open,.rset.open,#chmenu.open') ||
    !document.getElementById('cmdk').hidden ||
    !document.getElementById('veil').hidden);
}
function tutupLapisan(){
  if (!document.getElementById('cmdk').hidden){ closeCmdk(); pulihkanFokus(); return; }
  const rset = document.querySelector('.rset.open');
  if (rset){ rset.classList.remove('open'); pulihkanFokus(); return; }
  if (typeof laporEl !== 'undefined' && laporEl.classList.contains('open')){ laporEl.classList.remove('open'); pulihkanFokus(); return; }
  if (typeof chmEl !== 'undefined' && chmEl.classList.contains('open')){ tutupChm(); pulihkanFokus(); return; }
  const veil = document.getElementById('veil');
  if (veil && !veil.hidden){ closeModal(); pulihkanFokus(); }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape'){ tutupLapisan(); } });
document.addEventListener('click', () => setTimeout(() => { if (lapisanTadi && !adaLapisanTerbuka()) pulihkanFokus(); }, 0));

/* ---------- modal lapor ---------- */
const laporEl = document.createElement("div");
laporEl.className = "lapor";
laporEl.innerHTML = `
  <div class="lapor-card" role="dialog" aria-modal="true" aria-label="Lapor masalah">
    <div class="lapor-top">
      <span class="lapor-ikon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/></svg></span>
      <div class="lapor-ttl"><b id="laporJudul">Lapor masalah</b><p id="laporSub">Bantu kami perbaiki — laporanmu kami cek.</p></div>
      <button class="lapor-x" id="laporTutup" type="button" aria-label="Tutup"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <div class="lapor-isi">
      <div class="lapor-jenis" id="laporJenis" role="group" aria-label="Jenis laporan">
        <button type="button" class="is-on" data-j="rusak"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/><path d="M4 15l4-3 4 3 3-2 5 4"/><circle cx="9" cy="9.5" r="1.4"/></svg><span>Chapter rusak</span></button>
        <button type="button" data-j="request"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Request komik</span></button>
        <button type="button" data-j="lain"><svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/></svg><span>Lainnya</span></button>
      </div>
      <div class="lapor-f">
        <label for="laporSasaran" id="laporLab">Judul komik atau link chapter</label>
        <input id="laporSasaran" placeholder="mis. Chainsaw Man · Chapter 10" autocomplete="off">
        <span class="lapor-err" id="laporErr" role="alert"></span>
      </div>
      <div class="lapor-f">
        <label for="laporPesan"><span id="laporLab2">Detail</span> <em>opsional</em></label>
        <textarea id="laporPesan" rows="3" placeholder="Ceritakan masalahnya — gambar tidak muncul, chapter kelewat, atau judul yang mau diminta"></textarea>
      </div>
      <button class="lapor-kirim" id="laporKirim" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg><span>Kirim laporan</span></button>
      <p class="lapor-note">Laporan langsung masuk ke antrean tim KomikVault 21+.</p>
    </div>
    <div class="lapor-sukses" aria-live="polite">
      <span class="lapor-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <b id="laporOkTtl">Laporan terkirim</b>
      <p id="laporOkSub">Makasih — laporanmu segera kami cek.</p>
      <div class="lapor-sukses-aksi">
        <button type="button" id="laporLagi">Kirim lagi</button>
        <button type="button" id="laporSelesai">Tutup</button>
      </div>
    </div>
  </div>`;
document.body.appendChild(laporEl);
let jenisLapor = "rusak";
let prefillLapor = "";
const laporCard = laporEl.querySelector(".lapor-card");
const LAPOR_TEKS = {
  rusak: {
    ttl: "Lapor masalah", sub: "Bantu kami perbaiki — laporanmu kami cek.",
    lab: "Judul komik atau link chapter", ph: "mis. Chainsaw Man · Chapter 10",
    lab2: "Detail", ph2: "Ceritakan masalahnya — gambar tidak muncul, chapter kelewat, halaman kosong…",
    btn: "Kirim laporan", ok: "Laporan terkirim", okSub: "Makasih — laporanmu segera kami cek.",
    err: "Isi judul komik atau link chapter dulu."
  },
  request: {
    ttl: "Request komik", sub: "Cari judul yang belum ada di Vault? Kasih tahu kami.",
    lab: "Judul komik yang kamu cari", ph: "mis. Solo Leveling · manhwa",
    lab2: "Judul lain, penulis, atau link referensi", ph2: "Opsional — mis. judul alternatif, nama author, atau link sumbernya",
    btn: "Kirim request", ok: "Request terkirim", okSub: "Makasih — request-mu kami cek buat ditambahin.",
    err: "Tulis judul komik yang mau diminta dulu."
  },
  lain: {
    ttl: "Lainnya", sub: "Saran, masukan, atau hal lain — tulis di sini.",
    lab: "Judul komik atau topik", ph: "Opsional — mis. Chainsaw Man",
    lab2: "Pesan", ph2: "Tulis saran atau masukannya di sini…",
    btn: "Kirim pesan", ok: "Pesan terkirim", okSub: "Makasih — masukannya kami baca.",
    err: "Tulis dulu saran atau masukannya."
  }
};
function isiLapor(j){
  if (!LAPOR_TEKS[j]) j = "rusak";
  jenisLapor = j;
  const t = LAPOR_TEKS[j];
  laporEl.querySelectorAll("#laporJenis button").forEach(b => b.classList.toggle("is-on", b.dataset.j === j));
  laporEl.classList.toggle("j-request", j === "request");
  document.getElementById("laporJudul").textContent = t.ttl;
  document.getElementById("laporSub").textContent = t.sub;
  document.getElementById("laporLab").textContent = t.lab;
  document.getElementById("laporLab2").textContent = t.lab2;
  document.getElementById("laporOkTtl").textContent = t.ok;
  document.getElementById("laporOkSub").textContent = t.okSub;
  document.querySelector("#laporKirim span").textContent = t.btn;
  const inp = document.getElementById("laporSasaran"), ta = document.getElementById("laporPesan");
  inp.placeholder = t.ph; ta.placeholder = t.ph2;
  if (j === "request") inp.required = true;
}
laporEl.addEventListener("click", e => {
  if (e.target === laporEl || e.target.closest("#laporTutup") || e.target.closest("#laporSelesai")){ laporEl.classList.remove("open"); return; }
  if (e.target.closest("#laporLagi")){ laporCard.classList.remove("sukses"); return; }
  const j = e.target.closest("[data-j]");
  if (j){
    const ke = j.dataset.j;
    if (ke === jenisLapor) return;
    isiLapor(ke);
    const inp = document.getElementById("laporSasaran");
    inp.value = ke === "rusak" && !inp.value.trim() ? (prefillLapor || "") : (ke === "rusak" ? inp.value : "");
    if (ke !== "rusak" && inp.value === prefillLapor) inp.value = "";
    document.getElementById("laporPesan").value = "";
    document.getElementById("laporErr").textContent = "";
    inp.classList.remove("galat");
    return;
  }
  if (e.target.closest("#laporKirim")){
    const inp = document.getElementById("laporSasaran"), err = document.getElementById("laporErr");
    const sasaran = inp.value.trim(), pesan = document.getElementById("laporPesan").value.trim();
    if (!sasaran && jenisLapor !== "lain"){
      err.textContent = LAPOR_TEKS[jenisLapor].err;
      inp.classList.add("galat"); inp.focus(); return;
    }
    if (!sasaran && !pesan){ err.textContent = LAPOR_TEKS[jenisLapor].err; inp.classList.add("galat"); return; }
    api("/lapor", "POST", { jenis: jenisLapor, sasaran, pesan }).catch(() => {});
    inp.value = ""; document.getElementById("laporPesan").value = "";
    err.textContent = ""; inp.classList.remove("galat");
    laporCard.classList.add("sukses");
    return;
  }
});
document.getElementById("laporSasaran").addEventListener("input", e => {
  e.target.classList.remove("galat"); document.getElementById("laporErr").textContent = "";
});
function bukaLapor(j = "rusak", judul = ""){
  ingatFokus();
  laporCard.classList.remove("sukses");
  document.getElementById("laporErr").textContent = "";
  document.getElementById("laporSasaran").classList.remove("galat");
  isiLapor(j);
  const inp = document.getElementById("laporSasaran");
  prefillLapor = j === "rusak" ? (judul || "") : "";
  inp.value = prefillLapor;
  if (j !== "rusak") document.getElementById("laporPesan").value = "";
  laporEl.classList.add("open");
}

/* ---------- aksi global (delegasi) ---------- */
document.addEventListener('click', e => {
  const lp = e.target.closest('[data-lapor]');
  if (lp){ e.preventDefault(); bukaLapor(lp.dataset.lapor); return; }
  const bm = e.target.closest('[data-bm]');
  if (bm){ toggleBookmark(bm.dataset.bm).then(on => { bm.classList.toggle('on', on); bm.textContent = on ? '★ Tersimpan' : '☆ Bookmark'; }); return; }
  const rl = e.target.closest('[data-rl]');
  if (rl){ toggleReadlist(rl.dataset.rl).then(on => { rl.classList.toggle('on', on); rl.textContent = on ? '✓ Di readlist' : '+ Readlist'; }); return; }
  const rd = e.target.closest('[data-read]');
  if (rd){ const x = bySlug(rd.dataset.read); go(`/read/${rd.dataset.read}/${rd.dataset.ch || x.ch}`); return; }
  const sh = e.target.closest('[data-share]');
  if (sh){
    const url = location.origin + '/manga/' + sh.dataset.share;
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Link disalin'), () => toast(url));
    else toast(url);
    return;
  }
  if (e.target.closest('#btnMasuk')){ go(AUTH.user() ? '/profile' : '/masuk'); return; }
  if (e.target.closest('#btnKeluar')){ AUTH.keluar().then(() => { segarkanMasuk(); toast('Kamu sudah keluar'); go('/profile'); }); return; }
  if (e.target.closest('#btnPremium')){ go('/premium'); return; }
  if (e.target.id === 'veil'){ closeModal(); }
  const per = e.target.closest('[data-periode]');
  if (per){ toast('Belum aktif — preview'); return; }
});
document.addEventListener('change', e => {
  if (e.target.matches('.rtool select')){
    const slug = document.querySelector('.reader')?.dataset.slug || '';
    go(`/read/${slug}/${e.target.value}`);
  }
});

/* ---------- modal ---------- */
function gerbangVip(fitur){
  ingatFokus();
  const m = document.getElementById('modal'), v = document.getElementById('veil');
  m.innerHTML = `<div class="modal-box vip-gate">
    <span class="vip-badge">VAULT PASS</span>
    <h3>${esc(fitur)} itu fitur premium</h3>
    <p>Buka di Vault Pass: bebas iklan, badge VIP, prioritas komentar, dan auto-scroll reader.</p>
    <ul><li>Bebas iklan</li><li>Badge VIP di komentar</li><li>Prioritas komentar</li><li>Auto-scroll reader</li></ul>
    <div class="row"><button type="button" id="gateNanti">Nanti saja</button><a class="primary" href="/premium" id="gateLihat">Lihat paket</a></div>
  </div>`;
  m.hidden = false; v.hidden = false;
  document.getElementById('gateNanti').addEventListener('click', closeModal);
  document.getElementById('gateLihat').addEventListener('click', closeModal);
}
function openPremium(){ gerbangVip('Vault Pass'); }
function closeModal(){
  document.getElementById('modal').hidden = true;
  document.getElementById('veil').hidden = true;
}

/* ---------- crtl+k ---------- */
const cmdk = document.getElementById('cmdk'), cmdkQ = document.getElementById('cmdkQ'), cmdkList = document.getElementById('cmdkList');
let cmdkSel = 0, cmdkHits = [];
function openCmdk(){
  if (cmdk.hidden) ingatFokus();
  cmdk.hidden = false; cmdkQ.value = ''; cmdkHits = DATA.slice(0, 8); renderCmdk(); cmdkQ.focus();
}
function closeCmdk(){ cmdk.hidden = true; }
function renderCmdk(){
  cmdkList.innerHTML = cmdkHits.length
    ? cmdkHits.map((x, i) => `<a href="/manga/${x.slug}" class="${i===cmdkSel?'sel':''}" data-cm="${i}">
        <img src="${x.img}" alt="${esc(x.t)}"><span><b>${esc(x.t)}</b><span>${x.ty} · Ch. ${x.ch}</span></span></a>`).join('')
    : `<div class="cmdk-empty">Tidak ada judul yang cocok.</div>`;
}
cmdkQ.addEventListener('input', () => {
  const q = cmdkQ.value.trim().toLowerCase();
  cmdkHits = q ? DATA.filter(x => cocokCari(x, q)).slice(0, 10) : DATA.slice(0, 8);
  cmdkSel = 0; renderCmdk();
});
cmdk.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown'){ e.preventDefault(); cmdkSel = Math.min(cmdkSel + 1, cmdkHits.length - 1); renderCmdk(); }
  else if (e.key === 'ArrowUp'){ e.preventDefault(); cmdkSel = Math.max(cmdkSel - 1, 0); renderCmdk(); }
  else if (e.key === 'Enter'){ const hit = cmdkHits[cmdkSel]; if (hit){ closeCmdk(); go(`/manga/${hit.slug}`); } }
  else if (e.key === 'Escape'){ closeCmdk(); }
});
cmdk.addEventListener('click', e => {
  if (e.target === cmdk) return closeCmdk();
  const it = e.target.closest('[data-cm]');
  if (it){ closeCmdk(); go(`/manga/${cmdkHits[Number(it.dataset.cm)].slug}`); }
});
document.getElementById('btnSearch').addEventListener('click', openCmdk);
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); cmdk.hidden ? openCmdk() : closeCmdk(); }
  if (e.key === 'Escape' && !cmdk.hidden) closeCmdk();
});

document.addEventListener('click', e => {
  const tf = e.target.closest('#tipoTabs .chip');
  if (tf){
    document.querySelectorAll('#tipoTabs .chip').forEach(c => { const on = c === tf;
      c.classList.toggle('is-on', on); c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    filterTipe = tf.dataset.f || null;
    page = 1;
    repaintGrid(false);
    return;
  }
  const pg = e.target.closest('#pager [data-pg]');
  if (pg && !pg.disabled){
    const tp = totalPages();
    const v = pg.dataset.pg;
    const tujuan = v === 'prev' ? page - 1 : v === 'next' ? page + 1 : Number(v);
    if (tujuan >= 1 && tujuan <= tp && tujuan !== page){
      page = tujuan;
      repaintGrid(true);
    }
    return;
  }
  const rt = e.target.closest('#rankTabs .chip');
  if (rt){
    document.querySelectorAll('#rankTabs .chip').forEach(c => c.classList.toggle('on', c === rt));
    const row = document.getElementById('rankRow');
    if (row){ row.innerHTML = rankRow(rt.dataset.rank); row.scrollLeft = 0; }
    segarRankNav();
    return;
  }
  const rn = e.target.closest('.rnav');
  if (rn){
    const row = document.getElementById('rankRow');
    if (!row) return;
    const card = row.querySelector('.rcard');
    const lebar = (card ? card.getBoundingClientRect().width : 176) + 10;
    const target = Number(rn.dataset.r) * lebar * 3;
    if (row.scrollBy) row.scrollBy({left: target, behavior: 'smooth'});
    else row.scrollLeft += target;
    segarRankNav();
  }
});
function go(path){
  if ((location.pathname + location.search) === path) return;
  history.pushState(null, '', path);
  route();
}
window.addEventListener('popstate', route);
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  const href = a.getAttribute('href') || '';
  if (!href.startsWith('/') || href.startsWith('//') || a.target === '_blank' || a.hasAttribute('download')) return;
  e.preventDefault();
  const veil = document.getElementById('veil');
  if (veil && !veil.hidden) closeModal();
  go(href);
});
let __perLama = perPage();
let __tResize = 0;
window.addEventListener('resize', () => {
  clearTimeout(__tResize);
  __tResize = setTimeout(() => {
    const baru = perPage();
    if (baru === __perLama) return;
    __perLama = baru;
    route();
  }, 180);
});
(async function mulai(){
  await muatSesi();
  try { const h = await api('/health'); SESI.google = !!h.google; } catch(e){}
  route();
  iklanGlobal();
  cekAdblock().then(blok => { window.__adblock = blok; terapkanAdblock(__halamanIni); });
})();


/* ---------- hero: disalin dari shini ---------- */
function wireHero(){
  const el = document.querySelector(".cf"), dots = document.getElementById("dots");
  if (!el) return;
  if (heroTimer) { clearInterval(heroTimer); heroTimer = null; }
  const slides = [...el.querySelectorAll(".cf-slide")], setengah = slides.length / 3;
  const lebarSet = () => slides[0].getBoundingClientRect().width * setengah;
  let turun = false, geser = false, jalan = false, x0 = 0, sl0 = 0, tunda = 0, batal = null;

  const tandai = () => {
    const kotak = el.getBoundingClientRect(), tengah = kotak.x + el.clientWidth / 2;
    let pilih = 0, jarak = Infinity;
    slides.forEach((s, i) => { const r = s.getBoundingClientRect(), d = Math.abs(r.x + r.width / 2 - tengah);
      if (d < jarak) { jarak = d; pilih = i; } });
    slides.forEach((s, i) => s.classList.toggle("is-active", i === pilih));
    const idx = ((pilih % setengah) + setengah) % setengah;
    if (dots) [...dots.children].forEach((d, i) => d.classList.toggle("on", i === idx));
  };
  const jaga = () => {
    if (turun || jalan) return;
    const w = lebarSet();
    if (el.scrollLeft < w * 0.5) el.scrollLeft += w;
    else if (el.scrollLeft > w * 1.5) el.scrollLeft -= w;
  };

  el.scrollLeft = lebarSet();
  requestAnimationFrame(tandai);
  el.addEventListener("scroll", () => {
    cancelAnimationFrame(heroRaf); heroRaf = requestAnimationFrame(tandai);
    if (!turun && !jalan) { clearTimeout(tunda); tunda = setTimeout(jaga, 170); }
  }, {passive:true});
  el.addEventListener("pointerdown", e => {
    if (batal) { batal(); batal = null; }
    turun = true; geser = false; x0 = e.clientX; sl0 = el.scrollLeft;
    if (e.pointerType === "touch") return; // sentuhan: biarkan scroll native, jangan rebut
    el.classList.add("menyeret"); });
  el.addEventListener("pointermove", e => { if (!turun || e.pointerType === "touch") return; const d = e.clientX - x0;
    if (Math.abs(d) > 6 && !geser) { geser = true; el.setPointerCapture?.(e.pointerId); }
    if (geser) el.scrollLeft = sl0 - d; });
  const lepas = () => { if (!turun) return; turun = false; el.classList.remove("menyeret");
    clearTimeout(tunda); tunda = setTimeout(jaga, 170); };
  el.addEventListener("pointerup", lepas);
  el.addEventListener("pointercancel", e => { if (e.pointerType === "touch") return; lepas(); });
  el.addEventListener("touchend", lepas, {passive: true});
  el.addEventListener("touchcancel", lepas, {passive: true});
  el.addEventListener("click", e => { if (geser) { e.preventDefault(); e.stopPropagation(); geser = false; } }, true);

  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const kartu = () => slides[0].getBoundingClientRect().width;
    const animasi = (target, dur = 420) => new Promise(res => {
      const dari = el.scrollLeft, delta = target - dari, t0 = performance.now();
      let raf = 0, mati = false;
      jalan = true;
      batal = () => { mati = true; cancelAnimationFrame(raf); jalan = false; batal = null; res(); };
      const frame = t => {
        if (mati) return;
        const p = Math.min(1, (t - t0) / dur);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        el.scrollLeft = dari + delta * e;
        if (p < 1) raf = requestAnimationFrame(frame); else { jalan = false; batal = null; res(); }
      };
      raf = requestAnimationFrame(frame);
    });
    heroTimer = setInterval(async () => {
      if (document.hidden || turun || jalan) return;
      await animasi(el.scrollLeft + kartu());
      jaga();
    }, 2400);
  }
}
