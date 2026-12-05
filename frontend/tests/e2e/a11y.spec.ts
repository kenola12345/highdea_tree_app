import { mkdirSync, writeFileSync } from "node:fs";

import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { loginAs, resetData, treeIdByTitle } from "./helpers";

// アクセシビリティの自動検査（axe-core、WCAG 2.0/2.1/2.2 の A・AA）。主なページをライト・ダークの両方で調べる。
// 自動検査で見つかるのは問題の一部（キーボード操作・読み上げの確認は手で行う）。
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function scan(page: Page, theme: "light" | "dark") {
  await page.evaluate((t) => {
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  // アニメーションの途中の色で誤検出しないよう、落ち着くのを待つ
  await page.waitForTimeout(700);
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes
      .slice(0, 4)
      .map((n) => `${n.target.join(" ")} :: ${n.failureSummary?.split("\n")[1] ?? ""}`),
    count: v.nodes.length,
  }));
}

/** 結果を test-results/a11y/ に JSON で残す（失敗したときに中身を見るため） */
function save(name: string, report: Record<string, unknown>) {
  mkdirSync("test-results/a11y", { recursive: true });
  writeFileSync(`test-results/a11y/${name}.json`, JSON.stringify(report, null, 1));
}

test.describe("axe accessibility scan", () => {
  test.beforeAll(() => {
    resetData();
  });

  for (const theme of ["light", "dark"] as const) {
    test(`public pages (${theme})`, async ({ page }) => {
      await loginAs(page, "alice@example.com");
      const id = await treeIdByTitle(page.request, "Learning TypeScript");
      await page.context().clearCookies();
      const report: Record<string, unknown> = {};
      for (const path of ["/", "/explore", "/login", "/signup", "/u/alice", `/trees/${id}`]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        report[path] = await scan(page, theme);
      }
      save(`public-${theme}`, report);
      expect(Object.values(report).flat()).toEqual([]);
    });

    test(`signed-in pages (${theme})`, async ({ page }) => {
      await loginAs(page, "alice@example.com");
      const id = await treeIdByTitle(page.request, "Learning TypeScript");
      const report: Record<string, unknown> = {};
      for (const path of ["/me", "/trash", "/settings", `/trees/${id}/edit`]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        report[path] = await scan(page, theme);
      }
      save(`signed-in-${theme}`, report);
      expect(Object.values(report).flat()).toEqual([]);
    });
  }

  test("interactive states: selected idea, modals, menus", async ({ page }) => {
    await loginAs(page, "alice@example.com");
    const id = await treeIdByTitle(page.request, "Learning TypeScript");
    const report: Record<string, unknown> = {};

    await page.goto(`/trees/${id}/edit`);
    await page.waitForLoadState("networkidle");
    // キーボードだけでアイデアを選ぶ（矢印・Home）
    await page.getByTestId("tree-canvas").focus();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("tree-canvas").locator("[aria-current=true]")).toHaveCount(1);
    report["editor: idea selected with toolbar"] = await scan(page, "light");

    await page.getByRole("button", { name: "Tree settings" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    report["editor: tree settings modal"] = await scan(page, "light");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Add", exact: true }).click();
    report["editor: add menu"] = await scan(page, "light");

    await page.goto("/me");
    await page.waitForLoadState("networkidle");
    await page
      .getByRole("button", { name: /new tree/i })
      .first()
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    report["my trees: new tree modal"] = await scan(page, "dark");

    save("interactive", report);
    expect(Object.values(report).flat()).toEqual([]);
  });
});
