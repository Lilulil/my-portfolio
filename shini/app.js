const SERIES = (window.SHINI||[]).map(x=>({t:x.t, ty:x.ty, ch:x.ch, img:x.img, src:x.src, adult:!!x.adult, url:x.url, r:null}));
const BENDERA = {
  Manhwa:`<svg viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#fff"/><circle cx="12" cy="8" r="3.7" fill="#0047a0"/><path d="M8.3 8a3.7 3.7 0 0 1 7.4 0 1.85 1.85 0 0 1-3.7 0 1.85 1.85 0 0 0-3.7 0Z" fill="#cd2e3a"/><rect x="3" y="2.6" width="3.4" height="1.1" fill="#111" transform="rotate(-38 4.7 3.15)"/><rect x="17.6" y="12.3" width="3.4" height="1.1" fill="#111" transform="rotate(-38 19.3 12.85)"/><rect x="3" y="12.3" width="3.4" height="1.1" fill="#111" transform="rotate(38 4.7 12.85)"/><rect x="17.6" y="2.6" width="3.4" height="1.1" fill="#111" transform="rotate(38 19.3 3.15)"/></svg>`,
  Manhua:`<svg viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#de2910"/><path d="M5.4 2.6l.95 2.55 2.55.1-2 1.6.72 2.5-2.22-1.5-2.2 1.5.7-2.5-2-1.6 2.55-.1z" fill="#ffde00"/></svg>`,
  Manga:`<svg viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#fff"/><circle cx="12" cy="8" r="4.2" fill="#bc002d"/></svg>`
};
let filterTipe = null, limitGrid = 20;
const cocok = s => !filterTipe || (filterTipe==="21+" ? s.adult : (s.ty===filterTipe && !s.adult));
const gridHTML = () => SERIES.filter(cocok).slice(0, limitGrid).map((s,i)=>card(s,i)).join("");
const RANK = [...SERIES].sort((a,b)=>b.ch-a.ch).slice(0,7).map(x=>({t:x.t, ch:x.ch, up:x.ty}));
const BACA = SERIES.slice(0,3).map((x,i)=>({t:x.t, ch:"Chapter "+x.ch, pct:[62,18,88][i%3], ty:x.ty}));

const HUE = s => { let h=0; for (const c of s) h=(h*31+c.charCodeAt(0))%360; return h; };
const grad = s => {
  const h = HUE(s);
  return `linear-gradient(150deg,hsl(${h} 42% 34%),hsl(${(h+38)%360} 48% 16%) 72%,#141414)`;
};
const SEED = {"Pewaris Pedang Naga": "pewaris-pedang-naga","Sekolah Para Iblis": "sekolah-para-iblis-c","Cinta di Balik Topeng": "cinta-di-balik-topeng-c","Akademi Sihir Terlarang": "akademi-sihir-terlarang","Istri Kedua Sang Duke": "istri-kedua-sang-duke-b","Raja Bayangan": "raja-bayangan-c","Detektif Kota Tua": "detektif-kota-tua-e","Gerbang Langit": "gerbang-langit-b","Sang Alkemis Terakhir": "sang-alkemis-terakhir-d","Ksatria Bulan Purnama": "ksatria-bulan-purnama","Pembalap Terakhir": "pembalap-terakhir","Dunia Kedua": "dunia-kedua"};
const slug = s => SEED[s] || s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const imgOf = o => (o && o.img) ? o.img : null;
const img = (nama,w,h) => {
  const hit = SERIES.find(x=>x.t===nama);
  return (hit && hit.img) ? hit.img : `https://picsum.photos/seed/${slug(nama)}/${w}/${h}`;
};
const coverHTML = s => `<div class="cover" style="--g:${grad(s.t)}">
  <img src="${img(s.t,480,640)}" alt="${s.t}" loading="lazy" decoding="async"></div>`;

const waktu = i => ["4 hr","1 hari","2 hari","1 minggu","1 minggu","2 minggu","3 minggu"][i % 7];
function card(s, i=0){
  const baru = i < 3;
  return `<article class="card" data-open="${s.t}">
    <div class="cover" style="--g:${grad(s.t)}">
      <img src="${img(s.t,480,640)}" alt="${s.t}" loading="lazy" decoding="async">
      ${s.adult?`<span class="srcbadge adult">21+</span>`:`<span class="srcbadge flag" title="${s.ty}">${BENDERA[s.ty]||""}</span>`}
      ${baru?`<span class="newbadge">BARU</span>`:""}
      <span class="cornericon"><svg viewBox="0 0 24 24"><path d="M6 4h12v16l-6-4-6 4V4Z"/></svg></span>
    </div>
    <h4>${s.t}</h4>
    <div class="chrow"><span>Ch. ${s.ch}</span><span>${s.ty}</span></div>
    <div class="chrow"><span>Ch. ${Math.max(1, s.ch - 1)}</span><span>${s.src==="manhwadesu"?"Manhwadesu":"Mangadex"}</span></div>
  </article>`;
}

function heroSlide(s){
  const h = HUE(s.t), glow = `hsl(${h} 78% 58%)`;
  return `<div class="cf-slide"><div class="cf-inner" data-open="${s.t}">
    <span class="cf-glow" style="--glow:${glow}"></span>
    <div class="cf-media" style="--g:${grad(s.t)}">
      <img src="${img(s.t,420,560)}" alt="${s.t}" loading="lazy" decoding="async">
      <span class="cf-badge">${s.ty}</span>
    </div>
    <div class="cf-caption"><b>${s.t}</b><div class="tiny">${s.ty} · Ch. ${s.ch}</div></div>
  </div></div>`;
}

const view = document.getElementById("view");

const views = {
  home: () => `
    <div class="cf">${[0,1,2].map(()=>SERIES.slice(0,6).map(heroSlide).join("")).join("")}</div>
    <div class="hero-dots" id="dots">${[0,1,2,3,4,5].map(i=>`<i class="${i?"":"on"}"></i>`).join("")}</div>
    <section class="sec ranksec">
      <div class="chips rank-tabs">${["Rekomendasi","Rank Harian","Rank Mingguan","Rank All Time"]
        .map((c,i)=>`<button class="chip ${i?"":"on"}">${c}</button>`).join("")}</div>
      <div class="rank-row">${RANK.map((b,i)=>`<article class="rcard" data-open="${b.t}">
        <div class="rcover" style="--g:${grad(b.t)}"><img src="${img(b.t,300,400)}" alt="" loading="lazy"></div>
        <div class="rmeta"><span class="rnum">${i+1}</span>
        <div class="rtext"><b>${b.t}</b><div class="tiny">Ch. ${b.ch} · ${b.up}</div></div></div></article>`).join("")}</div>
      <div class="rank-nav">
        <button class="rnav" data-r="-1" aria-label="Sebelumnya" disabled>
          <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button>
        <button class="rnav" data-r="1" aria-label="Berikutnya">
          <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>
    </section>
    <div class="cont" style="padding-top:20px">${BACA.map(b=>`<div class="cont-card" data-open="${b.t}">
      <div class="thumb" style="--g:${grad(b.t)}"><img src="${img(b.t,120,160)}" alt="" loading="lazy"></div>
      <div class="cont-info"><b>${b.t}</b><div class="tiny">${b.ch}</div>
      <div class="bar"><i style="width:${b.pct}%"></i></div></div></div>`).join("")}</div>
    <section class="sec"><div class="chips rank-tabs tipo" id="tipoTabs">
      <button class="chip is-on" data-f="" aria-pressed="true">Semua</button>
      <button class="chip" data-f="Manhwa">🇰🇷 Manhwa</button>
      <button class="chip" data-f="Manhua">🇨🇳 Manhua</button>
      <button class="chip" data-f="Manga">🇯🇵 Manga</button>
      <button class="chip adult-chip" data-f="21+">21+</button></div></section>
    <div class="grid" id="homegrid">${gridHTML()}</div>
    <div class="more-wrap"><button class="more" id="btnMore">Muat lainnya</button></div>`,

  komik: () => `
    <div class="searchwrap"><div class="search">
      <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="q" placeholder="Cari komik, manhwa, manhua…"></div></div>
    <div class="chips" id="chips">
      ${["Semua","Manhwa","Manga","Manhua","21+"].map((c,i)=>
        `<button class="chip ${i?"":"on"}">${c}</button>`).join("")}
    </div>
    <div class="grid" id="grid">${SERIES.map((s,i)=>card(s,i)).join("")}</div>`,

  pustaka: () => `
    <div class="sec"><div class="sec-head"><div class="sec-title">Pustaka</div>
      <div class="sec-more">${BACA.length} dibaca</div></div></div>
    <div class="chips">${["Riwayat","Bookmark","Antrean"].map((c,i)=>
      `<button class="chip ${i?"":"on"}">${c}</button>`).join("")}</div>
    <div class="rows">${BACA.map(b=>`<div class="row" data-open="${b.t}">
      <div class="thumb" style="--g:${grad(b.t)}"><img src="${img(b.t,120,160)}" alt="" loading="lazy"></div>
      <div class="row-main"><b>${b.t}</b><div class="tiny">${b.ch} · ${b.pct}% terbaca</div>
      <div class="bar"><i style="width:${b.pct}%"></i></div></div>
      <div class="chev">›</div></div>`).join("")}</div>`,

  profil: () => `
    <div class="prof"><div class="avatar">L</div>
      <div><h3>LiLu</h3><div class="tiny">@lilu · Member sejak 2026</div></div></div>
    <div class="premium-card">
      <h4>◆ Premium</h4>
      <p>Tanpa iklan, server cepat, dan chapter baru lebih dulu.</p>
      <button class="btn" id="btnPremium">Mulai Rp10.750 / 7 hari</button>
    </div>
    <div class="menu">
      <div class="menu-item"><span>Mode gelap</span><div class="switch on" data-switch><i></i></div></div>
      <div class="menu-item"><span>Mode hemat data</span><div class="switch" data-switch><i></i></div></div>
      <div class="menu-item"><span>Notifikasi chapter baru</span><div class="switch on" data-switch><i></i></div></div>
      <div class="menu-item"><span>Pengaturan baca</span><div class="val">Lebar · Gelap ›</div></div>
      <div class="menu-item"><span>Server gambar</span><div class="val">Server 1 ›</div></div>
      <div class="menu-item"><span>Kualitas gambar</span><div class="val">Asli ›</div></div>
    </div>`,
};

function render(tab){
  view.innerHTML = views[tab]();
  if (tab === "home") wireHero();
}

function wireHero(){
  const el = document.querySelector(".cf"), dots = document.getElementById("dots");
  if (!el) return;
  const slides = [...el.querySelectorAll(".cf-slide")], setengah = slides.length / 3;
  const lebarSet = () => slides[0].getBoundingClientRect().width * setengah;

  const tandai = () => {
    const kotak = el.getBoundingClientRect(), tengah = kotak.x + el.clientWidth / 2;
    let pilih = 0, jarak = Infinity;
    slides.forEach((s, i) => {
      const r = s.getBoundingClientRect(), d = Math.abs(r.x + r.width / 2 - tengah);
      if (d < jarak) { jarak = d; pilih = i; }
    });
    slides.forEach((s, i) => s.classList.toggle("is-active", i === pilih));
    const idx = pilih % setengah;
    [...dots.children].forEach((d, i) => d.classList.toggle("on", i === idx));
    // geser tak berujung: lompat set diam-diam saat menyentuh ujung
    const w = lebarSet();
    if (el.scrollLeft < w * 0.5) el.scrollLeft += w;
    else if (el.scrollLeft > w * 1.5) el.scrollLeft -= w;
  };

  el.scrollLeft = lebarSet();
  requestAnimationFrame(tandai);
  el.addEventListener("scroll", () => { cancelAnimationFrame(el._raf); el._raf = requestAnimationFrame(tandai); }, {passive:true});

  let turun = false, x0 = 0, sl0 = 0, geser = false;
  el.addEventListener("pointerdown", e => {
    turun = true; geser = false; x0 = e.clientX; sl0 = el.scrollLeft;
    el.classList.add("menyeret"); el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener("pointermove", e => {
    if (!turun) return;
    const d = e.clientX - x0;
    if (Math.abs(d) > 6) geser = true;
    if (geser) el.scrollLeft = sl0 - d;
  });
  const lepas = () => { if (!turun) return; turun = false; el.classList.remove("menyeret"); tandai(); };
  el.addEventListener("pointerup", lepas);
  el.addEventListener("pointercancel", lepas);
  el.addEventListener("click", e => {
    if (geser) { e.preventDefault(); e.stopPropagation(); geser = false; }
  }, true);

  // jalan sendiri: lompat satu kartu tiap detik, tanpa animasi halus
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const kartu = () => slides[0].getBoundingClientRect().width;
    let jalan = false;
    const animasi = (target, dur = 420) => {
      const dari = el.scrollLeft, delta = target - dari, t0 = performance.now();
      jalan = true;
      const frame = t => {
        const p = Math.min(1, (t - t0) / dur);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        el.scrollLeft = dari + delta * e;
        if (p < 1) requestAnimationFrame(frame); else jalan = false;
      };
      requestAnimationFrame(frame);
    };
    const langkah = () => {
      if (document.hidden || turun || jalan) return;
      animasi(el.scrollLeft + kartu());
    };
    setInterval(langkah, 2400);
  }
}

/* reader */
let readerEl;
function bukaReader(judul){
  const s = SERIES.find(x=>x.t===judul) || SERIES[0];
  if (!readerEl){
    readerEl = document.createElement("div");
    readerEl.className = "reader";
    readerEl.innerHTML = `
      <div class="r-top"><button class="icon-btn" id="rBack">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button>
        <div class="r-title"><b>${s.t}</b><div class="tiny">Chapter ${s.ch}</div></div>
        <button class="icon-btn" id="rSet"><svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-5l-.4 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L5 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.6h5l.4-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1Z"/></svg></button></div>
      <div class="r-pages" id="rPages">${Array.from({length:8},(_,i)=>
        `<div class="page"><img src="${img(s.t+i,800,1200)}" alt="Halaman ${i+1}" loading="lazy"><span class="pnum">${i+1}</span></div>`).join("")}</div>
      <div class="r-bot"><button class="r-btn">‹ Sebelumnya</button><button class="r-btn primary">Berikutnya ›</button></div>`;
    document.body.appendChild(readerEl);
    readerEl.querySelector("#rBack").onclick = () => readerEl.classList.remove("open");
    readerEl.querySelector("#rSet").onclick = () => document.getElementById("sheet").classList.add("open");
    const pages = readerEl.querySelector("#rPages");
    pages.addEventListener("scroll", () => {
      const atBottom = pages.scrollTop + pages.clientHeight > pages.scrollHeight - 40;
      readerEl.querySelector(".r-top").classList.toggle("hide", atBottom);
      readerEl.querySelector(".r-bot").classList.toggle("hide", !atBottom);
    }, {passive:true});
  } else {
    readerEl.querySelector(".r-title b").textContent = s.t;
    readerEl.querySelector(".r-title .tiny").textContent = "Chapter " + s.ch;
  }
  readerEl.classList.add("open");
  readerEl.querySelector("#rPages").scrollTop = 0;
}

/* sheet */
const sheet = document.createElement("div");
sheet.id = "sheet";
sheet.className = "sheet";
sheet.innerHTML = `
  <div class="sheet-grip"></div>
  <div class="sheet-row"><label>Lebar gambar</label>
    <div class="seg"><button>Kecil</button><button class="on">Sedang</button><button>Penuh</button></div></div>
  <div class="sheet-row"><label>Warna latar</label>
    <div class="seg"><button class="on">Hitam</button><button>Abu</button><button>Putih</button></div></div>
  <div class="sheet-row"><label>Auto scroll</label><div class="switch" data-switch><i></i></div></div>
  <div class="sheet-row"><label>Server gambar</label><div class="val tiny">Server 1 · Backup ›</div></div>`;
document.body.appendChild(sheet);

const scrim = document.createElement("div");
scrim.className = "scrim";
document.body.appendChild(scrim);
scrim.onclick = () => { sheet.classList.remove("open"); scrim.classList.remove("on"); };

/* toast */
const toast = document.createElement("div");
toast.className = "toast";
document.body.appendChild(toast);
function kabar(t){ toast.textContent = t; toast.classList.add("on");
  clearTimeout(kabar._t); kabar._t = setTimeout(()=>toast.classList.remove("on"), 1800); }

/* events */
document.addEventListener("click", e => {
  const tn = e.target.closest(".tnav");
  if (tn){
    document.querySelectorAll(".tnav").forEach(n=>{const on=n===tn;
      n.classList.toggle("is-on", on); on?n.setAttribute("aria-current","page"):n.removeAttribute("aria-current");});
    render(tn.dataset.tab); window.scrollTo({top:0}); return;
  }
  const nav = e.target.closest(".navitem");
  if (nav){
    document.querySelectorAll(".navitem").forEach(n=>n.classList.toggle("is-on", n===nav));
    document.querySelectorAll(".tnav").forEach(n=>n.classList.toggle("is-on", n.dataset.tab===nav.dataset.tab));
    render(nav.dataset.tab);
    window.scrollTo({top:0});
    return;
  }
  const sw = e.target.closest("[data-switch]");
  if (sw){ sw.classList.toggle("on"); return; }
  const seg = e.target.closest(".seg button");
  if (seg){ [...seg.parentNode.children].forEach(b=>b.classList.toggle("on", b===seg)); return; }
  const chip = e.target.closest(".chip");
  if (chip){
    [...chip.parentNode.children].forEach(c=>{const on=c===chip;
      c.classList.toggle("is-on", on); c.classList.toggle("on", on); c.setAttribute("aria-pressed", on?"true":"false");});
    if ("f" in chip.dataset){
      filterTipe = chip.dataset.f || null; limitGrid = 20;
      const g = document.getElementById("homegrid"); if (g) g.innerHTML = gridHTML();
      const b = document.getElementById("btnMore"); if (b) b.style.display = SERIES.filter(cocok).length > limitGrid ? "" : "none";
    }
    return;
  }
  const open = e.target.closest("[data-open]");
  if (open){ bukaReader(open.dataset.open); return; }
  if (e.target.closest("#btnPremium")){ kabar("Belum aktif — ini prototipe"); return; }
  if (e.target.closest("#btnSearch")){
    document.querySelectorAll(".navitem").forEach(n=>n.classList.toggle("is-on", n.dataset.tab==="komik"));
    document.querySelectorAll(".tnav").forEach(n=>n.classList.toggle("is-on", n.dataset.tab==="komik"));
    render("komik"); setTimeout(()=>document.getElementById("q")?.focus(), 60); return;
  }
  if (e.target.closest("#btnNotif")){ kabar("3 chapter baru untukmu"); return; }
  if (e.target.closest("#btnMore")){
    const g = document.getElementById("homegrid");
    limitGrid += 20; g.innerHTML = gridHTML();
    if (SERIES.filter(cocok).length <= limitGrid) e.target.closest("#btnMore").style.display = "none";
    return;
  }
  const rn = e.target.closest(".rnav");
  if (rn){
    const baris = document.querySelector(".rank-row");
    const kartu = baris.querySelector(".rcard").getBoundingClientRect().width + 10;
    baris.scrollBy({left: Number(rn.dataset.r) * kartu * 3, behavior:"smooth"});
    setTimeout(()=>{
      const kiri=document.querySelector('.rnav[data-r="-1"]'), kanan=document.querySelector('.rnav[data-r="1"]');
      if(kiri) kiri.disabled = baris.scrollLeft < 8;
      if(kanan) kanan.disabled = baris.scrollLeft + baris.clientWidth > baris.scrollWidth - 8;
    }, 500);
    return;
  }
});

function pasangFooter(){
  if (document.querySelector(".footer")) return;
  const f = document.createElement("footer");
  f.className = "footer";
  f.innerHTML = `
    <div class="fwrap">
      <div class="fgrid">
        <div class="fbrandcol">
          <div class="fbrand">KOMIK<span>DEMO</span><i class="fbadge">KD</i></div>
          <p class="fblurb">Baca komik, manhwa, dan manhua terbaru. Simpan bacaan di Pustaka
          dan lanjutkan kapan saja dari perangkat mana pun.</p>
        </div>
        <div class="fcol"><div class="fhead">Jelajahi</div>
          <a href="#">Komik</a><a href="#">Pustaka</a><a href="#">Peringkat</a><a href="#">Genre</a></div>
        <div class="fcol"><div class="fhead">Akun</div>
          <a href="#" class="gold">Premium</a><a href="#">Profil</a><a href="#">Pengaturan</a></div>
        <div class="fcol"><div class="fhead">Bantuan</div>
          <a href="#">Panduan</a><a href="#">Kontak</a></div>
      </div>
      <div class="fdivider"></div>
      <div class="fbottom">
        <div class="fcopy">© 2026 KomikDemo. Semua hak dilindungi.</div>
        <a href="#" class="fup" id="keAtas">Kembali ke atas ↑</a>
      </div>
    </div>`;
  document.body.appendChild(f);
  f.querySelector("#keAtas").addEventListener("click", e => {
    e.preventDefault(); window.scrollTo({top:0, behavior:"smooth"});
  });
}

pasangFooter();
document.querySelector(".brand")?.addEventListener("click", () => {
  document.querySelectorAll(".tnav").forEach(n=>n.classList.toggle("is-on", n.dataset.tab==="home"));
  render("home"); window.scrollTo({top:0, behavior:"smooth"});
});
window.addEventListener("scroll", () => {
  document.querySelector(".topbar")?.classList.toggle("is-scrolled", window.scrollY > 4);
}, {passive:true});
render("home");