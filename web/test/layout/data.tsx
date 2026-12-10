// SPDX-License-Identifier: AGPL-3.0-only
// The Data page's layout check (Wave 7a, the design of 2026-10-09): the real
// desk, its top bar and side, on Datasets and cohorts against a fake engine
// with four datasets, two cohorts, each dataset's summary, a running job and
// a cohort that grew, so data.pw.ts measures that the bands and the chosen
// card's detail use the window's width, that how a cohort grew never draws
// one event over another, and that a phone's width is one column with no
// sideways scroll; and an identified dataset whose IDs need a code, so it
// measures the pseudonymise step opened in place, its three boxes and its
// IDs one row each, and under ?norule the same dataset declared with no rule,
// whose step asks what PatientID holds; body part, post-contrast and main scans carry their
// Run, the post-contrast one held with the engine's reason, main scans' with
// the way to their page. Body part and post-contrast say how many of the big
// dataset's scans wait in Review / Proposals, from the proposals door narrowed
// to it (review round, 2026-12-10). Every name and number here is made up.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "../../src/App";
import "../../src/shell.css";
import { GRANTS } from "../../src/grants";

const DOORS = [
  "GET /api/capabilities",
  "GET /api/sources",
  "GET /api/cohorts",
  "GET /api/cohorts/{name}",
  "GET /api/datasets/{name}/summary",
  "POST /api/datasets/{name}/steps/{step}/run",
  "POST /api/cohorts/{name}/steps/{step}/run",
  "GET /api/datasets/{name}/scans",
  "GET /api/cohorts/{name}/scans",
  "GET /api/jobs",
  "POST /api/jobs",
  "POST /api/jobs/{id}/cancel",
  "GET /api/picks/summary",
  // record 56: a dataset's proposed rule fixes, and the Rules page they lead to
  "GET /api/packs/{name}/proposals",
  "POST /api/cohorts",
  "PUT /api/cohorts/{name}",
  "POST /api/cohorts/{name}/members",
  "POST /api/releases",
  "PUT /api/places/{id}",
  "GET /api/linkage/types",
  "POST /api/linkage/imports",
  "GET /api/linkage/held/ids",
  "POST /api/linkage/held/code",
  "POST /api/linkage/held/reveal",
  "POST /api/picks/run",
  // review round (2026-12-10): how many of a dataset's scans wait in Proposals
  "GET /api/review/proposals",
];
/** ?progress (ux-progress, 2026-11-06): the big dataset's and the cohort's body part running in part 4 of 23 with its container's own count, and post-contrast failed at its memory cap, each said under the rail with the way to its run. */
const PROGRESS = new URLSearchParams(location.search).has("progress");
if (PROGRESS) DOORS.push("GET /api/pipeline-runs/{id}");

const caps = {
  engine: { engine: { name: "nils", version: "1.0.0-alpha.80" }, contracts: { openapi: "7" }, doors: DOORS, policy: [], auth: "token", principal: "astrid@site", roles: [], registry: { epoch: 4 }, packs: [{ name: "mri", version: "0.25.0" }] },
  kvasir: null,
  assistant: null,
  apps: [],
  person: { subject: "astrid@site", display_name: "Astrid", grants: [...GRANTS], detail: "sensitive", groups: [] },
  desk: { version: "1.0.0", mode: "local", contracts: {}, engine_reachable: true, contract_mismatch: null, login: null, signed_in: true },
};

const NOW = Date.now();
/** ?read draws the identified dataset pseudonymised and read: fifteen subjects with its stacks, and its set-aside files those of one more with no stack in it (2026-10-12). */
const READ = new URLSearchParams(location.search).has("read");
/** ?done draws the identified dataset pseudonymised, its step's summary beside its log. */
const DONE = READ || new URLSearchParams(location.search).has("done");
/** ?partial draws the big dataset before its read, its tree counted by a probe that stopped short (2026-10-14): at least so many files. */
const PARTIAL = new URLSearchParams(location.search).has("partial");
/** ?first draws the big dataset never counted (2026-11-05): its summary answered at once with no counts, its first count looking at the working place's files. */
const FIRST = new URLSearchParams(location.search).has("first");
/** ?norule draws the identified dataset as one declared with no identity rule (2026-11-11): its step asks what PatientID holds before any run. */
const NORULE = new URLSearchParams(location.search).has("norule");
const SHORT = 49836;
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString().replace(/\.\d+Z$/u, "Z");

interface Spec {
  name: string;
  state: "anonymised" | "identified" | "unknown";
  files: number | null;
  subjects: number;
  scans: number;
  sure: number;
  look: number;
  cohort: string | null;
}

const SPECS: Spec[] = [
  { name: "study-big", state: "anonymised", files: 45395, subjects: 70, scans: 1003, sure: 800, look: 203, cohort: "ms-followup" },
  { name: "record34", state: "unknown", files: null, subjects: 0, scans: 0, sure: 0, look: 0, cohort: null },
  READ
    ? { name: "study-identified", state: "identified", files: 7544, subjects: 15, scans: 40, sure: 40, look: 0, cohort: null }
    : { name: "study-identified", state: "identified", files: 213, subjects: 0, scans: 0, sure: 0, look: 0, cohort: null },
  { name: "study-anon", state: "anonymised", files: 120, subjects: 10, scans: 10, sure: 10, look: 0, cohort: "ms-followup" },
];

/** The subjects with no stack in a dataset its set-aside files are of: one, every set-aside file of the identified dataset read. */
const noScans = (s: Spec) => (READ && s.name === "study-identified" ? 1 : 0);
const setAside = (s: Spec) => (READ && s.name === "study-identified" ? 183 : 0);

function source(s: Spec, i: number) {
  const read = s.scans > 0;
  const arrives = s.state === "unknown" ? "undeclared" : s.state === "identified" ? "identified" : "deidentified";
  const ids = s.state === "anonymised" ? { patient_id: "subject-code", subjects: "generated" } : { patient_id: s.state === "identified" ? "subject-code" : null, subjects: null };
  const trees =
    s.state === "unknown"
      ? { originals: null, anon: null }
      : s.state === "identified"
        ? { originals: { path: `/srv/data-test/${s.name}/derivatives/dcm-original`, files: s.files, bytes: 2_000_000 }, anon: { path: `/srv/data-test/${s.name}/derivatives/dcm-anon`, files: DONE ? s.files : 0, last_written: null } }
        : { originals: null, anon: { path: `/srv/data-test/${s.name}/derivatives/dcm-anon`, files: PARTIAL && s.name === "study-big" ? SHORT : s.files, last_written: null, partial: PARTIAL && s.name === "study-big" } };
  return {
    id: i + 2,
    name: s.name,
    path: `/srv/data-test/${s.name}`,
    guarantees: {},
    probed: null,
    handling: { arrives: arrives === "identified" ? "identified" : "deidentified", on_release: { uids: "preserve", deface: false } },
    handling_declared: false,
    roots: read ? 1 : 0,
    arrives,
    ...ids,
    cohort: s.cohort,
    held: s.state === "identified" && !DONE && !NORULE ? { files: s.files ?? 0, identifiers: HELD.length } : { files: 0, identifiers: 0 },
    identity: s.state === "identified" && !NORULE ? { id_type: "study-id", from: [{ field: "PatientID" }] } : null,
    trees,
    dataset: { kind: "dataset", state: s.state, root: "data-test", arrives, ...ids, cohort: s.cohort },
    digests: read
      ? { count: 1, first: null, last: null, recent: [{ id: i + 1, name: `${s.name}-1`, state: "done", started_at: ago(70), finished_at: ago(69), job_id: 4, files: { seen: s.files, new: s.files, changed: 0, unchanged: 0, refused: 0 }, subjects_added: s.subjects, stacks_added: s.scans, classified: s.scans, to_sort: s.look }] }
      : { count: 0, first: null, last: null, recent: [] },
    totals: { subjects: s.subjects, studies: s.subjects, sessions: s.subjects, stacks: s.scans, refused_files: read ? 216 : 0, to_sort: s.look, sure: s.sure, unsorted: 0, need_a_look: s.look > 0 ? { "base:conflict": s.look } : {} },
  };
}

/** Why post-contrast's run is refused here, as the engine says it (record 56). */
const NO_MODEL = { reason: "no_model", error: "no post-contrast model is installed" };

const step = (name: string, state: string, counts: Record<string, unknown>, minutes: number | null, job: number | null = null) => ({ step: name, state, job, started_at: minutes === null ? null : ago(minutes + 1), finished_at: minutes === null ? null : ago(minutes), progress: null, ...counts });

/** Under ?progress: body part running, its one container having answered 312 of the 870 scans of part 4 of 23, and post-contrast killed at its 16 GB cap. */
const BEAT = { run: 162, phase: "run", units: 870, over: 0, running: 870, queued: 0, done: 312, total: 870, what: "stacks", together: true, reported: { done: 312, of: 870, what: "stacks", units: 1 }, part: { at: 4, of: 23 }, since: ago(47) };
const CAP = {
  kind: "resource",
  cause: "memory",
  said: "killed at its memory cap of 16 GB",
  cap_gb: 16,
  fix: null,
  advice:
    "a container was killed at its memory cap, the memory its pipeline declares for a unit of the cores it took: run it with fewer threads where its memory grows with them, or add a version of the pipeline that declares more memory (nils pipeline add) within what the lane holds (nils pipeline lane --memory-gb)",
};
/** ?atonce (ux-runscope, 2026-11-06): the big dataset's body part runs parts 3 to 5 of 23 at once, their counts summed, and its sort has 7 scans not sorted. */
const AT_ONCE = new URLSearchParams(location.search).has("atonce");
const SUMMED = { ...BEAT, units: 2610, running: 2610, done: 1200, total: 2610, reported: { done: 1200, of: 2610, what: "stacks", units: 3 }, part: { at: 3, to: 5, of: 23 }, runs: [160, 161, 162] };
const progressing = (steps: ReturnType<typeof step>[], scans: number) =>
  steps.map((st) =>
    st.step === "body_part"
      ? { ...st, state: "running", run: 162, job: 41, started_at: ago(12), finished_at: null, progress: AT_ONCE ? SUMMED : BEAT, refusal: { reason: "running", error: "Body part runs already over these scans, as job 41" } }
      : AT_ONCE && st.step === "sorted"
        ? { ...st, unsorted: 7, runs: { all: { scans, parts: 1 }, without: { scans: 7, parts: 1 } } }
      : st.step === "post_contrast"
        ? { ...st, state: "failed", served: true, run: 158, job: 37, started_at: ago(130), finished_at: ago(124), refusal: null, failure: CAP, of: scans }
        : st,
  );

function summary(s: Spec) {
  const read = s.scans > 0;
  const short = PARTIAL && s.name === "study-big";
  const steps = [
    step(
      "found",
      s.state === "unknown" ? "waiting" : "done",
      { files: short ? SHORT : s.files, bytes: 9_500_000_000, tree: s.state === "identified" ? "originals" : "anon", partial: short, counted_by: short ? "probe" : "read" },
      s.state === "unknown" ? null : 72,
    ),
  ];
  if (s.state === "identified") steps.push(DONE ? step("pseudonymised", "done", { files: s.files, waiting: 0, held: 0 }, 50, 12) : step("pseudonymised", "waiting", { files: 0, waiting: s.files, held: s.files }, null));
  steps.push(
    step("read", read ? "done" : "waiting", { files: read ? s.files : 0, refused: read ? 216 + setAside(s) : 0, set_aside: setAside(s), reads: read ? 1 : 0 }, read ? 69 : null, 4),
    step("sorted", read ? "done" : "waiting", { scans: s.scans, of: s.scans, look: s.look, unsorted: 0 }, read ? 66 : null, 6),
    // record 56: body part and post-contrast, steps of their own; a body-part model is served here, a post-contrast one is not
    // 2026-11-05: what a run would go over before it starts, every scan in parts of 400 or the 12 without a body part
    step(
      "body_part",
      read ? "done" : "waiting",
      {
        run: read ? 2 : null,
        served: true,
        answered: read ? s.scans - 12 : 0,
        look: read ? 12 : 0,
        of: s.scans,
        jobs: read ? [11] : [],
        hint: { kind: "no_body_part", scans: read ? 12 : s.scans },
        runs: { all: { scans: s.scans, parts: Math.ceil(s.scans / 400) }, without: { scans: read ? 12 : s.scans, parts: s.scans > 0 ? 1 : 0 } },
      },
      read ? 62 : null,
      read ? 11 : null,
    ),
    step("post_contrast", "off", { run: null, served: false, answered: 0, look: 0, of: s.scans, jobs: [], refusal: NO_MODEL }, null),
    step("main_scans", read ? "done" : "waiting", { picked: read ? 97 : 0, borders: read ? 76 : 0 }, read ? 64 : null, 8),
    step("pictures", read ? "done" : "waiting", { made: s.scans, of: s.scans, in_sort: true }, read ? 63 : null, 6),
  );
  const views = s.name === "study-big" ? { ...step("views", "running", { made: 57, of: s.scans }, null, 9), started_at: ago(1), progress: { done: 57, total: 1001 } } : step("views", read ? "done" : "waiting", { made: s.scans, of: s.scans }, read ? 60 : null, 9);
  steps.push(views);
  const shown = (PROGRESS || AT_ONCE) && s.name === "study-big" ? progressing(steps, s.scans) : steps;
  return {
    dataset: s.name,
    dataset_id: SPECS.indexOf(s) + 2,
    detail: "sensitive",
    state: s.state,
    added_at: ago(72),
    subjects: s.subjects,
    sessions: Math.round(s.subjects * 1.6),
    studies: Math.round(s.subjects * 1.6),
    scans: s.scans,
    sure: s.sure,
    need_a_look: s.look,
    unsorted: 0,
    look_kinds: {},
    kinds: read
      ? [
          { kind: "T1w", scans: Math.round(s.scans * 0.28) },
          { kind: "T2w", scans: Math.round(s.scans * 0.21) },
          { kind: "FLAIR", scans: Math.round(s.scans * 0.1) },
          { kind: "DWI", scans: Math.round(s.scans * 0.05) },
          { kind: "PWI", scans: Math.round(s.scans * 0.04) },
          { kind: "SWI", scans: Math.round(s.scans * 0.02) },
        ]
      : [],
    body_regions: [],
    files: {
      found: short ? SHORT : s.files,
      bytes: 9_500_000_000,
      found_partial: short,
      read: s.files ?? 0,
      refused: read ? 216 + setAside(s) : 0,
      refused_batch: read ? 3 : null,
      set_aside: setAside(s),
      set_aside_no_scans: { subjects: noScans(s), files: noScans(s) > 0 ? setAside(s) : 0 },
      set_aside_kinds: setAside(s) > 0 ? [{ kind: "presentation_state", words: "presentation states", count: 176 }, { kind: "structured_report", words: "reports", count: 7 }] : [],
      held: 0,
    },
    pictures_place: "working",
    // record 56: the proposed rule changes that touch it, three waiting on study-big
    ...(read ? { proposals: { proposed: s.name === "study-big" ? 3 : 0, adopted: s.name === "study-big" ? 1 : 0, rejected: 0 } } : {}),
    steps: shown,
  };
}

const COHORTS = [
  {
    name: "ms-followup",
    owner: "admin",
    description: "The follow-up visits of the MS group",
    subjects: 58,
    sessions: 96,
    stacks: 840,
    feeds: ["study-big", "study-anon"],
    from: { kind: "source", detail: { dataset: "study-big", batch: 3 } },
    waiting: 12,
    releases: 2,
    created_at: "2026-09-12T10:00:00Z",
    last_joined: ago(30),
    retired_at: null,
    parts: [
      { from: "dataset", dataset: "study-big", subjects: 48 },
      { from: "dataset", dataset: "study-anon", subjects: 10 },
    ],
    datasets: [
      { name: "study-big", subjects: 48, scans: 820, feeds: true },
      { name: "study-anon", subjects: 10, scans: 10, feeds: true },
    ],
  },
  {
    name: "qc-sample",
    owner: "admin",
    description: null,
    subjects: 25,
    sessions: 25,
    stacks: 75,
    feeds: [],
    from: { kind: "promotion", detail: { handle: 4 } },
    waiting: 0,
    releases: 1,
    created_at: "2026-09-30T10:00:00Z",
    last_joined: "2026-09-30T10:00:00Z",
    retired_at: null,
    parts: [
      { from: "query", dataset: null, subjects: 23 },
      { from: "hand", dataset: null, subjects: 2 },
    ],
    datasets: [{ name: "study-anon", subjects: 0, scans: 0, feeds: false }],
  },
];

const DETAIL = {
  ...COHORTS[0],
  joins: [
    { when: "2026-10-09T09:00:00Z", what: "digest", subjects: 10, by: "admin", batch: 9, dataset: "study-anon" },
    { when: "2026-10-01T10:00:00Z", what: "digest", subjects: 8, by: "admin", batch: 5, dataset: "study-big" },
    { when: "2026-09-12T10:00:00Z", what: "digest", subjects: 40, by: "admin", batch: 3, dataset: "study-big" },
  ],
  sources_holding: [
    { place: "study-big", subjects: 48 },
    { place: "study-anon", subjects: 10 },
  ],
  releases: [
    { id: 2, name: "ms-followup-r2", layout: "bids", subjects: 48, finished_at: "2026-10-05T10:00:00Z", handed_over: true },
    { id: 1, name: "ms-followup-r1", layout: "bids", subjects: 40, finished_at: "2026-09-20T10:00:00Z", handed_over: true },
  ],
  clinical: [{ kind: "EDSS", primary: true, subjects: 41 }],
  steps: ((all) => (PROGRESS ? progressing(all, 108) : all))([
    step("sorted", "done", { scans: 108, of: 108, look: 9, unsorted: 0 }, null),
    step("body_part", "done", { run: 2, served: true, answered: 96, look: 12, of: 108, jobs: [11] }, 62, 11),
    step("post_contrast", "off", { run: null, served: false, answered: 0, look: 0, of: 108, jobs: [], refusal: NO_MODEL }, null),
  ]),
};

const JOBS = [
  { id: 9, kind: "pyramid", name: "pictures after job 6", state: "running", started_at: ago(1), heartbeat_at: null, finished_at: null, progress: { done: 57, total: 1001 }, error: null, args: { queued: ["pyramid", "build", "--classified", "6"] }, result: null },
  { id: 8, kind: "pick", name: "sort:6", state: "done", started_at: ago(65), heartbeat_at: null, finished_at: ago(64), progress: null, error: null, args: {}, result: { subjects: 70 } },
  { id: 6, kind: "classify", name: null, state: "done", started_at: ago(68), heartbeat_at: null, finished_at: ago(63), progress: null, error: null, args: {}, result: { previews: { stacks: 1003, built: 991 } } },
  { id: 4, kind: "digest", name: "study-big-1", state: "done", started_at: ago(70), heartbeat_at: null, finished_at: ago(69), progress: { batch_id: 3, ingested: 45179, changed: 0, subjects_created: 70 }, error: null, args: {}, result: null },
];

/** The identified dataset's held IDs, one row each by shape; their files add up to its 213. */
const HELD = [
  { id: 1, shape: "AAA999999", files: 120 },
  { id: 2, shape: "aAAA9999", files: 61 },
  { id: 3, shape: "aAAA9999", files: 20 },
  { id: 4, shape: "AAA9999", files: 12 },
].map((h) => ({ ...h, id_type: "study-id", first_seen: ago(80), batch: 1, state: "held", code: null, also_in: [], waits_for: null }));

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.origin);
  const path = url.pathname;
  // a map rehearsed for the identified dataset: three of its four IDs get a code, one a subject study-big holds already
  if (path === "/api/linkage/imports" && init?.method === "POST")
    return json(200, { rows: 3, subjects: { named: 3, known: 1, new: 2 }, identifiers: { filed: 3, known: 0, new: 3, types_new: 0 }, held_released: 201, held_released_by: [], merges: [], conflicts: [], dry_run: true, written: false, held_ids: [1, 2, 3].map((id) => ({ id, code: `5a9f30c6e8b21d4${id}`, also_in: id === 1 ? ["study-big"] : [] })) });
  if (path === "/desk/capabilities") return json(200, caps);
  if (path === "/api/sources") return json(200, { count: SPECS.length, window_days: 30, sources: SPECS.map(source), rates: null });
  if (path === "/api/cohorts") return json(200, COHORTS);
  if (path === "/api/cohorts/ms-followup") return json(200, DETAIL);
  const sum = /^\/api\/datasets\/([^/]+)\/summary$/u.exec(path);
  if (sum) {
    const s = SPECS.find((x) => x.name === decodeURIComponent(sum[1]));
    // 2026-11-05: a dataset never counted, answered at once while its first count looks at the working place's files
    if (FIRST && s?.name === "study-big" && url.searchParams.get("at_once") === "1")
      return json(200, { dataset: s.name, dataset_id: 2, detail: "sensitive", state: s.state, added_at: ago(72), pictures_place: "working", counted: false, counts_as_of: null, counting: true, count: { what: "files", place: "working", done: 412000, since: ago(3) } });
    return s ? json(200, summary(s)) : json(404, { error: "no such dataset" });
  }
  // a step's run queued (2026-11-05: over every scan, or those without its answer)
  const run = /^\/api\/(datasets|cohorts)\/([^/]+)\/steps\/([^/]+)\/run$/u.exec(path);
  if (run && init?.method === "POST") {
    const over = (JSON.parse(typeof init.body === "string" && init.body ? init.body : "{}") as { scans?: string }).scans === "without" ? "without" : "all";
    const scans = over === "without" ? 12 : 1003;
    return json(202, { job: 70, state: "queued", step: run[3], for: `${run[1].slice(0, -1)}:${decodeURIComponent(run[2])}`, scans, over, parts: over === "all" ? 3 : 1, handle: 5, command: ["run"] });
  }
  if (path === "/api/linkage/held/ids") return json(200, DONE || NORULE ? { place: "study-identified", files: 0, identifiers: 0, ids: [], subjects: { coded: 4, generated: 1 } } : { place: "study-identified", files: 213, identifiers: HELD.length, ids: HELD, subjects: { coded: 0, generated: 0 } });
  if (path === "/api/linkage/types") return json(200, [{ name: "study-id", description: "the study's own number" }]);
  // the answer to what PatientID holds, saved as the dataset's rule: kept for the check to read
  if (/^\/api\/places\/\d+$/u.test(path) && init?.method === "PUT") {
    (window as unknown as { saved: unknown[] }).saved = [JSON.parse(typeof init.body === "string" ? init.body : "{}")];
    return json(200, {});
  }
  if (path === "/api/jobs") {
    const dataset = url.searchParams.get("dataset");
    if (dataset === "study-big") return json(200, { count: JOBS.length, jobs: JOBS });
    if (dataset) return json(200, { count: 0, jobs: [] });
    return json(200, { count: 1, jobs: url.searchParams.get("all") ? [] : [JOBS[0]] });
  }
  // the big dataset's body part answers waiting, sure and unsure, and a few post-contrast ones; none elsewhere
  if (path === "/api/review/proposals") {
    const dataset = url.searchParams.get("dataset");
    const row = (axis: string, staged: number, below: number) => ({ model: { id: 12, name: axis === "post_contrast" ? "postcontrast-t1" : "bodypart-cascade", version: "r7" }, label: "bodypart-cascade@r7", axis, threshold: 0.9, staged: { groups: 1, stacks: staged }, held: { groups: 0, stacks: 0 }, commit: { groups: 1, stacks: staged }, drifted: 0, below: { groups: 3, stacks: below }, asked: { groups: 0, stacks: 0 }, campaigns: [], name: `${axis}-unsure` });
    const rows = dataset === "study-big" ? [row("body_part", 40, 1168), row("body_region", 0, 300), row("post_contrast", 0, 12)] : [];
    return json(200, { count: rows.length, proposals: rows, filter: { run: null, dataset }, by_run: [], by_dataset: [] });
  }
  if (path === "/api/picks/summary") {
    if (url.searchParams.get("cohort")) return json(200, { cohort: "ms-followup", subjects: 58, roles: { t1w: { picked: 90, clear: 80, tied: 0, borders: {}, review_items: 4, subjects: 56 }, flair: { picked: 80, clear: 78, tied: 0, borders: {}, review_items: 0, subjects: 51 }, t2w: { picked: 70, clear: 70, tied: 0, borders: {}, review_items: 0, subjects: 49 } } });
    return json(200, { roles: { t1w: { picked: 40, clear: 9, tied: 0, borders: { too_close: 45 }, review_items: 31, subjects: 38 }, flair: { picked: 20, clear: 14, tied: 0, borders: { rare: 7 }, review_items: 6, subjects: 20 }, t2w: { picked: 37, clear: 15, tied: 0, borders: { too_close: 24 }, review_items: 22, subjects: 37 } } });
  }
  return json(404, { error: `the layout check's engine has no ${path}` });
}) as typeof fetch;

if (!location.hash) location.hash = "#data/datasets";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
