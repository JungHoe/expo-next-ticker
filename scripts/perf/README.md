# 성능 측정 스크립트

`docs/spec/performance.md` §3의 측정을 다시 하는 스크립트다. 저장소 루트에서 실행한다.

- 도구 버전은 루트 devDependency로 고정했다: Lighthouse 12.8.2, puppeteer-core 25.16.0
- 브라우저는 설치된 Chrome을 쓴다. macOS 기본 경로가 아니면 `CHROME_PATH`를 준다
- 크기는 KB = 1024바이트다
- 앱 코드는 바꾸지 않는다. 렌더 수는 React DevTools 전역 훅으로 읽는다

| 측정 | 명령 | 비고 |
|---|---|---|
| Lighthouse 5번 중앙값·범위 | `node scripts/perf/lighthouse.mjs <주소...> [--runs 5]` | 주소를 여러 개 주면 번갈아 잰다(운영과 PR 미리보기 비교). 시세 폴링 때문에 한 번에 약 1분 걸린다 |
| 실제 LCP 후보 | `node scripts/perf/lcp.mjs <주소...> [--cpu 1] [--runs 3]` | 캐시 끔. CPU 4배는 `--cpu 4` |
| 첫 로드 JS | `node scripts/perf/js-bytes.mjs <주소...>` | 캐시 끔. `Script` 응답 수·전송 바이트·압축 전 바이트 |
| 경로별 클라이언트 JS | `pnpm --filter web exec next analyze --output` 뒤 `node scripts/perf/bundle.mjs [경로] [--expand zod]` | 경로 기본값 `/stocks/[ticker]`. 압축 전(괄호는 압축 후) |
| 렌더 비용 | `node scripts/perf/renders.mjs <주소...> [--cpu 4] [--seconds 30]` | 412×823, 열고 5초 뒤부터 잰다 |
| 앱 번들 | `pnpm --filter mobile exec expo export --platform android --output-dir <폴더>` 뒤 `ls -l <폴더>/_expo/static/js/android/*.hbc` | Hermes 바이트코드 바이트. 같은 소스여도 빌드마다 1바이트 안팎 다를 수 있다(헤더의 소스 해시가 같으면 같은 소스) |

## 렌더 비용을 잴 서버
production 빌드로 잰다. 앱은 Expo 웹 미리보기를 production 모드로 띄우고 시세는 로컬 웹 서버에서 받는다.

```bash
pnpm --filter web build && pnpm --filter web exec next start -p 3100
EXPO_PUBLIC_API_BASE_URL=http://localhost:3100 pnpm --filter mobile exec expo start --web --port 8083 --no-dev --minify

node scripts/perf/renders.mjs http://localhost:3100/ "http://localhost:3100/stocks/AAPL" \
  http://localhost:8083/ "http://localhost:8083/stocks/AAPL?range=1h"
```

production 빌드는 컴포넌트 이름이 줄어 있다(`o`, `v` 등). 이름은 개발 서버(`pnpm --filter web dev`)에서 같은 화면을 재서 맞춘다. 횟수는 두 빌드에서 같다.
