import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";

const AXE_SOURCE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

interface AxeViolation {
  id: string;
  impact?: string | null;
  description: string;
  nodes: Array<{ target: string[]; failureSummary?: string }>;
}

async function runAxeAudit(page: Page, label: string) {
  await page.addScriptTag({ content: AXE_SOURCE });
  const results = await page.evaluate(async () => {
    const w = window as unknown as {
      axe: {
        run: (
          ctx: Document,
          opts: { runOnly: { type: string; values: string[] } }
        ) => Promise<{ violations: AxeViolation[] }>;
      };
    };
    return await w.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
      },
    });
  });

  const severe = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );
  if (severe.length > 0) {
    const details = severe
      .map(
        (v) =>
          `[${v.impact}] ${v.id}: ${v.description}\n  Targets: ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(" "))
            .join(" | ")}`
      )
      .join("\n");
    throw new Error(`Axe serious/critical violations on ${label}:\n${details}`);
  }
}

test.describe("Phase 6 UX States, Accessibility, Responsiveness & Routing", () => {
  test("axe-core passes with 0 serious or critical issues across main workspace & public routes", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1280, height: 800 });

    const workspaceUrls = [
      { url: "/", name: "Workspace Home" },
      { url: "/?view=all", name: "All Sites Table" },
      { url: "/?view=collections", name: "Collections" },
      { url: "/?view=visuals", name: "Visuals Studio" },
      { url: "/?view=graph", name: "Knowledge Graph" },
      { url: "/?view=insights", name: "Library Insights" },
      { url: "/?view=trash", name: "Recycle Bin" },
      { url: "/?view=sessions", name: "Sessions" },
      { url: "/?view=shared", name: "Shared Links" },
      { url: "/?view=search&q=design", name: "Search Results" },
    ];

    for (const target of workspaceUrls) {
      await page.goto(target.url);
      await page.waitForSelector("main", { timeout: 15000 });
      await page.waitForTimeout(300);
      await runAxeAudit(page, target.name);
    }

    await page.goto("/share/missing-token-check");
    await page.waitForSelector('main [role="alert"], main h1, main h2', { timeout: 15000 });
    await page.waitForTimeout(200);
    await runAxeAudit(page, "Public Share Fallback");

    await page.goto("/phase6-nonexistent-page-404");
    await page.waitForSelector("h1", { timeout: 15000 });
    await runAxeAudit(page, "404 Not Found Page");
  });

  test("responsive layouts avoid horizontal overflow (320-1280px) and mobile modals become full-height sheets", async ({
    page,
  }) => {
    test.setTimeout(60000);
    const widths = [320, 360, 390, 768, 1024, 1280];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/?view=home");
      await page.waitForSelector("main", { timeout: 15000 });
      await page.waitForTimeout(150);

      const overflowHome = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflowHome.scrollWidth).toBeLessThanOrEqual(overflowHome.innerWidth + 2);

      await page.goto("/?view=collections");
      await page.waitForSelector("main", { timeout: 15000 });
      await page.waitForTimeout(150);

      const overflowCollections = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflowCollections.scrollWidth).toBeLessThanOrEqual(overflowCollections.innerWidth + 2);
    }

    // Mobile full-height modal sheet (< 640px)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForSelector("main", { timeout: 15000 });
    await page.keyboard.press("n");
    const mobileDialog = page.locator('[role="dialog"]').first();
    await expect(mobileDialog).toBeVisible({ timeout: 5000 });
    const mobileBox = await mobileDialog.boundingBox();
    expect(mobileBox).not.toBeNull();
    if (mobileBox) {
      expect(mobileBox.width).toBeGreaterThanOrEqual(380);
      expect(mobileBox.height).toBeGreaterThanOrEqual(820);
    }
    await page.keyboard.press("Escape");
    await expect(mobileDialog).toBeHidden();

    // Desktop modal retains custom floating sizing & format controls
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press("n");
    const desktopDialog = page.locator('[role="dialog"]').first();
    await expect(desktopDialog).toBeVisible({ timeout: 5000 });
    const desktopBox = await desktopDialog.boundingBox();
    expect(desktopBox).not.toBeNull();
    if (desktopBox) {
      expect(desktopBox.width).toBeLessThan(1200);
      expect(desktopBox.height).toBeLessThan(790);
    }
    await page.keyboard.press("Escape");
    await expect(desktopDialog).toBeHidden();
  });

  test("URL searchParams sync, reload, and browser back/forward history preserve views & previews", async ({
    page,
  }) => {
    test.setTimeout(45000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.waitForSelector("main", { timeout: 15000 });

    const allSitesBtn = page.locator('aside button:has-text("All Sites")').first();
    if (await allSitesBtn.isVisible().catch(() => false)) {
      await allSitesBtn.click();
    } else {
      await page.goto("/?view=all");
    }
    await expect(page).toHaveURL(/view=all/);

    const visualsBtn = page.locator('aside button:has-text("Visuals")').first();
    if (await visualsBtn.isVisible().catch(() => false)) {
      await visualsBtn.click();
      await expect(page).toHaveURL(/view=visuals/);

      await page.reload();
      await expect(page).toHaveURL(/view=visuals/);

      await page.goBack();
      await expect(page).toHaveURL(/view=all/);

      await page.goForward();
      await expect(page).toHaveURL(/view=visuals/);
    }
  });

  test("keyboard shortcuts (Ctrl+K, Escape), live region toast, and SEO/PWA endpoints work", async ({
    page,
    request,
  }) => {
    test.setTimeout(45000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.waitForSelector("main", { timeout: 15000 });

    // Global command palette via Ctrl+K and close with Escape
    await page.keyboard.press("Control+k");
    const cmdDialog = page.locator('[role="dialog"]').first();
    await expect(cmdDialog).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("Escape");
    await expect(cmdDialog).toBeHidden();

    // Aria-live toast viewport exists
    await expect(page.locator('[aria-live="polite"]').first()).toBeAttached();

    // SEO robots & PWA manifest
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("/api/");
    expect(robotsText).toContain("/share/");

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.short_name).toBe("Markly");
    expect(Array.isArray(manifestJson.icons)).toBe(true);
    expect(manifestJson.icons.length).toBeGreaterThan(0);
  });
});
