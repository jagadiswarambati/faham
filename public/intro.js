/* intro.js — GSAP core animated intro (confusion -> understanding -> Faham) */
import { icon } from "./icons.js";

const INTRO_SEEN_KEY = "faham_intro_seen";

const CARD_DATA = [
  { hdr: "Final Notice", stamp: "FINAL NOTICE", plain: "Water bill due", chip: "consistent", amt: "RM 42.10 · 15/12/2026" },
  { hdr: "Notis Tuntutan", stamp: "URGENT", plain: "Parking fine RM 50", chip: "verify", amt: "RM 50.00 · 18/12/2026" },
  { hdr: "催缴通知", stamp: "OVERDUE", plain: "Electricity reminder", chip: "consistent", amt: "RM 184.50 · 12/12/2026" },
  { hdr: "கட்டண அறிவிப்பு", stamp: "URGENT", plain: "Scam link — do not pay", chip: "scam", amt: "RM 1,500 · OTP asked" },
  { hdr: "Notice of Assessment", stamp: "", plain: "Annual council tax", chip: "consistent", amt: "RM 120.00 · 30/12/2026" },
  { hdr: "Notis Kompaun", stamp: "FINAL NOTICE", plain: "Check official portal", chip: "verify", amt: "RM 80.00 · 22/12/2026" },
  { hdr: "账户冻结警告", stamp: "URGENT", plain: "Fake warrant — scam", chip: "scam", amt: "RM 2,000 · Personal acct" },
  { hdr: "மருத்துவமனை பில்", stamp: "", plain: "Clinic visit receipt", chip: "consistent", amt: "RM 35.00 · Paid" },
  { hdr: "Demand Letter", stamp: "OVERDUE", plain: "Rent reminder", chip: "verify", amt: "RM 650.00 · 05/12/2026" },
  { hdr: "Bil Utiliti", stamp: "", plain: "Internet bill", chip: "consistent", amt: "RM 99.00 · 20/12/2026" },
  { hdr: "紧急退款通知", stamp: "URGENT", plain: "Asks for TAC — scam", chip: "scam", amt: "RM 900 · Short link" },
  { hdr: "School Notice", stamp: "", plain: "Field trip form", chip: "consistent", amt: "RM 15.00 · 10/12/2026" },
  { hdr: "Notis Bank Contoh", stamp: "URGENT", plain: "Verify via official app", chip: "verify", amt: "Account alert" },
  { hdr: "சலுகை அறிவிப்பு", stamp: "", plain: "Fake prize — ignore", chip: "scam", amt: "Click link · Scam" },
];

const CHIP_META = {
  consistent: { icon: "shield-check", text: "Looks consistent", cls: "chip-consistent" },
  verify: { icon: "triangle-alert", text: "Verify first", cls: "chip-verify" },
  scam: { icon: "shield-alert", text: "High scam risk", cls: "chip-scam" },
};

function buildCardsHtml(isMobile) {
  const cards = CARD_DATA.slice(0, isMobile ? 8 : 14);
  return cards.map((c, idx) => {
    const chip = CHIP_META[c.chip];
    const stampHtml = c.stamp ? `<span class="intro-stamp">${c.stamp}</span>` : "";
    return `
      <div class="intro-card" data-idx="${idx}">
        <div class="intro-card-jargon">
          <div class="intro-card-hdr">${c.hdr}</div>
          ${stampHtml}
          <div class="intro-jargon-lines">
            <span></span><span></span><span></span><span></span>
          </div>
          <div class="intro-card-amt">${c.amt}</div>
        </div>
        <div class="intro-card-plain">
          <div class="intro-plain-title">${c.plain}</div>
          <div class="intro-chip ${chip.cls}">
            ${icon(chip.icon, { size: 14 })}
            <span>${chip.text}</span>
          </div>
        </div>
      </div>`;
  }).join("");
}

export function playIntro({ force = false } = {}) {
  if (!force) {
    try {
      if (sessionStorage.getItem(INTRO_SEEN_KEY) === "1") return;
    } catch {}
  }

  // Remove any existing overlay if replaying
  document.getElementById("faham-intro")?.remove();

  const isMobile = window.innerWidth < 480;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const gsap = window.gsap;

  const overlay = document.createElement("div");
  overlay.id = "faham-intro";
  overlay.className = "intro-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Faham introduction");

  const cardsHtml = buildCardsHtml(isMobile);

  overlay.innerHTML = `
    <p class="sr-only">Faham helps you understand official letters, check if they look safe, and know what to do next.</p>
    <button id="intro-skip-btn" class="intro-skip-btn" type="button">Skip intro</button>

    <div class="intro-stage" aria-hidden="true">
      <div class="intro-headline-wrap">
        <p id="intro-headline-1" class="intro-headline">Another letter. Another headache.</p>
        <p id="intro-headline-2" class="intro-headline intro-headline-2">
          Is it a <span class="hl-word" data-w="bill">bill</span>?
          A <span class="hl-word" data-w="fine">fine</span>?
          A <span class="hl-word" data-w="scam">scam</span>?
        </p>
      </div>

      <div class="intro-pile-wrap">
        <div id="intro-jargon-layer" class="intro-cards-layer">${cardsHtml}</div>
        <div id="intro-clear-layer" class="intro-cards-layer intro-clear-layer">${cardsHtml}</div>
        <div id="intro-qmarks" class="intro-qmarks">
          <span class="qmark" style="left:16%;top:22%">?</span>
          <span class="qmark" style="left:76%;top:18%">？</span>
          <span class="qmark" style="left:48%;top:12%">?</span>
          <span class="qmark" style="left:28%;top:62%">？</span>
          <span class="qmark" style="left:68%;top:58%">?</span>
        </div>
        <div id="intro-lens" class="intro-lens">
          <div class="intro-lens-ring"></div>
        </div>
      </div>

      <div id="intro-resolution" class="intro-resolution">
        <div class="intro-wordmark" aria-label="Faham">
          <span class="wm-letter">F</span><span class="wm-letter">a</span><span class="wm-letter">h</span><span class="wm-letter">a</span><span class="wm-letter">m</span>
        </div>
        <p class="intro-tagline">Understand. Verify. Act.</p>
        <p id="intro-greeting" class="intro-greeting">Welcome</p>
      </div>
    </div>

    <div class="intro-cta-wrap">
      <button id="intro-start-btn" class="intro-start-btn" type="button">Start with a letter</button>
    </div>
  `;

  document.body.prepend(overlay);

  const skipBtn = overlay.querySelector("#intro-skip-btn");
  const startBtn = overlay.querySelector("#intro-start-btn");
  const lensEl = overlay.querySelector("#intro-lens");
  const clearLayer = overlay.querySelector("#intro-clear-layer");
  const pileWrap = overlay.querySelector(".intro-pile-wrap");
  const greetingEl = overlay.querySelector("#intro-greeting");

  let tl = null;
  let pointerTakenOver = false;
  let lensActive = false;
  let greetTimer = null;
  let closed = false;

  function markSeenAndClose() {
    if (closed) return;
    closed = true;
    try { sessionStorage.setItem(INTRO_SEEN_KEY, "1"); } catch {}
    if (greetTimer) clearInterval(greetTimer);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("keydown", onKeyDown);
    if (tl) tl.kill();

    const finishRemove = () => {
      overlay.remove();
      const h1 = document.querySelector(".site-header h1");
      if (h1) {
        h1.setAttribute("tabindex", "-1");
        h1.focus();
      }
    };

    if (gsap && !reducedMotion) {
      gsap.to(overlay, { opacity: 0, duration: 0.35, ease: "power2.out", onComplete: finishRemove });
    } else {
      overlay.style.opacity = "0";
      setTimeout(finishRemove, reducedMotion ? 400 : 150);
    }
  }

  function jumpToEnd() {
    if (closed) return;
    if (tl) {
      tl.progress(1);
    }
    overlay.classList.add("intro-at-end");
    startBtn.focus();
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      if (overlay.classList.contains("intro-at-end")) {
        markSeenAndClose();
      } else {
        jumpToEnd();
      }
    }
  }

  function onVisibility() {
    if (!tl) return;
    if (document.hidden) tl.pause();
    else if (!overlay.classList.contains("intro-at-end")) tl.resume();
  }

  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("visibilitychange", onVisibility);

  skipBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    jumpToEnd();
  });

  startBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    markSeenAndClose();
  });

  overlay.addEventListener("click", (e) => {
    if (e.target.closest("#intro-start-btn") || e.target.closest("#intro-skip-btn")) return;
    if (lensActive && e.target.closest(".intro-pile-wrap")) return;
    jumpToEnd();
  });

  // Reduced-motion or missing GSAP: static composed frame with 400ms fade only
  if (reducedMotion || !gsap) {
    overlay.classList.add("intro-static", "intro-at-end");
    overlay.style.opacity = "0";
    requestAnimationFrame(() => { overlay.style.opacity = "1"; });
    startBtn.focus();
    return;
  }

  // Greeting cycler in Scene 4
  const greetings = ["Welcome", "Selamat datang", "欢迎", "வரவேற்கிறோம்"];
  let gIdx = 0;
  function startGreetings() {
    if (greetTimer) return;
    greetTimer = setInterval(() => {
      gIdx = (gIdx + 1) % greetings.length;
      if (greetingEl) greetingEl.textContent = greetings[gIdx];
    }, 650);
  }

  // Prepare cards in chaotic initial positions and tidy grid targets
  const jargonCards = Array.from(overlay.querySelectorAll("#intro-jargon-layer .intro-card"));
  const clearCards = Array.from(overlay.querySelectorAll("#intro-clear-layer .intro-card"));
  const qmarks = Array.from(overlay.querySelectorAll(".qmark"));
  const wmLetters = Array.from(overlay.querySelectorAll(".wm-letter"));

  const wrapRect = pileWrap.getBoundingClientRect();
  const cols = isMobile ? 2 : 4;
  const cardW = isMobile ? 132 : 148;
  const cardH = isMobile ? 84 : 92;
  const gap = isMobile ? 10 : 12;

  const chaoticOffsets = jargonCards.map((_, i) => {
    const angle = ((i * 137.5) % 360) * (Math.PI / 180);
    const edgeDist = Math.max(wrapRect.width, 360) * 0.75;
    const startX = Math.cos(angle) * edgeDist;
    const startY = Math.sin(angle) * edgeDist;
    const stackX = ((i % 5) - 2) * (isMobile ? 22 : 34);
    const stackY = (Math.floor(i / 5) - 1) * (isMobile ? 22 : 28);
    const rot = ((i % 2 === 0 ? 1 : -1) * (6 + (i * 5) % 16));
    const col = i % cols;
    const row = Math.floor(i / cols);
    const gridX = (col - (cols - 1) / 2) * (cardW + gap);
    const gridY = (row - 1.2) * (cardH + gap);
    return { startX, startY, stackX, stackY, rot, gridX, gridY };
  });

  // Set initial positions
  [jargonCards, clearCards].forEach((group) => {
    group.forEach((card, i) => {
      const o = chaoticOffsets[i];
      gsap.set(card, {
        x: o.startX,
        y: o.startY,
        rotation: o.rot * 2,
        opacity: 0,
        willChange: "transform, opacity",
      });
    });
  });

  // Lens quickTo for smooth pointer takeover
  const setLensX = gsap.quickTo(lensEl, "x", { duration: 0.18, ease: "power2.out" });
  const setLensY = gsap.quickTo(lensEl, "y", { duration: 0.18, ease: "power2.out" });

  function updateClipFromLens() {
    const lx = Number(gsap.getProperty(lensEl, "x")) || 0;
    const ly = Number(gsap.getProperty(lensEl, "y")) || 0;
    const cx = wrapRect.width / 2 + lx;
    const cy = wrapRect.height / 2 + ly;
    clearLayer.style.setProperty("--lens-x", `${cx}px`);
    clearLayer.style.setProperty("--lens-y", `${cy}px`);
  }

  function handlePointerMove(e) {
    if (!lensActive || closed) return;
    pointerTakenOver = true;
    const rect = pileWrap.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const tx = clientX - (rect.left + rect.width / 2);
    const ty = clientY - (rect.top + rect.height / 2);
    setLensX(tx);
    setLensY(ty);
    clearLayer.style.setProperty("--lens-x", `${clientX - rect.left}px`);
    clearLayer.style.setProperty("--lens-y", `${clientY - rect.top}px`);
  }

  pileWrap.addEventListener("pointermove", handlePointerMove);
  pileWrap.addEventListener("touchmove", handlePointerMove, { passive: true });

  gsap.set(lensEl, { x: -140, y: -40, scale: 0.5, opacity: 0 });
  gsap.set(wmLetters, { y: 28, opacity: 0 });
  gsap.set("#intro-resolution .intro-tagline, #intro-greeting, #intro-start-btn", { opacity: 0, y: 12 });

  tl = gsap.timeline({
    onComplete: () => {
      overlay.classList.add("intro-at-end");
      jargonCards.concat(clearCards).forEach((c) => { c.style.willChange = "auto"; });
      startGreetings();
      startBtn.focus();
    },
  });

  // Scene 1: The pile-up (0 - 2.2s)
  tl.addLabel("pileUp", 0);
  tl.fromTo("#intro-headline-1", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, 0.1);
  jargonCards.forEach((card, i) => {
    const o = chaoticOffsets[i];
    const t0 = 0.15 + i * 0.08;
    tl.to([card, clearCards[i]], {
      x: o.stackX,
      y: o.stackY,
      rotation: o.rot,
      opacity: 1,
      duration: 0.65,
      ease: "power3.out",
    }, t0);
  });

  // Scene 2: The confusion (2.2 - 3.4s)
  tl.addLabel("confusion", 2.2);
  tl.to("#intro-headline-1", { opacity: 0, y: -10, duration: 0.25 }, 2.2);
  tl.fromTo("#intro-headline-2", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3 }, 2.35);
  tl.to(".hl-word[data-w='bill']", { color: "var(--primary)", scale: 1.08, duration: 0.25, yoyo: true, repeat: 1 }, 2.45);
  tl.to(".hl-word[data-w='fine']", { color: "var(--amber-text)", scale: 1.08, duration: 0.25, yoyo: true, repeat: 1 }, 2.75);
  tl.to(".hl-word[data-w='scam']", { color: "var(--danger)", scale: 1.08, duration: 0.25, yoyo: true, repeat: 1 }, 3.05);

  tl.to(jargonCards.concat(clearCards), {
    rotation: (i) => chaoticOffsets[i % jargonCards.length].rot + (i % 2 === 0 ? 3 : -3),
    y: (i) => chaoticOffsets[i % jargonCards.length].stackY - 4,
    duration: 0.28,
    yoyo: true,
    repeat: 2,
    ease: "sine.inOut",
  }, 2.25);

  tl.fromTo(qmarks, { opacity: 0, y: 16 }, {
    opacity: 0.85,
    y: -26,
    duration: 0.9,
    stagger: 0.1,
    ease: "power1.out",
  }, 2.3);

  // Scene 3: The Faham lens (3.4 - 5.4s)
  tl.addLabel("fahamLens", 3.4);
  tl.call(() => {
    lensActive = true;
    clearLayer.style.setProperty("--lens-r", isMobile ? "74px" : "92px");
  }, null, 3.4);
  tl.to([qmarks, "#intro-headline-2"], { opacity: 0, duration: 0.25 }, 3.4);
  tl.to(lensEl, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.4)" }, 3.45);

  // Automated lens glide (skipped if pointer took over)
  tl.to(lensEl, {
    x: 0,
    y: -10,
    duration: 0.85,
    ease: "sine.inOut",
    onUpdate: () => { if (!pointerTakenOver) updateClipFromLens(); },
  }, 3.6);
  tl.to(lensEl, {
    x: 130,
    y: 35,
    duration: 0.85,
    ease: "sine.inOut",
    onUpdate: () => { if (!pointerTakenOver) updateClipFromLens(); },
  }, 4.45);

  // Cards straighten and snap into tidy grid
  jargonCards.forEach((card, i) => {
    const o = chaoticOffsets[i];
    const tSnap = 3.65 + i * 0.09;
    tl.to([card, clearCards[i]], {
      x: o.gridX,
      y: o.gridY,
      rotation: 0,
      duration: 0.45,
      ease: "power2.out",
    }, tSnap);
  });

  // Scene 4: The resolution (5.4 - 7.0s)
  tl.addLabel("resolution", 5.4);
  tl.to([jargonCards, clearCards, lensEl], {
    opacity: 0,
    y: "+=28",
    duration: 0.45,
    ease: "power2.in",
  }, 5.4);
  tl.to("#intro-resolution", { opacity: 1, duration: 0.1 }, 5.65);
  tl.to(wmLetters, {
    y: 0,
    opacity: 1,
    duration: 0.5,
    stagger: 0.06,
    ease: "back.out(1.7)",
  }, 5.7);
  tl.to("#intro-resolution .intro-tagline", { opacity: 1, y: 0, duration: 0.4 }, 6.1);
  tl.to("#intro-greeting", { opacity: 1, y: 0, duration: 0.35 }, 6.3);
  tl.to("#intro-start-btn", { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 6.45);
  tl.addLabel("resolutionEnd", 7.0);
}
