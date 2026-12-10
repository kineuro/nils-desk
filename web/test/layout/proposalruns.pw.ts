// SPDX-License-Identifier: AGPL-3.0-only
// Review / Proposals a card per run in a real browser (review round,
// 2026-12-10), in the desk's own shell, at a laptop's width (1440) and a
// phone's (390): the run cards lead, five and a fold, each axis a line with
// its counts and its acts kept inside its card, on one line on a laptop; the
// dataset keys wrap within the page; a dataset chosen narrows the runs and a
// run over others too is counted again within it; the accept at or above
// takes its number, previews what it would write as value tags, its confirm
// fits the screen, and the commit then the band go with a line that follows
// both jobs; an older run's commit refused once the data changed offers
// Commit anyway in a confirm that fits; the grid opened from a run keeps the
// run and the dataset as keys it can clear; nothing scrolls sideways. SHOTS=<dir> keeps a
// screenshot of each.

import { expect, test, type Locator, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
];

async function shot(page: Page, name: string) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
}

async function noSideways(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const inner = await page.locator("main.page").evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(inner).toBeLessThanOrEqual(1);
}

/** Every visible thing in the box drawn inside it, edge to edge. */
async function inside(outer: Locator, items: Locator) {
  const box = (await outer.boundingBox())!;
  for (const it of await items.all()) {
    if (!(await it.isVisible())) continue;
    const b = (await it.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(box.x - 1);
    expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
  }
}

const centres = async (items: Locator) => (await items.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }))) as number[];

// the whole desk is compiled on the first look, which takes a while on a busy machine
test.setTimeout(120_000);

for (const vp of VIEWPORTS) {
  test.describe(`${vp.width} by ${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("the run cards lead, five and a fold, each axis a line whose acts stay inside its card, the model cards after them", async ({ page }) => {
      await page.goto("/proposalruns.html#review/proposals");
      const cards = page.locator(".run-card");
      await expect(cards).toHaveCount(5);
      await expect(cards.locator("h2")).toHaveText(["Body part · study-a", "Body part · study-a and 2 more", "Post-contrast · study-b", "Body part · study-c", "Body part · study-b"]);
      await expect(page.locator(".pr-older > summary")).toHaveText("Older runs (1)");
      await expect(page.locator(".pr-datasets .opt.on")).toHaveText("All datasets");
      await inside(page.locator("main.page"), page.locator(".pr-datasets .opt"));
      const first = cards.first().locator('.run-axis[data-axis="body_part"]');
      await expect(first.locator(".run-axis-counts")).toHaveText("16 unsure · 3 sure");
      await expect(first.getByRole("link", { name: "Review" })).toHaveAttribute("href", "#review/proposals/12/body_part?run=41");
      await expect(first.getByRole("button", { name: "Commit 3" })).toBeEnabled();
      await expect(first.getByLabel("Probability at or above")).toHaveValue("0.90");
      await expect(first.locator(".pr-preview")).toHaveText("3 sure");
      // every card's lines, buttons, numbers and tags inside it; the long model name wraps in its card
      for (const card of await cards.all()) await inside(card, card.locator(".run-axis, .run-axis *, h2, .run-sub, .run-when"));
      // on a laptop an axis is one line: its name, counts, acts and the accept at or above side by side
      if (vp.width >= 1440) {
        const mids = await centres(first.locator(":scope > *"));
        for (const m of mids) expect(Math.abs(m - mids[0])).toBeLessThan(6);
      }
      // the older run opens under its fold
      await page.locator(".pr-older > summary").click();
      await expect(page.locator(".pr-older .run-card")).toHaveCount(1);
      await expect(page.locator(".pr-older .run-card h2")).toHaveText("Body part · study-a");
      // the model cards follow, every run together
      await expect(page.locator(".pr-band-head .eyebrow")).toHaveText(["Runs", "By model"]);
      await expect(page.locator(".proposal-card").first()).toBeVisible();
      await noSideways(page, vp.width);
      await shot(page, `proposal-runs-${vp.name}`);
    });

    test("a dataset chosen narrows the runs and keeps its key on; a run over others too is counted again within it", async ({ page }) => {
      await page.goto("/proposalruns.html#review/proposals?dataset=study-b");
      await expect(page.locator(".pr-datasets .opt.on")).toContainText("study-b");
      const cards = page.locator(".run-card");
      await expect(cards.locator("h2")).toHaveText(["Body part · study-a and 2 more", "Post-contrast · study-b", "Body part · study-b"]);
      const within = page.locator('.run-card[data-run="40"] .run-axis[data-axis="body_part"]');
      await expect(within.locator(".run-axis-counts")).toHaveText("3 unsure · 1 sure");
      await expect(within.getByRole("link", { name: "Review" })).toHaveAttribute("href", "#review/proposals/12/body_part?run=40&dataset=study-b");
      for (const card of await cards.all()) await inside(card, card.locator(".run-axis, .run-axis *"));
      await noSideways(page, vp.width);
      await shot(page, `proposal-runs-dataset-${vp.name}`);
      // the grid opened from the run keeps the run and the dataset as keys it can clear, inside its head
      await within.getByRole("link", { name: "Review" }).click();
      // the grid writes the value it opens on after them
      await expect(page).toHaveURL(/#review\/proposals\/12\/body_part\?run=40&dataset=study-b(&value=neck)?$/u);
      const scope = page.getByRole("group", { name: "Narrowed to" });
      await expect(scope.locator(".tag")).toHaveText(["run 40", "study-b"]);
      await inside(page.locator("main.page"), scope.locator(".tag, a"));
      await noSideways(page, vp.width);
      await shot(page, `proposal-runs-grid-${vp.name}`);
      await scope.getByRole("link", { name: "Every run, not only run 40" }).click();
      await expect(page).toHaveURL(/#review\/proposals\/12\/body_part\?dataset=study-b&value=neck$/u);
      await expect(page.getByRole("group", { name: "Narrowed to" }).locator(".tag")).toHaveText(["study-b"]);
    });

    test("an older run's commit refused once the data changed offers Commit anyway, its confirm inside the screen", async ({ page }) => {
      await page.goto("/proposalruns.html#review/proposals");
      await page.locator('.run-card[data-run="40"] .run-axis[data-axis="body_part"]').getByRole("button", { name: "Commit 5" }).click();
      const dialog = page.locator("dialog[open]");
      await dialog.getByRole("button", { name: "Commit 5" }).click();
      await expect(dialog.locator(".warn")).toHaveText("These were proposed before the data changed.");
      const anyway = dialog.getByRole("button", { name: "Commit anyway" });
      await expect(anyway).toBeEnabled();
      await dialog.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
      const box = (await dialog.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
      await inside(dialog, dialog.locator(".dialog-foot button, .dialog-foot .warn"));
      await expect(anyway).toBeInViewport();
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/proposal-runs-anyway-${vp.name}.png`, animations: "disabled" });
      await anyway.click();
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      await expect(page.locator(".said")).toContainText("Committed");
      expect(await page.evaluate(() => (window as unknown as { committed: unknown[] }).committed)).toEqual([{ model: "12", axis: "body_part", run: 40, anyway: true }]);
    });

    test("accept at or above: its number, the preview of what it writes, a confirm that fits, the commit then the band, and the line that follows both", async ({ page }) => {
      await page.goto("/proposalruns.html#review/proposals");
      const line = page.locator(".run-card").first().locator('.run-axis[data-axis="body_part"]');
      const x = line.getByLabel("Probability at or above");
      await expect(line.locator(".pr-preview")).toHaveText("3 sure");
      await x.fill("0.8");
      await expect(line.locator(".pr-preview .value-tag")).toHaveText(["7 neck", "6 brain-neck", "2 spine"]);
      await expect(line.locator(".pr-preview")).toContainText("· 3 sure");
      await inside(page.locator(".run-card").first(), line.locator(".pr-preview *"));
      // above the threshold the number says its range and nothing can be pressed
      await x.fill("0.95");
      await expect(line.locator(".pr-preview")).toHaveText("from 0 to 0.90");
      await expect(line.getByRole("button", { name: "Accept at or above" })).toBeDisabled();
      await x.fill("0.80");
      await expect(line.locator(".pr-preview .value-tag")).toHaveCount(3);
      await line.getByRole("button", { name: "Accept at or above" }).click();
      const dialog = page.locator("dialog[open]");
      await expect(dialog.locator(".lede")).toHaveText("Accept 15 answers of bodypart-cascade@r7-fast on body part from run 41 at or above 0.80: 7 neck, 6 brain-neck, 2 spine. The model's probability is kept beside each. The 3 it was sure of are committed too.");
      // measured once it is in place: on a phone it is a sheet that slides up
      await dialog.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
      const box = (await dialog.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
      await expect(dialog.getByRole("button", { name: "Accept 15" })).toBeInViewport();
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/proposal-runs-confirm-${vp.name}.png`, animations: "disabled" });
      await dialog.getByRole("button", { name: "Accept 15" }).click();
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      await expect(page.locator(".said")).toContainText("Committed 3 body part answers");
      await expect(page.locator(".said")).toHaveText("Committed 3 body part answers · accepted 15 more in your name (7 neck, 6 brain-neck, 2 spine) · 15 of 15 sorted again", { timeout: 15_000 });
      // the commit went first, by the run; the band with no value took every value at or above 0.80 within it
      const sent = await page.evaluate(() => {
        const w = window as unknown as { committed: unknown[]; banded: unknown[] };
        return { committed: w.committed, banded: w.banded };
      });
      expect(sent.committed).toEqual([{ model: "12", axis: "body_part", run: 41 }]);
      expect(sent.banded).toEqual([{ model: "12", axis: "body_part", run: 41, min: 0.8, count: 15, except: [] }]);
      // the page reads itself again: what is left
      await expect(line.locator(".run-axis-counts")).toHaveText("1 unsure");
      await noSideways(page, vp.width);
      await shot(page, `proposal-runs-after-${vp.name}`);
    });
  });
}
