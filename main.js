import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/fraunces/latin-600.css";

import "./style.css";
import {
  createIcons,
  Search,
  ShoppingBag,
  Menu,
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  Mouse,
  X,
  Plus,
  Phone,
  Mail,
  Camera,
} from "lucide";
import { spices } from "./catalog";
const $ = (selector) => document.querySelector(selector);
const list = (fn) => spices.map(fn).join("");
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const flower =
  '<svg viewBox="-15 -15 30 30" fill="currentColor">' +
  repeat(
    10,
    (i) =>
      '<ellipse rx="2" ry="6" cy="-8" transform="rotate(' + i * 36 + ')"/>',
  ) +
  "</svg>";

$(".ribbon").innerHTML = [
  "Garam Masala",
  "Chilli Powder",
  "Turmeric Powder",
  "Coriander Powder",
  "Garam Masala",
  "Chilli Powder",
]
  .map((s) => flower + s)
  .join("");
import { initHero } from "./hero";
import { initStore } from "./store";
const reduced = matchMedia(
  "(prefers-reduced-motion: reduce), (max-height:620px)",
);
const section = $("#explore"),
  stage = $(".stage");
$("#packs").innerHTML = list(
  (p, i) =>
    `<div class="pack"><img src="/${i}.webp" alt=""><img src="/${i}.webp" alt="${p.name}"></div>`,
);
$(".steps").innerHTML = list(
  (p, i) => `<button aria-label="Explore ${p.name}">0${i + 1}</button>`,
);
$("#particles").innerHTML = repeat(
  30,
  (i) => '<i aria-hidden="true">' + (i % 3 ? "•" : "✦") + "</i>",
);
const packs = [...document.querySelectorAll(".pack")],
  steps = [...document.querySelectorAll(".steps button")],
  dots = [...document.querySelectorAll("#particles i")];
let current = -1,
  queued = false;
function render(progress) {
  const index = Math.round(progress);
  if (index !== current) {
    current = index;
    const p = spices[index];
    stage.style.backgroundColor = p.color;
    $(".stage h2").textContent = p.name;
    $(".stage p").textContent = p.note;
    steps.forEach((b, i) => b.classList.toggle("active", i === index));
  }
  packs.forEach((el, i) => {
    const d = i - progress;
    el.hidden = Math.abs(d) >= 1;
    if (!el.hidden) {
      el.style.transform = `translate(-50%,-50%) translate3d(${d * 75}%,${d * 74}%,${-Math.abs(d) * 320}px) rotateZ(${-8 + d * 55}deg) rotateY(${-12 + d * 105}deg)`;
      el.style.opacity = Math.min(1, (1 - Math.abs(d)) * 2);
    }
  });
  dots.forEach((el, i) => {
    const phase = (progress + i / 30) % 1,
      a = i * 2.4,
      r = phase * 70;
    el.style.transform = `translate3d(${Math.cos(a) * r}vmax,${Math.sin(a) * r}vmax,0) scale(${phase * 2})`;
    el.style.opacity = 1 - phase;
  });
}
function frame() {
  cartButton.classList.toggle(
    "floating",
    scrollY >= section.offsetTop + section.offsetHeight - 4,
  );
  queued = false;
  if (reduced.matches) return;
  const rect = section.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > innerHeight) return;
  render(
    Math.max(
      0,
      Math.min(3, (-rect.top / (rect.height - stage.offsetHeight)) * 3),
    ),
  );
}
function schedule() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(frame);
  }
}
steps.forEach(
  (b, i) =>
    (b.onclick = () =>
      reduced.matches
        ? render(i)
        : scrollTo({
            top:
              section.offsetTop +
              ((section.offsetHeight - stage.offsetHeight) * i) / 3,
            behavior: "smooth",
          })),
);
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", schedule);
render(0);
schedule();
$("#view").onclick = () => detail(current);
createIcons({
  icons: {
    Search,
    ShoppingBag,
    Menu,
    ArrowRight,
    ArrowLeft,
    ArrowDown,
    Mouse,
    X,
    Plus,
    Phone,
    Mail,
    Camera,
  },
});

const cartButton = $("#cart");
const { detail } = initStore();
initHero(detail);
const ornament = document.querySelector(".halo");
ornament.innerHTML =
  '<svg viewBox="-500 -500 1000 1000" fill="none" stroke="currentColor" style="stroke-width:1.1">' +
  repeat(
    48,
    (i) =>
      `<g transform="rotate(${i * 7.5})"><path d="M0 460Q-57 400 0 330Q57 400 0 460M0 447Q-42 400 0 342Q42 400 0 447M0 422Q-24 395 0 370Q24 395 0 422M0 340Q-38 280 0 215Q38 280 0 340"/><circle cy="-474" r="4"/><circle cy="-395" r="5"/></g>`,
  ) +
  [349, 355, 360, 465, 482, 488]
    .map((r) => '<circle r="' + r + '"/>')
    .join("") +
  "</svg>";
