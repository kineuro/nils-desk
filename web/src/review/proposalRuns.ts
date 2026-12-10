// SPDX-License-Identifier: AGPL-3.0-only
// Review / Proposals a card per run (review round, 2026-12-10; Nima: "why
// dont we get them separatly under review?"). The proposals door pooled
// every run of a model into one card, so a run's own answers could not be
// told from the last week's. It now lists the runs that still hold
// proposals (`by_run`, newest first) and the datasets they wait on
// (`by_dataset`), whole whatever the page is narrowed to, and counts its
// rows within a run and a dataset. A run's card says what ran over what and
// when, and a line per axis with its counts and its acts: Review (the grid
// of that run), Commit where anything is sure, and Accept at or above X: the
// unsure answers at or above X in one band accept with no value (each scan
// as its own proposed value), after the commit of the sure ones, followed
// as the grid's band accept is followed. Everything here is pure; the
// components are ProposalRuns.tsx.

import { door, type JobRow, type Json } from "../ask/client";
import { narrow } from "../routes";
import { standingDoors, standingOf, type CommitAnswer, type Standing } from "./modelFamily";
import { bandQueuedOf, bandResultOf, grid, refusedWords, type BandQueued, type ValueCount } from "./proposalGrid";
import { jobOver, sortedLine } from "./resort";
import { scopeOf, scopePhrase, type Scope } from "./scope";
import { axisTitle, modelWords } from "./work";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const obj = (v: unknown): Json | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null);
const count = (v: unknown): number => num(v) ?? 0;
const nf = (v: number) => v.toLocaleString("en-US");

/** A model as a run names it: its id and name@version. */
export interface RunModel {
  id: number;
  label: string;
}

/** One axis of a run: its model, the lowest threshold it staged at, and its scans sure, unsure and asked in a campaign. */
export interface RunAxis {
  axis: string;
  model: RunModel;
  threshold: number | null;
  /** Sure: staged at or above the threshold, the commit's. */
  staged: number;
  /** Unsure: below it, not decided, asked by no open campaign. */
  below: number;
  /** Unsure and asked by an open campaign already. */
  asked: number;
}

/** A pipeline run that still holds proposals, as `by_run` lists it. */
export interface RunEntry {
  run: number;
  /** The run's pipeline as name@version; null where the registry holds no row of the run. */
  pipeline: string | null;
  /** The model with the most scans in the run. */
  model: RunModel | null;
  axes: RunAxis[];
  /** The datasets holding its scans, the most first. */
  datasets: string[];
  started: string | null;
  finished: string | null;
  staged: number;
  below: number;
  asked: number;
}

/** A dataset whose scans proposals wait on, as `by_dataset` lists it. */
export interface DatasetEntry {
  name: string;
  staged: number;
  below: number;
  asked: number;
  /** Every scan of it that waits, each once: a scan sure on one axis and unsure on another is one scan. */
  scans: number;
}

/** The proposals door's answer: the rows within the filter, and the runs and datasets whole; `runs` null for an engine before the review round. */
export interface ProposalsDoc {
  rows: Standing[];
  runs: RunEntry[] | null;
  datasets: DatasetEntry[] | null;
  /** What the engine says it narrowed to; null for an engine that does not say. */
  filter: { run: number | null; dataset: string | null } | null;
}

function modelOf(v: unknown): RunModel | null {
  const m = obj(v);
  const id = num(m?.id);
  if (!m || id === null) return null;
  return { id, label: str(m.label) ?? String(id) };
}

function axisOf(v: unknown, model: RunModel | null): RunAxis | null {
  const a = obj(v);
  const axis = str(a?.axis);
  if (!a || axis === null) return null;
  const m = modelOf(a.model) ?? model;
  if (!m) return null;
  return { axis, model: m, threshold: num(a.threshold), staged: count(a.staged), below: count(a.below), asked: count(a.asked) };
}

/** One entry of `by_run`, read evenly: a field an engine does not send reads as nothing; one without a run id is dropped. */
export function runOf(v: unknown): RunEntry | null {
  const r = obj(v);
  const run = num(r?.run);
  if (!r || run === null) return null;
  const model = modelOf(r.model);
  const axes = (Array.isArray(r.axes) ? r.axes : []).map((a) => axisOf(a, model)).filter((a): a is RunAxis => a !== null);
  return {
    run,
    pipeline: str(r.pipeline),
    model: model ?? axes[0]?.model ?? null,
    axes,
    datasets: Array.isArray(r.datasets) ? r.datasets.filter((d): d is string => typeof d === "string" && d !== "") : [],
    started: str(r.started_at),
    finished: str(r.finished_at),
    staged: count(r.staged),
    below: count(r.below),
    asked: count(r.asked),
  };
}

/** One dataset of the door's list; its scans as the engine counts them, each once, or its three counts added where it does not. */
function datasetOf(v: unknown): DatasetEntry[] {
  const d = obj(v);
  const name = str(d?.name);
  if (!d || !name) return [];
  const staged = count(d.staged);
  const below = count(d.below);
  const asked = count(d.asked);
  return [{ name, staged, below, asked, scans: num(d.scans) ?? staged + below + asked }];
}

/** The proposals door's answer in one shape. */
export function proposalsDocOf(raw: Json): ProposalsDoc {
  const f = obj(raw.filter);
  return {
    rows: Array.isArray(raw.proposals) ? raw.proposals.map(standingOf).filter((s): s is Standing => s !== null) : [],
    runs: Array.isArray(raw.by_run) ? raw.by_run.map(runOf).filter((r): r is RunEntry => r !== null) : null,
    datasets: Array.isArray(raw.by_dataset) ? raw.by_dataset.flatMap((d) => datasetOf(d)) : null,
    filter: f ? { run: num(f.run), dataset: str(f.dataset) } : null,
  };
}

/** What waits on a dataset for a person in Proposals: its scans with a sure answer to commit, an unsure one to read or one a campaign asks, each once. */
export function waitingOf(d: Pick<DatasetEntry, "scans">): number {
  return d.scans;
}

/** How many run cards show before the fold. */
export const RUNS_SHOWN = 5;

/** The runs the page draws a card of, newest first as the door lists them: those holding anything, on the dataset where one is chosen. */
export function runsShown(runs: RunEntry[], dataset: string | null): RunEntry[] {
  return runs.filter((r) => r.staged + r.below + r.asked > 0 && (dataset === null || r.datasets.includes(dataset)));
}

/** Whether a run's own counts are the dataset's: a run over the chosen dataset alone, or no dataset chosen. A run over others too is counted again within it. */
export function countsWhole(r: RunEntry, dataset: string | null): boolean {
  return dataset === null || (r.datasets.length === 1 && r.datasets[0] === dataset);
}

/** A run's axes as the rows of the door narrowed to the run and the dataset count them: each axis's row, or nothing waiting. */
export function axesWithin(r: RunEntry, rows: Standing[]): RunAxis[] {
  return r.axes.map((a) => {
    const row = rows.find((s) => s.model.id === a.model.id && s.axis === a.axis);
    return { ...a, staged: row?.staged.stacks ?? 0, below: row?.below.stacks ?? 0, asked: row?.asked.stacks ?? 0 };
  });
}

/** The axes a card draws a line of: those holding anything. */
export function axesShown(axes: RunAxis[]): RunAxis[] {
  return axes.filter((a) => a.staged + a.below + a.asked > 0);
}

// ------------------------------------------------------------ the card's words

const splitLabel = (label: string): [string, string] => {
  const at = label.lastIndexOf("@");
  return at > 0 ? [label.slice(0, at), label.slice(at + 1)] : [label, ""];
};

/** A model by its family, as a run's title says it: "Body part", "Post-contrast", "System 1", or its own name. */
export function familyWords(label: string): string {
  const [name, version] = splitLabel(label);
  const w = modelWords({ model: { id: 0, name, version }, label });
  return w.endsWith(" model") ? w.slice(0, -" model".length) : w;
}

/** The datasets a run read, briefly: `study-a`, `study-a and study-b`, `study-a and 2 more`. */
export function overWords(datasets: string[]): string {
  if (datasets.length <= 1) return datasets[0] ?? "";
  if (datasets.length === 2) return `${datasets[0]} and ${datasets[1]}`;
  return `${datasets[0]} and ${datasets.length - 1} more`;
}

/** What ran and over what: `Body part · study-a`. */
export function runTitle(r: RunEntry): string {
  const what = r.model ? familyWords(r.model.label) : (r.pipeline ?? `Run ${r.run}`);
  const over = overWords(r.datasets);
  return over ? `${what} · ${over}` : what;
}

/** The registry's own names under the title: `bodypart-fusion@r7 · run 222`. */
export function runSub(r: RunEntry): string {
  const name = r.model?.label ?? r.pipeline;
  return name ? `${name} · run ${r.run}` : `run ${r.run}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** When a run started, on the person's clock: `10 Dec 15:57`, with the year where it is not this one; nothing where unknown. */
export function runWhen(iso: string | null, now = new Date()): string {
  if (!iso) return "";
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  const hm = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
  const year = t.getFullYear() !== now.getFullYear() ? ` ${t.getFullYear()}` : "";
  return `${t.getDate()} ${MONTHS[t.getMonth()]}${year} ${hm}`;
}

/** An axis line's counts: `16 unsure · 3 sure`, and `· 4 in a campaign` where an open campaign asks some. */
export function axisCounts(a: Pick<RunAxis, "staged" | "below" | "asked">): string {
  const parts: string[] = [];
  if (a.below > 0) parts.push(`${nf(a.below)} unsure`);
  if (a.staged > 0) parts.push(`${nf(a.staged)} sure`);
  if (a.asked > 0) parts.push(`${nf(a.asked)} in a campaign`);
  return parts.length > 0 ? parts.join(" · ") : "nothing waits";
}

/** A run's axis as the standing's dialogs and doors take it: the model, the axis, its threshold, and its sure ones as what a commit takes. */
export function axisStanding(r: Pick<RunEntry, "run">, a: RunAxis): Standing {
  const [name, version] = splitLabel(a.model.label);
  return {
    model: { id: a.model.id, name, version },
    label: a.model.label,
    axis: a.axis,
    threshold: a.threshold,
    staged: { groups: 0, stacks: a.staged },
    held: { groups: 0, stacks: 0 },
    commit: { groups: 0, stacks: a.staged },
    drifted: 0,
    below: { groups: 0, stacks: a.below },
    pace: null,
    asked: { groups: 0, stacks: a.asked },
    campaigns: [],
    name: `${name}-${a.axis}-run-${r.run}`,
  };
}

// ------------------------------------------------------------ accept at or above X

/** What a number X would write, read from the scans door with `min` = X within the filter: the unsure scans at or above it, per value, most first. */
export interface Preview {
  x: number;
  values: ValueCount[];
  total: number;
}

/** How long the number waits for the person to stop typing before the preview is read again. */
export const PREVIEW_WAIT_MS = 300;

/**
 * The highest X the line takes: the threshold. The sure answers are all at or above it and the commit takes them
 * whole, so an X above it would commit answers below X; at or under it, "at or above X" holds for every answer
 * written. A model that names no threshold takes up to 1.
 */
export function xMax(threshold: number | null): number {
  return threshold === null ? 1 : Math.min(1, Math.max(0, threshold));
}

/** X as the number shows it and the confirm says it: `0.80`, and three places where it has them, `0.897`. */
export function xWords(x: number): string {
  const two = x.toFixed(2);
  return Math.abs(Number(two) - x) < 1e-9 ? two : String(Number(x.toFixed(3)));
}

/** The number a line starts at: the model's threshold, else 0.90. */
export function xStart(threshold: number | null): number {
  return threshold ?? 0.9;
}

/** The number as typed: X from 0 to the line's highest, held to three places; null for anything else. */
export function xOf(text: string, max: number): number | null {
  if (text.trim() === "") return null;
  const x = Number(text);
  if (!Number.isFinite(x) || x < 0 || x > max + 1e-9) return null;
  return Number(x.toFixed(3));
}

export const atOrAboveDoors = {
  /** The unsure scans at or above X within the filter, per value: one scan's page, for its counts. */
  preview: (s: Pick<Standing, "model" | "axis">, scope: Scope, x: number): Promise<Preview> =>
    grid.scans(s.model.id, s.axis, { value: null, min: x, max: null, size: 1, ...scope }, 1, 1).then((p) => ({ x, values: p.values.filter((v) => v.count > 0), total: p.total })),
  /** The band accept with no value: every unsure scan at or above X within the filter, each as its own proposed value. */
  band: (body: AtOrAboveBody) => door<Json>("POST", "/api/review/proposals/accept-band", body).then(bandQueuedOf),
};

/** The band door's body with no value (contract section 5): `count` is the band's total over every value, the page's guard. */
export interface AtOrAboveBody extends Json {
  model: string;
  axis: string;
  run?: number;
  dataset?: string;
  min: number;
  count: number;
  except: number[];
}

export function atOrAboveBody(s: Pick<Standing, "model" | "axis">, scope: Scope, p: Preview): AtOrAboveBody {
  return { model: String(s.model.id), axis: s.axis, ...scopeOf(scope), min: p.x, count: p.total, except: [] };
}

/** What the line's button writes in all: the unsure answers at or above X and the sure ones. */
export function atOrAboveCount(p: Preview | null, sure: number): number {
  return (p?.total ?? 0) + sure;
}

const answers = (k: number) => (k === 1 ? "answer" : "answers");

/** The values in words, most first: `7 neck, 6 brain-neck, 2 spine`. */
export function valuesWords(values: ValueCount[]): string {
  return values.map((v) => `${nf(v.count)} ${v.value}`).join(", ");
}

/**
 * The confirm's one paragraph: exactly what is written, in the person's name. "Accept 15 answers of
 * bodypart-fusion@r7 on body part from run 222 at or above 0.80: 7 neck, 6 brain-neck, 2 spine. The model's
 * probability is kept beside each. The 3 it was sure of are committed too." Where nothing unsure is at or above X,
 * the commit of the sure ones alone.
 */
export function atOrAboveConfirm(s: Pick<Standing, "label" | "axis">, scope: Scope, p: Preview, sure: number): string {
  const where = scopePhrase(scope);
  const of = `of ${s.label} on ${axisTitle(s.axis).toLowerCase()}${where ? ` ${where}` : ""}`;
  if (p.total > 0) {
    const commit = sure > 0 ? ` The ${nf(sure)} it was sure of ${sure === 1 ? "is" : "are"} committed too.` : "";
    return `Accept ${nf(p.total)} ${answers(p.total)} ${of} at or above ${xWords(p.x)}: ${valuesWords(p.values)}. The model's probability is kept beside each.${commit}`;
  }
  return `Commit the ${nf(sure)} ${answers(sure)} ${of} it was sure of. No unsure answer is at or above ${xWords(p.x)}.`;
}

/** The confirm's button: `Accept 15`, or `Commit 3` where only the sure ones are written. */
export function atOrAboveButton(p: Preview, sure: number): string {
  return p.total > 0 ? `Accept ${nf(p.total)}` : `Commit ${nf(sure)}`;
}

/** What the two calls did: the commit's answer where anything was sure, the band's where anything unsure was at or above X, and the band's refusal once the commit went. */
export interface AtOrAboveDone {
  committed: CommitAnswer | null;
  queued: BandQueued | null;
  refused: { words: string; stale: boolean } | null;
}

/**
 * The accept at or above X (contract section 12): the commit by filter first where anything is sure, then the band
 * accept with no value where anything unsure is at or above X. A refusal of the commit is the confirm's (nothing was
 * written); a refusal of the band after the commit went is said beside what the commit did.
 */
export async function acceptAtOrAbove(s: Standing, scope: Scope, p: Preview, sure: number, anyway = false): Promise<AtOrAboveDone> {
  const committed = sure > 0 ? await standingDoors.commit(s, scope, anyway) : null;
  if (p.total === 0) return { committed, queued: null, refused: null };
  try {
    return { committed, queued: await atOrAboveDoors.band(atOrAboveBody(s, scope, p)), refused: null };
  } catch (e: unknown) {
    if (committed === null) throw e;
    return { committed, queued: null, refused: refusedWords(e) };
  }
}

/** An accept at or above X the page sent and follows. */
export interface AtOrAboveSent {
  s: Standing;
  scope: Scope;
  preview: Preview;
  sure: number;
  done: AtOrAboveDone;
}

type JobLike = Pick<JobRow, "state" | "progress" | "error" | "result">;

/** The decisions a band's job wrote per value, as its result says them (`values`, a list or a map); null where it says none. */
export function valuesDecided(result: Json | null | undefined): ValueCount[] | null {
  const v = result?.values;
  if (Array.isArray(v)) {
    const out = v.flatMap((x) => (str(obj(x)?.value) ? [{ value: (x as Json).value as string, count: count((x as Json).count ?? (x as Json).decided) }] : []));
    return out.length > 0 ? out.filter((x) => x.count > 0).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)) : null;
  }
  const m = obj(v);
  if (!m) return null;
  const out = Object.entries(m).flatMap(([value, c]) => (num(c) !== null && (c as number) > 0 ? [{ value, count: c as number }] : []));
  return out.length > 0 ? out.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)) : null;
}

/** How far the band's job is: `12 of 15 accepted`, or where it stopped and that what was written stands. */
function acceptingWords(job: JobLike, stacks: number): string {
  const p = (job.progress ?? {}) as { done?: unknown; of?: unknown };
  const of = typeof p.of === "number" ? p.of : stacks;
  const done = typeof p.done === "number" ? p.done : 0;
  switch (job.state) {
    case "failed": {
      const why = job.error ?? ((job.result ?? {}) as { words?: unknown }).words;
      return `stopped at ${nf(done)} of ${nf(of)}${typeof why === "string" && why ? `: ${why}` : ""}; what was written stands`;
    }
    case "cancelled":
      return `stopped at ${nf(done)} of ${nf(of)}; what was written stands`;
    case "queued":
      return `${nf(done)} of ${nf(of)} accepted · waiting for a worker`;
    default:
      return `${nf(done)} of ${nf(of)} accepted`;
  }
}

/**
 * The page's line while it follows the accept at or above: what the commit did, then the band's job as the grid's
 * band accept is followed, then the re-sort its result names. "Committed 3 body part answers · accepting 15 more in
 * your name · 12 of 15 accepted (job 812)", then "Committed 3 body part answers · accepted 15 more in your name (7
 * neck, 6 brain-neck, 2 spine) · 15 of 15 sorted again". Without a commit the band leads: "Accepting 15 body part
 * answers in your name · ...".
 */
export function atOrAboveLine(a: AtOrAboveSent, job: JobLike | null, resort: JobLike | null): string {
  const axis = axisTitle(a.s.axis).toLowerCase();
  const parts: string[] = [];
  const committed = a.done.committed !== null;
  if (committed) parts.push(`Committed ${nf(a.sure)} ${axis} ${answers(a.sure)}`);
  if (a.done.refused) {
    parts.push(a.done.refused.words);
    return parts.join(" · ");
  }
  const q = a.done.queued;
  if (!q) return parts.join(" · ");
  const stacks = q.stacks || a.preview.total;
  const what = committed ? `${nf(stacks)} more` : `${nf(stacks)} ${axis} ${answers(stacks)}`;
  const verb = (w: string) => (committed ? w : `${w.charAt(0).toUpperCase()}${w.slice(1)}`);
  if (!job || job.state !== "done") {
    parts.push(`${verb("accepting")} ${what} in your name`);
    if (job) parts.push(`${acceptingWords(job, stacks)}${jobOver(job.state) || q.job === null ? "" : ` (job ${q.job})`}`);
    else if (q.job !== null) parts.push(`job ${q.job}`);
    return parts.join(" · ");
  }
  const r = bandResultOf(job.result);
  const values = valuesDecided(job.result) ?? a.preview.values;
  const wrote = committed ? `${nf(r.decided)} more` : `${nf(r.decided)} ${axis} ${answers(r.decided)}`;
  parts.push(`${verb("accepted")} ${wrote} in your name${values.length > 0 ? ` (${valuesWords(values)})` : ""}`);
  if (r.keptDecided > 0) parts.push(`${nf(r.keptDecided)} ${r.keptDecided === 1 ? "keeps" : "keep"} a person's decision`);
  if (r.closed > 0) parts.push(`${nf(r.closed)} ${r.closed === 1 ? "question" : "questions"} closed`);
  if (r.resort?.job) parts.push(`${sortedLine(resort ?? { state: "queued", progress: null, error: null, result: null }, r.resort.stacks || r.decided)}${resort && jobOver(resort.state) ? "" : ` (job ${r.resort.job})`}`);
  else if (r.resort && r.resort.state === "done" && r.decided > 0) parts.push("sorted again");
  return parts.join(" · ");
}

// ------------------------------------------------------------ a dataset's model steps on Data

/** The axes each model step of a dataset proposes on: the body part with its coarse region, and post-contrast. */
export const STEP_AXES = { body_part: ["body_part", "body_region"], post_contrast: ["post_contrast"] } as const;

/**
 * How many of a dataset's scans wait in Proposals for each model step: its sure answers to commit and its unsure
 * ones to read, the most any of the step's axes holds (a scan's body part and region are one answer to a person).
 * Nothing from an engine that did not narrow its answer to the dataset: its rows are every dataset's.
 */
export function waitingByStep(doc: ProposalsDoc, dataset: string): Partial<Record<keyof typeof STEP_AXES, number>> {
  if (doc.filter?.dataset !== dataset) return {};
  const out: Partial<Record<keyof typeof STEP_AXES, number>> = {};
  for (const [step, axes] of Object.entries(STEP_AXES) as [keyof typeof STEP_AXES, readonly string[]][]) {
    const most = Math.max(0, ...axes.map((axis) => doc.rows.filter((s) => s.axis === axis).reduce((t, s) => t + s.staged.stacks + s.below.stacks + s.asked.stacks, 0)));
    if (most > 0) out[step] = most;
  }
  return out;
}

// ------------------------------------------------------------ the door

export const proposalsDoors = {
  /** The standing within a run and a dataset where named, with every run and every dataset whole. */
  read: (scope?: Scope): Promise<ProposalsDoc> => door<Json>("GET", narrow("/api/review/proposals", scopeOf(scope))).then(proposalsDocOf),
};
