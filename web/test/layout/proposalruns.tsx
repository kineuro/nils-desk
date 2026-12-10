// SPDX-License-Identifier: AGPL-3.0-only
// Review / Proposals a card per run (review round, 2026-12-10), in the real
// desk's shell, against a fake engine whose doors answer as the engine's do:
// six runs newest first (one over three datasets, one of a post-contrast
// model, one of a model with a long name), the datasets proposals wait on,
// the rows within a run and a dataset, the scans door's counts at or above a
// probability for the live preview and its pages for the grid, a commit by
// the filter that re-sorts, and the band accept with no value as a job that
// is half way on its first read and done on the next, with the re-sort it
// queued. Once both went, the run's counts are what is left. The commit of an
// older run is refused until it comes anyway, as the engine refuses answers
// staged before the registry moved on. What the commit and the band door
// were sent is kept on the window for proposalruns.pw.ts.
// Every name and number here is made up.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "../../src/App";
import "../../src/shell.css";
import { GRANTS } from "../../src/grants";
import { gpage } from "../../src/review/proposalGrid.fixture";

const DOORS = [
  "GET /api/capabilities",
  "GET /api/review",
  "GET /api/review/summary",
  "GET /api/review/proposals",
  "GET /api/review/proposals/scans",
  "POST /api/review/proposals/accept",
  "POST /api/review/proposals/accept-band",
  "POST /api/review/proposals/campaign",
  "POST /api/decisions/commit",
  "GET /api/jobs/{id}",
  "GET /api/review/questions",
  "GET /api/review/questions/{key}/scans",
  "GET /api/campaigns",
  "POST /api/campaigns",
  "GET /api/sources",
];

const caps = {
  engine: { engine: { name: "nils", version: "1.0.0-beta.18" }, contracts: { openapi: "7" }, doors: DOORS, policy: [], auth: "token", principal: "astrid@site", roles: [], registry: { epoch: 4 }, packs: [{ name: "mri", version: "1.4.0" }] },
  kvasir: null,
  assistant: null,
  apps: [],
  person: { subject: "astrid@site", display_name: "Astrid", grants: [...GRANTS], detail: "quasi", groups: [] },
  desk: { version: "1.0.0", mode: "local", contracts: {}, engine_reachable: true, contract_mismatch: null, login: null, signed_in: true },
};

type Json = Record<string, unknown>;
const w = window as unknown as { committed: Json[]; banded: Json[]; bandReads: number };
w.committed = [];
w.banded = [];
w.bandReads = 0;
const done = () => w.committed.length > 0 && w.banded.length > 0 && w.bandReads > 1;

const BODY = { id: 12, label: "bodypart-cascade@r7-fast" };
const CONTRAST = { id: 14, label: "postcontrast-t1@2" };
const LONG = { id: 15, label: "bodypart-cascade-wholebody-large@r12-fast-cpu" };
const axis = (a: string, model: Json, staged: number, below: number, asked = 0, threshold = 0.9) => ({ axis: a, model, threshold, staged, below, asked });
const run = (id: number, model: Json, pipeline: string, axes: ReturnType<typeof axis>[], datasets: string[], day: number) => ({
  run: id,
  pipeline,
  model,
  axes,
  datasets,
  started_at: `2026-12-${String(day).padStart(2, "0")}T14:57:00Z`,
  finished_at: `2026-12-${String(day).padStart(2, "0")}T15:04:00Z`,
  staged: axes.reduce((t, a) => t + a.staged, 0),
  below: axes.reduce((t, a) => t + a.below, 0),
  asked: axes.reduce((t, a) => t + a.asked, 0),
});
/** Six runs, newest first; the newest's body part answers are committed and accepted at or above 0.80 in the walk. */
const RUNS = () => [
  run(41, BODY, "bp-infer@3", done() ? [axis("body_part", BODY, 0, 1), axis("body_region", BODY, 0, 4, 2)] : [axis("body_part", BODY, 3, 16), axis("body_region", BODY, 0, 4, 2)], ["study-a"], 10),
  run(40, BODY, "bp-infer@3", [axis("body_part", BODY, 5, 9), axis("body_region", BODY, 2, 3)], ["study-a", "study-b", "study-c"], 9),
  run(39, CONTRAST, "pc-infer@2", [axis("post_contrast", CONTRAST, 0, 12, 0, 0.85)], ["study-b"], 8),
  run(38, LONG, "bodypart-wholebody-infer-large@12", [axis("body_part", LONG, 40, 230)], ["study-c"], 7),
  run(37, BODY, "bp-infer@3", [axis("body_part", BODY, 0, 2)], ["study-b"], 4),
  run(36, BODY, "bp-infer@2", [axis("body_part", BODY, 1, 0)], ["study-a"], 1),
];
const DATASETS = [
  { name: "study-a", staged: 9, below: 30, asked: 2, scans: 37 },
  { name: "study-b", staged: 3, below: 18, asked: 0, scans: 21 },
  { name: "study-c", staged: 44, below: 236, asked: 0, scans: 280 },
];

const row = (model: { id: number; label: string }, a: string, staged: number, below: number, asked = 0, threshold = 0.9) => {
  const [name, version] = model.label.split("@");
  return {
    model: { id: model.id, name, version, digest: "sha256:ab12", state: "admitted" },
    label: model.label,
    axis: a,
    threshold,
    thresholds: [threshold],
    staged: { groups: staged > 0 ? 1 : 0, stacks: staged },
    held: { groups: 0, stacks: 0 },
    commit: { groups: staged > 0 ? 1 : 0, stacks: staged },
    drifted: 0,
    below: { groups: below > 0 ? 3 : 0, stacks: below, pace_s: 8 },
    asked: { groups: asked > 0 ? 1 : 0, stacks: asked },
    campaigns: asked > 0 ? [{ id: 4, name: "region-r1" }] : [],
    runs: [41, 40],
    name: `${name}-${a}-unsure`,
  };
};
/** The rows within the filter: every run together, a dataset's, and the run over three datasets within study-b. */
function rows(r: string | null, dataset: string | null) {
  if (r === "40" && dataset) return [row(BODY, "body_part", 1, 3), row(BODY, "body_region", 0, 1)];
  if (dataset === "study-b") return [row(BODY, "body_part", 3, 6), row(CONTRAST, "post_contrast", 0, 12, 0, 0.85)];
  if (dataset) return [row(BODY, "body_part", done() ? 6 : 9, done() ? 11 : 26), row(BODY, "body_region", 0, 4, 2)];
  return [row(BODY, "body_part", done() ? 6 : 9, done() ? 12 : 27), row(BODY, "body_region", 2, 7, 2), row(CONTRAST, "post_contrast", 0, 12, 0, 0.85), row(LONG, "body_part", 40, 230)];
}

/** The unsure scans of a run at or above a probability, by value: fewer the higher it goes, none above 0.88. */
function above(min: number, axis: string | null = "body_part"): { value: string; count: number }[] {
  if (axis === "post_contrast") return min > 0.8 ? [{ value: "post", count: 3 }] : [
    { value: "post", count: 5 },
    { value: "pre", count: 4 },
  ];
  if (min > 0.88) return [];
  if (min > 0.85) return [{ value: "neck", count: 2 }];
  if (min > 0.8) return [
    { value: "neck", count: 5 },
    { value: "spine", count: 1 },
  ];
  return [
    { value: "neck", count: 7 },
    { value: "brain-neck", count: 6 },
    { value: "spine", count: 2 },
  ];
}

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.origin);
  const path = decodeURIComponent(url.pathname);
  const q = url.searchParams;
  const method = init?.method ?? "GET";
  if (path === "/desk/capabilities") return json(200, caps);
  if (path === "/api/review/proposals") {
    const r = q.get("run");
    const dataset = q.get("dataset");
    const list = rows(r, dataset);
    return json(200, { count: list.length, proposals: list, filter: { run: r ? Number(r) : null, dataset }, by_run: RUNS(), by_dataset: DATASETS });
  }
  if (path === "/api/review/proposals/scans") {
    const filter = { run: q.get("run") ? Number(q.get("run")) : null, dataset: q.get("dataset") };
    // the accept at or above's preview reads one scan a page with no value; the grid reads its pages
    if (q.get("size") === "1" && !q.get("value")) {
      const min = Number(q.get("min") ?? 0);
      const values = done() && q.get("axis") === "body_part" ? [] : above(min, q.get("axis"));
      return json(200, { ...gpage({ value: null, min, max: null, size: 1, total: values.reduce((t, v) => t + v.count, 0) }), values, filter });
    }
    const value = q.get("value");
    return json(200, { ...gpage({ value, min: q.get("min") ? Number(q.get("min")) : null, max: q.get("max") ? Number(q.get("max")) : null, size: Number(q.get("size") ?? 500), page: Number(q.get("page") ?? 1), total: value === "neck" ? 1210 : 2400 }), filter });
  }
  if (path === "/api/decisions/commit" && method === "POST") {
    const body = JSON.parse(String(init?.body)) as Json;
    if (body.run === 40 && !body.anyway) return json(409, { error: "the registry moved on since decision(s) 17 were staged (epoch 9 now); look again, or commit --anyway" });
    w.committed.push(body);
    return json(200, { committed: [9001, 9002, 9003], items: 3, left: 0, split: [], filter: { run: body.run ?? null, dataset: body.dataset ?? null }, resort: { state: "queued", job: 601, stacks: 3, words: "3 scan(s) to sort again, queued as job 601" } });
  }
  if (path === "/api/jobs/601") return json(200, { id: 601, kind: "resort", name: "re-sort after astrid@site committed 3 decision(s)", state: "done", started_at: "2026-12-10T15:10:00Z", heartbeat_at: null, finished_at: "2026-12-10T15:10:20Z", progress: { done: 3, of: 3, what: "scans" }, error: null, args: {}, result: null });
  if (path === "/api/review/proposals/accept-band" && method === "POST") {
    const body = JSON.parse(String(init?.body)) as Json;
    w.banded.push(body);
    const values = above(Number(body.min), String(body.axis));
    const count = values.reduce((t, v) => t + v.count, 0);
    return json(202, { job: 602, stacks: count, model: { id: 12 }, label: BODY.label, axis: body.axis, value: null, values, count, set_apart: 0, corrections: 0, filter: { run: body.run ?? null, dataset: body.dataset ?? null }, words: `accepting ${count} scan(s) of ${BODY.label} on body_part at or above ${Number(body.min).toFixed(3)} from run 41, each as proposed, in astrid@site's name, queued as job 602` });
  }
  if (path === "/api/jobs/602") {
    w.bandReads += 1;
    const values = above(Number(w.banded[0]?.min ?? 0.8));
    const of = values.reduce((t, v) => t + v.count, 0);
    const over = w.bandReads > 1;
    return json(200, { id: 602, kind: "accept-band", name: `accept ${BODY.label}'s body_part at or above 0.800 from run 41 (by astrid@site)`, state: over ? "done" : "running", started_at: "2026-12-10T15:10:00Z", heartbeat_at: null, finished_at: over ? "2026-12-10T15:11:00Z" : null, progress: { done: over ? of : Math.floor(of / 2), of, what: "scans" }, error: null, args: {}, result: over ? { decided: of, corrected: 0, kept_decided: 0, left_out_sealed: 0, excepted: 0, closed: 0, values, filter: { run: 41, dataset: null }, resort: { job: 603, state: "queued", stacks: of } } : null });
  }
  if (path === "/api/jobs/603") return json(200, { id: 603, kind: "resort", name: "re-sort after astrid@site accepted a band", state: "done", started_at: "2026-12-10T15:11:00Z", heartbeat_at: null, finished_at: "2026-12-10T15:11:30Z", progress: { done: 15, of: 15, what: "scans" }, error: null, args: {}, result: null });
  if (path === "/api/review/summary") return json(200, { by_kind: { "body_part:model": 39 }, cohorts: [], none: 0 });
  if (path === "/api/review") return json(200, { count: 0, items: [] });
  if (path === "/api/review/questions") return json(200, { scope: { kind: "registry" }, scans: 0, questions: [], vocabularies: {}, elsewhere: [], held: { scans: 0, campaigns: [] } });
  if (path === "/api/campaigns") return json(200, { campaigns: [] });
  if (path === "/api/sources") return json(200, { count: 0, window_days: 30, sources: [] });
  return json(404, { error: `the layout check's engine has no ${path}` });
}) as typeof fetch;

if (!location.hash) location.hash = "#review/proposals";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
