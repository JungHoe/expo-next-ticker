// 성능 측정 스크립트가 같이 쓰는 것. 근거: docs/spec/performance.md §3
import { parseArgs } from "node:util";
import puppeteer from "puppeteer-core";

/** 설치된 Chrome을 쓴다. Lighthouse(chrome-launcher)도 같은 환경 변수를 읽는다 */
export const CHROME_PATH =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** Lighthouse 모바일 기본 설정과 같은 화면(412×823, DPR 1.75) */
export const MOBILE_VIEWPORT = {
  width: 412,
  height: 823,
  deviceScaleFactor: 1.75,
  isMobile: true,
};

export function launchChrome() {
  return puppeteer.launch({ executablePath: CHROME_PATH, headless: true });
}

/** 위치 인자는 주소, 나머지는 숫자 옵션. 주소가 없으면 사용법을 보여 주고 끝낸다 */
export function readArgs(usage, options) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries(
      Object.keys(options).map((name) => [name, { type: "string" }]),
    ),
  });
  if (positionals.length === 0) {
    console.error(`사용: ${usage}`);
    process.exit(1);
  }
  const numbers = Object.fromEntries(
    Object.entries(options).map(([name, fallback]) => [
      name,
      values[name] === undefined ? fallback : Number(values[name]),
    ]),
  );
  return { urls: positionals, ...numbers };
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export const kb = (bytes) => `${(bytes / 1024).toFixed(1)}KB`;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
