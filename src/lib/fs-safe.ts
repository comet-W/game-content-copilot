// fs-safe.ts
// 尽力而为的文件系统访问封装，用于「无持久文件系统」的运行环境
// （如 Cloudflare Pages / Workers）。在这些平台上 `node:fs` 不可用，
// 所有写操作静默跳过，读操作返回 null。
//
// 关键设计：使用「动态 import("node:fs")」而非顶层静态 import，避免打包器
// 在不支持 node:fs 的目标环境（Cloudflare）于构建期就把模块 hard-fail。
// 动态 import 在运行时才解析，缺失时由 try/catch 捕获并返回 null。

type FsModule = typeof import("node:fs");

let fsCache: FsModule | null | undefined;

async function loadFs(): Promise<FsModule | null> {
  if (fsCache !== undefined) return fsCache;
  try {
    fsCache = await import("node:fs");
  } catch {
    fsCache = null;
  }
  return fsCache;
}

export async function readJson(path: string): Promise<unknown | null> {
  const fs = await loadFs();
  if (!fs) return null;
  try {
    return JSON.parse(fs.readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

export async function writeJson(path: string, data: unknown): Promise<void> {
  const fs = await loadFs();
  if (!fs) return;
  try {
    fs.mkdirSync(dirOf(path), { recursive: true });
    fs.writeFileSync(path, JSON.stringify(data));
  } catch {
    /* 忽略：只读 / 无 FS 环境 */
  }
}

export async function appendText(path: string, text: string): Promise<void> {
  const fs = await loadFs();
  if (!fs) return;
  try {
    fs.mkdirSync(dirOf(path), { recursive: true });
    fs.appendFileSync(path, text);
  } catch {
    /* 忽略 */
  }
}

function dirOf(p: string): string {
  const i = p.lastIndexOf("/");
  return i === -1 ? "." : p.slice(0, i);
}

// 数据目录：仅在 Node 环境用于持久化；Cloudflare 等无 FS 环境不会被真正写入。
export function dataDir(): string {
  if (typeof process !== "undefined" && typeof process.cwd === "function") {
    return process.cwd() + "/data";
  }
  return "data";
}
