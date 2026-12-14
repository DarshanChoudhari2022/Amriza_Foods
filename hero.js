import { spices } from "./catalog";
import "./hero.css";
export function initHero(detail) {
  const $ = (s) => document.querySelector(s);
  const nav = $("nav"),
    menu = $("#menu");
  function toggle(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
  }
  menu.onclick = () => toggle(!nav.classList.contains("open"));
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target)) toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") toggle(false);
  });
  const fan = $("#fan"),
    hero = $(".hero"),
    auto = $("#auto");
  const motion = matchMedia("(prefers-reduced-motion:reduce)");
  const palette = ["#166445", "#942f21", "#985306", "#08615a"];
  const n = spices.length,
    mod = (i) => ((i % n) + n) % n;
  let position = 0,
    target = 0,
    active = -1,
    raf,
    last,
    drag,
    playing = !motion.matches,
    visible = true,
    timer;
  const slides = Array.from({ length: n * 2 }, (_, i) => {
    const el = document.createElement("button");
    el.innerHTML =
      '<img draggable="false" src="/' +
      mod(i) +
      '.webp" alt="' +
      spices[mod(i)].name +
      '">';
    fan.append(el);
    return el;
  });
  function paint() {
    const mobile = innerWidth <= 740;
    const selected = mod(Math.round(position));
    if (selected !== active) {
      if (active !== -1) hero.classList.add("changing");
      active = selected;
      hero.style.backgroundColor = palette[active];
      $("#featured").textContent = spices[active].name;
      $("#heroBuy").textContent = "Shop now  ·  ₹" + spices[active].price;
      $(".counter span").textContent = "0" + (active + 1);
    }
    slides.forEach((el, i) => {
      const d =
          i -
          position -
          slides.length * Math.round((i - position) / slides.length),
        a = Math.abs(d);
      el.dataset.distance = d;
      el.tabIndex = a < 0.5 ? 0 : -1;
      el.style.zIndex = Math.round(100 - a * 20);
      el.style.opacity = Math.min(1, Math.max(0, 1 - (a - 2.2) * 0.85));
      el.style.transform =
        "translate(-50%,-50%) translate3d(" +
        d * (mobile ? 107 : 111 - a * 5) +
        "%," +
        (a * 10 + a * a * 2.6) +
        "%,0) rotate(" +
        d * 10 +
        "deg) perspective(1100px) rotateY(" +
        (-d * 9 - 3) +
        "deg) scale(" +
        Math.max(0.45, 1 - a * 0.15) +
        ")";
    });
  }
  function tick(t) {
    const dt = last ? Math.min(50, t - last) : 16;
    last = t;
    position += (target - position) * (1 - Math.exp(-dt / 110));
    if (Math.abs(target - position) < 0.002 || motion.matches) {
      position = target;
      raf = last = 0;
    } else raf = requestAnimationFrame(tick);
    paint();
  }
  function reset() {
    clearTimeout(timer);
    auto.innerHTML =
      (playing ? "Ⅱ &nbsp; Pause" : "▶ &nbsp; Play") + " autoplay";
    if (playing && visible && !document.hidden && !drag && !$("dialog").open)
      timer = setTimeout(() => go(1), 5500);
  }
  function go(step, manual = false) {
    if (manual) playing = false;
    target += step;
    if (motion.matches) {
      position = target;
      paint();
    } else if (!raf) raf = requestAnimationFrame(tick);
    reset();
  }
  auto.onclick = () => {
    playing = !playing;
    reset();
  };
  motion.onchange = () => {
    playing = false;
    reset();
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    reset();
  }).observe(hero);
  document.addEventListener("visibilitychange", reset);
  $("dialog").addEventListener("close", reset);
  new MutationObserver(reset).observe($("dialog"), {
    attributes: true,
    attributeFilter: ["open"],
  });
  document
    .querySelectorAll("[data-dir]")
    .forEach((b) => (b.onclick = () => go(+b.dataset.dir, true)));
  $("#featured").onclick = $("#heroBuy").onclick = () => detail(mod(target));
  hero.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      go(e.key === "ArrowRight" ? 1 : -1, true);
    }
  };
  fan.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    cancelAnimationFrame(raf);
    raf = last = 0;
    drag = { x: e.clientX, start: position, slide: e.target.closest("button") };
    fan.setPointerCapture(e.pointerId);
    reset();
  };
  fan.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (drag.moved) {
      position = drag.start - dx / slides[0].offsetWidth;
      paint();
    }
  };
  fan.onpointerup = (e) => {
    if (!drag || !e.isPrimary) return;
    const { moved, slide } = drag;
    drag = null;
    target = Math.round(position);
    const step = slide && !moved ? Math.round(+slide.dataset.distance) : 0;
    go(step, true);
    if (!step && !moved && slide) detail(mod(target));
  };
  fan.onpointercancel = () => {
    drag = null;
    target = Math.round(position);
    go(0);
  };
  fan.onclick = (e) => {
    if (!e.detail && e.target.closest("button")) detail(active);
  };
  addEventListener("resize", paint);
  paint();
  reset();
}
