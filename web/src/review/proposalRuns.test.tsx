// @vitest-environment jsdom
// SPDX-License-Identifier: AGPL-3.0-only
// Review / Proposals a card per run (review round, 2026-12-10): the door's
// runs and datasets read evenly; a card per run newest first, five and the
// rest under a fold, each axis a line with its counts and its acts; the
// model cards after them; a dataset chosen in the address narrows the page
// and reaches every door; an older engine's page as it was; and the accept
// at or above X: its number held to the threshold, its live preview from
// the scans door, the confirm's words, the commit before the band accept
// with no value, and the line that follows the band's job. Every name and
// number here is made up.

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { button, dialogs, settle } from "../../test/safeWayIn";
import { GRANTS, type Grant } from "../grants";
import { capsWith } from "./caps.fixture";
import { fakeEngine, type FakeCall } from "./mainScans.fixture";
import { standingOf, type Standing } from "./modelFamily";
import {
  atOrAboveBody,
  atOrAboveButton,
  atOrAboveConfirm,
  atOrAboveLine,
  axesWithin,
  axisCounts,
  axisStanding,
  countsWhole,
  familyWords,
  overWords,
  proposalsDocOf,
  runOf,
  runsShown,
  runSub,
  runTitle,
  runWhen,
  valuesDecided,
  xMax,
  xOf,
  xStart,
  xWords,
  type AtOrAboveSent,
  type RunEntry,
} from "./proposalRuns";
import { ReviewPage } from "./ReviewPage";
import { RunCards } from "./ProposalRuns";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DOORS = [
  "GET /api/review",
  "GET /api/review/summary",
  "GET /api/review/proposals",
  "GET /api/review/proposals/scans",
  "POST /api/review/proposals/accept",
  "POST /api/review/proposals/accept-band",
  "POST /api/review/proposals/campaign",
  "POST /api/decisions/commit",
  "GET /api/jobs/{id}",
];
const ALL = capsWith(DOORS, [...GRANTS] as Grant[]);
const READER = capsWith(DOORS, ["review:see"] as Grant[]);

const MODEL = { id: 12, label: "bodypart-fusion@r7" };
/** A start on the test's own clock, so its card says the same in every timezone. */
const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m).toISOString();

const run = (id: number, over: Record<string, unknown> = {}) => ({
  run: id,
  pipeline: "bp-infer@3",
  model: MODEL,
  axes: [
    { axis: "body_part", model: MODEL, threshold: 0.9, staged: 3, below: 16, asked: 0 },
    { axis: "body_region", model: MODEL, threshold: 0.9, staged: 0, below: 4, asked: 2 },
  ],
  datasets: ["study-a"],
  started_at: at(id - 212, 15, 57),
  finished_at: at(id - 212, 16, 4),
  staged: 3,
  below: 18,
  asked: 2,
  ...over,
});

/** Six runs, newest first: 221 read two datasets, 220 another alone. */
const RUNS = [run(222), run(221, { datasets: ["study-a", "study-b"] }), run(220, { datasets: ["study-b"] }), run(219), run(218), run(217)];
// study-a's scans counted once: 12 of them sure on one axis and unsure on another
const DATASETS = [
  { name: "study-a", staged: 20, below: 80, asked: 2, scans: 90 },
  { name: "study-b", staged: 10, below: 40, asked: 0, scans: 50 },
];

const row = (over: Record<string, unknown> = {}) => ({
  model: { id: 12, name: "bodypart-fusion", version: "r7" },
  label: "bodypart-fusion@r7",
  axis: "body_part",
  threshold: 0.9,
  staged: { groups: 4, stacks: 30 },
  held: { groups: 0, stacks: 0 },
  commit: { groups: 4, stacks: 30 },
  drifted: 0,
  below: { groups: 9, stacks: 120 },
  asked: { groups: 0, stacks: 0 },
  campaigns: [],
  name: "bodypart-fusion-body_part-unsure",
  ...over,
});

/** The scans door's counts at or above `min`: neck, brain-neck and spine at 0.80 or lower, nothing above. */
function scansAt(c: FakeCall) {
  const min = Number(c.query.get("min") ?? 0);
  const values =
    min <= 0.8
      ? [
          { value: "neck", count: 7 },
          { value: "brain-neck", count: 6 },
          { value: "spine", count: 2 },
        ]
      : [];
  const total = values.reduce((t, v) => t + v.count, 0);
  return { model: { id: 12, name: "bodypart-fusion", version: "r7" }, label: "bodypart-fusion@r7", axis: c.query.get("axis"), value: null, min, max: null, threshold: 0.9, thresholds: [0.9], range: { low: 0.4, high: 0.89 }, values, bands: [], total, page: 1, pages: 1, size: 1, asked: 0, withheld_sealed: 0, scans: [] };
}

type Answer = { status: number; body?: unknown } | undefined;

function engine(opts: { runs?: unknown[] | null; more?: (c: FakeCall) => Answer } = {}) {
  return fakeEngine((c) => {
    const mine = opts.more?.(c);
    if (mine) return mine;
    if (c.method === "GET" && c.path === "/api/review/proposals") {
      const dataset = c.query.get("dataset");
      const r = c.query.get("run");
      const rows = r === "221" ? [row({ staged: { groups: 1, stacks: 2 }, commit: { groups: 1, stacks: 2 }, below: { groups: 2, stacks: 5 } })] : dataset ? [row({ staged: { groups: 2, stacks: 20 }, commit: { groups: 2, stacks: 20 }, below: { groups: 5, stacks: 80 } })] : [row()];
      const doc: Record<string, unknown> = { count: rows.length, proposals: rows };
      if (opts.runs !== null) Object.assign(doc, { filter: { run: r ? Number(r) : null, dataset }, by_run: opts.runs ?? RUNS, by_dataset: DATASETS });
      return { status: 200, body: doc };
    }
    if (c.method === "GET" && c.path === "/api/review/proposals/scans") return { status: 200, body: scansAt(c) };
    if (c.method === "GET" && c.path === "/api/review") return { status: 200, body: { count: 0, items: [] } };
    if (c.method === "GET" && c.path === "/api/review/summary") return { status: 200, body: { by_kind: {}, cohorts: [], none: 0 } };
    return undefined;
  });
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  dialogs();
  location.hash = "#review/proposals";
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(caps = ALL, query?: Record<string, string>) {
  act(() => root.render(<ReviewPage caps={caps} page="proposals" query={query} />));
  await settle(10);
}

const press = (words: string | RegExp, within: ParentNode = host) => act(() => button(within, words)!.click());
const dialog = () => host.querySelector<HTMLDialogElement>("dialog[open]");
const cards = () => [...host.querySelectorAll<HTMLElement>(".pr-runs > .run-card")];
const card = (id: number) => host.querySelector<HTMLElement>(`.run-card[data-run="${id}"]`)!;
const line = (c: HTMLElement, axis: string) => c.querySelector<HTMLElement>(`.run-axis[data-axis="${axis}"]`)!;
const said = () => host.querySelector(".said")?.textContent ?? "";

/** A number typed into the accept at or above, as a person types it. */
function type(input: HTMLInputElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** The pause the preview waits for once the person stops typing, and the read it starts. */
async function pause() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 350));
  });
  await settle(4);
}

describe("the door's runs and datasets", () => {
  it("are read evenly, and an engine before them reads as none", () => {
    const doc = proposalsDocOf({ count: 1, proposals: [row()], filter: { run: null, dataset: "study-a" }, by_run: [run(222), { run: "x" }, run(221, { model: null })], by_dataset: [...DATASETS, { staged: 1 }] });
    expect(doc.rows.map((s) => s.label)).toEqual(["bodypart-fusion@r7"]);
    expect(doc.runs?.map((r) => r.run)).toEqual([222, 221]);
    expect(doc.runs?.[0]).toMatchObject({ pipeline: "bp-infer@3", model: MODEL, datasets: ["study-a"], staged: 3, below: 18, asked: 2 });
    expect(doc.runs?.[0].axes[1]).toEqual({ axis: "body_region", model: MODEL, threshold: 0.9, staged: 0, below: 4, asked: 2 });
    // a run that names no model of its own takes its first axis's
    expect(doc.runs?.[1].model).toEqual(MODEL);
    expect(doc.datasets).toEqual(DATASETS);
    // an engine that does not count each scan once has its three counts added
    expect(proposalsDocOf({ count: 0, proposals: [], by_dataset: [{ name: "study-c", staged: 1, below: 2, asked: 3 }] }).datasets).toEqual([{ name: "study-c", staged: 1, below: 2, asked: 3, scans: 6 }]);
    expect(doc.filter).toEqual({ run: null, dataset: "study-a" });
    const older = proposalsDocOf({ count: 1, proposals: [row()] });
    expect([older.runs, older.datasets, older.filter]).toEqual([null, null, null]);
    // an axis without a model of its own takes the run's; one without either is dropped
    expect(runOf({ run: 5, axes: [{ axis: "body_part", staged: 1 }] })?.axes).toEqual([]);
    expect(runOf({ run: 5, model: MODEL, axes: [{ axis: "body_part", staged: 1 }] })?.axes[0]).toMatchObject({ axis: "body_part", model: MODEL, threshold: null, staged: 1, below: 0 });
  });

  it("say a card's words: what ran over what, when, the names under it and each axis's counts", () => {
    const r = runOf(run(222)) as RunEntry;
    expect(runTitle(r)).toBe("Body part · study-a");
    expect(runTitle({ ...r, datasets: ["study-a", "study-b"] })).toBe("Body part · study-a and study-b");
    expect(runTitle({ ...r, datasets: [] })).toBe("Body part");
    expect(runTitle({ ...r, model: null })).toBe("bp-infer@3 · study-a");
    expect(overWords(["study-a", "study-b", "study-c"])).toBe("study-a and 2 more");
    expect([familyWords("postcontrast-net@2"), familyWords("nils-system1@4"), familyWords("synthseg@2")]).toEqual(["Post-contrast", "System 1", "synthseg"]);
    expect(runSub(r)).toBe("bodypart-fusion@r7 · run 222");
    expect(runWhen(at(10, 15, 57), new Date(2026, 11, 12))).toBe("10 Dec 15:57");
    expect(runWhen(new Date(2025, 0, 3, 9, 5).toISOString(), new Date(2026, 11, 12))).toBe("3 Jan 2025 09:05");
    expect([runWhen(null), runWhen("not a time")]).toEqual(["", ""]);
    expect(axisCounts({ staged: 3, below: 16, asked: 0 })).toBe("16 unsure · 3 sure");
    expect(axisCounts({ staged: 0, below: 1200, asked: 2 })).toBe("1,200 unsure · 2 in a campaign");
    expect(axisCounts({ staged: 0, below: 0, asked: 0 })).toBe("nothing waits");
  });

  it("draw the runs that hold anything, on the dataset where one is chosen, and count again a run over others too", () => {
    const runs = RUNS.map(runOf) as RunEntry[];
    const empty = runOf(run(216, { staged: 0, below: 0, asked: 0 })) as RunEntry;
    expect(runsShown([...runs, empty], null).map((r) => r.run)).toEqual([222, 221, 220, 219, 218, 217]);
    expect(runsShown(runs, "study-b").map((r) => r.run)).toEqual([221, 220]);
    expect([countsWhole(runs[0], null), countsWhole(runs[0], "study-a"), countsWhole(runs[1], "study-a")]).toEqual([true, true, false]);
    const within = axesWithin(runs[1], [standingOf(row({ staged: { groups: 1, stacks: 2 }, below: { groups: 2, stacks: 5 } })) as Standing]);
    expect(within.map((a) => [a.axis, a.staged, a.below, a.asked])).toEqual([
      ["body_part", 2, 5, 0],
      ["body_region", 0, 0, 0],
    ]);
  });
});

describe("accept at or above X, in words", () => {
  const s = axisStanding({ run: 222 }, (runOf(run(222)) as RunEntry).axes[0]);
  const p = { x: 0.8, values: [{ value: "neck", count: 7 }, { value: "brain-neck", count: 6 }, { value: "spine", count: 2 }], total: 15 };

  it("holds the number from 0 to the threshold, starting at it", () => {
    expect([xMax(0.9), xMax(null), xStart(0.897), xStart(null)]).toEqual([0.9, 1, 0.897, 0.9]);
    expect([xWords(0.8), xWords(0.897), xWords(0), xWords(1)]).toEqual(["0.80", "0.897", "0.00", "1.00"]);
    expect([xOf("0.8", 0.9), xOf("0.9", 0.9), xOf("0.95", 0.9), xOf("-0.1", 0.9), xOf("", 0.9), xOf("x", 0.9), xOf("0.8971", 0.9)]).toEqual([0.8, 0.9, null, null, null, null, 0.897]);
  });

  it("says exactly what is written in the confirm, from the run, the dataset or both", () => {
    expect(atOrAboveConfirm(s, { run: 222 }, p, 3)).toBe("Accept 15 answers of bodypart-fusion@r7 on body part from run 222 at or above 0.80: 7 neck, 6 brain-neck, 2 spine. The model's probability is kept beside each. The 3 it was sure of are committed too.");
    expect(atOrAboveConfirm(s, { dataset: "study-a" }, p, 0)).toBe("Accept 15 answers of bodypart-fusion@r7 on body part in study-a at or above 0.80: 7 neck, 6 brain-neck, 2 spine. The model's probability is kept beside each.");
    expect(atOrAboveConfirm(s, { run: 222, dataset: "study-a" }, { x: 0.85, values: [{ value: "neck", count: 1 }], total: 1 }, 1)).toBe("Accept 1 answer of bodypart-fusion@r7 on body part from run 222 in study-a at or above 0.85: 1 neck. The model's probability is kept beside each. The 1 it was sure of is committed too.");
    expect(atOrAboveConfirm(s, { run: 222 }, { x: 0.9, values: [], total: 0 }, 3)).toBe("Commit the 3 answers of bodypart-fusion@r7 on body part from run 222 it was sure of. No unsure answer is at or above 0.90.");
    expect([atOrAboveButton(p, 3), atOrAboveButton({ ...p, total: 0 }, 3)]).toEqual(["Accept 15", "Commit 3"]);
  });

  it("sends the band with no value: the scope, X as min, the band's total as the guard", () => {
    expect(atOrAboveBody(s, { run: 222 }, p)).toEqual({ model: "12", axis: "body_part", run: 222, min: 0.8, count: 15, except: [] });
    expect(atOrAboveBody(s, { dataset: "study-a" }, p)).toEqual({ model: "12", axis: "body_part", dataset: "study-a", min: 0.8, count: 15, except: [] });
    expect(atOrAboveBody(s, { dataset: "study-a" }, p)).not.toHaveProperty("value");
  });

  it("follows the band's job as the grid's band accept is followed, after what the commit did", () => {
    const sent = (over: Partial<AtOrAboveSent["done"]> = {}): AtOrAboveSent => ({ s, scope: { run: 222 }, preview: p, sure: 3, done: { committed: { committed: [1], items: 1, left: 0, resort: { state: "queued", job: 811, stacks: 3 } }, queued: { job: 812, stacks: 15, words: null }, refused: null, ...over } });
    const job = (state: "queued" | "running" | "done" | "failed", done: number, result: Record<string, unknown> | null = null, error: string | null = null) => ({ state, progress: { done, of: 15 }, error, result });
    expect(atOrAboveLine(sent(), null, null)).toBe("Committed 3 body part answers · accepting 15 more in your name · job 812");
    expect(atOrAboveLine(sent(), job("queued", 0), null)).toBe("Committed 3 body part answers · accepting 15 more in your name · 0 of 15 accepted · waiting for a worker (job 812)");
    expect(atOrAboveLine(sent(), job("running", 12), null)).toBe("Committed 3 body part answers · accepting 15 more in your name · 12 of 15 accepted (job 812)");
    expect(atOrAboveLine(sent(), job("failed", 12, null, "the database went away"), null)).toBe("Committed 3 body part answers · accepting 15 more in your name · stopped at 12 of 15: the database went away; what was written stands");
    const result = { decided: 14, kept_decided: 1, closed: 2, values: [{ value: "spine", count: 2 }, { value: "neck", count: 7 }, { value: "brain-neck", count: 5 }], resort: { job: 813, state: "queued", stacks: 14 } };
    expect(atOrAboveLine(sent(), job("done", 15, result), null)).toBe("Committed 3 body part answers · accepted 14 more in your name (7 neck, 5 brain-neck, 2 spine) · 1 keeps a person's decision · 2 questions closed · 0 of 14 sorted again · waiting for a worker (job 813)");
    expect(atOrAboveLine(sent(), job("done", 15, result), { state: "done", progress: { done: 14, of: 14 }, error: null, result: null })).toBe("Committed 3 body part answers · accepted 14 more in your name (7 neck, 5 brain-neck, 2 spine) · 1 keeps a person's decision · 2 questions closed · 14 of 14 sorted again");
    // nothing sure: the band leads; a result that names no values says the preview's
    expect(atOrAboveLine({ ...sent({ committed: null }), sure: 0 }, job("running", 3), null)).toBe("Accepting 15 body part answers in your name · 3 of 15 accepted (job 812)");
    expect(atOrAboveLine({ ...sent({ committed: null }), sure: 0 }, job("done", 15, { decided: 15 }), null)).toBe("Accepted 15 body part answers in your name (7 neck, 6 brain-neck, 2 spine)");
    // the band refused once the commit went: both said
    expect(atOrAboveLine(sent({ queued: null, refused: { words: "bodypart-fusion@r7 proposes on 14 scans now, not 15: read the page again. The page is read again.", stale: true } }), null, null)).toBe("Committed 3 body part answers · bodypart-fusion@r7 proposes on 14 scans now, not 15: read the page again. The page is read again.");
    expect(valuesDecided({ values: { neck: 3, spine: 0, brain: 4 } })).toEqual([{ value: "brain", count: 4 }, { value: "neck", count: 3 }]);
    expect([valuesDecided({}), valuesDecided(null), valuesDecided({ values: [] })]).toEqual([null, null, null]);
  });
});

describe("the Proposals page, a card per run", () => {
  it("leads with a card per run, newest first, the five newest and the rest under a fold; each axis a line with its counts and acts; the model cards follow", async () => {
    const e = engine();
    await open();
    expect(e.of("GET", "/api/review/proposals").map((c) => c.query.toString())).toEqual([""]);
    // the dataset choice: every dataset, then those proposals wait on, with what waits there
    const choice = host.querySelector(".pr-datasets")!;
    expect([...choice.querySelectorAll("a.opt")].map((a) => [a.textContent, a.getAttribute("href"), a.classList.contains("on")])).toEqual([
      ["All datasets", "#review/proposals", true],
      ["study-a90", "#review/proposals?dataset=study-a", false],
      ["study-b50", "#review/proposals?dataset=study-b", false],
    ]);
    // the head says no dataset of its own here: the keys do
    expect(host.querySelector(".review-dataset")).toBeNull();
    expect(cards().map((c) => c.getAttribute("data-run"))).toEqual(["222", "221", "220", "219", "218"]);
    const first = card(222);
    expect(first.querySelector("h2")?.textContent).toBe("Body part · study-a");
    expect(first.querySelector(".run-when")?.textContent).toBe("10 Dec 15:57");
    expect(first.querySelector(".run-sub")?.textContent).toBe("bodypart-fusion@r7 · run 222");
    expect(card(221).querySelector("h2")?.textContent).toBe("Body part · study-a and study-b");
    // a line per axis: its counts, Review into the grid of the run, Commit where anything is sure
    const part = line(first, "body_part");
    expect(part.querySelector(".run-axis-name")?.textContent).toBe("Body part");
    expect(part.querySelector(".run-axis-counts")?.textContent).toBe("16 unsure · 3 sure");
    expect(part.querySelector(".run-axis-acts a")?.getAttribute("href")).toBe("#review/proposals/12/body_part?run=222");
    expect([...part.querySelectorAll(".run-axis-acts button")].map((b) => b.textContent)).toEqual(["Commit 3"]);
    const region = line(first, "body_region");
    expect(region.querySelector(".run-axis-counts")?.textContent).toBe("4 unsure · 2 in a campaign");
    expect(region.querySelectorAll(".run-axis-acts button")).toHaveLength(0);
    // the older run under its fold, drawn once opened
    const fold = host.querySelector<HTMLDetailsElement>("details.pr-older")!;
    expect(fold.querySelector("summary")?.textContent).toBe("Older runs (1)");
    expect(fold.querySelector(".run-card")).toBeNull();
    act(() => {
      fold.open = true;
      fold.dispatchEvent(new Event("toggle"));
    });
    await settle(4);
    expect(fold.querySelector(".run-card")?.getAttribute("data-run")).toBe("217");
    // the model cards as they were, every run together, under them; the matrix one open away
    expect([...host.querySelectorAll(".pr-band-head .eyebrow")].map((x) => x.textContent)).toEqual(["Runs", "By model"]);
    const model = host.querySelector<HTMLElement>(".proposal-card")!;
    expect(model.querySelector("a.button")?.getAttribute("href")).toBe("#review/proposals/12/body_part");
    expect(model.querySelector(".pr-above")).toBeNull();
    expect(host.querySelector("details.proposal-groups summary")?.textContent).toBe("Value by value");
    // each run's line reads what its number would write, within the run
    expect(e.of("GET", "/api/review/proposals/scans").map((c) => c.query.toString())).toContain("model=12&axis=body_part&run=222&min=0.9&page=1&size=1");
  });

  it("commits a run's sure answers from its line, by the run, and follows the re-sort", async () => {
    const e = engine({
      more: (c) => {
        if (c.method === "POST" && c.path === "/api/decisions/commit") return { status: 200, body: { committed: [1], items: 1, left: 0, split: [], resort: { state: "queued", job: 356, stacks: 3 } } };
        if (c.method === "GET" && c.path === "/api/jobs/356") return { status: 200, body: { id: 356, kind: "resort", name: "re-sort", state: "done", progress: { done: 3, of: 3, what: "scans" }, error: null, result: null } };
        return undefined;
      },
    });
    await open();
    press("Commit 3", line(card(222), "body_part"));
    expect(dialog()?.querySelector(".lede")?.textContent).toBe("3 scans from run 222 get body part = what the model proposed, at 0.90 or above, in your name. Every page shows it once they are sorted again.");
    press("Commit 3", dialog()!);
    await settle(10);
    expect(e.of("POST", "/api/decisions/commit").map((c) => c.body)).toEqual([{ model: "12", axis: "body_part", run: 222 }]);
    expect(said()).toBe("Committed 3 body part answers · 3 of 3 sorted again");
    expect(e.of("GET", "/api/review/proposals").length).toBeGreaterThan(1);
  });

  it("commits an older run's sure answers anyway once the engine says the data changed since they were proposed", async () => {
    const MOVED = { status: 409, body: { error: "the registry moved on since decision(s) 7 were staged (epoch 19 now); look again, or commit --anyway" } };
    const e = engine({
      more: (c) => {
        if (c.method === "POST" && c.path === "/api/decisions/commit") return c.body && (c.body as { anyway?: boolean }).anyway ? { status: 200, body: { committed: [7], items: 1, left: 0, split: [], resort: null } } : MOVED;
        return undefined;
      },
    });
    await open();
    press("Commit 3", line(card(221), "body_part"));
    press("Commit 3", dialog()!);
    await settle(8);
    // nothing was written: the confirm says why in a person's words, and its button commits them anyway
    expect(dialog()?.querySelector(".warn")?.textContent).toBe("These were proposed before the data changed.");
    expect(button(dialog()!, "Commit anyway")?.disabled).toBe(false);
    press("Commit anyway", dialog()!);
    await settle(8);
    expect(e.of("POST", "/api/decisions/commit").map((c) => c.body)).toEqual([
      { model: "12", axis: "body_part", run: 221 },
      { model: "12", axis: "body_part", run: 221, anyway: true },
    ]);
    expect(dialog()).toBeNull();
    expect(said()).toMatch(/^Committed 3 body part answers/u);
  });

  it("narrows the whole page to a dataset chosen in the address, and every door it calls takes it", async () => {
    const e = engine({
      more: (c) => (c.method === "POST" && c.path === "/api/decisions/commit" ? { status: 200, body: { committed: [1], items: 1, left: 0, split: [], resort: null } } : undefined),
    });
    await open(ALL, { dataset: "study-a" });
    expect(e.of("GET", "/api/review/proposals").map((c) => c.query.toString())).toEqual(["dataset=study-a", "run=221&dataset=study-a"]);
    expect([...host.querySelectorAll(".pr-datasets a.opt.on")].map((a) => a.textContent)).toEqual(["study-a90"]);
    // the runs over the dataset alone; the one over two counted again within it
    expect(cards().map((c) => c.getAttribute("data-run"))).toEqual(["222", "221", "219", "218", "217"]);
    expect(host.querySelector("details.pr-older")).toBeNull();
    expect(line(card(221), "body_part").querySelector(".run-axis-counts")?.textContent).toBe("5 unsure · 2 sure");
    expect(line(card(221), "body_region")).toBeNull();
    expect(line(card(221), "body_part").querySelector(".run-axis-acts a")?.getAttribute("href")).toBe("#review/proposals/12/body_part?run=221&dataset=study-a");
    // the model cards within the dataset, each with its link, its commit and its accept at or above; no matrix of every dataset
    const model = host.querySelector<HTMLElement>(".proposal-card")!;
    expect(model.querySelector("a.button")?.getAttribute("href")).toBe("#review/proposals/12/body_part?dataset=study-a");
    expect(model.querySelector(".pr-above")).not.toBeNull();
    expect(host.querySelector("details.proposal-groups")).toBeNull();
    press("Commit the 20 at or above the threshold", model);
    expect(dialog()?.querySelector(".lede")?.textContent).toBe("20 scans in study-a get body part = what the model proposed, at 0.90 or above, in your name. Every page shows it once they are sorted again.");
    press("Commit 20", dialog()!);
    await settle(8);
    expect(e.of("POST", "/api/decisions/commit").map((c) => c.body)).toEqual([{ model: "12", axis: "body_part", dataset: "study-a" }]);
    // every preview read within the dataset
    const reads = e.of("GET", "/api/review/proposals/scans");
    expect(reads.length).toBeGreaterThan(0);
    expect(reads.every((c) => c.query.get("dataset") === "study-a")).toBe(true);
  });

  it("draws a run's counts as last read: a card drawn before the page's read answers takes the new counts when it does", () => {
    const draw = (r: RunEntry) => act(() => root.render(<RunCards runs={[r]} dataset={null} acts={{ review: true, commit: true, accept: false }} onCommit={() => {}} onAccept={() => {}} />));
    const counts = () => [...host.querySelectorAll(".run-axis-counts")].map((c) => c.textContent);
    draw(runOf(run(222))!);
    expect(counts()).toEqual(["16 unsure · 3 sure", "4 unsure · 2 in a campaign"]);
    // the same run, its sure answers committed and most of its unsure ones accepted: the card says what is left
    draw(runOf(run(222, { axes: [{ axis: "body_part", model: MODEL, threshold: 0.9, staged: 0, below: 1, asked: 0 }], staged: 0, below: 1, asked: 0 }))!);
    expect(counts()).toEqual(["1 unsure"]);
    expect(card(222).querySelector("button")).toBeNull();
  });

  it("is the page it was on an engine that lists no runs", async () => {
    engine({ runs: null });
    await open();
    expect(host.querySelector(".run-card")).toBeNull();
    expect(host.querySelector(".pr-datasets")).toBeNull();
    expect(host.querySelector(".pr-band-head")).toBeNull();
    expect(host.querySelectorAll(".proposal-card")).toHaveLength(1);
    expect(host.querySelector("details.proposal-groups summary")?.textContent).toBe("Value by value");
  });

  it("shows a reader the runs and their counts, with no accept and a commit that rests", async () => {
    engine();
    await open(READER);
    const part = line(card(222), "body_part");
    expect(part.querySelector(".run-axis-counts")?.textContent).toBe("16 unsure · 3 sure");
    expect(part.querySelector(".pr-above")).toBeNull();
    expect(button(part, "Commit 3")?.disabled).toBe(true);
  });
});

describe("accept at or above X on a run's line", () => {
  it("starts at the threshold, previews live what it would write, says it in the confirm, commits then accepts the band with no value, and follows the job", async () => {
    let banded = false;
    const e = engine({
      more: (c) => {
        if (c.method === "POST" && c.path === "/api/decisions/commit") return { status: 200, body: { committed: [1], items: 1, left: 0, split: [], resort: { state: "queued", job: 811, stacks: 3 } } };
        if (c.method === "POST" && c.path === "/api/review/proposals/accept-band") {
          banded = true;
          return { status: 202, body: { job: 812, stacks: 15, value: null, values: [{ value: "neck", count: 7 }, { value: "brain-neck", count: 6 }, { value: "spine", count: 2 }], count: 15, filter: { run: 222, dataset: null }, words: "accepting 15 scan(s)" } };
        }
        if (c.method === "GET" && c.path === "/api/jobs/812") return { status: 200, body: { id: 812, kind: "accept", name: "accept", state: "done", progress: { done: 15, of: 15 }, error: null, result: { decided: 15, corrected: 0, kept_decided: 0, excepted: 0, closed: 0, values: [{ value: "neck", count: 7 }, { value: "brain-neck", count: 6 }, { value: "spine", count: 2 }], resort: { job: 813, state: "queued", stacks: 15 } } } };
        if (c.method === "GET" && c.path === "/api/jobs/813") return { status: 200, body: { id: 813, kind: "resort", name: "re-sort", state: "done", progress: { done: 15, of: 15 }, error: null, result: null } };
        // the run's line once accepted: nothing unsure left
        if (banded && c.method === "GET" && c.path === "/api/review/proposals") return { status: 200, body: { count: 0, proposals: [], filter: { run: null, dataset: null }, by_run: [run(222, { axes: [{ axis: "body_part", model: MODEL, threshold: 0.9, staged: 0, below: 1, asked: 0 }] }), ...RUNS.slice(1)], by_dataset: DATASETS } };
        return undefined;
      },
    });
    await open();
    const part = line(card(222), "body_part");
    const above = part.querySelector<HTMLElement>(".pr-above")!;
    const input = above.querySelector<HTMLInputElement>("input")!;
    const accept = () => button(above, "Accept at or above")!;
    // the number starts at the threshold and goes no higher; at it, the sure ones alone
    expect([input.value, input.min, input.max, input.step]).toEqual(["0.90", "0", "0.9", "0.01"]);
    expect(above.querySelector(".pr-preview")?.textContent).toBe("3 sure");
    expect(accept().disabled).toBe(false);
    // a lower number: one read once the person stops typing, the values at or above it beside the sure ones
    const before = e.of("GET", "/api/review/proposals/scans").length;
    type(input, "0.8");
    type(input, "0.80");
    await pause();
    const reads = e.of("GET", "/api/review/proposals/scans").slice(before);
    expect(reads.map((c) => c.query.toString())).toEqual(["model=12&axis=body_part&run=222&min=0.8&page=1&size=1"]);
    expect([...above.querySelectorAll(".pr-preview .value-tag")].map((t) => [t.textContent, t.hasAttribute("data-slot")])).toEqual([
      ["7 neck", true],
      ["6 brain-neck", true],
      ["2 spine", true],
    ]);
    expect(above.querySelector(".pr-preview")?.textContent).toBe("7 neck6 brain-neck2 spine· 3 sure");
    // the card's own counts are never changed by it
    expect(part.querySelector(".run-axis-counts")?.textContent).toBe("16 unsure · 3 sure");
    // above the threshold: nothing read, the button rests
    type(input, "0.95");
    await pause();
    expect(e.of("GET", "/api/review/proposals/scans").length).toBe(before + 1);
    expect(above.querySelector(".pr-preview")?.textContent).toBe("from 0 to 0.90");
    expect(accept().disabled).toBe(true);
    type(input, "0.80");
    await pause();
    // the confirm says exactly what is written
    act(() => accept().click());
    const d = dialog()!;
    expect(d.querySelector("h2")?.textContent).toBe("Accept at or above 0.80");
    expect(d.querySelector(".lede")?.textContent).toBe("Accept 15 answers of bodypart-fusion@r7 on body part from run 222 at or above 0.80: 7 neck, 6 brain-neck, 2 spine. The model's probability is kept beside each. The 3 it was sure of are committed too.");
    press("Accept 15", d);
    await settle(12);
    // the commit first, then the band with no value
    const posts = e.calls.filter((c) => c.method === "POST");
    expect(posts.map((c) => [c.path, c.body])).toEqual([
      ["/api/decisions/commit", { model: "12", axis: "body_part", run: 222 }],
      ["/api/review/proposals/accept-band", { model: "12", axis: "body_part", run: 222, min: 0.8, count: 15, except: [] }],
    ]);
    expect(dialog()).toBeNull();
    // followed as the band accept is: the job, then its re-sort, and the page read again
    expect(said()).toBe("Committed 3 body part answers · accepted 15 more in your name (7 neck, 6 brain-neck, 2 spine) · 15 of 15 sorted again");
    expect(line(card(222), "body_part").querySelector(".run-axis-counts")?.textContent).toBe("1 unsure");
  });

  it("commits the sure ones anyway, then accepts the band, once the engine says the data changed since they were proposed", async () => {
    const e = engine({
      more: (c) => {
        if (c.method === "POST" && c.path === "/api/decisions/commit")
          return (c.body as { anyway?: boolean }).anyway ? { status: 200, body: { committed: [1], items: 1, left: 0, split: [], resort: null } } : { status: 409, body: { error: "the registry moved on since decision(s) 1 were staged (epoch 19 now); look again, or commit --anyway" } };
        if (c.method === "POST" && c.path === "/api/review/proposals/accept-band") return { status: 202, body: { job: 812, stacks: 15 } };
        if (c.method === "GET" && c.path === "/api/jobs/812") return { status: 200, body: { id: 812, kind: "accept", name: "accept", state: "running", progress: { done: 4, of: 15 }, error: null, result: null } };
        return undefined;
      },
    });
    await open();
    const above = line(card(222), "body_part").querySelector<HTMLElement>(".pr-above")!;
    type(above.querySelector("input")!, "0.8");
    await pause();
    act(() => button(above, "Accept at or above")!.click());
    press("Accept 15", dialog()!);
    await settle(8);
    // the commit was refused and nothing went: no band accept yet, the confirm open with its button turned
    expect(e.of("POST", "/api/review/proposals/accept-band")).toHaveLength(0);
    expect(dialog()?.querySelector(".warn")?.textContent).toBe("These were proposed before the data changed.");
    press("Accept 15 anyway", dialog()!);
    await settle(8);
    expect(e.of("POST", "/api/decisions/commit").map((c) => c.body)).toEqual([
      { model: "12", axis: "body_part", run: 222 },
      { model: "12", axis: "body_part", run: 222, anyway: true },
    ]);
    expect(e.of("POST", "/api/review/proposals/accept-band").map((c) => c.body)).toEqual([{ model: "12", axis: "body_part", run: 222, min: 0.8, count: 15, except: [] }]);
    expect(said()).toBe("Committed 3 body part answers · accepting 15 more in your name · 4 of 15 accepted (job 812)");
  });

  it("accepts the band alone where nothing is sure, and says a refusal in the confirm where nothing was written", async () => {
    let refuse = true;
    const e = engine({
      runs: [run(222, { axes: [{ axis: "body_part", model: MODEL, threshold: 0.9, staged: 0, below: 16, asked: 0 }] })],
      more: (c) => {
        if (c.method === "POST" && c.path === "/api/review/proposals/accept-band") return refuse ? { status: 400, body: { error: "min: a probability from 0 to 1" } } : { status: 202, body: { job: 812, stacks: 15 } };
        if (c.method === "GET" && c.path === "/api/jobs/812") return { status: 200, body: { id: 812, kind: "accept", name: "accept", state: "running", progress: { done: 4, of: 15 }, error: null, result: null } };
        return undefined;
      },
    });
    await open();
    const above = line(card(222), "body_part").querySelector<HTMLElement>(".pr-above")!;
    // nothing sure and nothing unsure at the threshold: the button rests
    expect(above.querySelector(".pr-preview")?.textContent).toBe("nothing at or above");
    expect(button(above, "Accept at or above")?.disabled).toBe(true);
    type(above.querySelector("input")!, "0.75");
    await pause();
    act(() => button(above, "Accept at or above")!.click());
    expect(dialog()?.querySelector(".lede")?.textContent).toBe("Accept 15 answers of bodypart-fusion@r7 on body part from run 222 at or above 0.75: 7 neck, 6 brain-neck, 2 spine. The model's probability is kept beside each.");
    press("Accept 15", dialog()!);
    await settle(8);
    expect(dialog()?.querySelector(".warn")?.textContent).toBe("min: a probability from 0 to 1");
    refuse = false;
    press("Accept 15", dialog()!);
    await settle(8);
    expect(e.of("POST", "/api/decisions/commit")).toHaveLength(0);
    expect(e.of("POST", "/api/review/proposals/accept-band").map((c) => c.body)).toEqual([
      { model: "12", axis: "body_part", run: 222, min: 0.75, count: 15, except: [] },
      { model: "12", axis: "body_part", run: 222, min: 0.75, count: 15, except: [] },
    ]);
    expect(said()).toBe("Accepting 15 body part answers in your name · 4 of 15 accepted (job 812)");
  });
});
