(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- header scroll state ---------- */
  const header = document.getElementById("siteHeader");
  const onHeaderScroll = () => {
    if (window.scrollY > 40) header.classList.add("scrolled");
    else header.classList.remove("scrolled");
  };
  document.addEventListener("scroll", onHeaderScroll, { passive: true });
  onHeaderScroll();

  /* ---------- reveal on scroll ---------- */
  const revealEls = document.querySelectorAll(".reveal:not(.in-view)");
  let pendingReveals = Array.from(revealEls);
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          io.unobserve(entry.target);
          pendingReveals = pendingReveals.filter((el) => el !== entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("in-view"));
    pendingReveals = [];
  }

  // Safety net: a fast scroll (mouse-wheel fling, End key, scrollbar drag)
  // can move elements past the viewport before the observer ever sees them
  // intersect, leaving them permanently invisible. Catch anything already
  // at or above the fold on each scroll tick.
  function catchSkippedReveals() {
    if (!pendingReveals.length) return;
    const vh = window.innerHeight;
    pendingReveals = pendingReveals.filter((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 1.05) {
        el.classList.add("in-view");
        return false;
      }
      return true;
    });
  }

  /* ---------- sun / horizon motif tied to overall scroll depth ---------- */
  const suns = document.querySelectorAll("[data-sun]");
  const dayColor = { start: [255, 215, 154], mid: [239, 156, 64], end: [106, 87, 70] };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function sunColorAt(t) {
    // t: 0 -> 1 across the page. blend start->mid->end
    let c1, c2, localT;
    if (t < 0.5) { c1 = dayColor.start; c2 = dayColor.mid; localT = t / 0.5; }
    else { c1 = dayColor.mid; c2 = dayColor.end; localT = (t - 0.5) / 0.5; }
    const r = lerp(c1[0], c2[0], localT);
    const g = lerp(c1[1], c2[1], localT);
    const b = lerp(c1[2], c2[2], localT);
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }

  /* ---------- generic scroll-linked parallax ---------- */
  const parallaxEls = document.querySelectorAll("[data-parallax]");
  const heroMedia = document.getElementById("heroMedia");
  const heroContent = document.querySelector(".hero__content");
  const heroSection = document.querySelector(".hero");

  let ticking = false;

  function updateParallax() {
    ticking = false;
    catchSkippedReveals();
    const doc = document.documentElement;
    const scrollY = window.scrollY;
    const pageProgress = Math.min(1, Math.max(0, scrollY / (doc.scrollHeight - window.innerHeight)));

    // horizon suns
    suns.forEach((sun) => {
      sun.style.left = (pageProgress * 100) + "%";
      const arc = Math.sin(pageProgress * Math.PI); // 0 -> 1 -> 0
      sun.style.transform = `translate(-50%, calc(-50% - ${arc * 22}px))`;
      sun.style.background = `radial-gradient(circle at 35% 30%, #ffe6bd, ${sunColorAt(pageProgress)} 55%, #3A2C1F 100%)`;
    });

    // hero parallax — media drifts slower than scroll and slowly zooms,
    // content drifts faster and fades, for a strong layered-depth feel
    if (heroMedia && heroSection) {
      const heroRect = heroSection.getBoundingClientRect();
      if (heroRect.bottom > 0 && heroRect.top < window.innerHeight) {
        const localProgress = Math.min(1, Math.max(0, -heroRect.top / window.innerHeight));
        const offset = scrollY * 0.45;
        const scale = 1.12 + localProgress * 0.14;
        heroMedia.style.transform = `translateY(${offset}px) scale(${scale})`;
      }
    }
    if (heroContent) {
      const heroRect = heroContent.getBoundingClientRect();
      if (heroRect.bottom > 0 && heroRect.top < window.innerHeight * 1.2) {
        const fade = Math.min(1, Math.max(0, 1 - (scrollY / (window.innerHeight * 0.75))));
        heroContent.style.opacity = fade;
        heroContent.style.transform = `translateY(${scrollY * 0.32}px)`;
      }
    }

    // any element with data-parallax: target its <img> if present,
    // otherwise move the element itself
    const vh = window.innerHeight;
    parallaxEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > vh + 200) return;
      const centerDelta = (rect.top + rect.height / 2) - vh / 2;
      const speed = parseFloat(el.dataset.parallax) || 0;
      const shift = (centerDelta / vh) * speed;
      const img = el.querySelector(":scope > img");
      if (img) {
        img.style.transform = `translateY(${shift}px) scale(1.26)`;
      } else {
        el.style.transform = `translateY(${shift}px)`;
      }
    });
  }

  function onScroll() {
    if (!ticking) {
      requestAnimationFrame(updateParallax);
      ticking = true;
    }
  }

  if (!reduceMotion) {
    document.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    updateParallax();
  }

  /* ---------- lazy-load + play/pause reel videos ---------- */
  const reelVideos = document.querySelectorAll(".js-reel");

  reelVideos.forEach((video) => {
    let loaded = false;

    const load = () => {
      if (loaded) return;
      const src = video.dataset.src;
      if (!src) return;
      const source = document.createElement("source");
      source.src = src;
      source.type = "video/mp4";
      video.appendChild(source);
      video.load();
      loaded = true;
    };

    if ("IntersectionObserver" in window) {
      const vio = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            load();
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        });
      }, { threshold: 0.4 });
      vio.observe(video);
    } else {
      load();
    }
  });

  /* ---------- sound toggle buttons ---------- */
  document.querySelectorAll("[data-sound-toggle]").forEach((btn) => {
    const video = btn.closest(".reel__screen").querySelector("video");
    btn.addEventListener("click", () => {
      video.muted = !video.muted;
      btn.classList.toggle("is-on", !video.muted);
      btn.style.background = video.muted ? "" : "rgba(239,156,64,.85)";
      btn.style.color = video.muted ? "" : "#3A2C1F";
    });
  });

  /* ---------- hero video fade-in once ready ---------- */
  const heroVideo = document.querySelector(".hero__media video");
  if (heroVideo) {
    heroVideo.addEventListener("loadeddata", () => heroVideo.classList.add("loaded"));
  }

  /* ---------- mouse-tilt parallax on reel phone cards ---------- */
  if (!reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".reel__phone").forEach((phone) => {
      const frame = phone.closest(".reel__frame");
      frame.style.perspective = "900px";

      phone.addEventListener("mousemove", (e) => {
        const rect = phone.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        phone.style.transform = `rotateY(${px * 14}deg) rotateX(${-py * 14}deg) translateZ(10px)`;
      });
      phone.addEventListener("mouseleave", () => {
        phone.style.transform = "rotateY(0deg) rotateX(0deg) translateZ(0px)";
      });
    });
  }

  /* ---------- gallery lightbox ---------- */
  const galleryItems = Array.from(document.querySelectorAll(".gallery__item"));
  const lightbox = document.getElementById("lightbox");
  if (galleryItems.length && lightbox) {
    const lbImg = document.getElementById("lightboxImg");
    const lbCap = document.getElementById("lightboxCap");
    const lbCounter = document.getElementById("lightboxCounter");
    const lbClose = document.getElementById("lightboxClose");
    const lbPrev = document.getElementById("lightboxPrev");
    const lbNext = document.getElementById("lightboxNext");
    let currentIndex = 0;
    let lastFocused = null;

    function showAt(index) {
      currentIndex = (index + galleryItems.length) % galleryItems.length;
      const item = galleryItems[currentIndex];
      const full = item.dataset.full;
      const caption = item.dataset.caption || "";
      lbImg.classList.remove("is-loaded");
      lbImg.src = full;
      lbImg.alt = caption;
      lbCap.textContent = caption;
      lbCounter.textContent = `${currentIndex + 1} / ${galleryItems.length}`;
      if (lbImg.complete) lbImg.classList.add("is-loaded");
    }

    lbImg.addEventListener("load", () => lbImg.classList.add("is-loaded"));

    function openLightbox(index) {
      lastFocused = document.activeElement;
      showAt(index);
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      lbClose.focus();
    }

    function closeLightbox() {
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocused) lastFocused.focus();
    }

    galleryItems.forEach((item, i) => {
      item.addEventListener("click", () => openLightbox(i));
    });

    lbClose.addEventListener("click", closeLightbox);
    lbPrev.addEventListener("click", () => showAt(currentIndex - 1));
    lbNext.addEventListener("click", () => showAt(currentIndex + 1));

    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (!lightbox.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") showAt(currentIndex - 1);
      else if (e.key === "ArrowRight") showAt(currentIndex + 1);
    });

    // basic swipe support on touch devices
    let touchStartX = null;
    lightbox.addEventListener("touchstart", (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
    lightbox.addEventListener("touchend", (e) => {
      if (touchStartX === null) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 50) showAt(currentIndex + (dx < 0 ? 1 : -1));
      touchStartX = null;
    }, { passive: true });
  }
})();
