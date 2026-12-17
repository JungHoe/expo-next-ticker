// 경로의 클라이언트 JS를 패키지별로 더한다(압축 전 바이트, 괄호는 압축 후)
// 사용: pnpm --filter web exec next analyze --output
//       node scripts/perf/bundle.mjs [경로=/stocks/[ticker]] [--expand <패키지>] [--top 20]
//
// next analyze(Next.js 16.1부터, 번들 문서 02-guides/package-bundling.md)는 경로마다
// apps/web/.next/diagnostics/analyze/data/<경로>/analyze.data를 남긴다. 이 파일은 4바이트(빅엔디언)
// 길이 + JSON 머리말이고, 머리말의 chunk_parts가 "어느 소스가 어느 출력 파일에 몇 바이트"인지 담는다.
// 문서화된 형식이 아니라 Next.js 16.4에서 확인한 구조다. 형식이 바뀌면 여기서 오류가 난다
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { kb } from "./lib.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    expand: { type: "string", multiple: true, default: [] },
    top: { type: "string", default: "20" },
    dir: {
      type: "string",
      default: "apps/web/.next/diagnostics/analyze/data",
    },
  },
});
const route = positionals[0] ?? "/stocks/[ticker]";
const file = join(values.dir, route, "analyze.data");

const raw = await readFile(file);
const headerLength = raw.readUInt32BE(0);
const { sources, output_files, chunk_parts } = JSON.parse(
  raw.subarray(4, 4 + headerLength).toString("utf8"),
);
if (!sources || !output_files || !chunk_parts) {
  throw new Error(
    `${file}: 예상한 형식이 아니다(sources·output_files·chunk_parts 없음)`,
  );
}

const paths = new Map();
const pathOf = (index) => {
  if (!paths.has(index)) {
    const { path = "", parent_source_index: parent } = sources[index];
    const full = parent == null ? path : `${pathOf(parent)}/${path}`;
    paths.set(index, full.replace(/\/+/g, "/"));
  }
  return paths.get(index);
};

const PACKAGE =
  /node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?((?:@[^/]+\/)?[^/]+)\/(.*)$/;
/** 저장소 코드는 /[project]/apps/web/…처럼 앞 두 단계로, 번들러 런타임은 /[turbopack]/…으로 묶는다 */
const groupOf = (path) => {
  const match = PACKAGE.exec(path);
  if (match) return { name: match[1], rest: match[2] };
  const [root, ...rest] = path.replace(/^\//, "").split("/");
  return {
    name: root === "[project]" ? rest.slice(0, 2).join("/") : root,
    rest: "",
  };
};

// 브라우저가 받는 JS만: 출력 파일이 /static/ 아래 .js
const clientJs = new Set(
  output_files.flatMap(({ filename }, index) =>
    filename.includes("/static/") && filename.endsWith(".js") ? [index] : [],
  ),
);

const add = (map, key, part) => {
  const entry = map.get(key) ?? { size: 0, compressed: 0 };
  entry.size += part.size;
  entry.compressed += part.compressed_size;
  map.set(key, entry);
};
const byPackage = new Map();
const expanded = new Map(values.expand.map((name) => [name, new Map()]));
const total = { size: 0, compressed: 0 };
for (const part of chunk_parts) {
  if (!clientJs.has(part.output_file_index)) continue;
  total.size += part.size;
  total.compressed += part.compressed_size;
  const { name, rest } = groupOf(pathOf(part.source_index));
  add(byPackage, name, part);
  const detail = expanded.get(name);
  if (detail) {
    const segments = rest.split("/");
    add(detail, segments.slice(0, segments.length > 2 ? 2 : 1).join("/"), part);
  }
}

const line = (entry, label) =>
  `${kb(entry.size).padStart(10)} (${kb(entry.compressed)})  ${label}`;
console.log(`${route}  클라이언트 JS ${clientJs.size}개 파일`);
console.log(line(total, "합계"));
for (const [name, entry] of [...byPackage]
  .sort((a, b) => b[1].size - a[1].size)
  .slice(0, Number(values.top))) {
  console.log(line(entry, name));
  for (const [sub, subEntry] of [...(expanded.get(name) ?? [])].sort(
    (a, b) => b[1].size - a[1].size,
  )) {
    console.log(line(subEntry, `  ${name}/${sub}`));
  }
}
