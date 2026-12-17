# AI가 틀린 지점

AI가 쓴 코드의 잘못을 장치(타입·lint·테스트·리뷰·화면 확인)가 잡은 기록. 새 항목은 위에 추가한다.

## 요약
2026-12-17 기준 20건. 처음 잡은 장치로 묶었다.

| 잡은 장치 | 건수 |
|---|---|
| 리뷰: AI 리뷰어(code-reviewer, 설치된 라이브러리 소스·재현으로 근거) | 9 |
| 리뷰: 사람(지원자) | 2 |
| 빌드(`next build` 미리 렌더링) | 2 |
| 측정(`next analyze`, 측정 스크립트 재현) | 2 |
| 화면 확인(웹·앱 나란히 비교, Hallmark 렌더 검사) | 2 |
| 문서 확인(앱의 `AGENTS.md`가 가리키는 번들 문서) | 2 |
| 검사 도구를 알려진 나쁜 페이지로 시험 | 1 |

같은 실수가 다시 나온 것: 렌더 중 `Date.now()`(#13·#16·#30에서 세 번). 세 번째 뒤로 `CLAUDE.md` 규칙에 "라이브러리 내부 호출도 해당"을 넣었다.

## 기록
| 날짜 | 이슈·PR | AI가 틀린 것 | 잡은 장치 | 재발 방지로 바꾼 것 |
|---|---|---|---|---|
| 2026-12-17 | #39 · #43 | 렌더 수 측정(DevTools 훅)이 `memo` 컴포넌트를 두 번 셌다. `memo`(파이버 태그 14)와 감싼 안쪽 컴포넌트가 둘 다 PerformedWork 플래그를 세우는데 둘 다 셌다. 그래서 앱 목록(react-native-web `Pressable`이 `memo(forwardRef)`)의 렌더가 226.3/초로 부풀었다(고친 뒤 216.7) | 리뷰(code-reviewer, 설치된 react-dom 19.3.0의 `updateMemoComponent` 소스 대조) | 태그 14를 세지 않는다(안쪽 파이버가 렌더를 센다). spec 앱 수치를 다시 재서 고쳤다. 같은 리뷰가 지적한 "실패한 측정을 0·NaN으로 내는" 두 곳도 오류로 멈추게 했다 |
| 2026-12-16 | #39 · #43 | spec(`performance.md` §4)에 `/stocks/[ticker]` 클라이언트 JS 합계를 746KB로 적었다. 이 값만 바이트를 1000으로 나눴고, 같은 줄의 zod 103.5KB와 결정 기록의 개선 후 합계 677KB는 1024로 나눈 값이었다. 그래서 zod/mini로 줄어드는 폭이 실제(51.7KB)보다 큰 69KB로 보였다 | 측정 스크립트로 같은 커밋을 다시 잼(#39 수용 기준 "스크립트로 잰 값이 spec의 개선 전 수치와 맞는다"). 합계가 728.9KB로 나왔다 | spec 합계를 728.9KB로 고치고 spec·스크립트 README에 "KB = 1024바이트"를 적었다. #40 본문도 고쳤다. 크기는 손으로 나누지 않고 스크립트 출력(`bundle.mjs`)을 옮긴다 |
| 2026-11-18 | #38 · #42 | 공유 스키마의 zod를 줄이려고 `import { z } from "zod/mini"`로 바꾸면 클라이언트 JS가 작아진다고 가정했다. 실제로는 `/stocks/[ticker]`의 zod가 103.5KB에서 341KB로 커졌다(`z`가 실제 객체라 Turbopack이 쓰지 않는 부분을 덜어 내지 못하고 모든 locale이 들어온다). `import * as z`로 바꿔도 `z.core.$ZodError`를 쓰면 `core` 전체가 들어왔다 | 측정(`next analyze --output`으로 경로의 패키지별 크기를 바꾸기 전후 비교) | spec(`performance.md` §7)에 세 방식의 측정값을 남기고, #40 수용 기준에 "zod 크기와 합계를 PR에 전후로 적는다"를 넣었다. 번들을 줄이는 변경은 가정이 아니라 `next analyze` 전후 값으로 판정한다 |
| 2026-11-18 | #32 · #37 | 앱 WebView 화면에서 세 가지를 틀렸다. (1) 웹→앱 메시지의 출처를 이동 제한만으로 보장한다고 spec·코드에 썼다. 그런데 이동을 막아도 다른 출처의 iframe은 메시지를 보낼 수 있다(Android는 모든 프레임에 `ReactNativeWebView`를 넣는다). (2) 출처를 문자열 그대로 비교했다. 그래서 `EXPO_PUBLIC_API_BASE_URL=http://LOCALHOST:3100`처럼 대문자나 기본 포트가 있으면 웹 미리보기가 모든 메시지를 버리고 15초 뒤 오류를 냈다. (3) "`onRenderProcessGone`이 없으면 Android 앱이 같이 종료된다"는 주석이 14.0.1 소스와 달랐다 | 리뷰(code-reviewer, 설치된 react-native-webview 14.0.1의 Java·Objective-C 소스 대조). (2)는 웹 미리보기에서 재현 | 보낸 프레임 주소(`nativeEvent.url`)의 출처도 비교한다(소스로 의미 확인). `originOf`가 scheme·host를 소문자로 바꾸고 기본 포트를 뗀다(단위 테스트 6건). 웹 미리보기 확인에 대문자 호스트 실행을 넣었다(고치기 전 코드로 되돌리면 실패). spec §7 결정 기록을 소스 근거로 고쳤다 |
| 2026-11-17 | #31 · #36 | 임베드 페이지의 테마를 `<html data-theme>`과 인라인 스크립트로 정하면서 소프트 이동을 생각하지 않았다. 임베드 404에서 링크로 `/`·`/stocks/AAPL`에 가면 앱이 정한 다크가 그대로 남았다(인라인 스크립트는 다시 돌지 않고 React는 이 속성을 건드리지 않는다). 기간 링크가 `?theme=`를 버려 웹이 스스로 새로 고쳐지면 기기 테마로 돌아가는 것도 놓쳤다 | 리뷰(code-reviewer, 따로 띄운 서버와 헤드리스 Chrome으로 둘 다 재현) | 임베드 밖 페이지가 마운트될 때 `data-theme`을 지운다(`ThemeReset`). 앱은 `ready`를 받을 때마다 테마를 보낸다(#32). 확인 스크립트에 "임베드 404 → 소프트 이동 뒤 data-theme 없음" 추가 |
| 2026-11-16 | #30 · #35 | ISR 시세 스냅샷을 서버 컴포넌트에서 `setQueryData`·`dehydrate`로 넘기면서 `Date.now()`는 `'use cache'` 안에서만 읽었다고 판단했다. 그런데 `dehydrate()`가 `dehydratedAt`에 `Date.now()`를 넣고, 데이터가 있는 `useQuery`도 렌더 중 신선도 판정에서 `Date.now()`를 읽어 미리 렌더링이 두 번 멈췄다. 같은 규칙의 세 번째 위반이고, 이번에는 라이브러리 내부 호출이었다 | 빌드(`next build` 미리 렌더링: "unstable value `Date.now()`", 고친 뒤 "…in a Client Component") | `dehydrate`를 캐시 함수 안으로 옮기고, 스냅샷을 무효 표시로 넘겨 TanStack이 시계를 보지 않게 했다. `Date.now` 감시 테스트와 변이 확인(무효 표시를 빼면 테스트와 빌드 모두 실패). `CLAUDE.md` 규칙에 "라이브러리 내부 호출도 해당"을 추가 |
| 2026-11-16 | #29 · #34 | 종목 OG 이미지(`/stocks/[ticker]/opengraph-image`)를 추가하면서 목록에 없는 티커를 막는 proxy matcher(`/stocks/:ticker`)를 그대로 뒀다. 하위 경로는 matcher에 걸리지 않아 `/stocks/<아무거나>/opengraph-image-…`마다 이미지 핸들러의 404가 1년 캐시(`s-maxage=31536000`)로 쌓였다. spec에도 route group이 붙이는 해시를 빼고 이미지 주소를 적었다 | 리뷰(code-reviewer가 브랜치를 따로 빌드해 캐시 파일 생성까지 재현) | matcher를 `/stocks/:ticker/:path*`로 넓히고, 어떤 주소에 proxy가 걸리는지를 `unstable_doesMiddlewareMatch`로 테스트했다(이전 matcher로 되돌리면 실패). spec 이미지 주소·문구를 고쳤다 |
| 2026-11-14 | #16 | 시세 폴링을 고정 1초 간격으로 둬서 웹과 앱이 한 순간에 서로 다른 초의 가격을 보였다(나란히 8번 중 1번만 일치). spec의 핵심 장면 "같은 시각 같은 가격"을 API 응답만 비교해 확인한 탓에 놓쳤다 | 화면 확인(웹·앱을 한 페이지에 나란히 띄워 현재가를 같은 순간에 비교) | 폴링을 초 경계 + 150ms 박자에 맞춤(`msUntilNextTick`). 박자 테스트와 변이(고정 간격으로 되돌리면 실패)로 확인, 나란히 8/8 일치 |
| 2026-11-14 | #16 | 박자 계산에 `Date.now()`를 써서 Next.js Cache Components 빌드가 실패했다. #13에서 겪은 같은 규칙을 공용 패키지에서 다시 어김(단위 테스트는 Node라 통과) | 빌드(`next build` 미리 렌더링) | 마지막 응답 시각(`dataUpdatedAt`·`errorUpdatedAt`)으로 계산. 재발이라 `CLAUDE.md`에 규칙으로 적음 |
| 2026-11-13 | #14 · #26 | 앱 목록 행을 `Link asChild` 안의 `Pressable`로 만들고 눌림 배경을 함수형 `style`로 줬는데, `Link`(Slot)가 병합하면서 함수형 style을 버려 눌림 피드백이 사라졌다(경고도 없음). 웹 미리보기 확인 스크립트는 탭 이동만 봐서 놓쳤다 | 리뷰(code-reviewer, 설치된 expo-router·Slot 코드 근거) | 눌림 상태를 `Pressable` children 함수로 받아 행 틀에 넘김. 확인 스크립트에 "누른 채 배경색이 바뀌는지" 추가 |
| 2026-11-13 | #15 · #25 | 차트 SVG에 잰 폭을 `width`로 주고 틀 폭을 그 SVG가 정하게 둬서, 창을 줄여도 차트가 줄지 않았다(틀을 재는 ResizeObserver가 자기 폭을 계속 잰다). 375px에서 상세 머리까지 812px로 늘어남 | Hallmark 렌더 검사(1440→375로 줄여 넘침 측정). 내 확인 스크립트는 `overflow-x: clip`이 넘침을 가려 `scrollWidth`로 못 잡았다 | SVG를 틀 안에 절대 위치, 상세 열 `minmax(0, 1fr)`. 확인 스크립트에 "넓은 화면에서 연 뒤 375px로 줄여 요소 폭 재기" 추가 |
| 2026-11-12 | #13 · #24 | "N초 전 시세"를 `role=status`(`<output>`)로 매초 바꿔, 끊긴 동안 스크린리더가 1초마다 읽게 만들었다. spec(`watchlist.md` §4) "초당 바뀌는 값은 알리지 않는다"를 어김. "다시 시도" 버튼 라벨도 매초 바뀌어 다시 읽혔다 | 리뷰(code-reviewer) | 끊긴 순간 고정 문구 한 번만 알리고 숫자는 `aria-hidden`, 버튼 라벨 고정. 브라우저 확인 스크립트에 "알림은 고정 문구" 확인 추가 |
| 2026-11-12 | #8 · #23 | spec(`design-tokens.md` §5)에 웹 디자인 검사 기준을 "`sloplint --url` FAIL 0"으로 적었다. 그런데 `--url` 모드는 렌더 규칙만 보고 CSS 규칙(토큰·stamp·상태)은 검사하지 않아, 템플릿 페이지도 clean으로 나온다 | 검사 도구를 알려진 나쁜 페이지(아직 템플릿인 프로덕션)로 시험 | 기준을 소스 파일 모드 + `--url --render` 두 단계로 고치고 `CLAUDE.md` 명령표에 적음. 소스 모드가 stamp 형식 오류(`/*!`)와 `:active` 누락을 잡았다 |
| 2026-11-12 | #12 · #22 | "목록+상세가 함께 보여도 초당 1회" 테스트를 두 화면이 같은 순간 구독하고 응답이 즉시 끝나는 조건으로만 썼다. 그래서 상세 진입 때 나가는 추가 요청(`staleTime` 0)과, 기본 재시도 백오프 때문에 서버 장애 표시가 약 7초 늦는 문제를 놓쳤다 | 리뷰(code-reviewer) + 요청 시각 계측 | 응답 300ms·구독 0.5초 시차 조건 테스트, `staleTime` 1초, 시세는 재시도 끔(폴링이 재시도), 이력은 확정 오류 재시도 안 함. 리뷰의 "화면마다 타이머라 초당 2회" 주장은 계측(요청 간격 1.3초로 한 박자)으로 반박되어 적용하지 않았다 |
| 2026-11-11 | #11 · #21 | 시세 API에 CORS 헤더를 넣지 않음. 앱 화면을 확인하기로 한 Expo 웹 미리보기(`localhost:8081`)는 다른 출처라 브라우저가 응답을 막는다. curl 검증으로는 드러나지 않았다 | 리뷰(별도 code-reviewer 에이전트) | `next.config`의 `headers()`로 `/api/:path*`에 CORS. 헤드리스 Chrome으로 다른 출처에서 `fetch`하는 확인을 추가해 고치기 전 `Failed to fetch` → 고친 뒤 성공을 재현 |
| 2026-11-11 | #7 리뷰 · #21 | AI 코드 리뷰어가 "워크스페이스 TS 패키지를 쓰려면 `next.config`에 `transpilePackages`가 필요하다"고 권고함(이전 Next.js 기준 지식) | 문서 확인(`apps/web/AGENTS.md`의 "번들된 Next.js 16 문서를 먼저 읽는다" 규칙) + 빌드: 문서에 "Turbopack transpiles workspace packages automatically", `transpilePackages` 없이 `next build`·`next start` 통과 | 권고를 적용하지 않고 #8 이슈에 정정 댓글. 리뷰 지시문에 "번들된 Next.js 문서와 대조한 뒤 지적하라"를 넣는다 |
| 2026-11-11 | #9 · #19 | 시세 생성기의 소수 둘째 자리 반올림이 `-0`을 그대로 내보내, 등락이 -0.01인 순간 등락률이 `-0`이 되어 화면에 "-0.00%"가 나올 수 있었다(당시 PR에는 "없음"으로 적어 누락, #24에서 보충) | 리뷰(code-reviewer) | 실패 테스트로 재현한 뒤 `round2`에서 `-0`을 0으로 정규화. 같은 PR에서 "진폭 0이어도 통과하는" 약한 테스트를 움직임·고정값 테스트로 보강 |
| 2026-11-07 | #1 · #5 | `gh pr merge`로 squash merge할 때 작성자 이메일을 지정하지 않아, 계정의 실제 이메일이 공개 저장소 `main` 이력에 들어감(#3 머지 커밋) | 리뷰(사용자의 보안 질문을 받고 커밋 이력 점검) | `main` 이력을 noreply 작성자로 고쳐 force-push, GitHub 이메일 비공개 설정, `CLAUDE.md`에 머지 시 `--author-email` 규칙 |
| 2026-11-07 | #1 · #5 | 설계(`docs/design.md` §1)가 "Expo Go로 QR을 찍어 바로 실행"을 아이폰 포함으로 가정함. App Store의 Expo Go가 SDK 54에서 멈춰 SDK 58 앱을 열 수 없다는 것을 몰랐음 | 문서 확인(`apps/mobile/AGENTS.md`의 "학습 데이터를 믿지 말고 문서를 확인한다" 규칙) | `design.md` §1·§7에 아이폰 제외와 영상 대체를 명시, README에 제약과 출처 |
| 2026-11-07 | #2 · #3 | Expo 템플릿 `AGENTS.md`의 안내를 그대로 따라, pnpm 워크스페이스에서 버전이 고정되지 않는 `npx eas-cli@latest`로 EAS 로그인을 안내함 | 리뷰(사용자) | `CLAUDE.md`·`apps/mobile/AGENTS.md`에 "`npx` 대신 `pnpm --filter <앱> exec`" 규칙, eas-cli를 `apps/mobile` devDependency로 고정 |
