import { offers, quote } from "./pricing";
import { spices } from "./catalog";
import "./recipes.css";
const names = (o) => o.ids.map((i) => spices[i].name).join(" · ");
const photo = (i) =>
  `<img loading="lazy" src="/recipe${i}.webp" alt="${offers[i].name}">`;
const cta = (o, i) =>
  `<button data-offer="${i}" class="pill">Add combo <span>+</span></button>`;
export function recipes(show, add) {
  document.querySelector(".recipes").innerHTML = offers
    .map(
      (o, i) => `<article>
 <button class="dish" data-recipe="${i}">${photo(i)}<b>Save ₹${o.regular - o.price}</b></button>
 <div class="recipe-body"><div class="minis">${o.ids.map((id) => '<img src="/' + id + '.webp" alt="">').join("")}</div>
 <small>${o.ids.length} SPICES · 100 G EACH</small><h3>${o.name}</h3>
 <p>${names(o)}</p>
 <button class="tips" data-recipe="${i}">Cooking tip ↗</button>
 <div class="offerPrice"><strong>₹${o.price} <del>₹${o.regular}</del></strong>${cta(o, i)}</div></div></article>`,
    )
    .join("");
  document.addEventListener("click", (e) => {
    const d = e.target.closest("button")?.dataset;
    if (!d) return;
    if (d.offer !== undefined) add(offers[d.offer]);
    if (d.recipe !== undefined) {
      const i = +d.recipe,
        o = offers[i];
      show(
        `<div class="tipPhoto">${photo(i)}</div><h2>${o.name}</h2><p>${o.tip}</p><b>In this combo · ${o.ids.length} × 100 g</b><p>${names(o)}</p>₹${o.price} · Save ₹${o.regular - o.price}${cta(o, i)}`,
      );
    }
  });
}
export function discounts(items) {
  const { savings, applied, regular } = quote(items);
  if (!savings) return "";
  return `<aside class="discount"><b>✳ You save ₹${savings}</b><div>Regular total <del>₹${regular}</del></div>${applied.map((a) => "<div>" + a.name + " × " + a.qty + " <strong>−₹" + a.saving + "</strong></div>").join("")}</aside>`;
}
