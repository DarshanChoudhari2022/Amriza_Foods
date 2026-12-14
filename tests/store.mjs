import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
for (const width of [320, 390, 768, 1366]) {
  const p = await browser.newPage({
    viewport: { width, height: width === 320 ? 640 : 800 },
  });
  p.setDefaultTimeout(3000);
  await p.goto("http://localhost:5173", { waitUntil: "networkidle" });
  await p.click('[data-dir="1"]');
  await p.click("#featured");
  assert.match(await p.innerText("dialog"), /Chilli/);
  await p.click("#close");
  await p.click("#search");
  await p.fill("input", "turm");
  await p.click("#results button");
  await p.click("#panel [data-add]");
  await p.click("[data-minus]");
  assert.match(await p.innerText("dialog"), /empty/);
  await p.click("#close");
  for (let i = 0; i < 4; i++) {
    await p.evaluate((i) => {
      let s = document.querySelector("#explore");
      scrollTo({
        top: s.offsetTop + ((s.offsetHeight - innerHeight) * i) / 3,
        behavior: "instant",
      });
    }, i);
    await p.waitForTimeout(120);
    assert.equal(await p.innerText(".steps .active"), "0" + (i + 1));
    const box = await p.locator(".pack img:last-child").nth(i).boundingBox();
    assert(box.x > 0 && box.x + box.width < width);
  }
  assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
  console.log(width, "passed");
  await p.close();
}
await browser.close();
