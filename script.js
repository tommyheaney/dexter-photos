(async function () {
  const cfg = window.SITE_CONFIG || {};
  const igUrl = "https://www.instagram.com/" + (cfg.instagramHandle || "") + "/";
  document.getElementById("year").textContent = new Date().getFullYear();
  ["ig-follow", "contact-ig"].forEach(id => document.getElementById(id).href = igUrl);

  // Portfolio
  let photos = [];
  try { photos = await (await fetch("photos.json", { cache: "no-cache" })).json(); } catch (e) {}
  const gallery = document.getElementById("gallery");
  if (photos[0]) document.getElementById("hero-img").style.backgroundImage = `url("${photos[0].src}")`;

  let visible = [];
  function render(filter) {
    visible = photos.filter(p => filter === "all" || p.category === filter);
    gallery.innerHTML = "";
    visible.forEach((p, i) => {
      const t = document.createElement("div");
      t.className = "tile";
      t.innerHTML = `<img loading="lazy" alt="${p.title || ""}" src="${p.src}">` +
        `<span class="tag">${p.title || p.category}</span>` + (p.sample ? `<span class="sample">Sample</span>` : "");
      t.onclick = () => openLb(visible.map(v => v.src), i);
      gallery.appendChild(t);
    });
  }
  document.querySelectorAll(".filters button").forEach(b => b.onclick = () => {
    document.querySelector(".filters .active").classList.remove("active");
    b.classList.add("active"); render(b.dataset.filter);
  });
  render("all");

  // Instagram auto-feed (Behold.so JSON feed)
  if (cfg.instagramFeedUrl) {
    try {
      const data = await (await fetch(cfg.instagramFeedUrl)).json();
      const posts = (Array.isArray(data) ? data : data.posts || []).slice(0, cfg.instagramPostsToShow || 12);
      const grid = document.getElementById("ig-grid");
      posts.forEach(p => {
        const img = (p.sizes && p.sizes.large && p.sizes.large.mediaUrl) || p.thumbnailUrl || p.mediaUrl;
        if (!img) return;
        const a = document.createElement("a");
        a.href = p.permalink || igUrl; a.target = "_blank"; a.rel = "noopener";
        a.innerHTML = `<img loading="lazy" src="${img}" alt="Instagram post">`;
        grid.appendChild(a);
      });
      if (grid.children.length) { document.getElementById("instagram").hidden = false; document.getElementById("nav-ig").hidden = false; }
    } catch (e) { console.warn("Instagram feed failed", e); }
  }

  // Lightbox
  const lb = document.getElementById("lightbox"), lbImg = document.getElementById("lb-img");
  let list = [], idx = 0;
  function openLb(l, i) { list = l; idx = i; lbImg.src = list[idx]; lb.hidden = false; }
  function step(d) { idx = (idx + d + list.length) % list.length; lbImg.src = list[idx]; }
  lb.querySelector(".lb-close").onclick = () => lb.hidden = true;
  lb.querySelector(".lb-prev").onclick = e => { e.stopPropagation(); step(-1); };
  lb.querySelector(".lb-next").onclick = e => { e.stopPropagation(); step(1); };
  lb.onclick = e => { if (e.target === lb) lb.hidden = true; };
  document.addEventListener("keydown", e => {
    if (lb.hidden) return;
    if (e.key === "Escape") lb.hidden = true;
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });
})();
