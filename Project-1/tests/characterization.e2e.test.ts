import { test, expect } from "@playwright/test";

test.describe("Markly Phase 0 Characterization Tests", () => {
  test("guest explorer loads Workspace Home, switches to All Sites, and guards ConfirmDelete AlertDialog", async ({ page }) => {
    test.setTimeout(60000);
    await page.goto("/");

    await expect(page.locator("h1", { hasText: "Markly workspace" })).toBeVisible({ timeout: 15000 });

    await page.locator('button[title="Add bookmark (N)"]').first().click();
    const urlInput = page.locator('[role="dialog"] input[placeholder*="github.com"]').first();
    await expect(urlInput).toBeVisible();
    await urlInput.fill("https://nextjs.org/docs");
    await expect(page.locator('[role="dialog"] button:has-text("Save")')).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(urlInput).toBeHidden();

    await page.locator('button[title="All Sites"]').first().click();
    await expect(page.locator('input[placeholder*="Search title, description"]')).toBeVisible({ timeout: 15000 });

    const moreActionBtn = page.locator('button[title="More bookmark actions"]').first();
    await expect(moreActionBtn).toBeVisible();
    await moreActionBtn.click();
    await page.locator('text=Delete bookmark').first().click();

    const alertDialog = page.locator('[role="alertdialog"]').first();
    await expect(alertDialog).toBeVisible();
    await alertDialog.locator('button:has-text("Cancel")').click();
    await expect(alertDialog).toBeHidden({ timeout: 10000 });
  });

  test("creates a parent and nested subfolder in guest explorer sidebar", async ({ page }) => {
    test.setTimeout(60000);
    await page.goto("/");

    const expandSidebarBtn = page.locator('button[title*="Expand sidebar panel"]').first();
    if (await expandSidebarBtn.isVisible().catch(() => false)) {
      await expandSidebarBtn.click();
    }

    const folderTreePageBtn = page.locator('button[title="Page 2: Folder Tree Hierarchy"]').first();
    if (await folderTreePageBtn.isVisible().catch(() => false)) {
      await folderTreePageBtn.click();
    }

    const parentName = `Phase0 Parent ${Date.now()}`;
    const childName = `Phase0 Child ${Date.now()}`;

    await page.locator('button[title="Add New Folder"]').first().click();
    const folderInput = page.locator('[role="dialog"] input[placeholder*="Machine Learning"]').first();
    await expect(folderInput).toBeVisible();
    await folderInput.fill(parentName);
    await page.locator('[role="dialog"] button:has-text("Create folder")').click();

    const parentRow = page.locator("aside", { hasText: parentName }).locator(`span:text-is("${parentName}")`).first();
    await expect(parentRow).toBeVisible();

    await parentRow.click({ button: "right" });
    await page.locator('text=New subfolder').first().click();

    const subInput = page.locator('[role="dialog"] input[placeholder*="Machine Learning"]').first();
    await expect(subInput).toBeVisible();
    await subInput.fill(childName);
    await page.locator('[role="dialog"] button:has-text("Create folder")').click();

    await expect(page.locator("aside").locator(`span:text-is("${childName}")`).first()).toBeVisible();
  });

  test("resizable modal drag, Horizontal/Vertical format toggle, persistence, and Reset to defaults", async ({ page }) => {
    await page.goto("/");

    await page.evaluate(() => {
      localStorage.removeItem("markly_modal_w_universal_visual_builder");
      localStorage.removeItem("markly_modal_h_universal_visual_builder");
      localStorage.removeItem("markly_modal_format_universal_visual_builder");
    });

    await page.locator('button[title="Visuals & Analytics"]').first().click();
    await page.locator('button:has-text("Add Visual"), button:has-text("New Visual")').first().click();

    const dialog = page.locator('[role="dialog"]').first();
    await expect(dialog).toBeVisible();

    const resetBtn = dialog.locator('button[aria-label="Reset dimensions & format to window defaults"]');
    await expect(resetBtn).toHaveCount(0);

    const initialBox = await dialog.boundingBox();
    expect(initialBox).not.toBeNull();
    const initialWidth = Math.round(initialBox!.width);

    // Toggle Vertical layout
    await dialog.locator('button[aria-label="Vertical layout"]').click();
    await page.waitForTimeout(200);
    await expect(resetBtn).toBeVisible();
    const verticalBox = await dialog.boundingBox();
    expect(verticalBox!.width).toBeLessThan(initialWidth);

    // Toggle back to Horizontal layout & drag right edge handle to resize
    await dialog.locator('button[aria-label="Horizontal layout"]').click();
    await page.waitForTimeout(200);

    const rightHandle = dialog.locator('[title="Drag right border to resize width"]').first();
    const handleBox = await rightHandle.boundingBox();
    expect(handleBox).not.toBeNull();

    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox!.x - 140, handleBox!.y + handleBox!.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);

    const resizedBox = await dialog.boundingBox();
    expect(resizedBox!.width).toBeLessThan(initialWidth - 50);

    // Close & reopen to verify persisted custom width
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.locator('button:has-text("Add Visual"), button:has-text("New Visual")').first().click();
    await expect(dialog).toBeVisible();
    const reopenedBox = await dialog.boundingBox();
    expect(Math.abs(reopenedBox!.width - resizedBox!.width)).toBeLessThanOrEqual(4);
    await expect(resetBtn).toBeVisible();

    // Hit Reset and confirm size returns to default and Reset button hides
    await resetBtn.click();
    await page.waitForTimeout(200);
    await expect(resetBtn).toHaveCount(0);
    const resetBox = await dialog.boundingBox();
    expect(Math.abs(resetBox!.width - initialWidth)).toBeLessThanOrEqual(4);
  });
});
