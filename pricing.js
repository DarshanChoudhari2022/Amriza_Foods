import { spices } from "./catalog.js";
export const offers = [
  {
    name: "Paneer Butter Masala",
    ids: [0, 1, 3],
    price: 299,
    tip: "Stir coriander and chilli into a buttery tomato gravy. Add paneer and cream, then finish with garam masala.",
  },
  {
    name: "Dal Tadka",
    ids: [1, 2],
    price: 149,
    tip: "Simmer lentils with turmeric. Take sizzling garlic and cumin off the heat, stir in chilli powder and pour over the dal.",
  },
  {
    name: "Punjabi Chole",
    ids: [0, 1, 2, 3],
    price: 349,
    tip: "Soften onions with ginger. Stir in turmeric, chilli, coriander and tomatoes. Simmer with cooked chickpeas and finish with garam masala.",
  },
].map((o) => ({
  ...o,
  regular: o.ids.reduce((s, i) => s + spices[i].price, 0),
}));

// Each combo uses one chilli pouch. For a fixed count of four-pack
// combos, the two remaining offers compete only for leftover chilli.
export function quote(items) {
  const regular = items.reduce((s, q, i) => s + q * spices[i].price, 0);
  let savings = 0,
    applied = [];
  const sorted = offers
    .slice(0, 2)
    .sort((a, b) => b.regular - b.price - (a.regular - a.price));
  for (let full = 0; full <= Math.min(...items); full++) {
    const left = items.slice(),
      rows = [];
    function take(offer, qty) {
      if (!qty || offer.regular <= offer.price) return;
      rows.push({
        name: offer.name,
        qty,
        saving: qty * (offer.regular - offer.price),
      });
      offer.ids.forEach((i) => (left[i] -= qty));
    }
    take(offers[2], full);
    for (const o of sorted) take(o, Math.min(...o.ids.map((i) => left[i])));
    const saving = rows.reduce((s, o) => s + o.saving, 0);
    if (saving > savings) {
      savings = saving;
      applied = rows;
    }
  }
  return { regular, applied, savings, subtotal: regular - savings };
}
