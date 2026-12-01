// LCP-mérés lassított mobilon: node lcp.mjs <url> [runs]
import { chromium, devices } from "playwright";
const url = process.argv[2];
const runs = Number(process.argv[3] ?? 5);
const browser = await chromium.launch();
const out = [];
for (let i = 0; i < runs; i++) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  // Lighthouse "Slow 4G" mobil profil: 150 ms RTT, 1.6 Mbps le, 750 kbps fel, 4x CPU
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  let bytes = 0, reqs = 0;
  page.on("response", async (r) => { reqs++; try { bytes += (await r.body()).length; } catch {} });
  await page.addInitScript(() => {
    window.__lcp = 0; window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; window.__lcpEl = l.getEntries().at(-1)?.element?.outerHTML?.slice(0, 80); }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
    return { ttfb: Math.round(n.responseStart), fcp: Math.round(fcp), lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3), el: window.__lcpEl };
  });
  out.push({ run: i + 1, ...m, reqs, kB: +(bytes / 1024).toFixed(1) });
  await ctx.close();
}
await browser.close();
console.table(out);
