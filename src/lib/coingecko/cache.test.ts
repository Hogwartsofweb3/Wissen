import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { cacheGet, cacheSet, purgeAll, purgeExpired } from "./cache";

// Tests use an isolated temp directory so they can never touch the real cache.
let dir = "";

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "wissen-cache-test-"));
  process.env.WISSEN_CACHE_DIR = dir;
});

afterEach(async () => {
  await purgeAll();
});

afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
  delete process.env.WISSEN_CACHE_DIR;
});

describe("coingecko cache", () => {
  it("returns a fresh entry and stores it in the cache directory", async () => {
    await cacheSet("https://x/test?a=1", { ok: true }, 60);
    const hit = await cacheGet<{ ok: boolean }>("https://x/test?a=1");
    expect(hit?.body.ok).toBe(true);
    const files = await fs.readdir(dir);
    expect(files.length).toBe(1);
  });

  it("expires entries after the ttl", async () => {
    await cacheSet("https://x/short", { n: 1 }, 0);
    await new Promise((r) => setTimeout(r, 20));
    expect(await cacheGet("https://x/short")).toBeNull();
    await purgeExpired();
    expect(await fs.readdir(dir)).toHaveLength(0);
  });

  it("clamps ttl below 24 hours", async () => {
    await cacheSet("https://x/long", { n: 2 }, 7 * 24 * 3600);
    const [file] = await fs.readdir(dir);
    const entry = JSON.parse(await fs.readFile(path.join(dir, file), "utf8"));
    expect(entry.ttlMs).toBeLessThan(24 * 3600 * 1000);
  });

  it("purgeAll deletes everything", async () => {
    await cacheSet("https://x/a", 1, 60);
    await cacheSet("https://x/b", 2, 60);
    await purgeAll();
    await expect(fs.readdir(dir)).rejects.toThrow();
  });
});
