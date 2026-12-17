// 실시간 갱신 중 렌더 비용: 초당 커밋, 초당 컴포넌트 렌더(컴포넌트별), 초당 메인 스레드 시간
// 사용: node scripts/perf/renders.mjs <주소...> [--cpu 4] [--seconds 30] [--top 25]
//
// - React DevTools와 같은 방식으로 페이지보다 먼저 __REACT_DEVTOOLS_GLOBAL_HOOK__을 넣고 커밋마다
//   파이버 트리를 본다. 앱 코드는 바꾸지 않는다
// - "다시 그림" = 이번 커밋에 마운트됐거나 PerformedWork 플래그가 선 함수·클래스 컴포넌트.
//   하위 트리를 통째로 건너뛰었으면 child가 이전 커밋과 같으므로 그 아래로 내려가지 않는다
// - 메인 스레드 시간 = CDP Performance.getMetrics의 TaskDuration·ScriptDuration 차이
// - production 빌드는 컴포넌트 이름이 줄어 있다. 이름은 개발 빌드에서 확인한다(횟수는 같다)
import { launchChrome, MOBILE_VIEWPORT, readArgs, sleep } from "./lib.mjs";

const { urls, cpu, seconds, top } = readArgs(
  "node scripts/perf/renders.mjs <주소...> [--cpu 4] [--seconds 30] [--top 25]",
  { cpu: 4, seconds: 30, top: 25 },
);
const WARMUP_MS = 5_000;

/** 브라우저에서 실행된다. 바깥 변수를 쓰지 않는다 */
function installHook() {
  // React 파이버 태그와 플래그(react-reconciler ReactWorkTags·ReactFiberFlags)
  // 함수, 클래스, forwardRef, 단순 memo. memo(14)는 감싼 안쪽 파이버가 따로 렌더를 세므로 빼야 두 번 세지 않는다
  const COMPONENT_TAGS = new Set([0, 1, 11, 15]);
  const PERFORMED_WORK = 1;
  const nameOf = (fiber) => {
    const type = fiber.type;
    if (!type) return "?";
    return (
      type.displayName ||
      type.name ||
      type.render?.displayName ||
      type.render?.name ||
      type.type?.displayName ||
      type.type?.name ||
      "Anonymous"
    );
  };
  const visit = (first, out) => {
    for (let fiber = first; fiber; fiber = fiber.sibling) {
      const mounted = fiber.alternate === null;
      if (
        COMPONENT_TAGS.has(fiber.tag) &&
        (mounted || (fiber.flags & PERFORMED_WORK) === PERFORMED_WORK)
      ) {
        out.push(nameOf(fiber));
      }
      if (fiber.child && (mounted || fiber.child !== fiber.alternate.child)) {
        visit(fiber.child, out);
      }
    }
  };
  window.__perf = { recording: false, commits: [] };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    isDisabled: false,
    renderers: new Map(),
    inject(renderer) {
      const id = this.renderers.size + 1;
      this.renderers.set(id, renderer);
      return id;
    },
    checkDCE() {},
    onScheduleFiberRoot() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    onCommitFiberRoot(_id, root) {
      if (!window.__perf.recording) return;
      const rendered = [];
      visit(root.current.child, rendered);
      window.__perf.commits.push(rendered);
    },
  };
}

async function measure(browser, url) {
  const page = await browser.newPage();
  await page.setViewport(MOBILE_VIEWPORT);
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: "light" },
  ]);
  await page.evaluateOnNewDocument(installHook);
  await page.goto(url, { waitUntil: "load" });
  await sleep(WARMUP_MS);

  const cdp = await page.createCDPSession();
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await cdp.send("Performance.enable");
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
        m.name,
        m.value,
      ]),
    );

  const before = await metrics();
  await page.evaluate(() => {
    window.__perf.recording = true;
  });
  await sleep(seconds * 1_000);
  await page.evaluate(() => {
    window.__perf.recording = false;
  });
  const after = await metrics();
  const commits = await page.evaluate(() => window.__perf.commits);
  const renderers = await page.evaluate(
    () => window.__REACT_DEVTOOLS_GLOBAL_HOOK__.renderers.size,
  );
  await page.close();

  const perSecond = (value) => value / seconds;
  const msPerSecond = (name) =>
    (perSecond(after[name] - before[name]) * 1_000).toFixed(1);
  const counts = new Map();
  let total = 0;
  for (const rendered of commits) {
    for (const name of rendered) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
      total++;
    }
  }

  console.log(`${url}  CPU ${cpu}배  ${seconds}초  renderers=${renderers}`);
  if (renderers === 0) console.log("  React를 찾지 못했다");
  console.log(
    `  커밋 ${commits.length} (${perSecond(commits.length).toFixed(2)}/초)  컴포넌트 렌더 ${total} (${perSecond(total).toFixed(1)}/초)`,
  );
  console.log(
    `  메인 스레드 ${msPerSecond("TaskDuration")}ms/초 (스크립트 ${msPerSecond("ScriptDuration")}, 레이아웃 ${msPerSecond("LayoutDuration")}, 스타일 ${msPerSecond("RecalcStyleDuration")})`,
  );
  console.log("  컴포넌트별 초당 렌더:");
  for (const [name, count] of [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)) {
    console.log(`  ${perSecond(count).toFixed(2).padStart(8)}  ${name}`);
  }
}

const browser = await launchChrome();
try {
  for (const url of urls) await measure(browser, url);
} finally {
  await browser.close();
}
