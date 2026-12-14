import { quote, offers } from "../pricing.js";
import assert from "node:assert/strict";
for (let code = 0; code < 625; code++) {
  const cart = [0, 1, 2, 3].map((i) => Math.floor(code / 5 ** i) % 5);
  let best = 0;
  for (let a = 0; a <= 4; a++)
    for (let b = 0; b <= 4; b++)
      for (let c = 0; c <= 4; c++) {
        if (
          a + c <= cart[0] &&
          a + b + c <= cart[1] &&
          b + c <= cart[2] &&
          a + c <= cart[3]
        )
          best = Math.max(best, 34 * a + 25 * b + 63 * c);
      }
  assert.equal(quote(cart).savings, best, cart.join(","));
}
console.log("625 mixed carts passed");
