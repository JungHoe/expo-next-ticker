// 첫 로드에 받은 JS: Script 응답 수, 전송 바이트(encodedDataLength), 압축 전 바이트
// 사용: node scripts/perf/js-bytes.mjs <주소...> [--runs 1]
// 헤드리스 Chrome, 캐시 끔. 같은 배포본이면 매번 같은 값이 나온다
import { kb, launchChrome, readArgs, sleep } from "./lib.mjs";

const { urls, runs } = readArgs(
  "node scripts/perf/js-bytes.mjs <주소...> [--runs 1]",
  { runs: 1 },
);

async function measure(browser, url) {
  const page = await browser.newPage();
  await page.setCacheEnabled(false);
  const cdp = await page.createCDPSession();
  await cdp.send("Network.enable");
  const types = new Map();
  const transferred = new Map();
  const decoded = new Map();
  cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
  cdp.on("Network.dataReceived", (e) =>
    decoded.set(e.requestId, (decoded.get(e.requestId) ?? 0) + e.dataLength),
  );
  cdp.on("Network.loadingFinished", (e) =>
    transferred.set(e.requestId, e.encodedDataLength),
  );
  // 시세 폴링이 계속 요청하므로 networkidle0에 닿지 않을 수 있다. 시간이 다 되면 그때까지 받은 것으로 센다
  await page
    .goto(url, { waitUntil: "networkidle0", timeout: 60_000 })
    .catch((error) => {
      if (error?.name !== "TimeoutError") throw error;
    });
  await sleep(1_500);
  await page.close();

  let count = 0;
  let encoded = 0;
  let raw = 0;
  for (const [id, type] of types) {
    if (type !== "Script") continue;
    count++;
    encoded += transferred.get(id) ?? 0;
    raw += decoded.get(id) ?? 0;
  }
  console.log(
    `${url}  스크립트 ${count}개  전송 ${kb(encoded)}  압축 전 ${kb(raw)}`,
  );
}

const browser = await launchChrome();
try {
  for (let run = 0; run < runs; run++) {
    for (const url of urls) await measure(browser, url);
  }
} finally {
  await browser.close();
}
