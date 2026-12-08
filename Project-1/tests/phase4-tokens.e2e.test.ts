import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR =
  "C:/Users/Sasiv/.gemini/antigravity/brain/3b737199-b246-4b0d-b013-f77aa2a691b4/phase4-screenshots";

async function openMobileSidebarIfHidden(page: Page) {
  const sidebarBtn = page.locator('button[aria-label*="Expand sidebar"], button[title*="Expand sidebar panel"]').first();
  if (await sidebarBtn.isVisible().catch(() => false)) {
    await sidebarBtn.click();
  }
}

test.describe("Phase 4 Visual Tokens, Z-Index Layering & Light/Dark Parity", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("popovers inside a resized modal layer above modal via semantic z-index scale and receive clicks", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.locator("h1", { hasText: "Markly workspace" })).toBeVisible({
      timeout: 15000,
    });

    await openMobileSidebarIfHidden(page);
    const folderTreePageBtn = page.locator('button[title="Page 2: Folder Tree Hierarchy"]').first();
    if (await folderTreePageBtn.isVisible().catch(() => false)) {
      await folderTreePageBtn.click();
    }

    const addFolderBtn = page.locator('button[title="Add New Folder"]').first();
    await expect(addFolderBtn).toBeVisible();
    await addFolderBtn.click();

    const dialog = page.locator('[role="dialog"]').first();
    await expect(dialog).toBeVisible();

    // Toggle modal format (horizontal/vertical) to exercise resized modal state
    const formatToggle = dialog.locator('button[title*="Switch to"]').first();
    if (await formatToggle.isVisible().catch(() => false)) {
      await formatToggle.click();
    }

    // Open icon picker inside resized modal
    const iconTrigger = dialog.locator('button[title="Select Folder Icon"]').first();
    await expect(iconTrigger).toBeVisible();
    await iconTrigger.click();

    const popover = page.locator('[data-universal-popover="true"]').first();
    await expect(popover).toBeVisible();

    const layerCheck = await page.evaluate(() => {
      const dialogPopup = document.querySelector('[role="dialog"]');
      const modalLayer = dialogPopup?.parentElement;
      const popoverEl = document.querySelector('[data-universal-popover="true"]');
      const modalZ = modalLayer ? Number(getComputedStyle(modalLayer).zIndex) || 0 : 0;
      const popoverZ = popoverEl ? Number(getComputedStyle(popoverEl).zIndex) || 0 : 0;
      const tokens = {
        modal: Number(getComputedStyle(document.documentElement).getPropertyValue("--z-modal")),
        popover: Number(getComputedStyle(document.documentElement).getPropertyValue("--z-popover")),
        toast: Number(getComputedStyle(document.documentElement).getPropertyValue("--z-toast")),
        tooltip: Number(getComputedStyle(document.documentElement).getPropertyValue("--z-tooltip")),
      };
      return { modalZ, popoverZ, tokens };
    });

    expect(layerCheck.tokens.modal).toBe(60);
    expect(layerCheck.tokens.popover).toBe(120);
    expect(layerCheck.tokens.toast).toBeGreaterThan(layerCheck.tokens.popover);
    expect(layerCheck.tokens.tooltip).toBeGreaterThan(layerCheck.tokens.toast);
    expect(layerCheck.popoverZ).toBeGreaterThan(layerCheck.modalZ);

    // Click an icon inside the portaled popover and verify it selects cleanly
    const iconOption = popover.locator('button[title]').nth(5);
    await iconOption.click();
    await expect(popover).toBeHidden();
    await page.keyboard.press("Escape");
  });

  test("honors prefers-reduced-motion media query", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("h1", { hasText: "Markly workspace" })).toBeVisible({
      timeout: 15000,
    });

    const duration = await page.evaluate(() => {
      const btn = document.querySelector("button");
      return btn ? getComputedStyle(btn).transitionDuration : "0s";
    });
    expect(duration === "0s" || parseFloat(duration) <= 0.001).toBe(true);
  });

  test("captures light and dark theme parity screenshots at 1280 and 390 widths", async ({
    page,
  }) => {
    test.setTimeout(90000);
    const themes = ["light", "dark"] as const;
    const viewports = [
      { name: "desktop", width: 1280, height: 800 },
      { name: "mobile", width: 390, height: 844 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const theme of themes) {
        await page.context().clearCookies();
        await page.goto("/?view=home");
        await page.evaluate((t) => {
          sessionStorage.clear();
          localStorage.setItem("theme", t);
          document.documentElement.classList.toggle("dark", t === "dark");
          document.documentElement.classList.toggle("light", t === "light");
          document.documentElement.style.colorScheme = t;
        }, theme);
        await expect(page.locator("h1", { hasText: "Markly workspace" })).toBeVisible({
          timeout: 15000,
        });

        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `home-${theme}-${vp.name}.png`),
        });

        // Switch to All Sites table view
        await page
          .locator('button[title="All Sites"], button:has-text("All Sites")')
          .first()
          .click();
        await expect(
          page.locator('input[placeholder*="Search title, description"]')
        ).toBeVisible({ timeout: 15000 });
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `table-${theme}-${vp.name}.png`),
        });

        // Switch to Knowledge Graph (on mobile expand drawer if rail isn't visible)
        const graphNav = page
          .locator('button[title="Interactive Knowledge Graph"], button:has-text("Knowledge graph")')
          .first();
        if (!(await graphNav.isVisible().catch(() => false))) {
          await openMobileSidebarIfHidden(page);
        }
        await page
          .locator('button[title="Interactive Knowledge Graph"], button:has-text("Knowledge graph")')
          .first()
          .click();
        // Close mobile scrim drawer if open
        const scrim = page.locator('[aria-hidden="true"].fixed.inset-0').first();
        if (await scrim.isVisible().catch(() => false)) {
          await scrim.click({ force: true });
        }
        await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15000 });
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `graph-${theme}-${vp.name}.png`),
        });

        if (vp.name === "desktop") {
          await page.locator('button[title="Add bookmark (N)"]').first().click();
          await expect(page.locator('[role="dialog"]').first()).toBeVisible();
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `modal-add-${theme}-${vp.name}.png`),
          });
          await page.keyboard.press("Escape");
        }
      }
    }
  });
});
