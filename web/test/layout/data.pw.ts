// SPDX-License-Identifier: AGPL-3.0-only
// The Data page in a real browser, in the desk's own shell: on a laptop the
// datasets sit four to a row, the chosen dataset's eight steps on one line and
// its three columns side by side; a cohort chosen draws how it grew with no
// event over another and its four steps on one line; a narrower window folds
// the rail four to a row; a phone's width is one column of cards with no
// sideways scroll; body part's, post-contrast's and main scans' Run sit inside their steps,
// main scans' Run, Rules and "?" on one line at 1280, 1440 and 1920 pixels also where an
// identified dataset has nine steps, which says whose its set-aside files are;
// body part and post-contrast say how many of its scans wait in Proposals, inside their steps above their Run;
// a dataset declared with no rule is asked what PatientID holds in its step;
// a map copied as a person copies it reaches the pseudonymise step by Ctrl+V
// on the box or by Paste, in Firefox as in chromium. Screenshots go to
// test-results for a look.

import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

const tops = async (l: Locator) => (await l.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))) as number[];

/** Main scans' Run, Rules and "?" side by side on one line, in that order, inside their step. */
async function oneLine(run: Locator) {
  const [button, rules, hint] = [(await run.locator("button").boundingBox())!, (await run.locator("a").boundingBox())!, (await run.locator(".hint").boundingBox())!];
  expect(rules.x).toBeGreaterThanOrEqual(button.x + button.width);
  expect(hint.x).toBeGreaterThanOrEqual(rules.x + rules.width);
  for (const b of [rules, hint]) expect(Math.abs(b.y + b.height / 2 - (button.y + button.height / 2))).toBeLessThan(4);
  // the "?" whole, not squeezed
  expect(hint.width).toBeGreaterThan(15);
}

/** A map as a person copies it from a spreadsheet or an editor: from a page of its own, with the keys, onto the browser's clipboard. */
async function copied(context: BrowserContext, page: Page) {
  const editor = await context.newPage();
  await editor.setContent("<textarea></textarea>");
  const text = editor.locator("textarea");
  await text.fill("study ID,subject code\nABC123456,5a9f30c6e8b21d41\naBCD1234,5a9f30c6e8b21d42\naBCE1234,5a9f30c6e8b21d43\n");
  await text.press("ControlOrMeta+A");
  await text.press("ControlOrMeta+C");
  await editor.close();
  await page.bringToFront();
}

/** The identified dataset's step, its IDs given their subject codes from a map: the way beside Generate. */
async function givingCodes(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/data.html#data/datasets?dataset=study-identified");
  await page.getByRole("button", { name: "Give them from a map", exact: true }).click();
}

test("the bands and the chosen dataset use a laptop's width", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/data.html#data/datasets");
  await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-big");
  await expect(page.locator(".dp-running")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  // four datasets to a row, two cohorts beside each other
  expect(new Set(await tops(page.locator(".dp-grid.datasets .dp-card"))).size).toBe(1);
  expect(new Set(await tops(page.locator(".dp-grid.cohorts .dp-card"))).size).toBe(1);
  // the eight steps on one line, body part and post-contrast after sorted, the three columns side by side
  await expect(page.locator(".dp-step")).toHaveCount(8);
  expect(new Set(await tops(page.locator(".dp-step"))).size).toBe(1);
  await expect(page.locator(".dp-step-title").nth(3)).toHaveText("Body part");
  await expect(page.locator(".dp-step-title").nth(4)).toHaveText("Post-contrast");
  expect(new Set(await tops(page.locator(".dp-col"))).size).toBe(1);
  // a card's six steps are one thin bar, and the chosen card is framed
  const rail = await page.locator(".dp-card.on .dp-rail").boundingBox();
  expect(rail!.height).toBeLessThan(8);
  await page.screenshot({ path: "test-results/data-laptop.png", fullPage: true });
});

test("a cohort chosen draws how it grew, no event over another", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/data.html#data/datasets?cohort=ms-followup");
  await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "ms-followup");
  await expect(page.locator(".dp-ev")).toHaveCount(5);
  const boxes = await page.locator(".dp-ev").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right })));
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].left).toBeGreaterThanOrEqual(boxes[i - 1].right - 1);
  const line = await page.locator(".dp-grew").boundingBox();
  expect(boxes[boxes.length - 1].right).toBeLessThanOrEqual(line!.x + line!.width + 1);
  // where it is: its four steps on one line
  await expect(page.locator(".dp-step")).toHaveCount(4);
  expect(new Set(await tops(page.locator(".dp-step"))).size).toBe(1);
  // the datasets that feed it light up, the rest dim
  await expect(page.locator(".dp-grid.datasets .dp-card.rel")).toHaveCount(2);
  await expect(page.locator(".dp-grid.datasets .dp-card.dim")).toHaveCount(2);
  await page.screenshot({ path: "test-results/data-cohort.png", fullPage: true });
});

test("sort, body part, post-contrast and main scans carry their Run inside their steps, post-contrast's held with its reason", async ({ page }) => {
  // four widths, each a page of its own
  test.setTimeout(120_000);
  for (const [width, rows] of [
    [1280, 1],
    [1440, 1],
    [1920, 1],
    [390, 4],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/data.html#data/datasets");
    await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-big");
    const runs = page.locator(".dp-detail .dp-step-run");
    // 2026-11-05: the sort's Run again stands first, since the sort runs from the card too
    await expect(runs).toHaveCount(4);
    await expect(runs.nth(0).locator("button")).toHaveText("Run again");
    await expect(runs.nth(0).locator("button")).toBeEnabled();
    await expect(runs.nth(1).locator("button")).toHaveText("Run again");
    await expect(runs.nth(1).locator("button")).toBeEnabled();
    await expect(runs.nth(2).locator("button")).toHaveText("Run");
    await expect(runs.nth(2).locator("button")).toBeDisabled();
    await expect(runs.nth(2).locator(".hint")).toHaveAttribute("title", "no post-contrast model is installed");
    // main scans: picked again by the dataset's rules, the 3D views running beside it, and the way to their page
    await expect(runs.nth(3).locator("button")).toHaveText("Run again");
    await expect(runs.nth(3).locator("button")).toBeEnabled();
    await expect(runs.nth(3).locator("a")).toHaveText("Rules");
    // each Run on one line inside its step, the rail as it was; main scans' Rules and "?" beside their Run
    // on the same line (Nima, 2026-10-11: the "?" fell under them on a 1440 screen)
    for (const i of [2, 3, 4, 5]) {
      const step = page.locator(".dp-detail .dp-step").nth(i);
      const cell = (await step.boundingBox())!;
      const run = (await step.locator(".dp-step-run").boundingBox())!;
      const button = (await step.locator(".dp-step-run button").boundingBox())!;
      expect(run.x).toBeGreaterThanOrEqual(cell.x - 1);
      expect(run.x + run.width).toBeLessThanOrEqual(cell.x + cell.width + 1);
      expect(run.y + run.height).toBeLessThanOrEqual(cell.y + cell.height + 1);
      expect(button.height).toBeLessThan(40);
      expect(run.height).toBeLessThan(40);
    }
    const ms = page.locator(".dp-detail .dp-step").nth(5).locator(".dp-step-run");
    await oneLine(ms);
    expect(new Set(await tops(page.locator(".dp-detail .dp-step"))).size).toBe(rows);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator(".dp-detail .dp-steps").screenshot({ path: `test-results/data-step-run-${width}.png` });
  }
});

// review round (2026-12-10): a dataset's model steps say how many of its scans wait in Proposals, a short link of
// their own inside the step and above its Run, which keeps its button, link and "?" on one line
test("body part and post-contrast say how many of the dataset's scans wait in Proposals, inside their steps above their Run", async ({ page }) => {
  test.setTimeout(120_000);
  for (const [width, rows] of [
    [1280, 1],
    [1440, 1],
    [1920, 1],
    [390, 4],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/data.html#data/datasets");
    await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-big");
    const waits = page.locator(".dp-detail a.dp-step-waits");
    await expect(waits).toHaveText(["1,208 wait in Proposals", "12 wait in Proposals"]);
    await expect(waits.first()).toHaveAttribute("href", "#review/proposals?dataset=study-big");
    for (const [i, title] of [
      [0, "Body part"],
      [1, "Post-contrast"],
    ] as const) {
      const step = page.locator(".dp-detail .dp-step").filter({ has: page.locator(".dp-step-title", { hasText: title }) });
      const cell = (await step.boundingBox())!;
      const link = (await waits.nth(i).boundingBox())!;
      const run = (await step.locator(".dp-step-run").boundingBox())!;
      expect(link.x).toBeGreaterThanOrEqual(cell.x - 1);
      expect(link.x + link.width).toBeLessThanOrEqual(cell.x + cell.width + 1);
      expect(link.y + link.height).toBeLessThanOrEqual(run.y + 1);
      expect(run.height).toBeLessThan(40);
    }
    await oneLine(page.locator(".dp-detail .dp-step").nth(5).locator(".dp-step-run"));
    expect(new Set(await tops(page.locator(".dp-detail .dp-step"))).size).toBe(rows);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator(".dp-detail .dp-steps").screenshot({ path: `test-results/data-step-waits-${width}.png` });
  }
});

// 2026-11-05: production's body part said "135 with no body part", and its Run went over all 456,132 scans in 23
// parts, saying neither before it began. A step's Run opens what it would go over under the rail: the scans
// without a body part first, every scan second with the parts it takes; one act starts it.
for (const width of [1440, 390]) {
  test(`at ${width} px a step's Run says what it would go over before it starts, the scans without its answer first`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/data.html#data/datasets");
    await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-big");
    const run = page.locator(".dp-detail .dp-step").filter({ hasText: "Body part" }).locator(".dp-step-run button");
    await expect(run).toHaveText("Run again");
    await expect(page.locator(".dp-run-choice")).toHaveCount(0);
    await run.click();
    await expect(run).toHaveAttribute("aria-expanded", "true");
    const choice = page.locator(".dp-run-choice");
    await expect(choice).toHaveCount(1);
    const acts = choice.locator(".dp-run-act");
    await expect(acts).toHaveCount(2);
    await expect(acts.nth(0).locator("button")).toHaveText("Run on the 12 without a body part");
    await expect(acts.nth(0).locator("button")).not.toHaveClass(/secondary/);
    await expect(acts.nth(1).locator("button")).toHaveText("Run again on all 1,003");
    await expect(acts.nth(1).locator("button")).toHaveClass(/secondary/);
    await expect(acts.nth(1).locator(".meta")).toHaveText("in 3 parts");
    // the rail keeps its four Runs, and nothing goes sideways
    await expect(page.locator(".dp-detail .dp-step-run")).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const box = (await choice.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.locator(".dp-detail .dp-sec").filter({ hasText: "Where it is" }).screenshot({ path: `test-results/data-run-choice-${width}.png` });
    // the first act runs over the twelve alone, and the line goes
    await acts.nth(0).locator("button").click();
    await expect(page.locator(".dp-run-choice")).toHaveCount(0);
    await expect(page.getByText("study-big: body part queued on 12 scans.")).toBeVisible();
    // Cancel closes it without a run; the sort's says its every scan, main scans' every subject
    await page.locator(".dp-detail .dp-step").filter({ hasText: "Sorted" }).locator(".dp-step-run button").click();
    await expect(page.locator(".dp-run-choice .dp-run-act button")).toHaveText(["Run again on all 1,003"]);
    await page.locator(".dp-run-choice").getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator(".dp-run-choice")).toHaveCount(0);
    await page.locator(".dp-detail .dp-step").filter({ hasText: "Main scans" }).locator(".dp-step-run button").click();
    await expect(page.locator(".dp-run-choice .dp-run-act button")).toHaveText(["Run again for all 70 subjects"]);
  });

  test(`at ${width} px a dataset never counted says what its first count counts and how far, on its card and under Where it is`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/data.html?first#data/datasets?dataset=study-big");
    await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-big");
    const card = page.locator(".dp-card").filter({ has: page.locator(".dp-pick", { hasText: "study-big" }) });
    await expect(card.locator(".dp-first")).toHaveText("Counting files in working: 412,000 so far");
    await expect(page.locator(".dp-detail .dp-first")).toHaveText("Counting files in working: 412,000 so far.");
    await expect(page.locator(".dp-detail")).not.toContainText("Reading where it is.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/data-first-count-${width}.png` });
  });
}

test("an identified dataset read keeps main scans' Run, Rules and \"?\" on one line, and says whose its set-aside files are", async ({ page }) => {
  // five widths, each a page of its own
  test.setTimeout(120_000);
  for (const [width, rows] of [
    [1280, 1],
    [1440, 1],
    [1920, 1],
    [1000, 3],
    [390, 5],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/data.html?read#data/datasets?dataset=study-identified");
    await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-identified");
    await expect(page.locator(".dp-detail .dp-step")).toHaveCount(9);
    expect(new Set(await tops(page.locator(".dp-detail .dp-step"))).size).toBe(rows);
    const ms = page.locator(".dp-detail .dp-step").filter({ hasText: "Main scans" });
    await expect(ms.locator(".dp-step-run button")).toHaveText("Run again");
    await oneLine(ms.locator(".dp-step-run"));
    const cell = (await ms.boundingBox())!;
    const run = (await ms.locator(".dp-step-run").boundingBox())!;
    expect(run.x + run.width).toBeLessThanOrEqual(cell.x + cell.width + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    // the files set aside are of a subject with no stack in it, which it does not count among its subjects: said of the files
    await expect(page.locator(".dp-detail .dp-funnel")).toContainText("15 subjects");
    await expect(page.locator(".dp-detail .meta").filter({ hasText: "set aside" }).first()).toContainText("183 set aside, all from 1 subject with no scans, why · 216 refused, why");
    await page.locator(".dp-detail").screenshot({ path: `test-results/data-no-scans-${width}.png` });
  }
});

test("a narrower window folds the eight steps four to a row", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto("/data.html#data/datasets");
  await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-big");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1000);
  expect(new Set(await tops(page.locator(".dp-step"))).size).toBe(2);
  await page.screenshot({ path: "test-results/data-narrower.png", fullPage: true });
});

test("a phone's width is one column with no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/data.html#data/datasets");
  await expect(page.locator(".dp-detail")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const lefts = await page.locator(".dp-card").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(lefts).size).toBe(1);
  // the eight steps two to a row
  expect(new Set(await tops(page.locator(".dp-step"))).size).toBe(4);
  await page.screenshot({ path: "test-results/data-phone.png", fullPage: true });
});

test("an identified dataset's pseudonymise step opens in place, its three boxes side by side", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/data.html#data/datasets?dataset=study-identified");
  await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-identified");
  await expect(page.locator(".dp-detail .ps-step")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  // the nine steps on one line, Pseudonymised between Found and Read, next and open
  await expect(page.locator(".dp-step")).toHaveCount(9);
  expect(new Set(await tops(page.locator(".dp-step"))).size).toBe(1);
  await expect(page.locator(".dp-step-title").nth(1)).toHaveText("Pseudonymised");
  await expect(page.locator(".dp-step.next .dp-step-pick")).toHaveAttribute("aria-expanded", "true");
  // the three boxes on one line, the IDs' box between the originals and the copy
  expect(new Set(await tops(page.locator(".ps-step .ps-box"))).size).toBe(1);
  // files that wait for subject codes: one line says why, generating them is the primary act and a map the other way
  await expect(page.locator(".ps-step .ps-next")).toContainText("Next: 4 IDs have no subject code yet");
  await expect(page.locator(".ps-step .ps-actions .button").first()).toHaveText("Generate subject codes");
  await expect(page.locator(".ps-step .ps-actions .button.secondary")).toHaveText("Give them from a map");
  await page.locator(".dp-detail").screenshot({ path: "test-results/data-pseudonymise.png" });
  // giving the IDs their subject codes from a map, in place: one row each, the code's column and the way out on the row's own line
  await page.getByRole("button", { name: "Give them from a map", exact: true }).click();
  await expect(page.locator(".ps-table .ps-row:not(.head)")).toHaveCount(4);
  // each row one line: no cell wraps under another
  for (const row of await page.locator(".ps-table .ps-row:not(.head)").all()) expect((await row.boundingBox())!.height).toBeLessThan(48);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  await page.locator(".dp-detail").screenshot({ path: "test-results/data-pseudonymise-codes.png" });
});

test("on a phone the step's boxes stack and its IDs fit, with no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/data.html#data/datasets?dataset=study-identified");
  await expect(page.locator(".dp-detail .ps-step")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(new Set(await tops(page.locator(".ps-step .ps-box"))).size).toBe(3);
  await page.getByRole("button", { name: "Give them from a map", exact: true }).click();
  await expect(page.locator(".ps-table .ps-row:not(.head)")).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const table = await page.locator(".ps-table").boundingBox();
  expect(table!.x + table!.width).toBeLessThanOrEqual(390);
  await page.locator(".dp-detail").screenshot({ path: "test-results/data-pseudonymise-phone.png" });
});

for (const [device, width, height] of [
  ["laptop", 1440, 900],
  ["phone", 390, 844],
] as const) {
  test(`on a ${device} a dataset with no rule is asked what PatientID holds in its step, Save its one button, with no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/data.html?norule#data/datasets?dataset=study-identified");
    const step = page.locator(".dp-detail .ps-step");
    await expect(step.locator(".tag.caution")).toHaveText("Needs what PatientID holds");
    await expect(step.locator(".ps-asks .label")).toHaveText("PatientID holds an identifying ID");
    // one next action: no run, no codes, and the head's own button steps aside
    await expect(step.locator(".button")).toHaveText(["Save"]);
    await expect(step.locator(".button")).toBeDisabled();
    await expect(page.locator(".dp-detail .dp-acts .button:not(.secondary):not(.quiet)")).toHaveCount(0);
    await expect(page.locator(".dp-card.on .dp-line")).toHaveText("Needs what PatientID holds");
    await step.getByText("A hospital or study ID").click();
    await expect(step.getByLabel("Which hospital or study ID")).toHaveValue("study-id");
    // an ID with no subject code is asked beside it, in the words Add a dataset uses, the subject code made from the ID chosen
    await expect(step.getByRole("radiogroup", { name: "An ID with no subject code" }).locator(".radio-row")).toHaveText(["Generate its subject code from the ID", "Wait for a map"]);
    await expect(step.getByRole("radio", { name: /Generate its subject code/u })).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const asks = (await step.locator(".ps-asks").boundingBox())!;
    const panel = (await step.boundingBox())!;
    expect(asks.x).toBeGreaterThanOrEqual(panel.x);
    expect(asks.x + asks.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
    await page.locator(".dp-detail").screenshot({ path: `test-results/data-pseudonymise-asks-${device}.png` });
    await step.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { saved?: unknown[] }).saved)).toEqual([{ identity: { id_type: "study-id", from: [{ field: "PatientID" }] }, unmapped: "code" }]);
  });
}

test("the rules open from Change and fit a phone, five choices and no paragraph", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/data.html#data/datasets?dataset=study-identified");
  await page.locator(".ps-step .ps-change").click();
  // what PatientID holds, what the copy's gets, an ID with no subject code, tags, the originals once done
  await expect(page.locator("dialog .ps-rule")).toHaveCount(5);
  const dialog = await page.locator("dialog").boundingBox();
  expect(dialog!.x).toBeGreaterThanOrEqual(0);
  expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(390);
  await page.locator("dialog").screenshot({ path: "test-results/data-pseudonymise-rules.png" });
});

test("once pseudonymised, what every file got sits beside the dataset's log", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/data.html?done=1#data/datasets/study-identified/pseudonymisation");
  await expect(page.locator(".dp-detail .ps-done")).toHaveCount(1);
  expect(new Set(await tops(page.locator(".ps-cols > .dp-col"))).size).toBe(1);
  expect(new Set(await tops(page.locator(".ps-done .ps-box"))).size).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  await page.locator(".dp-detail").screenshot({ path: "test-results/data-pseudonymised.png" });
});

test("a pasted map fills the IDs' rows, a code and where its subject is already beside it, on one line each", async ({ page, context }) => {
  await givingCodes(page);
  await copied(context, page);
  // Ctrl+V on the box focused as Tab or Paste leaves it, not clicked: Firefox aims a paste at the selection, then outside the box
  await page.locator(".ps-drop").focus();
  await page.keyboard.press("ControlOrMeta+V");
  await expect(page.locator(".ps-code-value")).toHaveCount(3);
  await expect(page.locator(".ps-drop")).toContainText("3 of 4 IDs matched");
  for (const row of await page.locator(".ps-table .ps-row:not(.head)").all()) expect((await row.boundingBox())!.height).toBeLessThan(48);
  await expect(page.locator(".ps-foot .button").last()).toHaveText("Pseudonymise and sort 201 files");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.locator(".dp-detail").screenshot({ path: "test-results/data-pseudonymise-matched-dark.png" });
});

test("Paste the browser will not read says Ctrl+V on the box, and Ctrl+V there takes the map", async ({ page, context }) => {
  await givingCodes(page);
  await copied(context, page);
  // the browser says no: chromium without the permission, Firefox when its own Paste prompt is turned down,
  // which headless Firefox does not answer the same way twice, so a refusal stands in for both
  await page.evaluate(() => Object.defineProperty(navigator.clipboard, "readText", { value: () => Promise.reject(new DOMException("No.", "NotAllowedError")) }));
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  const words = page.locator(".ps-codes > p.warn");
  await expect(words).toHaveText("Press Ctrl+V on the box to paste.");
  await page.keyboard.press("ControlOrMeta+V");
  await expect(page.locator(".ps-code-value")).toHaveCount(3);
  await expect(words).toHaveCount(0);
});

test("Paste the browser lets read takes the map", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Firefox asks with a Paste of its own, outside the page");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await givingCodes(page);
  await copied(context, page);
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.locator(".ps-code-value")).toHaveCount(3);
  await expect(page.locator(".ps-drop")).toContainText("pasted · 3 of 4 IDs matched");
});

for (const [device, width, height] of [
  ["laptop", 1440, 900],
  ["phone", 390, 844],
] as const) {
  test(`on a ${device} a count that stopped short of a large tree reads at least, on the card and the found step`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/data.html?partial#data/datasets?dataset=study-big");
    const card = page.locator(".dp-card").filter({ has: page.locator(".dp-pick", { hasText: "study-big" }) });
    const files = card.locator(".dp-nums > span").first();
    await expect(files).toHaveText("at least 49,836files");
    // the found step says it in the same words, and the detail's line too
    await expect(page.locator(".dp-step").first()).toContainText("at least 49,836 files");
    await expect(page.locator(".dp-detail")).toContainText("at least 49,836 files");
    // the card's numbers stay within it, and nothing goes sideways
    const box = (await card.boundingBox())!;
    for (const n of await card.locator(".dp-nums > span").all()) {
      const b = (await n.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/data-partial-${device}.png` });
  });
}

// ux-progress (2026-11-06): a model's step that runs says how far under the rail, in the engine's count with its part and
// how long; one that failed says why with its kind and the way to its run; on a laptop and a phone, nothing goes sideways
for (const [device, width, height] of [
  ["laptop", 1440, 900],
  ["phone", 390, 844],
] as const) {
  test(`on a ${device} a model's step says how far it is and why it failed, under the rail`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/data.html?progress#data/datasets?dataset=study-big");
    // the dataset's card says it too, in a few words
    await expect(page.locator(".dp-card").filter({ has: page.locator(".dp-pick", { hasText: "study-big" }) })).toContainText("Body part: 312 of 870 scans in part 4 of 23");
    const notes = page.locator(".dp-detail .dp-step-note");
    await expect(notes).toHaveCount(2);
    await expect(notes.nth(0)).toContainText(/^Body part: 312 of 870 scans in part 4 of 23 · 4[78] min/u);
    await expect(notes.nth(1)).toHaveClass(/failed/u);
    await expect(notes.nth(1)).toContainText("Post-contrast failed: killed at its memory cap of 16 GB");
    await expect(notes.nth(1).locator(".kind-tag")).toHaveText("resource");
    await expect(notes.nth(1).getByRole("link", { name: "Run 158" })).toHaveAttribute("href", "#pipelines/runs/158");
    await expect(page.locator(".dp-detail .dp-step").nth(3)).toContainText("312 of 870");
    // each line within the detail's width, and nothing goes sideways
    const detail = (await page.locator(".dp-detail").boundingBox())!;
    for (const n of await notes.all()) {
      const b = (await n.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(detail.x + detail.width + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator(".dp-detail .dp-step-notes").evaluate((e) => e.scrollIntoView({ block: "end" }));
    await page.screenshot({ path: `test-results/data-step-notes-${device}.png` });
    // the cohort's card says the same of its steps
    await page.goto("/data.html?progress#data/datasets?cohort=ms-followup");
    await expect(page.locator(".dp-step-note")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator(".dp-step-notes").evaluate((e) => e.scrollIntoView({ block: "end" }));
    await page.screenshot({ path: `test-results/data-step-notes-cohort-${device}.png` });
  });
}

// ux-runscope (2026-11-06): parts that go at once say so, their counts summed; and the sort's Run offers its scans not
// sorted first, then every scan; on a laptop and a phone, nothing goes sideways
for (const [device, width, height] of [
  ["laptop", 1440, 900],
  ["phone", 390, 844],
] as const) {
  test(`on a ${device} parts at once say which run, and the sort offers its scans not sorted first`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/data.html?atonce#data/datasets?dataset=study-big");
    await expect(page.locator(".dp-detail")).toHaveAttribute("aria-label", "study-big");
    await expect(page.locator(".dp-detail .dp-step-note").first()).toContainText(/^Body part: 1,200 of 2,610 scans in parts 3 to 5 of 23/u);
    const run = page.locator(".dp-detail .dp-step").filter({ hasText: "Sorted" }).locator(".dp-step-run button");
    await run.click();
    const choice = page.locator(".dp-run-choice");
    await expect(choice.locator(".dp-run-act button")).toHaveText(["Run on the 7 not sorted", "Run again on all 1,003"]);
    await expect(choice.locator(".dp-run-act button").first()).not.toHaveClass(/secondary/u);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const box = (await choice.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.locator(".dp-detail .dp-sec").filter({ hasText: "Where it is" }).screenshot({ path: `test-results/data-sort-choice-${device}.png` });
  });
}
