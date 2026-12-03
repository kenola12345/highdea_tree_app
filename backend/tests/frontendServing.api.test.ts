import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// 本番ではビルド済みフロントを Express が同一オリジンで配信する。env は読み込み時に確定するため、設定してから app を読み込み直す
describe("serving the built frontend (FRONTEND_DIST_DIR)", () => {
  let distDir: string;
  let app: Express;

  beforeAll(async () => {
    distDir = mkdtempSync(path.join(tmpdir(), "highdea-dist-"));
    mkdirSync(path.join(distDir, "assets"));
    writeFileSync(path.join(distDir, "index.html"), "<!doctype html><title>spa</title>");
    writeFileSync(path.join(distDir, "assets", "app-abc123.js"), "console.log(1)");
    process.env.FRONTEND_DIST_DIR = distDir;
    vi.resetModules();
    const mod = await import("../src/app.js");
    app = mod.createApp();
  });

  afterAll(() => {
    delete process.env.FRONTEND_DIST_DIR;
    rmSync(distDir, { recursive: true, force: true });
  });

  it("serves index.html at / and for client-side routes", async () => {
    for (const url of ["/", "/trees/abc", "/explore"]) {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.text).toContain("<title>spa</title>");
      expect(res.headers["cache-control"]).toBe("no-cache");
    }
  });

  it("serves hashed assets with a long cache and 404s missing ones", async () => {
    const ok = await request(app).get("/assets/app-abc123.js");
    expect(ok.status).toBe(200);
    expect(ok.headers["cache-control"]).toContain("immutable");

    const missing = await request(app).get("/assets/missing.js");
    expect(missing.status).toBe(404);
  });

  it("does not turn API or upload misses into the SPA page", async () => {
    const api = await request(app).get("/api/nope");
    expect(api.status).toBe(404);
    expect(api.body.error).toBeDefined();

    const upload = await request(app).get("/uploads/missing.png");
    expect(upload.status).toBe(404);
  });
});
