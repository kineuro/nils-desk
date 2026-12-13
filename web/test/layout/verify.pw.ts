// SPDX-License-Identifier: AGPL-3.0-only
// Verify mode (record 58 P1, spec 12) in a real browser, in the desk's
// shell (verify.html), at a laptop's width and at a phone's: the verify
// screen with every axis filled in, the Accept key saying Enter and the one
// line on planted values; an A/B item with its two unlabelled sides; a
// closed verify campaign's Results with the catch rate under the bar and the
// readers by account name; the make form with the Verify purpose. Nothing
// scrolls sideways. Since 2026-12-12 the reason under each axis and under
// each side of an A/B axis, the facts it read and the words it matched marked
// in the header (bright for the axis in focus), one line each in the compact
// view with the rest on a keyboard focus, and the lines kept but dimmed once
// another value is chosen: in both themes, at a laptop's width and a phone's,
// every line readable at 4.5:1 and wrapped inside its box. SHOTS=<dir> keeps
// a screenshot of each.

import { expect, test, type Page } from "@playwright/test";

const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
];

async function shot(page: Page, name: string) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
}

async function noSideways(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

test.setTimeout(90_000);

for (const vp of SIZES) {
  test(`at ${vp.name} px the verify screen comes filled in, Accept says Enter, one line says planted values exist`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/verify.html");
    await expect(page.locator(".suggest-words")).toHaveText("filled in Filled in: Enter accepts, or change an axis.");
    await expect(page.locator(".verify-note")).toHaveText("Some items carry a planted wrong value: check each axis.");
    await expect(page.locator(".act-answer")).toHaveText("Accept Enter");
    await expect(page.locator(".pending")).toContainText("technique MPRAGE · modifier none · construct none · base T1w · body_part brain · post_contrast not_given");
    // the header text stays
    await expect(page.locator(".rate-side")).toContainText("t1_mprage_sag");
    await noSideways(page, vp.width);
    await shot(page, `verify-screen-${vp.name}`);
    // the Accept key is on the screen without scrolling the page at a laptop's width
    if (vp.width > 1000) {
      const b = (await page.locator(".act-answer").boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
    }
  });

  test(`at ${vp.name} px an item two sources differ on offers A and B unlabelled`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/verify.html?mode=ab");
    await expect(page.locator(".ab-side")).toHaveText(["zAtechnique MPRAGE", "xBtechnique MEMPRAGE"]);
    await expect(page.locator(".ab-bar")).not.toContainText(/rules|System 1|imported/u);
    await expect(page.locator(".act-answer")).toHaveText("Answer Enter");
    await page.keyboard.press("x");
    await expect(page.locator('.ab-side[aria-pressed="true"]')).toContainText("B");
    await expect(page.locator(".pending")).toContainText("technique MEMPRAGE");
    await noSideways(page, vp.width);
    await shot(page, `verify-ab-${vp.name}`);
  });

  test(`at ${vp.name} px Results carry the catch rate against the bar and name the readers by account`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/verify.html?mode=results");
    // the campaign's page first: what its answers are for, the planted values as the door reports them, the pace by account name
    await expect(page.locator(".facts")).toContainText("25 planted");
    await expect(page.locator(".facts")).toContainText("Verify");
    await expect(page.locator(".rater-stats tbody tr").first().locator("td").first()).toHaveText("Astrid");
    await page.getByRole("tab", { name: "Results" }).click();
    await expect(page.locator(".campaign-results .values")).toContainText("21 of 25 · 84%");
    await expect(page.locator(".catch-bar")).toContainText("under the bar");
    await expect(page.locator(".results-raters tbody tr").first().locator("td").first()).toHaveText("Astrid");
    await expect(page.locator(".results-raters tbody tr").first().locator("td").first()).toHaveAttribute("title", /^7f3a9c2e/u);
    await noSideways(page, vp.width);
    await shot(page, `verify-results-${vp.name}`);
  });

  test(`at ${vp.name} px the make form takes the Verify purpose with its share, seed and table`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/verify.html?mode=form");
    const dialog = page.locator(".dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Verify" }).click();
    await expect(dialog.getByRole("button", { name: "Verify" })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByLabel("Planted share")).toHaveValue("0.1");
    // a seed is made the moment Verify is chosen, as for a drawn campaign
    await expect(dialog.getByLabel("Seed")).toHaveValue(/^[0-9a-f]{16}$/u);
    await dialog.getByLabel("Confusion table").fill("MPRAGE\tMEMPRAGE\t12\nTSE\t3D-TSE\t4\nT2w\tPDw\t7\n");
    await expect(dialog.locator(".verify-fields")).toContainText("3 rows · 23 confusions");
    // nothing shown beside each item cannot be chosen: the proposal is what is verified
    await expect(dialog.getByRole("button", { name: "Nothing" })).toBeDisabled();
    await noSideways(page, vp.width);
    await shot(page, `verify-form-${vp.name}`);
  });
}

// ---------------------------------------------------------------- the reasons (record 58 P1 as amended 2026-12-12)

const REASON_SIZES = [
  { name: "1440", width: 1440, height: 1150 },
  { name: "390", width: 390, height: 844 },
];
const THEMES = ["light", "dark"] as const;
const LINES = ".axis-reason dt, .axis-reason dd, .axis-reason .reason-read, .axis-reason .reason-tip-trigger, .reason-for, .reason-for b, .reason-open, .reason-axis, mark.reason-mark, mark.reason-mark *, .reason-tip-body:not([hidden]) dt, .reason-tip-body:not([hidden]) dd, .reason-tip-body:not([hidden]) span";

/** Every text the reasons and the marks draw, with its contrast against what it is drawn on, and its box. */
async function readable(page: Page) {
  return page.evaluate((sel) => {
    type C = { r: number; g: number; b: number; a: number };
    const parse = (c: string): C => {
      const m = (c.match(/[\d.]+/g) ?? []).map(Number);
      return { r: m[0] ?? 0, g: m[1] ?? 0, b: m[2] ?? 0, a: m.length > 3 ? m[3] : 1 };
    };
    const over = (top: C, base: C): C => ({ r: top.r * top.a + base.r * (1 - top.a), g: top.g * top.a + base.g * (1 - top.a), b: top.b * top.a + base.b * (1 - top.a), a: 1 });
    const lum = (c: C) => {
      const [x, y, z] = [c.r, c.g, c.b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    const ground = (el: Element): C => {
      const layers: C[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c.a > 0) {
          layers.push(c);
          if (c.a >= 1) break;
        }
      }
      return layers.reverse().reduce((base, l) => over(l, base), { r: 255, g: 255, b: 255, a: 1 } as C);
    };
    return [...document.querySelectorAll<HTMLElement>(sel)].flatMap((el) => {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "");
      const r = el.getBoundingClientRect();
      if (!own || r.width === 0 || el.closest("[hidden]")) return [];
      const s = getComputedStyle(el);
      let opacity = 1;
      for (let e: Element | null = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
      const bg = ground(el);
      const ink = over({ ...parse(s.color), a: parse(s.color).a * opacity }, bg);
      const [hi, lo] = [lum(ink), lum(bg)].sort((p, q) => q - p);
      return [{ text: (el.textContent ?? "").trim().slice(0, 48), ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100, size: parseFloat(s.fontSize), right: r.right, over: el.scrollWidth - el.clientWidth }];
    });
  }, LINES);
}

/** Every reason readable at 4.5:1 or more, and wrapped inside the screen. */
async function allReadable(page: Page, width: number, what: string) {
  const seen = await readable(page);
  expect(seen.length, what).toBeGreaterThan(0);
  const worst = seen.reduce((a, b) => (b.ratio < a.ratio ? b : a));
  console.log(`${what}: ${seen.length} texts, lowest contrast ${worst.ratio} ("${worst.text}"), sizes ${[...new Set(seen.map((x) => x.size))].sort().join("/")} px`);
  for (const x of seen) expect(x.ratio, `${what}: "${x.text}"`).toBeGreaterThanOrEqual(4.5);
  for (const x of seen) expect(x.right, `${what}: "${x.text}" inside the screen`).toBeLessThanOrEqual(width + 0.5);
  const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".axis-reason, .axis-under, .ab-choice")].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className));
  expect(cut, `${what}: a reason's lines wrap inside their box`).toEqual([]);
}

async function reasonShot(page: Page, name: string) {
  if (!process.env.SHOTS) return;
  // the pictures' stand-in drawn first, so the shot shows the screen as a reader sees it
  await expect(page.locator(".viewer-plane.own")).toBeVisible();
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
}

for (const theme of THEMES) {
  for (const vp of REASON_SIZES) {
    test(`at ${vp.name} px in the ${theme} theme each axis shows its reason, the header marks what it read, bright for the axis in focus`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize(vp);
      await page.goto("/verify.html");
      const row = (axis: string) => page.locator(`.axis-row[aria-label="${axis}"]`);
      await expect(row("technique").locator(".axis-reason dt")).toHaveText(["Read", "Rule", "Means"]);
      await expect(row("technique").locator(".reason-read")).toHaveText('MRAcquisitionType 3D · ScanningSequence GR\\IR · SequenceVariant SK\\SP\\MP · TI 900 · words "mprage"');
      await expect(row("provenance").locator(".axis-reason dd").first()).toHaveText("no rule decided this axis: the pack's default");
      await expect(row("post_contrast").locator(".axis-reason dt")).toHaveText(["Means"]);
      // the facts technique and base read, and the words technique and body_part matched, every place they stand
      await expect(page.locator(".header-block mark.reason-mark")).toHaveText(["mprage", "mprage", "HEAD", "SK\\SP\\MP", "GR\\IR", "3D", "TR 2300", "TI 900", "flip 9", "head"]);
      await expect(page.locator(".header-block mark.reason-mark.lit")).toHaveCount(0);
      // the pointer on technique's row: its facts and its word bright, the others faint
      await row("technique").locator(".axis-name").hover();
      await expect(page.locator(".header-block mark.reason-mark.lit")).toHaveText(["mprage", "mprage", "SK\\SP\\MP", "GR\\IR", "3D", "TI 900"]);
      await allReadable(page, vp.width, `screen ${vp.name} ${theme}`);
      await noSideways(page, vp.width);
      // the rest of the screen as before
      await expect(page.locator(".verify-note")).toHaveText("Some items carry a planted wrong value: check each axis.");
      await expect(page.locator(".act-answer")).toHaveText("Accept Enter");
      if (vp.width > 1000) {
        const b = (await page.locator(".act-answer").boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
      }
      await reasonShot(page, `reasons-screen-${vp.name}-${theme}`);
      // another value chosen: the lines stay, dimmed, the proposed value's
      await row("body_part").locator(".opt", { hasText: /^neck$/u }).click();
      await expect(page.locator(".pending")).toContainText("body_part neck");
      await expect(row("body_part").locator(".reason-for")).toHaveText("for the proposed value brain");
      await expect(row("body_part").locator(".axis-reason.stale dt")).toHaveText(["Read", "Said", "Means"]);
      await allReadable(page, vp.width, `proposed ${vp.name} ${theme}`);
      await row("body_part").scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await reasonShot(page, `reasons-proposed-${vp.name}-${theme}`);
    });

    test(`at ${vp.name} px in the ${theme} theme the compact view shows one line per axis and the rest on a keyboard focus`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize(vp);
      await page.goto("/verify.html");
      const row = (axis: string) => page.locator(`.axis-row[aria-label="${axis}"]`);
      await expect(row("technique").locator(".axis-reason dt")).toHaveText(["Read", "Rule", "Means"]);
      await page.keyboard.press("H");
      await expect(row("technique").locator(".axis-reason.compact > .reason-lines > dt")).toHaveText(["Rule"]);
      await expect(row("provenance").locator(".axis-reason.compact > .reason-lines > dt")).toHaveText(["Read"]);
      await expect(row("body_part").locator(".axis-reason.compact > .reason-lines > dt")).toHaveText(["Said"]);
      await expect(row("post_contrast").locator(".axis-reason.compact > .reason-lines > dt")).toHaveText(["Means"]);
      // Tab from technique's find box stops on its line, and the rest opens
      await row("technique").locator("input.axis-find").focus();
      await page.keyboard.press("Tab");
      const trigger = row("technique").locator(".reason-tip-trigger");
      await expect(trigger).toBeFocused();
      const tip = row("technique").locator('[role="tooltip"]');
      await expect(tip).toBeVisible();
      await expect(tip.locator("dt")).toHaveText(["Read", "Rule", "Means"]);
      // the line shows the short rule, the tip the whole sentence
      await expect(trigger).toHaveText("an inversion-prepared 3D spoiled gradient echo named MPRAGE is an MPRAGE");
      await expect(tip).toContainText("never a plain spin echo");
      await expect(tip).toContainText("The inversion before each readout train");
      await allReadable(page, vp.width, `compact ${vp.name} ${theme}`);
      await noSideways(page, vp.width);
      await reasonShot(page, `reasons-compact-${vp.name}-${theme}`);
      await page.keyboard.press("Escape");
      await expect(tip).toBeHidden();
    });

    test(`at ${vp.name} px in the ${theme} theme each side of an A/B axis shows its own reason, unlabelled`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize(vp);
      await page.goto("/verify.html?mode=ab");
      const sides = page.locator(".ab-choice");
      await expect(sides).toHaveCount(2);
      await expect(sides.nth(0).locator(".axis-reason dt")).toHaveText(["Read", "Rule", "Means"]);
      await expect(sides.nth(1).locator(".axis-reason dt")).toHaveText(["Said", "Means"]);
      await expect(page.locator(".ab-bar")).not.toContainText(/rules|System 1|imported|source/u);
      await expect(page.locator('.axis-row[aria-label="technique"] .reason-open')).toHaveText("open: A or B above");
      await sides.nth(0).locator(".axis-reason").hover();
      await expect(page.locator(".header-block mark.reason-mark.lit")).toHaveText(["mprage", "mprage", "SK\\SP\\MP", "GR\\IR", "3D", "TI 900"]);
      await page.keyboard.press("x");
      await expect(page.locator(".ab-choice.on .ab-side")).toContainText("B");
      await expect(page.locator(".pending")).toContainText("technique MEMPRAGE");
      await allReadable(page, vp.width, `ab ${vp.name} ${theme}`);
      await noSideways(page, vp.width);
      await reasonShot(page, `reasons-ab-${vp.name}-${theme}`);
    });
  }
}
