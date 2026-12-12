import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", (e) => {
  throw e;
});
p.setDefaultTimeout(5000);
p.on("console", (m) => console.log(m.text().slice(0, 200)));
await p.goto("http://localhost:5173/");
await p.waitForSelector("#plan");
await p.waitForTimeout(600);
await p.screenshot({ path: "/tmp/desktop.jpg", quality: 90 });
await p.click("#facilityList");
await p.click('[data-k="7"]');
assert.equal(await p.getAttribute('[data-k="7"]', "aria-pressed"), "false");
await p.click('[data-k="7"]');
await p.click("#facilityList");
await p.click("#mode2");
await p.waitForTimeout(400);
assert.equal(await p.locator("#mode2").getAttribute("class"), "active");
await p.screenshot({ path: "/tmp/flat.jpg" });
await p.click("#mode3");
await p.click("#plan");
async function testPlan(name) {
  await p.fill("input", "Teler");
  await p.locator(".result").filter({ hasText: "Base" }).first().click();
  await p.fill("input", "Dôme");
  await p.locator(".result").filter({ hasText: "Top" }).first().click();
  await p.selectOption("select", "1");
  assert.ok((await p.locator(".step").count()) > 2);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "/tmp/" + name + ".jpg" });
  await p.selectOption("select", "0");
  assert.match(await p.locator("#panel").textContent(), /No connected/);
}
await testPlan("plan");
await p.setViewportSize({ width: 390, height: 844 });
await p.reload();
await p.waitForTimeout(1500);
await p.screenshot({ path: "/tmp/mobile.jpg", quality: 90 });
await p.click("#mobileRoute");
await testPlan("plan2");
await b.close();

// Devices without WebGL must fall back to the 2D canvas map.
const nb = await chromium.launch({ args: ["--disable-webgl", "--disable-3d-apis"] });
const np = await nb.newPage({ viewport: { width: 1280, height: 800 } });
np.on("pageerror", (e) => {
  throw e;
});
np.setDefaultTimeout(5000);
await np.goto("http://localhost:5173/");
await np.waitForSelector("#plan");
await np.locator("#loading").waitFor({ state: "detached" });
assert.equal(await np.locator("#mode3").isDisabled(), true);
assert.equal(await np.locator("#mode2").getAttribute("class"), "active");
assert.match(await np.locator("#toast").textContent(), /WebGL unavailable/);
await np.waitForTimeout(600);
await np.screenshot({ path: "/tmp/nowebgl.jpg", quality: 90 });
await nb.close();
