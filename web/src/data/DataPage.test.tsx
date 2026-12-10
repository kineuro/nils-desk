// @vitest-environment jsdom
// SPDX-License-Identifier: AGPL-3.0-only
// Datasets and cohorts on one page (Wave 7a, the design of 2026-10-09), as
// it draws against an engine: two bands, a card's only button View, the
// first card that needs a person chosen on arrival with its next step the
// one primary button; a cohort chosen lights up the datasets that feed it
// and dims the rest, a dataset the cohorts it brings subjects into; the
// chosen card again lets go; a dataset's detail with where it is, what it
// holds, its main scans and its log with the running job and its Stop; a
// cohort's detail with how it grew, where its subjects come from and what
// they have; and on the surface subjects, never people, and no engine word.

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { caps7a, dialogs, engine, settle as settleReal, type Call } from "../../test/safeWayIn";
import type { Capabilities } from "../capabilities";
import { GRANTS, type Grant } from "../grants";
import { next } from "../held";
import type { Cohort, CohortDetail } from "./cohorts";
import { DataPage, chosenOf, firstChoice } from "./DataPage";
import { forgetData, LIST, sourcesKept, whoOf } from "./kept";
import { datasetOf } from "./batch";
import { datasetState, isCounted, lastLine, type Dataset } from "./datasets";
import { makingRefusal, nameRefusal } from "./NewCohort";
import { STEP_RUN_DOORS } from "./stepRun";
import { sourceState } from "./sources";
import { certainty, nextStep, readStopped } from "./steps";
import { cardLine, clock, railOf, stepsOfSources, type DatasetSummary, type SummaryStep } from "./summary";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Every promise the last act started, settled; under the test's own clock, by running its timers as far as now. */
async function settle(times = 6) {
  if (!vi.isFakeTimers()) return settleReal(times);
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
  }
}

/** The test's own clock: a wait for a timeout or an interval ends only when the test moves the clock. */
function ownClock() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
}

/** How long a test on its own clock may take: it draws the page once per tick, which a busy machine slows. */
const CLOCKED = 30_000;

/** The clock moved on by `ms`, and what the timers it ran started, settled. */
async function after(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
  await settle(6);
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  dialogs();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  forgetData();
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const DOORS = [
  "GET /api/sources",
  "GET /api/cohorts",
  "GET /api/cohorts/{name}",
  "GET /api/datasets/{name}/summary",
  "GET /api/datasets/{name}/scans",
  "GET /api/cohorts/{name}/scans",
  "GET /api/jobs",
  "POST /api/jobs",
  "POST /api/jobs/{id}/cancel",
  "GET /api/picks/summary",
  "POST /api/cohorts",
  "PUT /api/cohorts/{name}",
  "POST /api/cohorts/{name}/members",
  "POST /api/releases",
  "PUT /api/places/{id}",
];

const AT = "2026-10-09T10:00:00Z";

function ds(name: string, id: number, over: Partial<Dataset> & { dataset?: unknown } = {}): Dataset {
  return {
    id,
    name,
    path: `/srv/in/${name}`,
    guarantees: {},
    probed: null,
    handling: { arrives: "deidentified", on_release: { uids: "preserve", deface: false } },
    handling_declared: false,
    roots: 1,
    arrives: "deidentified",
    patient_id: "subject-code",
    subjects: "generated",
    held: null,
    cohort: null,
    // the sources door says the dataset twice: its fields at the top, and the whole of it as the place declares it
    dataset: { kind: "dataset", state: "anonymised", root: "incoming", arrives: "deidentified", patient_id: "subject-code", subjects: "generated" },
    trees: { originals: null, anon: { path: `/srv/in/${name}/derivatives/dcm-anon`, files: 120, last_written: null } },
    digests: { count: 1, first: null, last: null, recent: [{ id: id * 10, name: `${name}-2026-10-09`, state: "done", started_at: AT, finished_at: AT, job_id: id, files: { seen: 120, new: 120, changed: 0, unchanged: 0, refused: 0 }, subjects_added: 12, stacks_added: 30, classified: 30, to_sort: 0 }] },
    totals: { subjects: 12, studies: 20, sessions: 20, stacks: 30, refused_files: 0, to_sort: 0, sure: 30, unsorted: 0 },
    ...over,
  } as Dataset;
}

const done = ds("ward-f", 7);
const looked = ds("study-big", 3, { cohort: "ms-followup", totals: { subjects: 12, studies: 20, sessions: 20, stacks: 40, refused_files: 1, to_sort: 8, sure: 32, unsorted: 0 } });
const loose = ds("ward-c", 4, { arrives: "undeclared", patient_id: null, subjects: null, dataset: { kind: "dataset", state: "unknown", root: "incoming", arrives: "undeclared", patient_id: null, subjects: null }, trees: { originals: null, anon: null }, digests: { count: 0, first: null, last: null, recent: [] }, totals: { subjects: 0, studies: 0, sessions: 0, stacks: 0, refused_files: 0, to_sort: 0 } });

const step = (name: SummaryStep["step"], over: Partial<SummaryStep> = {}): SummaryStep => ({ step: name, state: "done", job: null, started_at: AT, finished_at: AT, progress: null, ...over });

/** Why post-contrast's run is refused here, as the engine says it (record 56). */
const NO_MODEL = { reason: "no_model", error: "no post-contrast model is installed" };

/** The files a dataset's read set aside: three, a screen capture twice and a PDF, for the one the detail opens on. */
const aside = (d: Dataset) => (d.name === "study-big" ? 3 : 0);

function summaryOf(d: Dataset, running = false): DatasetSummary {
  const scans = d.totals!.stacks;
  return {
    dataset: d.name,
    dataset_id: d.id,
    detail: "sensitive",
    state: d.name === "ward-c" ? "unknown" : "anonymised",
    added_at: AT,
    subjects: d.totals!.subjects,
    sessions: d.totals!.sessions,
    studies: d.totals!.studies,
    scans,
    sure: d.totals!.sure ?? 0,
    need_a_look: d.totals!.to_sort,
    unsorted: 0,
    look_kinds: {},
    kinds: scans > 0 ? [{ kind: "T1w", scans: 16 }, { kind: "FLAIR", scans: 8 }] : [],
    body_regions: [],
    files: {
      found: d.trees?.anon?.files ?? null,
      bytes: 5_000_000,
      read: 120,
      // record 56 (2026-10-11): what the read set aside by policy is counted among the refused, by kind, and asks nobody anything
      refused: d.totals!.refused_files + aside(d),
      refused_batch: d.totals!.refused_files > 0 ? 30 : null,
      set_aside: aside(d),
      set_aside_kinds: aside(d) > 0 ? [{ kind: "screen_capture", words: "screen captures", count: 2 }, { kind: "pdf", words: "PDFs", count: 1 }] : [],
      // Nima, 2026-10-12: two of the three are of a subject with no stack in the dataset, which it does not count
      set_aside_no_scans: aside(d) > 0 ? { subjects: 1, files: 2 } : { subjects: 0, files: 0 },
      held: 0,
      // the duplicate policy (2026-10-10): files gone from the folder, and the questions about scans filed already elsewhere
      gone: d.name === "study-big" ? 3 : 0,
      left_out: 0,
    },
    identity_questions: d.name === "study-big" ? 2 : 0,
    pictures_place: "working",
    steps:
      scans === 0
        ? [
            step("found", { state: "waiting", files: null }),
            step("read", { state: "waiting", reads: 0, files: 0, refused: 0 }),
            step("sorted", { state: "waiting", scans: 0, of: 0 }),
            step("body_part", { state: "waiting", served: true, answered: 0, look: 0, of: 0, jobs: [] }),
            step("post_contrast", { state: "off", served: false, answered: 0, look: 0, of: 0, jobs: [], refusal: NO_MODEL }),
            step("main_scans", { state: "waiting", picked: 0, borders: 0 }),
            step("pictures", { state: "waiting", made: 0, of: 0 }),
            step("views", { state: "waiting", made: 0, of: 0 }),
          ]
        : [
            step("found", { files: 120, tree: "anon" }),
            step("read", { job: 4, files: 120, refused: d.totals!.refused_files + aside(d), set_aside: aside(d), reads: 1 }),
            step("sorted", { job: 6, scans, of: scans, look: d.totals!.to_sort, unsorted: 0 }),
            step("body_part", { job: 12, run: 2, served: true, answered: 36, look: 4, of: scans, jobs: [12] }),
            step("post_contrast", { state: "off", started_at: null, finished_at: null, served: false, answered: 0, look: 0, of: scans, jobs: [], refusal: NO_MODEL }),
            step("main_scans", { job: 8, picked: 28, borders: 2 }),
            step("pictures", { job: 6, made: scans, of: scans, in_sort: true }),
            running ? step("views", { state: "running", job: 9, finished_at: null, progress: { done: 12, total: 40 }, made: 12, of: scans }) : step("views", { job: 9, made: scans, of: scans }),
          ],
  };
}

const cohorts: Cohort[] = [
  {
    name: "ms-followup",
    owner: "anna",
    description: "the follow-up visits of the MS group",
    subjects: 16,
    sessions: 24,
    stacks: 52,
    feeds: ["study-big"],
    from: { kind: "source", detail: { dataset: "study-big", batch: 30 } },
    waiting: 3,
    releases: 1,
    created_at: "2026-09-12T10:00:00Z",
    last_joined: AT,
    retired_at: null,
    parts: [
      { from: "dataset", dataset: "study-big", subjects: 12 },
      { from: "hand", dataset: null, subjects: 4 },
    ],
    datasets: [
      { name: "study-big", subjects: 12, scans: 40, feeds: true },
      { name: "ward-f", subjects: 4, scans: 12, feeds: false },
    ],
  },
  {
    name: "qc-sample",
    owner: "anna",
    description: null,
    subjects: 5,
    sessions: null,
    stacks: 10,
    feeds: [],
    from: { kind: "manual", detail: { actor: "anna" } },
    waiting: 0,
    releases: 0,
    created_at: AT,
    last_joined: AT,
    retired_at: null,
    parts: [{ from: "hand", dataset: null, subjects: 5 }],
    datasets: [{ name: "ward-f", subjects: 5, scans: 10, feeds: false }],
  },
];

const detail: CohortDetail = {
  ...cohorts[0],
  joins: [
    { when: "2026-10-09T09:00:00Z", what: "manual", subjects: 4, by: "anna", reason: "asked" },
    { when: "2026-09-12T10:00:00Z", what: "digest", subjects: 12, by: "anna", batch: 30, dataset: "study-big" },
  ],
  sources_holding: [{ place: "study-big", subjects: 12 }],
  releases: [{ id: 1, name: "ms-followup-r1", layout: "bids", subjects: 12, finished_at: "2026-10-05T10:00:00Z", handed_over: true }],
  clinical: [
    { kind: "EDSS", primary: true, subjects: 10 },
    { kind: "Relapse", primary: false, subjects: 3 },
  ],
  steps: [
    step("sorted", { started_at: null, finished_at: null, scans: 52, of: 52, look: 3, unsorted: 0 }),
    step("body_part", { job: 12, run: 2, served: true, answered: 40, look: 2, of: 52, jobs: [12] }),
    step("post_contrast", { state: "off", started_at: null, finished_at: null, served: false, answered: 0, look: 0, of: 52, jobs: [], refusal: NO_MODEL }),
  ],
};

const jobsOfBig = [
  { id: 9, kind: "pyramid", name: "pictures after job 6", state: "running", started_at: AT, heartbeat_at: null, finished_at: null, progress: { done: 12, total: 40 }, error: null, args: { queued: ["pyramid", "build", "--classified", "6"], principal: "anna" }, result: null },
  { id: 12, kind: "pipeline", name: "bp-infer@1", state: "done", started_at: AT, heartbeat_at: null, finished_at: "2026-10-09T10:10:00Z", progress: null, error: null, args: {}, result: null },
  { id: 8, kind: "pick", name: "sort:6", state: "done", started_at: AT, heartbeat_at: null, finished_at: "2026-10-09T10:04:00Z", progress: null, error: null, args: {}, result: { subjects: 12 } },
  { id: 4, kind: "digest", name: "study-big-2026-10-09", state: "done", started_at: AT, heartbeat_at: null, finished_at: "2026-10-09T10:01:00Z", progress: { batch_id: 30, ingested: 120, changed: 0, subjects_created: 12 }, error: null, args: {}, result: null },
];

type Answer = { status: number; body?: unknown } | undefined;

async function page(opts: { grants?: readonly Grant[]; doors?: string[]; list?: Dataset[]; query?: Record<string, string>; running?: boolean; route?: (c: Call, nth: number) => Answer; packs?: { name: string; version: string; main_roles?: string[] }[] } = {}) {
  const list = opts.list ?? [done, looked, loose];
  const e = engine((c, nth) => {
    const routed = opts.route?.(c, nth);
    if (routed) return routed;
    const url = new URL(c.url, "http://x");
    if (c.method === "GET" && url.pathname === "/api/sources") return { status: 200, body: { count: list.length, window_days: 30, sources: list, rates: null } };
    if (c.method === "GET" && url.pathname === "/api/cohorts") return { status: 200, body: cohorts };
    const sum = /^\/api\/datasets\/([^/]+)\/summary$/.exec(url.pathname);
    if (c.method === "GET" && sum) {
      const d = list.find((x) => x.name === decodeURIComponent(sum[1]));
      return d ? { status: 200, body: summaryOf(d, opts.running === true && d.name === "study-big") } : { status: 404, body: { error: "no dataset" } };
    }
    if (c.method === "GET" && url.pathname === "/api/jobs") {
      const dataset = url.searchParams.get("dataset");
      if (dataset === "study-big") return { status: 200, body: { count: 3, jobs: opts.running ? jobsOfBig : jobsOfBig.slice(1) } };
      if (dataset) return { status: 200, body: { count: 0, jobs: [] } };
      return { status: 200, body: { count: 0, jobs: url.searchParams.get("all") ? [] : opts.running ? [jobsOfBig[0]] : [] } };
    }
    if (c.method === "GET" && url.pathname === "/api/picks/summary") {
      if (url.searchParams.get("cohort")) return { status: 200, body: { cohort: "ms-followup", subjects: 16, roles: { t1w: { picked: 14, clear: 12, tied: 0, borders: {}, review_items: 2, subjects: 11 }, flair: { picked: 9, clear: 9, tied: 0, borders: {}, review_items: 0, subjects: 9 } } } };
      return { status: 200, body: { dataset: url.searchParams.get("dataset"), roles: { t1w: { picked: 20, clear: 17, tied: 1, borders: { too_close: 2 }, review_items: 2, subjects: 12 } } } };
    }
    if (c.method === "GET" && url.pathname === "/api/cohorts/ms-followup") return { status: 200, body: detail };
    return undefined;
  });
  const caps = caps7a(opts.doors ?? DOORS, opts.grants ?? GRANTS);
  const served = opts.packs ? { ...caps, engine: { ...caps.engine!, packs: opts.packs } } : caps;
  act(() => root.render(<DataPage caps={served} install={null} onChanged={() => undefined} query={opts.query} />));
  await settle(10);
  return e;
}

/** The acts a step's Run offers under the rail, once pressed (2026-11-05). */
const acts = (d: HTMLElement) => [...d.querySelectorAll<HTMLButtonElement>(".dp-run-choice .dp-run-act button")].map((b) => b.textContent);
/** One of those acts pressed, and the engine's answer awaited. */
async function press(d: HTMLElement, label: string | null) {
  const b = [...d.querySelectorAll<HTMLButtonElement>(".dp-run-choice .dp-run-act button")].find((x) => x.textContent === label);
  expect(b, `no act ${label}: ${acts(d).join(" | ")}`).toBeDefined();
  act(() => b!.click());
  await settle();
}

const card = (name: string) => [...host.querySelectorAll<HTMLElement>(".dp-card")].find((c) => c.querySelector(".dp-pick")?.textContent === name)!;
const text = () => host.querySelector("section.dp")!.textContent ?? "";

describe("datasets and cohorts on one page", () => {
  it("draws two bands, and on each card the only button is View", async () => {
    await page();
    expect(host.querySelector("h1")?.textContent).toBe("Datasets and cohorts");
    const heads = [...host.querySelectorAll(".dp-band-head")].map((h) => h.textContent);
    expect(heads).toEqual(["Datasetswhere the files come from", "Cohortsgroups of subjects, from any dataset"]);
    expect(host.querySelectorAll(".dp-grid.datasets .dp-card")).toHaveLength(3);
    expect(host.querySelectorAll(".dp-grid.cohorts .dp-card")).toHaveLength(2);
    for (const c of host.querySelectorAll(".dp-card")) {
      // the name chooses the card; the one action is View
      expect([...c.querySelectorAll("button")].map((b) => b.className)).toEqual(["dp-pick"]);
      expect(c.querySelectorAll("a").length + c.querySelectorAll(".dp-view[aria-disabled]").length).toBe(1);
    }
    // View opens the viewer, the dataset's and the cohort's
    expect(card("study-big").querySelector("a.dp-view")?.getAttribute("href")).toBe("#data/datasets/study-big/view?mode=grid");
    // nothing to view yet: View is there and says so
    expect(card("ward-c").querySelector(".dp-view")?.getAttribute("aria-disabled")).toBe("true");
    expect(card("ms-followup").querySelector("a.dp-view")?.getAttribute("href")).toBe("#data/cohorts/ms-followup/view?mode=grid");
    // the head: a new cohort beside adding a dataset, the dataset the primary one
    expect(host.querySelector(".data-head .button.secondary")?.textContent).toBe("New cohort");
    expect(host.querySelector(".data-head .button:not(.secondary)")?.textContent).toBe("Add a dataset");
  });

  it("offers View only where the viewer may be browsed", async () => {
    // an engine that lists a dataset's scans and not a cohort's
    await page({ doors: DOORS.filter((d) => d !== "GET /api/cohorts/{name}/scans") });
    expect(card("study-big").querySelector("a.dp-view")?.getAttribute("href")).toBe("#data/datasets/study-big/view?mode=grid");
    expect(card("ms-followup").querySelector(".dp-view")).toBeNull();
    act(() => card("ms-followup").querySelector<HTMLElement>(".dp-pick")!.click());
    await settle(4);
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.getAttribute("aria-label")).toBe("ms-followup");
    expect([...d.querySelectorAll(".dp-acts a")].map((a) => a.textContent)).not.toContain("View");
  });

  it("says each dataset's state, numbers, six steps and how sure the sort is", async () => {
    await page();
    const big = card("study-big");
    expect(big.querySelector(".tag")?.textContent).toBe("Ready");
    expect([...big.querySelectorAll(".dp-nums > span")].map((s) => s.textContent)).toEqual(["120files", "12subjects", "40scans"]);
    expect([...big.querySelectorAll(".dp-rail > span")].map((s) => s.className)).toEqual(["done", "done", "done", "done", "done", "done"]);
    expect(big.querySelector(".dp-line")?.textContent).toBe("32 sure · 8 need a look");
    expect(big.querySelector(".dp-feeds")?.textContent).toBe("feeds ms-followup");
    const c = card("ward-c");
    expect(c.querySelector(".tag")?.textContent).toBe("Unknown");
    expect(c.querySelector(".dp-nums b")?.textContent).toBe("?");
    expect(c.querySelector(".dp-line")?.textContent).toBe("Loose files: choose where they go");
    const ms = card("ms-followup");
    expect(ms.querySelector(".tag")?.textContent).toBe("fed by study-big");
    expect(ms.querySelector(".dp-big")?.textContent).toBe("16subjects · 24 visits · 52 scans");
    expect([...ms.querySelectorAll(".dp-legend > span")].map((s) => s.textContent)).toEqual(["study-big 12", "by hand 4"]);
    expect(ms.querySelector(".dp-foot .dp-line")?.textContent).toBe("3 wait on Review · 1 release");
    // a cohort nobody built the visits of says its scans alone
    expect(card("qc-sample").querySelector(".dp-big")?.textContent).toBe("5subjects · 10 scans");
  });

  it("says a count that stopped short of a large tree as at least, on the card and the detail, until a read counts it", async () => {
    // 2026-10-14: a production card said 49,836 files where its read saw 1,112,026; the probe reads a page's worth of entries
    const big = ds("study-huge", 9, { trees: { originals: null, anon: { path: "/srv/in/study-huge/derivatives/dcm-anon", files: 49836, last_written: null, partial: true } } });
    const summary = (counted: boolean): DatasetSummary => {
      const s = summaryOf(big);
      const files = counted ? 1112026 : 49836;
      return {
        ...s,
        files: { ...s.files, found: files, bytes: counted ? 330_000_000_000 : 16_000_000_000, found_partial: !counted },
        steps: s.steps.map((x) => (x.step === "found" ? { ...x, files, partial: !counted, counted_by: counted ? "read" : "probe" } : x)),
      };
    };
    for (const counted of [false, true]) {
      await page({
        list: [big],
        route: (c) => (c.method === "GET" && new URL(c.url, "http://x").pathname === "/api/datasets/study-huge/summary" ? { status: 200, body: summary(counted) } : undefined),
      });
      const files = card("study-huge").querySelector(".dp-nums > span")!;
      const detail = host.querySelector<HTMLElement>(".dp-detail")!.textContent ?? "";
      if (!counted) {
        expect(files.textContent).toBe("at least 49,836files");
        expect(files.getAttribute("title")).toBe("at least 49,836 files: counted until the count stopped; a read counts them all");
        expect(detail).toContain("at least 49,836 files");
        // a size counted part of the way is no size
        expect(detail).not.toContain("16 GB");
      } else {
        // once a read counted the tree, the count is the read's, and final
        expect(files.textContent).toBe("1,112,026files");
        expect(files.getAttribute("title")).toBeNull();
        expect(detail).toContain("1,112,026 files");
        expect(detail).not.toContain("at least");
      }
      act(() => root.unmount());
      // a page drawn as in a new tab: nothing kept from the one before
      forgetData();
      root = createRoot(host);
    }
  });

  it("chooses the first dataset that needs a person, with its next step the one primary button", async () => {
    await page();
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.getAttribute("aria-label")).toBe("study-big");
    expect(card("study-big").className).toContain("on");
    const primary = [...d.querySelectorAll<HTMLElement>(".dp-acts .button")].filter((b) => !b.classList.contains("secondary") && !b.classList.contains("quiet"));
    expect(primary.map((b) => b.textContent)).toEqual(["Review 8"]);
    expect(primary[0].getAttribute("href")).toBe("#review/questions?dataset=study-big");
    expect([...d.querySelectorAll(".dp-acts .button.secondary")].map((b) => b.textContent)).toEqual(["Read new files", "View"]);
    expect(d.querySelector(".dp-detail-where")?.textContent).toBe("incoming/study-big · anonymised · PatientID holds the subject code");
    // the cohorts it brings subjects into light up; the rest dim
    expect(card("ms-followup").className).toContain("rel");
    expect(card("ms-followup").querySelector(".dp-rel")?.textContent).toBe("12 of its subjects come from study-big");
    expect(card("qc-sample").className).toContain("dim");
    expect(card("qc-sample").querySelector(".dp-rel")?.textContent).toBe("none of its subjects are in study-big");
  });

  it("opens a dataset's detail: where it is, what it holds, its main scans and its log", async () => {
    await page();
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect([...d.querySelectorAll(".dp-step-title")].map((s) => s.textContent)).toEqual(["Found", "Read", "Sorted", "Body part", "Post-contrast", "Main scans", "Pictures", "3D views"]);
    expect([...d.querySelectorAll(".dp-step-what")].map((s) => s.textContent)).toEqual([
      "120 files",
      "120 read · 3 set aside · 1 refused",
      "40 scans · 8 to look at",
      "36 of 40 answered · 4 to look at",
      "not available",
      "28 picked · 2 borders",
      "40 made",
      "40 made",
    ]);
    // record 56: body part and post-contrast are steps of their own; one not served says so, and an engine without the door to run them offers no Run
    expect(d.querySelector(".dp-step.off")?.getAttribute("title")).toBe("Neither the post-contrast label nor a post-contrast model is served here yet.");
    expect([...d.querySelectorAll(".dp-acts button, .dp-acts a")].map((b) => b.textContent).filter((t) => /run/i.test(t ?? ""))).toEqual([]);
    expect(d.querySelector(".dp-step-run button")).toBeNull();
    // main scans: no Run without the pick run door, the way to their page and one line of help
    const ms = [...d.querySelectorAll<HTMLElement>(".dp-step")].find((x) => x.querySelector(".dp-step-title")?.textContent === "Main scans")!;
    expect(ms.querySelector(".dp-step-run a")?.getAttribute("href")).toBe("#review/picks?dataset=study-big");
    expect(ms.querySelector(".dp-step-run .hint")?.getAttribute("title")).toBe("Picks each visit's main scan per role, by this dataset's rules.");
    expect(d.querySelector(".dp-funnel")?.textContent).toBe("12 subjects→20 visits→40 scans");
    expect(d.querySelector(".dp-sure-words")?.textContent).toBe("32 sure8 need a look");
    expect([...d.querySelectorAll(".dp-kind > span:first-child")].map((s) => s.textContent)).toEqual(["T1w", "FLAIR"]);
    const refused = [...d.querySelectorAll("a")].find((a) => a.textContent === "1 refused, why");
    expect(refused?.getAttribute("href")).toBe("#data/batch/30");
    // record 56: the files set aside are not scans; "why" says their kinds, and nothing asks about them
    const meta = () => [...d.querySelectorAll(".meta")].map((m) => m.textContent ?? "");
    // whose the set-aside files are, where they are of a subject with no stack here, said of the files; the subjects stay the stacks'
    expect(meta().some((t) => t.includes(" · 3 set aside, 2 from 1 subject with no scans, why · 1 refused, why"))).toBe(true);
    expect(meta().some((t) => t.startsWith("Not scans"))).toBe(false);
    const why = [...d.querySelectorAll<HTMLButtonElement>("button.link-button")].find((b) => b.textContent === "why")!;
    expect(why.getAttribute("aria-expanded")).toBe("false");
    act(() => why.click());
    expect(why.getAttribute("aria-expanded")).toBe("true");
    expect(meta()).toContain("Not scans: screen captures 2 · PDFs 1");
    // the duplicate policy (2026-10-10): the files gone from its folder, and its questions about scans filed already elsewhere, which its Review lists
    expect([...d.querySelectorAll(".meta")].some((m) => m.textContent?.includes("3 gone from the folder"))).toBe(true);
    const questions = [...d.querySelectorAll("a")].find((a) => a.textContent === "2 questions: a scan filed already elsewhere");
    expect(questions?.getAttribute("href")).toBe("#review/identifiers?dataset=study-big");
    expect(d.querySelector(".dp-role-line")?.textContent).toBe("T1w20 picked · 17 clear · 2 bordersReview 2");
    expect(d.querySelector(".dp-role-line a")?.getAttribute("href")).toBe("#review/picks?dataset=study-big");
    // its own main scans and their rules (record 55, decision 6)
    expect([...d.querySelectorAll("a")].find((a) => a.textContent === "Main scans and rules")?.getAttribute("href")).toBe("#review/picks?dataset=study-big");
    const log = [...d.querySelectorAll(".dp-log-row")].map((r) => `${r.querySelector(".what")?.textContent} ${r.querySelector(".how")?.textContent}`);
    expect(log).toEqual(["Body part ", "Main scans picked for 12 subjects", "Read 120 files, 12 new subjects", "Added as a dataset anonymised, PatientID holds the subject code"]);
  });

  it("says why a run of its main scans picked nothing, in its log and beside its main scans (2026-10-12)", async () => {
    const nothing = "none of its 12 subjects has a scan of a main role";
    const report = { subjects: 12, written: 0, visits: 0, visits_picked: 0, subjects_picked: 0, nothing, said: `No main scans picked: ${nothing}` };
    await page({
      route: (c) => {
        const url = new URL(c.url, "http://x");
        if (c.method === "GET" && url.pathname === "/api/picks/summary" && url.searchParams.get("dataset")) return { status: 200, body: { dataset: "study-big", roles: {}, last_run: { job: 8, report } } };
        if (c.method === "GET" && url.pathname === "/api/jobs" && url.searchParams.get("dataset") === "study-big") return { status: 200, body: { count: 1, jobs: [{ ...jobsOfBig[2], result: report }] } };
        return undefined;
      },
    });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect([...d.querySelectorAll(".meta")].map((m) => m.textContent)).toContain(`None picked: ${nothing}.`);
    const log = [...d.querySelectorAll(".dp-log-row")].map((r) => `${r.querySelector(".what")?.textContent} ${r.querySelector(".how")?.textContent}`);
    expect(log).toContain(`No main scans picked ${nothing}`);
  });

  it("runs body part from its step on the rail, holds post-contrast's Run with the engine's reason, and says a refusal plainly (record 56)", async () => {
    const door = "/api/datasets/study-big/steps/body_part/run";
    const e = await page({
      doors: [...DOORS, STEP_RUN_DOORS.datasets, STEP_RUN_DOORS.cohorts],
      route: (c, nth) => {
        if (c.method !== "POST" || c.url !== door) return undefined;
        return nth === 1
          ? { status: 202, body: { job: 21, state: "queued", step: "body_part", for: "dataset:study-big", scans: 40, handle: 7, command: ["run", "bodypart-infer-fusion@1", "--handle", "7"] } }
          : { status: 409, body: { error: "body part runs already over these scans, as job 21", reason: "running", step: "body_part", disclosure: "safe" } };
      },
    });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    const runs = () => [...d.querySelectorAll<HTMLElement>(".dp-step")].filter((x) => x.querySelector(".dp-step-run button"));
    expect(runs().map((x) => x.querySelector(".dp-step-title")?.textContent)).toEqual(["Sorted", "Body part", "Post-contrast"]);
    const [, bp, pc] = runs().map((x) => x.querySelector<HTMLButtonElement>(".dp-step-run button")!);
    // body part ran before; post-contrast has no model, its reason behind the "?"
    expect(bp.textContent).toBe("Run again");
    expect(bp.disabled).toBe(false);
    expect(pc.textContent).toBe("Run");
    expect(pc.disabled).toBe(true);
    expect(runs()[2].querySelector(".dp-step-run .hint")?.getAttribute("title")).toBe("no post-contrast model is installed");
    expect(runs()[1].querySelector(".dp-step-run .hint")).toBeNull();
    // 2026-11-05: a press says what the run would go over, under the rail, and nothing is queued until an act there
    act(() => bp.click());
    await settle();
    expect(bp.getAttribute("aria-expanded")).toBe("true");
    expect(e.of("POST", door)).toHaveLength(0);
    expect(acts(d)).toEqual(["Run again on all 40"]);
    await press(d, "Run again on all 40");
    expect(e.of("POST", door)).toHaveLength(1);
    expect(e.of("POST", door)[0].body ?? null).toBeNull();
    expect(e.of("POST", "/api/jobs")).toHaveLength(0);
    expect(text()).toContain("study-big: body part queued on 40 scans.");
    expect(d.querySelector(".dp-run-choice")).toBeNull();
    // pressed again while it is queued elsewhere: the engine refuses, said plainly with its words behind the "?"
    act(() => runs()[1].querySelector<HTMLButtonElement>(".dp-step-run button")!.click());
    await settle();
    await press(d, "Run again on all 40");
    expect(e.of("POST", door)).toHaveLength(2);
    const said = host.querySelector<HTMLElement>("section.dp > p.warn")!;
    expect(said.textContent).toBe("Body part runs already.?");
    expect(said.querySelector(".hint")?.getAttribute("title")).toBe("body part runs already over these scans, as job 21");
  });

  it("picks a dataset's main scans again from their step on the rail, beside the way to their page (2026-10-11)", async () => {
    const e = await page({
      doors: [...DOORS, STEP_RUN_DOORS.datasets, "POST /api/picks/run"],
      route: (c) => (c.method === "POST" && c.url === "/api/picks/run" ? { status: 202, body: { job: 31, state: "queued", for: "dataset:study-big", command: ["pick", "run", "--dataset", "study-big", "--pack", "mri"] } } : undefined),
    });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    const ms = () => [...d.querySelectorAll<HTMLElement>(".dp-step")].find((x) => x.querySelector(".dp-step-title")?.textContent === "Main scans")!;
    const run = ms().querySelector<HTMLButtonElement>(".dp-step-run button")!;
    expect(run.textContent).toBe("Run again");
    expect(run.disabled).toBe(false);
    expect(ms().querySelector(".dp-step-run a")?.textContent).toBe("Rules");
    expect(ms().querySelector(".dp-step-run .hint")?.getAttribute("title")).toBe("Picks each visit's main scan per role, by this dataset's rules.");
    act(() => run.click());
    await settle();
    expect(e.of("POST", "/api/picks/run")).toHaveLength(0);
    await press(d, `Run again for all ${summaryOf(looked).subjects} subjects`);
    expect(e.of("POST", "/api/picks/run").map((c) => c.body)).toEqual([{ dataset: "study-big" }]);
    expect(e.of("POST", "/api/jobs")).toHaveLength(0);
    expect(text()).toContain("study-big: main scans queued.");
  });

  it("offers a person who does not work on Pipelines no Run on main scans, only the way to their page", async () => {
    await page({ doors: [...DOORS, "POST /api/picks/run"], grants: GRANTS.filter((g) => g !== "pipelines:work") });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    const ms = [...d.querySelectorAll<HTMLElement>(".dp-step")].find((x) => x.querySelector(".dp-step-title")?.textContent === "Main scans")!;
    expect(ms.querySelector(".dp-step-run button")).toBeNull();
    expect(ms.querySelector(".dp-step-run a")?.getAttribute("href")).toBe("#review/picks?dataset=study-big");
  });

  it("runs a cohort's body part over its members' scans from its rail (record 56)", async () => {
    const door = "/api/cohorts/ms-followup/steps/body_part/run";
    const e = await page({
      doors: [...DOORS, STEP_RUN_DOORS.datasets, STEP_RUN_DOORS.cohorts],
      route: (c) => (c.method === "POST" && c.url === door ? { status: 202, body: { job: 22, state: "queued", step: "body_part", for: "cohort:ms-followup", scans: 52, handle: 8, command: [] } } : undefined),
    });
    act(() => (card("ms-followup").querySelector(".dp-big") as HTMLElement).click());
    await settle(8);
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.getAttribute("aria-label")).toBe("ms-followup");
    const offered = [...d.querySelectorAll<HTMLElement>(".dp-step")].filter((x) => x.querySelector(".dp-step-run"));
    expect(offered.map((x) => x.querySelector(".dp-step-title")?.textContent)).toEqual(["Sorted", "Body part", "Post-contrast"]);
    expect(offered[2].querySelector<HTMLButtonElement>(".dp-step-run button")!.disabled).toBe(true);
    act(() => offered[1].querySelector<HTMLButtonElement>(".dp-step-run button")!.click());
    await settle();
    expect(e.of("POST", door)).toHaveLength(0);
    await press(d, acts(d)[0]);
    expect(e.of("POST", door)).toHaveLength(1);
    expect(d.querySelector(".dp-said")?.textContent).toBe("ms-followup: body part queued on 52 scans.");
  });

  it("shows a cohort's running body part beside its log, with its progress and Stop (record 56)", async () => {
    const e = await page({
      doors: [...DOORS, STEP_RUN_DOORS.datasets, STEP_RUN_DOORS.cohorts],
      route: (c) => {
        if (c.method === "GET" && c.url === "/api/cohorts/ms-followup") {
          const steps = detail.steps!.map((x) => (x.step === "body_part" ? { ...x, state: "running" as const, job: 22, started_at: new Date(Date.now() - 60_000).toISOString(), finished_at: null, progress: { done: 13, total: 52 } } : x));
          return { status: 200, body: { ...detail, steps } };
        }
        if (c.method === "POST" && c.url === "/api/jobs/22/cancel") return { status: 200, body: { job: 22, state: "cancelling" } };
        return undefined;
      },
    });
    act(() => (card("ms-followup").querySelector(".dp-big") as HTMLElement).click());
    await settle(8);
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    // no Run on a step that runs; the sort's Run again before it, post-contrast's still held
    expect([...d.querySelectorAll(".dp-step-run button")].map((b) => b.textContent)).toEqual(["Run again", "Run"]);
    const box = d.querySelector<HTMLElement>(".dp-running")!;
    expect(box.querySelector(".dp-running-head .grow")?.textContent).toBe("Finding the body part");
    expect(box.querySelector(".dp-progress")?.getAttribute("aria-valuenow")).toBe("25");
    expect(box.querySelector(".meta")?.textContent).toMatch(/^13 of 52 scans · /);
    act(() => [...box.querySelectorAll("button")].find((b) => b.textContent === "Stop")!.click());
    await settle();
    expect(e.of("POST", "/api/jobs/22/cancel")).toHaveLength(1);
    expect(d.querySelector(".dp-said")?.textContent).toBe("Finding the body part: stopping.");
  });

  it("reads a cohort whose step runs again a while after each answer, never while a read of it is out, and stops once the run is over (2026-10-17)", async () => {
    ownClock();
    let over = false;
    const running = (x: SummaryStep): SummaryStep => (x.step === "body_part" ? { ...x, state: "running", job: 22, finished_at: null, progress: { done: 13, total: 52 } } : x);
    await page({
      query: { cohort: "ms-followup" },
      doors: [...DOORS, STEP_RUN_DOORS.datasets, STEP_RUN_DOORS.cohorts],
      route: (c) => (c.method === "GET" && c.url === "/api/cohorts/ms-followup" ? { status: 200, body: { ...detail, steps: over ? detail.steps : detail.steps!.map(running) } } : undefined),
    });
    expect(host.querySelector(".dp-detail .dp-running")).not.toBeNull();
    const answered = globalThis.fetch;
    let reads = 0;
    let hold = false;
    let late: ((r: Response) => void) | null = null;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) !== "/api/cohorts/ms-followup") return answered(input, init);
      reads += 1;
      return hold ? new Promise<Response>((answer) => (late = answer)) : answered(input, init);
    });
    await after(5_000);
    expect(reads).toBe(1);
    // the cohort's door takes longer than any tick
    hold = true;
    await after(5_000);
    expect(reads).toBe(2);
    for (let i = 0; i < 3; i++) await after(5_000);
    expect(reads).toBe(2);
    // it answers that the run is over: nothing is read again
    over = true;
    const answer = await answered("/api/cohorts/ms-followup");
    await act(async () => {
      late!(answer);
    });
    await settle(6);
    expect(host.querySelector(".dp-detail .dp-running")).toBeNull();
    for (let i = 0; i < 2; i++) await after(5_000);
    expect(reads).toBe(2);
  }, CLOCKED);

  it("shows a body-part run started from its step in the dataset's log, its progress in scans and Stop (record 56)", async () => {
    const run = {
      id: 21,
      kind: "pipeline",
      name: "bodypart-infer-fusion@1",
      state: "running",
      started_at: new Date(Date.now() - 60_000).toISOString(),
      heartbeat_at: null,
      finished_at: null,
      progress: { run: 3, phase: "run", units: 40, over: 10, running: 30, queued: 0 },
      error: null,
      args: { queued: ["run", "bodypart-infer-fusion@1", "--handle", "7", "--model", "1", "--model", "2"], step: "body_part", for: "dataset:study-big", principal: "astrid" },
      result: null,
    };
    const e = await page({
      doors: [...DOORS, STEP_RUN_DOORS.datasets],
      route: (c) => {
        const url = new URL(c.url, "http://x");
        if (c.method === "GET" && url.pathname === "/api/datasets/study-big/summary") {
          const s = summaryOf(looked);
          s.steps = s.steps.map((x) => (x.step === "body_part" ? { ...x, state: "running", job: 21, run: 3, finished_at: null, started_at: run.started_at, progress: { done: 10, total: 40 }, jobs: [21, 12] } : x));
          return { status: 200, body: s };
        }
        if (c.method === "GET" && url.pathname === "/api/jobs" && url.searchParams.get("dataset") === "study-big") return { status: 200, body: { count: 4, jobs: [run, ...jobsOfBig.slice(1)] } };
        if (c.method === "POST" && c.url === "/api/jobs/21/cancel") return { status: 200, body: { job: 21, state: "cancelling" } };
        return undefined;
      },
    });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    // the step runs: no Run on it, its count on the rail
    const bp = [...d.querySelectorAll<HTMLElement>(".dp-step")].find((x) => x.querySelector(".dp-step-title")?.textContent === "Body part")!;
    expect(bp.className).toContain("running");
    expect(bp.querySelector(".dp-step-what")?.textContent).toBe("10 of 40 · 4 to look at");
    expect(bp.querySelector(".dp-step-run")).toBeNull();
    // its job in the log, by its operation, with its bar and Stop
    const box = d.querySelector<HTMLElement>(".dp-running")!;
    expect(box.querySelector(".dp-running-head .grow")?.textContent).toBe("Finding the body part");
    expect(box.querySelector(".dp-progress")?.getAttribute("aria-valuenow")).toBe("25");
    expect(box.querySelector(".meta")?.textContent).toMatch(/^10 of 40 scans · /);
    act(() => [...box.querySelectorAll("button")].find((b) => b.textContent === "Stop")!.click());
    await settle();
    expect(e.of("POST", "/api/jobs/21/cancel")).toHaveLength(1);
    expect(text()).toContain("Finding the body part: stopping.");
  });

  it("holds a step's button until the engine answers, and while the dataset's chain runs: one press, one job", async () => {
    const unread = ds("ward-r", 8, { digests: { count: 0, first: null, last: null, recent: [] }, totals: { subjects: 0, studies: 0, sessions: 0, stacks: 0, refused_files: 0, to_sort: 0 } });
    let answer: (() => void) | null = null;
    let queued = false;
    const e = await page({
      list: [unread],
      route: (c) => {
        const url = new URL(c.url, "http://x");
        if (c.method === "POST" && url.pathname === "/api/jobs") return { status: 202, body: { job: 70, state: "queued" } };
        if (c.method === "GET" && url.pathname === "/api/datasets/ward-r/summary" && queued) {
          const sum = summaryOf(unread);
          return { status: 200, body: { ...sum, steps: sum.steps.map((x) => (x.step === "read" ? { ...x, state: "queued" } : x)) } };
        }
        return undefined;
      },
    });
    // the engine answers the queueing only when the test says so
    const answered = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
      init?.method === "POST" && String(input) === "/api/jobs" ? new Promise<Response>((done) => (answer = () => done(answered(input, init)))) : answered(input, init),
    );
    const read = () => [...host.querySelectorAll<HTMLButtonElement>(".dp-detail .dp-acts button.button")].find((b) => !b.classList.contains("secondary"))!;
    expect(read().textContent).toBe("Read");
    act(() => read().click());
    await settle();
    expect(read().disabled).toBe(true);
    act(() => read().click());
    queued = true;
    await act(async () => {
      answer!();
    });
    await settle(10);
    expect(e.of("POST", "/api/jobs")).toHaveLength(1);
    // the summary says the read waits in the queue: the button says it runs, and waits for it
    expect(read().textContent).toBe("Running");
    expect(read().disabled).toBe(true);
  });

  it("says a list or a summary it could not read, never drawing it as empty or as still reading", async () => {
    await page({
      route: (c) => {
        const url = new URL(c.url, "http://x");
        if (c.method === "GET" && url.pathname === "/api/cohorts") return { status: 500, body: { error: "the registry is busy" } };
        if (c.method === "GET" && url.pathname === "/api/datasets/study-big/summary") return { status: 500, body: { error: "the registry is busy" } };
        return undefined;
      },
    });
    expect(text()).toContain("The cohorts could not be read");
    expect(text()).not.toContain("No cohort yet.");
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.getAttribute("aria-label")).toBe("study-big");
    expect(d.textContent).not.toContain("Reading where it is.");
    expect(d.querySelector(".warn")?.textContent).toContain("Where it is could not be read");
    expect(d.querySelectorAll(".dp-step").length).toBeGreaterThan(0);
  });

  it("says what a first count counts and how far, on the card and under Where it is, and reads it again until it lands (2026-11-05)", async () => {
    // production, 2026-11-05: "Reading where it is" and nothing else for 25 minutes, a first count looking at 912,000 files on a share
    ownClock();
    let first = true;
    const e = await page({
      route: (c) =>
        first && c.method === "GET" && new URL(c.url, "http://x").pathname === "/api/datasets/study-big/summary"
          ? { status: 200, body: { dataset: "study-big", counted: false, counting: true, count: { what: "files", place: "results", done: 412000, since: AT } } }
          : undefined,
    });
    // asked at once, never waiting for the count
    expect(e.of("GET", "/api/datasets/study-big/summary?at_once=1").length).toBe(1);
    const d = () => host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d().querySelector(".dp-first")?.textContent).toBe("Counting files in results: 412,000 so far.");
    expect(d().textContent).not.toContain("Reading where it is.");
    expect(card("study-big")?.querySelector(".dp-first")?.textContent).toBe("Counting files in results: 412,000 so far");
    // read again a while after, and the counts land: the rail, and the card's own line
    first = false;
    await after(5_000);
    expect(e.of("GET", "/api/datasets/study-big/summary?at_once=1").length).toBe(2);
    expect(d().querySelector(".dp-first")).toBeNull();
    expect(d().querySelectorAll(".dp-step-title").length).toBe(8);
    expect(card("study-big")?.querySelector(".dp-first")).toBeNull();
  }, CLOCKED);

  it("says a cohort whose own door could not be read, never leaving it as reading", async () => {
    await page({ query: { cohort: "ms-followup" }, route: (c) => (c.method === "GET" && c.url === "/api/cohorts/ms-followup" ? { status: 500, body: { error: "the registry is busy" } } : undefined) });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.textContent).not.toContain("Reading how it grew.");
    expect(d.textContent).toContain("How it grew could not be read");
  });

  it("stops following a dataset that left the list while one of its steps ran", async () => {
    ownClock();
    let gone = false;
    const e = await page({
      running: true,
      route: (c) => {
        const url = new URL(c.url, "http://x");
        if (gone && c.method === "GET" && url.pathname === "/api/sources") return { status: 200, body: { count: 2, window_days: 30, sources: [done, loose], rates: null } };
        if (gone && c.method === "GET" && url.pathname === "/api/datasets/study-big/summary") return { status: 404, body: { error: "no dataset study-big" } };
        return undefined;
      },
    });
    const reads = () => e.of("GET", "/api/datasets/study-big/summary?at_once=1").length;
    gone = true;
    // the next round reads the list without it
    await after(5_000);
    expect(card("study-big")).toBeUndefined();
    const was = reads();
    // and no round reads its summary again
    for (let i = 0; i < 3; i++) await after(5_000);
    expect(reads()).toBe(was);
  }, CLOCKED);

  it("asks a summary that has not answered once, never again on each 5 s tick or when a job ends, and the list likewise (2026-10-17)", async () => {
    // production, 2026-10-17: a summary took 30 to 40 s and was asked again every 5 s, about ten of them out at once
    ownClock();
    let ended = false;
    const e = await page({
      running: true,
      route: (c) => (ended && c.method === "GET" && c.url.startsWith("/api/jobs?") && !c.url.includes("dataset=") ? { status: 200, body: { count: 0, jobs: [] } } : undefined),
    });
    // from now on the engine answers neither the running dataset's summary nor the list: each takes longer than any tick
    const answered = globalThis.fetch;
    const out: string[] = [];
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://x").pathname;
      if ((init?.method ?? "GET") === "GET" && (url === "/api/datasets/study-big/summary" || url === "/api/sources")) {
        out.push(url);
        return new Promise<Response>(() => undefined);
      }
      return answered(input, init);
    });
    const asked = (url: string) => out.filter((u) => u === url).length;
    await after(5_000);
    // each was read again 5 s after its last answer, once
    expect(asked("/api/datasets/study-big/summary")).toBe(1);
    expect(asked("/api/sources")).toBe(1);
    for (let i = 0; i < 3; i++) await after(5_000);
    // the job ends while both are out: what answers is read again at once, the two that are out only once they answer
    const others = () => e.of("GET", "/api/datasets/ward-f/summary?at_once=1").length;
    const before = others();
    ended = true;
    for (let i = 0; i < 2; i++) await after(5_000);
    expect(others()).toBe(before + 1);
    expect(asked("/api/datasets/study-big/summary")).toBe(1);
    expect(asked("/api/sources")).toBe(1);
  }, CLOCKED);

  it("says counts the engine reads again with their age, counting again, and reads the summary again a while after each answer until the fresh ones land (2026-10-31)", async () => {
    // production, 2026-10-31: the kept counts answer at once while a reading of 20 s runs in the engine
    ownClock();
    let counting = true;
    const e = await page({
      route: (c) => (c.method === "GET" && new URL(c.url, "http://x").pathname === "/api/datasets/study-big/summary" ? { status: 200, body: { ...summaryOf(looked), counts_as_of: AT, counting } } : undefined),
    });
    const d = () => host.querySelector<HTMLElement>(".dp-detail")!;
    // where it is and what it holds are drawn from the first answer, with the line under the counts
    expect(d().querySelectorAll(".dp-step-title").length).toBe(8);
    expect(d().querySelector(".dp-funnel")?.textContent).toContain("40 scans");
    // 2026-11-05: with their age, older than a day here, so by the day
    expect(d().querySelector(".dp-counting")?.textContent).toBe(`counted ${clock(AT)} · counting again`);
    const reads = () => e.of("GET", "/api/datasets/study-big/summary?at_once=1").length;
    const before = reads();
    // read again a while after each answer, as a dataset whose step runs is, while nothing runs
    await after(5_000);
    expect(reads()).toBe(before + 1);
    expect(e.of("GET", "/api/datasets/ward-f/summary?at_once=1").length).toBe(1);
    // the fresh counts land: the line goes, and nothing is read again
    counting = false;
    await after(5_000);
    expect(reads()).toBe(before + 2);
    expect(d().querySelector(".dp-counting")).toBeNull();
    for (let i = 0; i < 2; i++) await after(5_000);
    expect(reads()).toBe(before + 2);
  }, CLOCKED);

  it("never lets an answer that comes late land over a newer one (2026-10-17)", async () => {
    ownClock();
    // ward-f runs too, so the list is read again while study-big is away; study-big's summary runs, then, read again, is done
    let gone = false;
    let late: ((r: Response) => void) | null = null;
    let phase: "running" | "held" | "done" = "running";
    await page({
      running: true,
      route: (c) => {
        const url = new URL(c.url, "http://x");
        if (c.method !== "GET") return undefined;
        if (url.pathname === "/api/sources" && gone) return { status: 200, body: { count: 2, window_days: 30, sources: [done, loose], rates: null } };
        if (url.pathname === "/api/datasets/ward-f/summary") return { status: 200, body: summaryOf(done, true) };
        if (url.pathname === "/api/datasets/study-big/summary" && phase === "done") return { status: 200, body: summaryOf(looked, false) };
        return undefined;
      },
    });
    const views = () => [...card("study-big").querySelectorAll(".dp-rail > span")].map((s) => s.className)[5];
    expect(views()).toBe("run");
    // study-big's next read is held by the engine: it answers, late, that the views still run
    const answered = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
      phase === "held" && String(input) === "/api/datasets/study-big/summary?at_once=1" ? new Promise<Response>((answer) => (late = answer)) : answered(input, init),
    );
    phase = "held";
    await after(5_000);
    expect(late).not.toBeNull();
    // it leaves the list while that read is out, and comes back: its summary is read again and says the views are made
    gone = true;
    await after(5_000);
    expect(card("study-big")).toBeUndefined();
    gone = false;
    phase = "done";
    await after(5_000);
    expect(views()).toBe("done");
    // the read that was out answers now, older than what the page shows: it is let go
    await act(async () => {
      late!(new Response(JSON.stringify(summaryOf(looked, true)), { status: 200 }));
    });
    await settle(6);
    expect(views()).toBe("done");
  }, CLOCKED);

  it("shows the running job of a dataset with its progress and Stop, which asks the engine to stop it", async () => {
    const e = await page({ running: true, route: (c) => (c.method === "POST" && c.url === "/api/jobs/9/cancel" ? { status: 200, body: { job: 9, state: "cancelling" } } : undefined) });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    const box = d.querySelector<HTMLElement>(".dp-running")!;
    expect(box.querySelector(".dp-running-head .grow")?.textContent).toBe("Preparing 3D views");
    expect(box.querySelector(".dp-progress")?.getAttribute("aria-valuenow")).toBe("30");
    expect(box.querySelector(".meta")?.textContent).toMatch(/^12 of 40 scans · .*in the background$/);
    // the step runs: its segment on the card and its node on the rail
    expect([...card("study-big").querySelectorAll(".dp-rail > span")].map((s) => s.className)[5]).toBe("run");
    expect(d.querySelector(".dp-step.running .dp-step-title")?.textContent).toBe("3D views");
    expect(d.querySelector(".dp-step.running .dp-step-when")?.className).toContain("now");
    act(() => [...box.querySelectorAll("button")].find((b) => b.textContent === "Stop")!.click());
    await settle();
    expect(e.of("POST", "/api/jobs/9/cancel")).toHaveLength(1);
    expect(text()).toContain("Preparing 3D views: stopping.");
  });

  it("chooses a cohort: the datasets that feed it light up and the rest dim, and its detail says how it grew and what its subjects have", async () => {
    await page();
    act(() => (card("ms-followup").querySelector(".dp-big") as HTMLElement).click());
    await settle(8);
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.getAttribute("aria-label")).toBe("ms-followup");
    expect(card("study-big").className).toContain("rel");
    expect(card("study-big").querySelector(".dp-rel")?.textContent).toBe("feeds it · 12 of its subjects");
    expect(card("ward-f").querySelector(".dp-rel")?.textContent).toBe("holds 4 of its subjects");
    expect(card("ward-c").className).toContain("dim");
    expect(card("ward-c").querySelector(".dp-rel")?.textContent).toBe("holds none of its subjects");
    // the rail gives way to how it relates on a dataset's card
    expect(card("study-big").querySelector(".dp-rail")).toBeNull();
    // its actions, Review the primary one
    expect([...d.querySelectorAll(".dp-acts .button.secondary")].map((b) => b.textContent)).toEqual(["Add subjects from a query", "Release", "View"]);
    const primary = d.querySelector<HTMLAnchorElement>(".dp-acts a.button:not(.secondary)")!;
    expect(primary.textContent).toBe("Review 3");
    expect(primary.getAttribute("href")).toBe("#review/questions?cohort=ms-followup");
    expect(d.querySelector(".dp-detail-head .tag")?.textContent).toBe("fed by study-big");
    // how it grew: the read that fed it, its release, the hand that added more
    expect([...d.querySelectorAll(".dp-ev .title")].map((t) => t.textContent)).toEqual(["12 joined", "Release 1", "4 joined"]);
    expect([...d.querySelectorAll(".dp-ev .what")].map((t) => t.textContent)).toEqual(["from study-big", "BIDS · 12 subjects", "by hand"]);
    expect(d.querySelector(".dp-ev.release")).not.toBeNull();
    // where its subjects come from: the dataset that feeds it, and the one that only holds some
    expect([...d.querySelectorAll(".dp-src-line")].map((l) => l.textContent)).toEqual(["study-bigfeeds it12 subjects", "ward-fholds some4 subjects"]);
    // where it is: its members' scans sorted, body part and post-contrast, their main scans
    expect([...d.querySelectorAll(".dp-step-title")].map((s) => s.textContent)).toEqual(["Sorted", "Body part", "Post-contrast", "Main scans"]);
    expect([...d.querySelectorAll(".dp-step-what")].map((s) => s.textContent)).toEqual(["52 scans · 3 to look at", "40 of 52 answered · 2 to look at", "not available", "23 picked"]);
    // what its subjects have
    expect([...d.querySelectorAll(".dp-kind")].map((k) => k.textContent)).toEqual(["T1w11 of 16", "FLAIR9 of 16"]);
    expect([...d.querySelectorAll("a")].find((a) => a.textContent === "Main scans and rules")?.getAttribute("href")).toBe("#review/picks?cohort=ms-followup");
    expect(text()).toContain("Clinical: EDSS for 10 of 16, Relapse for 3 of 16");
    expect(text()).toContain("3 wait on Review");
    // its log and its releases
    expect([...d.querySelectorAll(".dp-log-row .what")].map((w) => w.textContent)).toEqual(["4 joined", "Released", "12 joined", "Made"]);
    expect(d.querySelector(".dp-release")?.textContent).toContain("ms-followup-r1");
  });

  it("lets go of the chosen card when it is chosen again, and the address keeps the choice", async () => {
    const replace = vi.spyOn(history, "replaceState");
    await page();
    act(() => (card("qc-sample").querySelector(".dp-pick") as HTMLButtonElement).click());
    await settle();
    expect(replace).toHaveBeenLastCalledWith(null, "", "#data/datasets?cohort=qc-sample");
    expect(host.querySelector(".dp-detail")?.getAttribute("aria-label")).toBe("qc-sample");
    act(() => (card("qc-sample").querySelector(".dp-pick") as HTMLButtonElement).click());
    await settle();
    expect(replace).toHaveBeenLastCalledWith(null, "", "#data/datasets");
    expect(host.querySelector(".dp-detail")).toBeNull();
    expect(host.querySelectorAll(".dp-card.dim, .dp-card.rel, .dp-card.on")).toHaveLength(0);
  });

  it("chooses what the address names", async () => {
    await page({ query: { dataset: "ward-c" } });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.getAttribute("aria-label")).toBe("ward-c");
    expect(d.querySelector(".dp-acts .button:not(.secondary)")?.textContent).toBe("Sort the files");
    expect(d.querySelector(".dp-funnel")).toBeNull();
    expect(d.textContent).toContain("Nothing read yet.");
    expect(chosenOf(null, { cohort: "qc" })).toEqual({ kind: "cohort", name: "qc" });
    expect(chosenOf("study-big", undefined)).toEqual({ kind: "dataset", name: "study-big" });
    expect(chosenOf(null, undefined)).toBeNull();
  });

  it("offers a person who may only look no act but View and Review", async () => {
    await page({ grants: ["data:see", "review:see"] });
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect([...d.querySelectorAll(".dp-acts > .button")].map((b) => b.textContent)).toEqual(["View", "Review 8"]);
    // the menu reads, and changes nothing: the files a read refused
    expect([...d.querySelectorAll(".more-list > *")].map((b) => b.textContent)).toEqual(["Refused files"]);
    expect(host.querySelector(".data-head .button")).toBeNull();
    // the log is the steps' own, for a person who does not read the jobs
    expect([...d.querySelectorAll(".dp-log-row .what")].map((w) => w.textContent)).toContain("Read");
  });

  it("says subjects, never people, and no engine word", async () => {
    await page();
    act(() => (card("ms-followup").querySelector(".dp-big") as HTMLElement).click());
    await settle(8);
    const words = text();
    expect(words).not.toMatch(/\bpeople\b|\bperson\b/i);
    expect(words).not.toMatch(/digest|\bbatch|\bstacks?\b|\bplace\b|arriv|dcm-anon|pyramid|classif/i);
  });
});

describe("what the page read last, kept between visits (2026-11-12)", () => {
  /** An engine that answers nothing until it is let: every read out, and the answers given when the test says. */
  function slow(list: Dataset[], cohortList: Cohort[] = cohorts) {
    const out: { path: string; answer: () => void }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (input: RequestInfo | URL) =>
          new Promise<Response>((done) => {
            const url = new URL(String(input), "http://x");
            const sum = /^\/api\/datasets\/([^/]+)\/summary$/.exec(url.pathname);
            const d = sum ? list.find((x) => x.name === decodeURIComponent(sum[1])) : undefined;
            const body = url.pathname === "/api/sources" ? { count: list.length, window_days: 30, sources: list, rates: null } : url.pathname === "/api/cohorts" ? cohortList : d ? summaryOf(d) : url.pathname === "/api/jobs" ? { count: 0, jobs: [] } : null;
            out.push({ path: url.pathname, answer: () => done(new Response(JSON.stringify(body ?? { error: "no door" }), { status: body ? 200 : 404 })) });
          }),
      ),
    );
    return {
      out,
      asked: (path: string) => out.filter((o) => o.path === path).length,
      /** The reads out of this door answered, or of every door. */
      answer: async (path?: string) => {
        const all = out.splice(0);
        out.push(...all.filter((o) => path !== undefined && o.path !== path));
        for (const o of all) if (path === undefined || o.path === path) o.answer();
        await settle(10);
      },
    };
  }
  const draw = (caps: Capabilities = caps7a(DOORS, GRANTS)) => act(() => root.render(<DataPage caps={caps} install={null} onChanged={() => undefined} />));
  const leave = () => {
    act(() => root.unmount());
    root = createRoot(host);
  };
  const names = (grid: string) => [...host.querySelectorAll(`.dp-grid.${grid} .dp-pick`)].map((b) => b.textContent);
  const more = ds("ward-n", 11);

  it("draws both lists, every summary and the chosen card at once on a second visit, nothing answered yet, then takes the fresh answers in place", async () => {
    await page();
    /** Both bands as drawn, card by card, and which dataset's detail stands under them. */
    const drawn = () => [host.querySelector(".dp-grid.datasets")!.outerHTML, host.querySelector(".dp-grid.cohorts")!.outerHTML, host.querySelector(".dp-detail-name")?.textContent ?? null];
    const first = drawn();
    expect(text()).not.toContain("Reading where it is");
    expect(host.querySelector(".dp-detail")).not.toBeNull();
    leave();
    // the second visit: the engine answers nothing yet, and says something else once it does
    const renamed: Cohort[] = [...cohorts, { ...cohorts[0], name: "another-cohort" }];
    const e = slow([done, looked, loose, more], renamed);
    draw();
    expect(host.querySelector(".wait-panel")).toBeNull();
    expect(drawn()).toEqual(first);
    expect(host.querySelector(".dp-detail")).not.toBeNull();
    // the summaries with them: no card and no detail says it is still reading where the dataset is
    expect(text()).not.toContain("Reading where it is");
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-c"]);
    // all three are read again behind what is drawn
    await settle();
    expect([e.asked("/api/sources"), e.asked("/api/cohorts"), e.out.filter((o) => o.path.endsWith("/summary") && o.path.startsWith("/api/datasets/")).length]).toEqual([1, 1, 3]);
    expect(host.querySelector(".wait-panel")).toBeNull();
    // what is open and chosen stays as the answers land, on the cards that were drawn
    const was = card("ward-f");
    const picked = ["ward-f", "study-big"].find((name) => !card(name).classList.contains("on"))!;
    act(() => (card(picked).querySelector(".dp-pick") as HTMLButtonElement).click());
    expect(card(picked).classList.contains("on")).toBe(true);
    const chosen = host.querySelector(".dp-detail")!;
    await e.answer();
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-c", "ward-n"]);
    expect(names("cohorts")).toContain("another-cohort");
    expect(card("ward-f")).toBe(was);
    expect(host.querySelector(".dp-detail")).toBe(chosen);
    expect(card(picked).classList.contains("on")).toBe(true);
    expect(host.querySelector(".wait-panel")).toBeNull();
    // and the dataset new to the list has its summary read
    expect(e.asked("/api/datasets/ward-n/summary")).toBe(1);
  });

  it("waits on a first visit only, and keeps an answer that comes after the page went", async () => {
    const e = slow([done, looked]);
    draw();
    await settle();
    expect(host.querySelector(".wait-panel")?.textContent).toContain("reading the datasets");
    // the person goes before anything answered
    leave();
    await e.answer();
    slow([done, looked]);
    draw();
    expect(host.querySelector(".wait-panel")).toBeNull();
    expect(names("datasets")).toEqual(["ward-f", "study-big"]);
    expect(names("cohorts").length).toBe(cohorts.length);
  });

  it("never lands a slow older answer over a newer one", async () => {
    // the first visit's reads stay out
    const old = slow([done]);
    draw();
    await settle();
    leave();
    // the second visit's are answered first
    const now = slow([done, looked, more]);
    draw();
    await settle();
    await now.answer();
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-n"]);
    // then the first visit's answers come, older than what is kept
    await old.answer();
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-n"]);
    expect(sourcesKept.get(whoOf(caps7a(DOORS, GRANTS)))[LIST].map((d) => d.name)).toEqual(["ward-f", "study-big", "ward-n"]);
    leave();
    slow([]);
    draw();
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-n"]);
  });

  it("keeps what the page reads again after it did something", async () => {
    let listed = [done, looked];
    let made: Cohort[] = cohorts;
    await page({
      route: (c) => {
        const path = new URL(c.url, "http://x").pathname;
        if (c.method === "POST" && path === "/api/cohorts") return { status: 201, body: { name: "fresh" } };
        if (c.method === "GET" && path === "/api/sources") return { status: 200, body: { count: listed.length, window_days: 30, sources: listed, rates: null } };
        if (c.method === "GET" && path === "/api/cohorts") return { status: 200, body: made };
        return undefined;
      },
    });
    expect(names("datasets")).toEqual(["ward-f", "study-big"]);
    // a cohort made from the page's head: the page reads everything again, as after anything it did
    listed = [done, looked, more];
    made = [...cohorts, { ...cohorts[0], name: "fresh" }];
    act(() => (host.querySelector(".data-head .button.secondary") as HTMLButtonElement).click());
    const input = document.querySelector<HTMLInputElement>('dialog input[placeholder="ms-followup"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "fresh");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => [...document.querySelectorAll<HTMLButtonElement>("dialog button")].find((b) => b.textContent === "Make the cohort")!.click());
    await settle(10);
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-n"]);
    expect(names("cohorts")).toContain("fresh");
    // and the next visit draws what those reads brought
    leave();
    slow([]);
    draw();
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-n"]);
    expect(names("cohorts")).toContain("fresh");
  });

  it("shows another account nothing of what the first one's page kept, nor a person signed out, nor one whose grants changed", async () => {
    await page();
    expect(names("datasets")).toEqual(["ward-f", "study-big", "ward-c"]);
    const others: ((c: Capabilities) => void)[] = [
      (c) => {
        c.person.subject = "birgit";
        c.engine!.principal = "birgit";
      },
      (c) => void (c.desk.signed_in = false),
      (c) => void (c.person.grants = c.person.grants.filter((g) => g !== "data:work")),
    ];
    for (const change of others) {
      leave();
      forgetData();
      await page();
      leave();
      const other = caps7a(DOORS, GRANTS);
      change(other);
      const e = slow([more]);
      draw(other);
      expect(host.querySelector(".wait-panel")?.textContent).toContain("reading the datasets");
      expect(text()).not.toMatch(/ward-f|study-big|ward-c|ms-followup/);
      // and what the other one reads is theirs: the first, back, is shown none of it
      await settle();
      await e.answer();
      expect(names("datasets")).toEqual(["ward-n"]);
      leave();
      slow([]);
      draw();
      expect(host.querySelector(".wait-panel")).not.toBeNull();
      expect(text()).not.toContain("ward-n");
    }
  });

  it("sends no second read for an epoch that moves while the arrival's reads are out", async () => {
    const e = slow([done]);
    draw();
    await settle();
    expect([e.asked("/api/sources"), e.asked("/api/cohorts")]).toEqual([1, 1]);
    const moved = caps7a(DOORS, GRANTS);
    draw({ ...moved, engine: { ...moved.engine!, registry: { ...moved.engine!.registry, epoch: 2 } } });
    await settle();
    // the reads that are out answer for the move
    expect([e.asked("/api/sources"), e.asked("/api/cohorts")]).toEqual([1, 1]);
    await e.answer();
    expect(names("datasets")).toEqual(["ward-f"]);
  });

  it("takes up the other account in a page that stays open, and reads for it", async () => {
    await page();
    const other = caps7a(DOORS, GRANTS);
    other.person.subject = "birgit";
    const e = slow([more]);
    draw(other);
    expect(text()).not.toMatch(/ward-f|study-big|ward-c/);
    expect(host.querySelector(".wait-panel")).not.toBeNull();
    await settle();
    await e.answer();
    await e.answer();
    expect(names("datasets")).toEqual(["ward-n"]);
    expect(text()).not.toContain("Reading where it is");
  });
});

describe("the shell's reads of the capabilities (2026-11-12)", () => {
  const lists = (e: { calls: Call[] }) => e.calls.map((c) => new URL(c.url, "http://x").pathname).filter((p) => p === "/api/sources" || p === "/api/cohorts");
  const again = (caps: Capabilities) => {
    act(() => root.render(<DataPage caps={caps} install={null} onChanged={() => undefined} />));
    return settle(10);
  };

  it("reads neither list again when the capabilities are read again and say the same", async () => {
    const e = await page();
    expect(lists(e).sort()).toEqual(["/api/cohorts", "/api/sources"]);
    const asked = e.calls.length;
    // the shell's next reads: a new object each time that says the same, and one whose engine counted its uptime on
    await again(caps7a(DOORS, GRANTS));
    const counted = caps7a(DOORS, GRANTS);
    await again({ ...counted, engine: { ...counted.engine!, uptime_seconds: 4_000 } });
    expect(lists(e)).toHaveLength(2);
    // nor anything else: no summary, no job, no pick
    expect(e.calls.slice(asked).map((c) => c.url)).toEqual([]);
  });

  it("reads both lists and each dataset's summary once when the registry's epoch moves, and nothing while it stands", async () => {
    const e = await page();
    const sums = () => e.calls.filter((c) => /^\/api\/datasets\/[^/]+\/summary$/.test(new URL(c.url, "http://x").pathname)).length;
    // the arrival: each list and each summary once, the epoch it arrived with no second reason
    expect([lists(e).sort(), sums()]).toEqual([["/api/cohorts", "/api/sources"], 3]);
    const at = (epoch: number, uptime: number): Capabilities => {
      const c = caps7a(DOORS, GRANTS);
      return { ...c, engine: { ...c.engine!, uptime_seconds: uptime, registry: { ...c.engine!.registry, epoch } } };
    };
    // somebody else, or a command line, wrote the registry
    await again(at(2, 15));
    expect([lists(e).sort(), sums()]).toEqual([["/api/cohorts", "/api/cohorts", "/api/sources", "/api/sources"], 6]);
    // the shell's next reads say the same epoch: nothing at all is read
    const asked = e.calls.length;
    await again(at(2, 30));
    await again(at(2, 45));
    expect(e.calls.slice(asked).map((c) => c.url)).toEqual([]);
    // and the next move reads once more
    await again(at(3, 60));
    expect([lists(e).length, sums()]).toEqual([6, 9]);
  });

  it("hands the page one object across the shell's reads that say the same", async () => {
    const first = next({ kind: "loading" }, { caps: caps7a(DOORS, GRANTS) }, 0);
    const second = next(first, { caps: caps7a(DOORS, GRANTS) }, 15_000);
    expect(first.kind === "ready" && second.kind === "ready" && first.caps === second.caps).toBe(true);
  });

  it("reads them again when what the person may read changed", async () => {
    const e = await page({ doors: DOORS.filter((d) => d !== "GET /api/cohorts") });
    expect(lists(e)).toEqual(["/api/sources"]);
    // the engine now serves the cohorts
    await again(caps7a(DOORS, GRANTS));
    expect(lists(e).sort()).toEqual(["/api/cohorts", "/api/sources", "/api/sources"]);
    expect(host.querySelector(".dp-grid.cohorts")).not.toBeNull();
  });
});

describe("lists the engine keeps and counts again apart (2026-11-12)", () => {
  const reads = (e: { calls: Call[] }, path: string) => e.calls.filter((c) => c.method === "GET" && new URL(c.url, "http://x").pathname === path).length;
  const isList = (c: Call, path: string) => c.method === "GET" && new URL(c.url, "http://x").pathname === path;
  /** The three numbers of a dataset's card: files, subjects, scans. */
  const nums = (name: string) => [...card(name).querySelectorAll(".dp-nums b")].map((b) => b.textContent);
  /** A dataset asked at once before its first count: its place and dataset fields, and none of its counts. */
  const uncounted = (name: string, id: number): Dataset => {
    const d = { ...ds(name, id), counted: false, counting: true, counts_as_of: null, trees: { originals: null, anon: { path: `/srv/in/${name}/derivatives/dcm-anon`, files: null, last_written: null } } } as Dataset;
    delete d.held;
    delete d.digests;
    delete d.totals;
    return d;
  };
  const sourcesOf = (list: Dataset[], counting?: boolean) => ({ status: 200, body: { count: list.length, window_days: 30, sources: list, rates: null, ...(counting === undefined ? {} : { counting, counts_as_of: AT }) } });

  it("asks the datasets at once, and follows neither list of an engine that says nothing of counting", async () => {
    ownClock();
    const e = await page();
    expect(e.of("GET", "/api/sources?recent=12&at_once=1")).toHaveLength(1);
    // its answer has none of the new words, and is drawn as before
    expect(nums("study-big")).toEqual(["120", "12", "40"]);
    expect(card("study-big").querySelector(".dp-line")?.textContent).toBe("32 sure · 8 need a look");
    await after(60_000);
    expect([reads(e, "/api/sources"), reads(e, "/api/cohorts")]).toEqual([1, 1]);
  }, CLOCKED);

  it("reads the datasets again a while after each answer that says counting, until one says so no more", async () => {
    ownClock();
    const kept = { ...looked, counted: true, counting: true, counts_as_of: AT };
    const fresh = { ...looked, totals: { ...looked.totals!, stacks: 44 }, counted: true, counting: false, counts_as_of: "2026-11-12T08:00:00Z" };
    let asked = 0;
    const e = await page({
      list: [done, looked],
      route: (c) => {
        if (!isList(c, "/api/sources")) return undefined;
        asked += 1;
        return asked < 3 ? sourcesOf([done, kept], true) : sourcesOf([done, fresh], false);
      },
    });
    // the kept counts at once
    expect([reads(e, "/api/sources"), nums("study-big")[2]]).toEqual([1, "40"]);
    await after(5_000);
    expect([reads(e, "/api/sources"), nums("study-big")[2]]).toEqual([2, "40"]);
    // the fresh ones land, and the list is followed no more
    await after(5_000);
    expect([reads(e, "/api/sources"), nums("study-big")[2]]).toEqual([3, "44"]);
    await after(60_000);
    expect([reads(e, "/api/sources"), reads(e, "/api/cohorts")]).toEqual([3, 1]);
  }, CLOCKED);

  it("reads the cohorts again while one of them says counting, until none does", async () => {
    ownClock();
    let asked = 0;
    const e = await page({
      route: (c) => {
        if (!isList(c, "/api/cohorts")) return undefined;
        asked += 1;
        return { status: 200, body: asked < 2 ? [{ ...cohorts[0], counting: true, counts_as_of: AT }, { ...cohorts[1], counting: false, counts_as_of: AT }] : [{ ...cohorts[0], subjects: 18, counting: false, counts_as_of: "2026-11-12T08:00:00Z" }, cohorts[1]] };
      },
    });
    const big = () => host.querySelector(".dp-grid.cohorts .dp-card .dp-big b")?.textContent;
    expect([reads(e, "/api/cohorts"), big()]).toEqual([1, "16"]);
    await after(5_000);
    expect([reads(e, "/api/cohorts"), big()]).toEqual([2, "18"]);
    await after(60_000);
    expect([reads(e, "/api/cohorts"), reads(e, "/api/sources")]).toEqual([2, 1]);
  }, CLOCKED);

  it("follows a list no more once the page has gone", async () => {
    ownClock();
    const e = await page({
      list: [done, looked],
      route: (c) => (isList(c, "/api/sources") ? sourcesOf([done, { ...looked, counted: true, counting: true, counts_as_of: AT }], true) : isList(c, "/api/cohorts") ? { status: 200, body: [{ ...cohorts[0], counting: true, counts_as_of: AT }] } : undefined),
    });
    await after(5_000);
    expect([reads(e, "/api/sources"), reads(e, "/api/cohorts")]).toEqual([2, 2]);
    act(() => root.unmount());
    root = createRoot(host);
    await after(60_000);
    expect([reads(e, "/api/sources"), reads(e, "/api/cohorts")]).toEqual([2, 2]);
  }, CLOCKED);

  it("draws a dataset that came without its counts as being counted, never a zero, and takes its counts when they land", async () => {
    ownClock();
    let counted = false;
    const e = await page({
      list: [done, ds("ward-u", 12)],
      query: { dataset: "ward-u" },
      route: (c) => {
        if (counted) return undefined;
        if (isList(c, "/api/sources")) return sourcesOf([done, uncounted("ward-u", 12)], true);
        if (isList(c, "/api/datasets/ward-u/summary")) return { status: 200, body: { dataset: "ward-u", counted: false, counting: true, count: { what: "files", place: "ward-u", done: 1200, since: AT } } };
        return undefined;
      },
    });
    const c = () => card("ward-u");
    const d = () => host.querySelector<HTMLElement>(".dp-detail")!;
    // its card stands with its name and what its structure says, and says the count
    expect(c().querySelector(".dp-pick")?.textContent).toBe("ward-u");
    expect(c().querySelector(".dp-card-head .tag")?.textContent).toBe("Ready");
    expect(nums("ward-u")).toEqual(["?", "?", "?"]);
    expect(c().querySelector(".dp-first")?.textContent).toBe("Counting files in ward-u: 1,200 so far");
    expect([...c().querySelectorAll(".dp-rail span")].map((x) => x.className)).toEqual(Array(6).fill("unknown"));
    // nothing to view is known of: View stands and opens nothing
    expect(c().querySelector("a.dp-view")).toBeNull();
    // its detail the same: no step offered on a guess, no count of nothing
    expect(d().querySelector(".dp-detail-name")?.textContent).toBe("ward-u");
    const primary = () => [...d().querySelectorAll<HTMLButtonElement>(".dp-acts button.button")].filter((b) => !b.classList.contains("secondary"));
    expect(primary().map((b) => [b.textContent, b.disabled])).toEqual([["Counting", true]]);
    expect(d().querySelector(".dp-first")?.textContent).toBe("Counting files in ward-u: 1,200 so far.");
    expect(d().textContent).toContain("Not counted yet.");
    const said = `${c().textContent} ${d().textContent}`;
    for (const words of ["Not read yet", "Nothing read yet", "No scans found"]) expect(said).not.toContain(words);
    expect(said).not.toMatch(/(^|\D)0 ?(files|subjects|visits|scans)/);
    // the other dataset is drawn with its counts beside it
    expect(nums("ward-f")).toEqual(["120", "12", "30"]);
    // the list is read again a while after, and the counts land
    counted = true;
    await after(5_000);
    expect(reads(e, "/api/sources")).toBe(2);
    expect(nums("ward-u")).toEqual(["120", "12", "30"]);
    expect(c().querySelector(".dp-first")).toBeNull();
    expect(d().textContent).not.toContain("Not counted yet.");
    expect(primary().map((b) => b.textContent)).not.toContain("Counting");
    await after(60_000);
    expect(reads(e, "/api/sources")).toBe(2);
  }, CLOCKED);

  it("says the count in the list's own words where no summary of the dataset is read", async () => {
    await page({ doors: DOORS.filter((x) => x !== "GET /api/datasets/{name}/summary"), list: [uncounted("ward-u", 12)], query: { dataset: "ward-u" } });
    expect(nums("ward-u")).toEqual(["?", "?", "?"]);
    expect(card("ward-u").querySelector(".dp-line")?.textContent).toBe("Counting scans and files");
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.querySelector(".dp-first")?.textContent).toBe("Counting scans and files.");
    expect(d.querySelectorAll(".dp-step")).toHaveLength(0);
    expect(d.textContent).toContain("Not counted yet.");
    for (const words of ["Not read yet", "Nothing read yet", "No scans found"]) expect(host.textContent).not.toContain(words);
  });

  it("says of a dataset without its counts only what its structure says", () => {
    const u = uncounted("ward-u", 12);
    expect([isCounted(u), isCounted(done)]).toEqual([false, true]);
    expect(nextStep(u, null)).toEqual({ word: "Ready", step: "counting", label: "Counting", busy: true });
    expect(railOf(u, null)).toEqual(Array(6).fill("unknown"));
    expect(cardLine(u, nextStep(u, null), null)).toBe("Counting scans and files");
    expect(certainty(u)).toBeNull();
    expect(stepsOfSources(u)).toEqual([]);
    // loose files are sorted into their folder first, counted or not
    expect(nextStep({ ...u, arrives: "undeclared" }, null).step).toBe("sort-files");
    // one being counted asks nobody anything: the first card chosen is one that does
    expect(firstChoice([u, looked], () => null, [])).toEqual({ kind: "dataset", name: "study-big" });
    expect(firstChoice([u], () => null, [])).toEqual({ kind: "dataset", name: "ward-u" });
  });
});

describe("a dataset whose newest read stopped part way (2026-10-17)", () => {
  // read once, cancelled part way, as an update cancels it: its stacks are not all there to sort, and nothing was sorted yet
  const cut = { id: 91, name: "ward-s-2026-10-16", state: "cancelled", started_at: AT, finished_at: AT, job_id: 72, files: { seen: 100250, new: 100250, changed: 0, unchanged: 0, refused: 0 }, subjects_added: 12, stacks_added: 30, classified: 0, to_sort: 0 };
  const stopped = ds("ward-s", 9, { digests: { count: 1, first: null, last: null, recent: [cut] }, totals: { subjects: 12, studies: 20, sessions: 20, stacks: 30, refused_files: 0, to_sort: 0, sure: 0, unsorted: 30 } });

  it("offers Read again as its one primary button, which queues the read and the sort after it, never the sort alone", async () => {
    const e = await page({ list: [stopped], route: (c) => (c.method === "POST" && c.url === "/api/jobs" ? { status: 202, body: { job: 73, state: "queued" } } : undefined) });
    const c = card("ward-s");
    expect(c.querySelector(".dp-card-head .tag")?.textContent).toBe("Ready");
    expect(c.querySelector(".dp-line")?.textContent).toBe("The last read stopped part way");
    expect(c.querySelectorAll(".dp-rail span")[1].className).toBe("wait");
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    const primary = [...d.querySelectorAll<HTMLButtonElement>(".dp-acts button.button")].filter((b) => !b.classList.contains("secondary"));
    expect(primary.map((b) => b.textContent)).toEqual(["Read again"]);
    // one way to read again: no Read new files beside it, no Read again in the menu
    expect([...d.querySelectorAll(".dp-acts .button.secondary")].map((b) => b.textContent)).not.toContain("Read new files");
    expect([...d.querySelectorAll(".more-list > *")].map((b) => b.textContent)).not.toContain("Read again");
    // the rail: the summary counts the cut read among the reads; the desk draws it stopped, and next
    const read = [...d.querySelectorAll<HTMLElement>(".dp-step")].find((x) => x.querySelector(".dp-step-title")?.textContent === "Read")!;
    expect(read.querySelector(".dp-step-what")?.textContent).toBe("120 read · stopped");
    expect(read.querySelector(".dp-step-when")?.textContent).toBe("next step");
    expect(read.classList.contains("next")).toBe(true);
    expect(read.classList.contains("done")).toBe(false);
    await act(async () => {
      primary[0].click();
    });
    await settle(6);
    const queued = e.of("POST", "/api/jobs");
    expect(queued).toHaveLength(1);
    // a bring-in's chain from its read on, under the cut read's name: the read, the sort, and System 1's score of what both reads brought
    expect(queued[0].body).toEqual({
      command: ["digest", "@ward-s", "--name", "ward-s-2026-10-16"],
      name: "ward-s-2026-10-16",
      then: [["fingerprint"], ["classify", "--pack", "mri"], ["score", "@ward-s", "--name", "ward-s-2026-10-16"]],
    });
  });

  it("names the bring-in's pick run where the dataset feeds a cohort and its pack declares picks", async () => {
    const fed = ds("ward-s", 9, { ...stopped, cohort: "ms-followup" });
    const e = await page({ list: [fed], packs: [{ name: "mri", version: "1.3.0", main_roles: ["t1w", "flair"] }], route: (c) => (c.method === "POST" && c.url === "/api/jobs" ? { status: 202, body: { job: 74, state: "queued" } } : undefined) });
    const primary = [...host.querySelectorAll<HTMLButtonElement>(".dp-detail .dp-acts button.button")].find((b) => !b.classList.contains("secondary"))!;
    expect(primary.textContent).toBe("Read again");
    await act(async () => {
      primary.click();
    });
    await settle(6);
    expect(e.of("POST", "/api/jobs")[0].body!.then).toEqual([
      ["fingerprint"],
      ["classify", "--pack", "mri"],
      ["pick", "run", "--dataset", "ward-s", "--pack", "mri"],
      ["score", "@ward-s", "--name", "ward-s-2026-10-16"],
    ]);
  });

  it("goes on to the sort once a later read finished, and says a read that runs", async () => {
    const whole = ds("ward-s", 9, { ...stopped, digests: { count: 2, first: null, last: null, recent: [{ ...cut, id: 92, state: "done" }, cut] } });
    await page({ list: [whole] });
    const primary = () => [...host.querySelectorAll<HTMLButtonElement>(".dp-detail .dp-acts button.button")].filter((b) => !b.classList.contains("secondary"));
    expect(primary().map((b) => b.textContent)).toEqual(["Sort"]);
    expect(card("ward-s").querySelector(".dp-line")?.textContent).not.toBe("The last read stopped part way");
    act(() => root.unmount());
    // a page drawn as in a new tab: nothing kept from the one before
    forgetData();
    root = createRoot(host);
    const reading = ds("ward-s", 9, { ...stopped, digests: { count: 2, first: null, last: null, recent: [{ ...cut, id: 92, state: "running", finished_at: null }, cut] } });
    await page({ list: [reading] });
    expect(primary().map((b) => b.textContent)).toEqual(["Running"]);
    expect(primary()[0].disabled).toBe(true);
  });
});

describe("the first card chosen", () => {
  it("is the first dataset that needs a person, else the first dataset, else the first cohort", () => {
    expect(firstChoice([done, looked, loose], () => null, cohorts)).toEqual({ kind: "dataset", name: "study-big" });
    expect(firstChoice([done], () => null, cohorts)).toEqual({ kind: "dataset", name: "ward-f" });
    expect(firstChoice([], () => null, cohorts)).toEqual({ kind: "cohort", name: "ms-followup" });
    expect(firstChoice([], () => null, [])).toBeNull();
  });

  it("is not a dataset whose pseudonymise run left nothing, where its summary is read already (2026-10-17)", () => {
    // the probe stopped short of both trees: alone, they say the originals wait
    const trees = { originals: { path: "/srv/in/ward-p/derivatives/dcm-original", files: 78570, bytes: null, partial: true }, anon: { path: "/srv/in/ward-p/derivatives/dcm-anon", files: 0, last_written: null, partial: true } };
    const ident = ds("ward-p", 8, { state: "identified", arrives: "identified", held: { files: 0, identifiers: 0 }, trees });
    expect(firstChoice([done, ident, looked], () => null, cohorts)).toEqual({ kind: "dataset", name: "ward-p" });
    const ran = { steps: [step("found", { files: 30_689_981, partial: false, counted_by: "pseudonymise", tree: "originals" }), step("pseudonymised", { job: 69, files: 30_654_432, waiting: 0, held: 0, partial: false, waiting_partial: false })] } as DatasetSummary;
    expect(firstChoice([done, ident, looked], () => null, cohorts, { "ward-p": ran })).toEqual({ kind: "dataset", name: "study-big" });
  });
});

describe("a new cohort", () => {
  it("is offered where the engine makes one and the person works on Data", () => {
    expect(makingRefusal(caps7a(DOORS))).toBeNull();
    expect(makingRefusal(caps7a(["GET /api/cohorts"]))).toBe("This engine has no door for making a cohort.");
    expect(makingRefusal(caps7a(DOORS, ["data:see"]))).toBe("Making a cohort needs work on the Data page.");
  });

  it("needs a name of its own", () => {
    expect(nameRefusal("", [])).toBe("a name");
    expect(nameRefusal("ms-followup", ["ms-followup"])).toBe("another name; that one is taken");
    expect(nameRefusal("a b", [])).toBe("a name of letters, digits, dots, dashes or underscores");
    expect(nameRefusal("ms-2026", [])).toBeNull();
  });

  it("is made from the page's head and chosen at once", async () => {
    const e = await page({ route: (c) => (c.method === "POST" && c.url === "/api/cohorts" ? { status: 201, body: { name: "fresh" } } : undefined) });
    act(() => (host.querySelector(".data-head .button.secondary") as HTMLButtonElement).click());
    const input = document.querySelector<HTMLInputElement>('dialog input[placeholder="ms-followup"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "fresh");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => [...document.querySelectorAll<HTMLButtonElement>("dialog button")].find((b) => b.textContent === "Make the cohort")!.click());
    await settle(8);
    expect(e.of("POST", "/api/cohorts")[0].body).toMatchObject({ name: "fresh" });
    expect(text()).toContain("fresh is made.");
  });
});

describe("a dataset's proposed rule fixes (record 56)", () => {
  it("are one line on its detail, from its read, with the way to them on the Rules page", async () => {
    await page({
      list: [done],
      doors: [...DOORS, "GET /api/packs/{name}/proposals"],
      route: (c) => (c.method === "GET" && new URL(c.url, "http://x").pathname === `/api/datasets/${done.name}/summary` ? { status: 200, body: { ...summaryOf(done), proposals: { proposed: 3, adopted: 1, rejected: 0 } } } : undefined),
    });
    const line = host.querySelector<HTMLElement>(".dp-detail .fixes-line")!;
    expect(line.textContent).toBe("3 proposed rule fixes from this read1 adoptedReview them");
    expect(line.querySelector("a")?.getAttribute("href")).toBe(`#review/rules/proposals?dataset=${done.name}`);
  });

  it("are not said by an engine that does not count them", async () => {
    await page({ list: [done] });
    expect(host.querySelector(".dp-detail")).not.toBeNull();
    expect(host.querySelector(".dp-detail .fixes-line")).toBeNull();
  });
});

describe("a dataset whose newest digests come as null (the Add crash, 2026-12-10)", () => {
  // while a new dataset's first count runs, an engine before the fix lays its document with `recent: null`; the desk
  // called `.some` on it and the page said "Cannot read properties of null" until a reload
  const laid = (name: string, id: number): Dataset => ({ ...ds(name, id), counted: false, counting: true, counts_as_of: null, digests: { count: 0, first: null, last: null, recent: null } }) as Dataset;
  // and one counted whose list of digests came as null all the same
  const counted = { ...ds("ward-m", 14), digests: { count: 1, first: null, last: null, recent: null } } as Dataset;

  it("reads null as no digest wherever the list is read", () => {
    const u = laid("ward-n", 13);
    expect(nextStep(u, null)).toEqual({ word: "Ready", step: "counting", label: "Counting", busy: true });
    expect(datasetState(u)).toEqual({ words: "counting", tone: "neutral" });
    expect(readStopped(u)).toBe(false);
    expect(certainty(u)).toBeNull();
    expect(railOf(u, null)).toEqual(Array(6).fill("unknown"));
    expect(stepsOfSources(u)).toEqual([]);
    expect(sourceState(u)).toEqual({ words: "counting", tone: "neutral" });
    expect(nextStep(counted, null)).toEqual({ word: "Ready", step: "read-new", label: "Read new files", busy: false });
    expect(datasetState(counted)).toEqual({ words: "up to date", tone: "ok" });
    expect(readStopped(counted)).toBe(false);
    expect(certainty(counted)).toMatchObject({ scans: 30, sure: 30, look: 0 });
    expect(railOf(counted, null)).toEqual(["done", "done", "wait", "wait", "wait", "wait"]);
    expect(stepsOfSources(counted).map((s) => s.step)).toEqual(["found", "read", "sorted", "main_scans", "pictures", "views"]);
    expect(sourceState(counted)).toEqual({ words: "up to date", tone: "ok" });
    expect(typeof lastLine(counted)).toBe("string");
    expect(datasetOf({ id: 5, name: "elsewhere", state: "done", started_at: AT, finished_at: AT, epoch_after: null, seen: 0, parsed: 0, quarantined: 0, ingested: 0 }, [counted])).toBeNull();
  });

  it("draws the page with it chosen, its card and its detail counting, where the page threw before", async () => {
    await page({ list: [done, laid("ward-n", 13), counted], query: { dataset: "ward-n" } });
    expect(card("ward-n").querySelector(".dp-pick")?.textContent).toBe("ward-n");
    expect(card("ward-m").querySelector(".dp-pick")?.textContent).toBe("ward-m");
    const d = host.querySelector<HTMLElement>(".dp-detail")!;
    expect(d.querySelector(".dp-detail-name")?.textContent).toBe("ward-n");
    expect([...d.querySelectorAll<HTMLButtonElement>(".dp-acts button.button")].filter((b) => !b.classList.contains("secondary")).map((b) => [b.textContent, b.disabled])).toEqual([["Counting", true]]);
  });
});

describe("a dataset's answers that wait in Proposals (review round, 2026-12-10)", () => {
  const PROPOSALS = "/api/review/proposals";
  const isProposals = (c: Call) => c.method === "GET" && new URL(c.url, "http://x").pathname === PROPOSALS;
  const standing = (axis: string, staged: number, below: number) => ({ model: { id: 12, name: "bodypart-fusion", version: "r7" }, label: "bodypart-fusion@r7", axis, threshold: 0.9, staged: { groups: 1, stacks: staged }, held: { groups: 0, stacks: 0 }, commit: { groups: 1, stacks: staged }, drifted: 0, below: { groups: 2, stacks: below }, asked: { groups: 0, stacks: 0 }, campaigns: [], name: `bodypart-fusion-${axis}-unsure` });
  /** The door narrowed to the dataset asked, as the engine of the review round answers it; an older one says no filter. */
  const answer = (c: Call, narrowed = true) => {
    const dataset = new URL(c.url, "http://x").searchParams.get("dataset");
    return { status: 200, body: { count: 2, proposals: [standing("body_part", 3, 13), standing("body_region", 0, 10)], ...(narrowed ? { filter: { run: null, dataset }, by_run: [], by_dataset: [] } : {}) } };
  };
  const stepNamed = (title: string) => [...host.querySelectorAll<HTMLElement>(".dp-detail .dp-step")].find((x) => x.querySelector(".dp-step-title")?.textContent === title)!;

  it("says on the body-part step how many of its scans wait there, with the way to them on Review, read once the page is drawn", async () => {
    const e = await page({ doors: [...DOORS, "GET /api/review/proposals"], route: (c) => (isProposals(c) ? answer(c) : undefined) });
    expect(e.calls.filter(isProposals).map((c) => new URL(c.url, "http://x").search)).toEqual(["?dataset=study-big"]);
    const link = stepNamed("Body part").querySelector<HTMLAnchorElement>("a.dp-step-waits")!;
    expect([link.textContent, link.getAttribute("href")]).toEqual(["16 wait in Proposals", "#review/proposals?dataset=study-big"]);
    // a line of its own: the Run row as it was
    expect(stepNamed("Body part").querySelector(".dp-step-run a")).toBeNull();
    // post-contrast proposed nothing here, and main scans keep their own link
    expect(stepNamed("Post-contrast").querySelector("a.dp-step-waits")).toBeNull();
    expect(stepNamed("Main scans").querySelector(".dp-step-run a")?.getAttribute("href")).toBe("#review/picks?dataset=study-big");
  });

  it("says nothing from an engine that answers every dataset's rows, and reads nothing for a person who may not see review", async () => {
    const older = await page({ doors: [...DOORS, "GET /api/review/proposals"], route: (c) => (isProposals(c) ? answer(c, false) : undefined) });
    expect(older.calls.filter(isProposals)).toHaveLength(1);
    expect(stepNamed("Body part").querySelector("a.dp-step-waits")).toBeNull();
    act(() => root.unmount());
    root = createRoot(host);
    const blind = await page({ grants: GRANTS.filter((g) => !g.startsWith("review:")), doors: [...DOORS, "GET /api/review/proposals"], route: (c) => (isProposals(c) ? answer(c) : undefined) });
    expect(blind.calls.filter(isProposals)).toHaveLength(0);
    expect(stepNamed("Body part").querySelector("a.dp-step-waits")).toBeNull();
  });
});
