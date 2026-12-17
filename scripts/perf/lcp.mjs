// 실제 브라우저의 LCP 후보를 시각·요소·크기와 함께 모두 기록한다(FCP와 같이)
// 사용: node scripts/perf/lcp.mjs <주소...> [--cpu 1] [--runs 3]
// 헤드리스 Chrome, 캐시 끔. Lighthouse LCP(추정값)와 비교하는 용도다
import { launchChrome, MOBILE_VIEWPORT, readArgs, sleep } from "./lib.mjs";

const { urls, cpu, runs } = readArgs(
  "node scripts/perf/lcp.mjs <주소...> [--cpu 1] [--runs 3]",
  { cpu: 1, runs: 3 },
);

/** 브라우저에서 실행된다. 바깥 변수를 쓰지 않는다 */
function observe() {
  window.__perf = { lcp: [], paint: [] };
  const describe = (element) => {
    if (!element) return null;
    const text = (element.textContent ?? "").trim().slice(0, 20);
    return `${element.tagName.toLowerCase()}.${element.getAttribute("class") ?? ""} "${text}"`;
  };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      window.__perf.lcp.push({
        time: Math.round(entry.startTime),
        size: entry.size,
        element: describe(entry.element),
      });
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      window.__perf.paint.push(`${entry.name} ${Math.round(entry.startTime)}`);
    }
  }).observe({ type: "paint", buffered: true });
}

const browser = await launchChrome();
try {
  for (const url of urls) {
    for (let run = 1; run <= runs; run++) {
      const page = await browser.newPage();
      await page.setViewport(MOBILE_VIEWPORT);
      await page.setCacheEnabled(false);
      await page.emulateCPUThrottling(cpu);
      await page.evaluateOnNewDocument(observe);
      await page.goto(url, { waitUntil: "load" });
      await sleep(3_000);
      const { lcp, paint, ttfb } = await page.evaluate(() => ({
        ...window.__perf,
        ttfb: Math.round(
          performance.getEntriesByType("navigation")[0].responseStart,
        ),
      }));
      await page.close();
      console.log(
        `${url}  CPU ${cpu}배  ${run}회  TTFB ${ttfb}  ${paint.join("  ")}`,
      );
      for (const entry of lcp) {
        console.log(
          `  LCP 후보 ${entry.time}ms  크기 ${entry.size}  ${entry.element}`,
        );
      }
    }
  }
} finally {
  await browser.close();
}
