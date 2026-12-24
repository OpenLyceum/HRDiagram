/**
 * Accessibility regression: the custom controls have a role and a name, keyboard moves are announced,
 * and the values drawn in the panels are also in the accessible page.
 *
 * Run with `npm run test:browser`.
 */

import { expect, type Locator, type Page, test } from "@playwright/test";

async function open(page: Page, screen: number, query = ""): Promise<void> {
  await page.goto(`/?screens=${screen}&ea&${query}`);
  await page.waitForFunction(
    () =>
      (
        window as unknown as {
          phet?: { joist?: { sim?: { selectedScreenProperty?: { value?: { hasView(): boolean } } } } };
        }
      ).phet?.joist?.sim?.selectedScreenProperty?.value?.hasView() === true,
    undefined,
    { timeout: 60_000 },
  );
}

const control = (page: Page, name: string): Locator => page.getByRole("application", { name, exact: true });
const pageText = (page: Page): Locator => page.locator("body");
const liveRegions = (page: Page): Locator => page.locator("[aria-live]");

test("Explore: the star is named, and a keyboard move is announced", async ({ page }) => {
  await open(page, 1);
  await expect(pageText(page)).toContainText(/Absolute magnitude: 4\.\d\. Spectral type: G2/);
  const star = control(page, "Star on the diagram");
  await star.focus();
  await page.keyboard.press("ArrowLeft", { delay: 50 });
  await expect(liveRegions(page).filter({ hasText: /kelvin, .* times the Sun's luminosity/ })).not.toHaveCount(0);
});

test("Radius: both stars are named and their values and the equation are readable", async ({ page }) => {
  await open(page, 2);
  await expect(control(page, "Star A")).toHaveCount(1);
  await expect(control(page, "Star B")).toHaveCount(1);
  await expect(pageText(page)).toContainText(/Star B: 11.500 kelvin, 1\.00 times the Sun's luminosity, 0\.250 times/);
  await expect(pageText(page)).toContainText("the square root of 1.00, divided by 2.00 squared, which is 0.250");
});

test("Star Samples: left selects a hotter star, and the card is readable", async ({ page }) => {
  await open(page, 3);
  const plot = control(page, "Stars on the diagram");
  await plot.focus();
  const temperature = async (): Promise<number> => {
    const text = (await pageText(page).textContent()) ?? "";
    return Number((/Temperature: ([\d\s]+) kelvin/.exec(text)?.[1] ?? "").replace(/\s/g, ""));
  };
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("ArrowRight");
  }
  const before = await temperature();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("ArrowLeft");
  }
  expect(before).toBeGreaterThan(0);
  expect(await temperature()).toBeGreaterThan(before);
  await expect(pageText(page)).toContainText(/Distance: .* parsecs, or .* light-years\. Apparent magnitude: /);
  await expect(pageText(page)).toContainText(/Kind: .*\. Data: (Gaia DR3|Hipparcos)\./);
});

test("Gaia Census: every kind's count and share is readable", async ({ page }) => {
  await open(page, 4);
  for (const kind of ["Main-sequence dwarfs", "Subgiants", "Giants", "Supergiants", "White dwarfs"]) {
    await expect(pageText(page)).toContainText(new RegExp(`${kind}: [\\d\\s]+ stars, [\\d.]+ percent`));
  }
  await expect(pageText(page)).toContainText(/each stands for 10 stars/);
});
