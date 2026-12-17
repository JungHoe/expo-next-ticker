// Lighthouse 성능 점수·FCP·LCP·TBT·CLS를 주소마다 여러 번 재서 중앙값과 범위를 낸다
// 사용: node scripts/perf/lighthouse.mjs <주소...> [--runs 5]
//
// - Lighthouse는 루트 devDependency(12.8.2)의 CLI를 쓴다. 모바일 기본 설정(시뮬레이션 스로틀링:
//   느린 4G, CPU 4배), 성능 카테고리만
// - 주소를 여러 개 주면 한 번씩 번갈아 잰다. 운영과 PR 미리보기를 같은 시간대에 비교하는 용도다
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { CHROME_PATH, median, readArgs } from "./lib.mjs";

const { urls, runs } = readArgs(
  "node scripts/perf/lighthouse.mjs <주소...> [--runs 5]",
  { runs: 5 },
);
const cli = fileURLToPath(import.meta.resolve("lighthouse/cli/index.js"));
const run = promisify(execFile);

async function lighthouse(url, outputPath) {
  await run(
    process.execPath,
    [
      cli,
      url,
      "--quiet",
      "--only-categories=performance",
      "--output=json",
      `--output-path=${outputPath}`,
      "--chrome-flags=--headless=new",
    ],
    { env: { ...process.env, CHROME_PATH } },
  );
  const report = JSON.parse(await readFile(outputPath, "utf8"));
  // 실패한 측정(NO_FCP 등)은 점수가 null이다. 0점·NaN으로 중앙값에 섞이지 않게 멈춘다
  if (report.runtimeError || report.categories.performance.score == null) {
    throw new Error(
      `${url}: Lighthouse 측정 실패 ${report.runtimeError?.code ?? "점수 없음"}`,
    );
  }
  const audit = (id) => report.audits[id];
  const lcpNode = audit("largest-contentful-paint-element").details?.items?.[0]
    ?.items?.[0]?.node;
  return {
    version: report.lighthouseVersion,
    score: Math.round(report.categories.performance.score * 100),
    fcp: audit("first-contentful-paint").numericValue,
    lcp: audit("largest-contentful-paint").numericValue,
    tbt: audit("total-blocking-time").numericValue,
    cls: audit("cumulative-layout-shift").numericValue,
    lcpElement: lcpNode?.selector ?? "?",
  };
}

const ms = (value) => `${Math.round(value)}ms`;
const summary = (results, key, format) => {
  const values = results.map((result) => result[key]);
  return `${format(median(values))} (${format(Math.min(...values))}~${format(Math.max(...values))})`;
};

const dir = await mkdtemp(join(tmpdir(), "lighthouse-"));
const results = new Map(urls.map((url) => [url, []]));
try {
  for (let round = 1; round <= runs; round++) {
    for (const [index, url] of urls.entries()) {
      const result = await lighthouse(url, join(dir, `${round}-${index}.json`));
      results.get(url).push(result);
      console.log(
        `${round}회 ${url}  점수 ${result.score}  FCP ${ms(result.fcp)}  LCP ${ms(result.lcp)}  TBT ${ms(result.tbt)}  CLS ${result.cls.toFixed(3)}`,
      );
    }
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(`\n중앙값(범위), ${runs}회`);
for (const [url, list] of results) {
  console.log(`${url}  Lighthouse ${list[0].version}`);
  console.log(
    `  점수 ${summary(list, "score", String)}  FCP ${summary(list, "fcp", ms)}  LCP ${summary(list, "lcp", ms)}  TBT ${summary(list, "tbt", ms)}  CLS ${summary(list, "cls", (v) => v.toFixed(3))}`,
  );
  console.log(
    `  LCP 요소 ${[...new Set(list.map((r) => r.lcpElement))].join(" | ")}`,
  );
}
