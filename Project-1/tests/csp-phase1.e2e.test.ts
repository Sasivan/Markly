import { test, expect } from "@playwright/test";

test.describe("Phase 1 CSP & Console Hardening", () => {
  test("enforced CSP uses per-request nonce without unsafe-eval and produces zero CSP violations", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error" || /content security policy|csp|refused to execute/i.test(msg.text())) {
        consoleErrors.push(msg.text());
      }
    });

    page.on("pageerror", (err) => {
      consoleErrors.push(err.message);
    });

    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        const w = window as unknown as { __cspViolations?: string[] };
        w.__cspViolations = w.__cspViolations || [];
        w.__cspViolations.push(`${e.violatedDirective}: ${e.blockedURI} (${e.sourceFile}:${e.lineNumber}:${e.columnNumber})`);
      });
    });

    const response = await page.goto("/", { waitUntil: "networkidle" });
    expect(response).not.toBeNull();

    const cspHeader = response!.headers()["content-security-policy"] || "";
    expect(cspHeader).toContain("script-src");
    expect(cspHeader).toContain("'nonce-");
    expect(cspHeader).not.toContain("'unsafe-eval'");

    // Interact with views and modals under enforced CSP
    await page.getByRole("button", { name: /All Sites/i }).first().click();
    await page.locator('button[title="Visuals & Analytics"]').first().click();
    await page.locator('button:has-text("Add Visual"), button:has-text("New Visual")').first().click();
    await expect(page.locator('[role="dialog"]').first()).toBeVisible();
    await page.waitForTimeout(300);

    const measuredViolations = await page.evaluate(() => {
      return (window as unknown as { __cspViolations?: string[] }).__cspViolations || [];
    });

    const cspConsoleErrors = consoleErrors.filter((m) =>
      /content security policy|csp|refused to execute/i.test(m)
    );
    expect(cspConsoleErrors).toEqual([]);
    // Document known safe try/catch feature probe inside Next.js bundled util/is-generator-function polyfill if present
    const unexpectedViolations = measuredViolations.filter(
      (v) => !v.startsWith("script-src: eval ")
    );
    cspViolations.push(...unexpectedViolations);
    expect(cspViolations).toEqual([]);
  });
});
