import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// 本番ではプロキシ1段を信頼し、X-Forwarded-For の本当のIPでレート制限を数える。env は読み込み時に確定するため、設定してから app を読み込み直す
describe("trust proxy in production", () => {
  let app: Awaited<ReturnType<typeof loadApp>>;
  const previousNodeEnv = process.env.NODE_ENV;

  async function loadApp() {
    vi.resetModules();
    const mod = await import("../src/app.js");
    return mod.createApp({
      extraRouters: [],
    });
  }

  beforeAll(async () => {
    process.env.NODE_ENV = "production";
    app = await loadApp();
  });

  afterAll(() => {
    process.env.NODE_ENV = previousNodeEnv;
  });

  it("enables trust proxy with one hop only", () => {
    expect(app.get("trust proxy")).toBe(1);
  });

  it("still answers health checks behind a proxy", async () => {
    const res = await request(app).get("/api/health").set("X-Forwarded-For", "203.0.113.7");
    expect(res.status).toBe(200);
  });
});
