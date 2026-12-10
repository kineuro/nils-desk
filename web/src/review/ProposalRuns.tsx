// SPDX-License-Identifier: AGPL-3.0-only
// Review / Proposals a card per run (review round, 2026-12-10): the dataset
// choice above the page, the run cards newest first (five, the rest under a
// fold), and the accept at or above X on a run's axis line and on a model's
// card while a dataset is chosen. The words and the doors are
// proposalRuns.ts; the page that holds them is Families.tsx.

import { useEffect, useState } from "react";
import { valueTone } from "../campaigns/values";
import { Wait } from "../ui/Wait";
import type { Standing } from "./modelFamily";
import { gridHref, refusedWords } from "./proposalGrid";
import {
  axesShown,
  axesWithin,
  axisCounts,
  axisStanding,
  countsWhole,
  PREVIEW_WAIT_MS,
  proposalsDoors,
  RUNS_SHOWN,
  runSub,
  runTitle,
  runWhen,
  waitingOf,
  xMax,
  xOf,
  xStart,
  xWords,
  atOrAboveDoors,
  type DatasetEntry,
  type Preview,
  type RunAxis,
  type RunEntry,
} from "./proposalRuns";
import { proposalsHref, type Scope } from "./scope";
import { axisTitle } from "./work";
import "../campaigns/campaigns.css";
import "./proposalRuns.css";

const n = (v: number) => v.toLocaleString("en-US");

/** The dataset choice above the page: All datasets, then each dataset proposals wait on, with what waits there. */
export function DatasetChoice({ datasets, chosen }: { datasets: DatasetEntry[]; chosen: string | null }) {
  // a dataset chosen by its address stays offered while nothing waits on it any more
  const list = chosen !== null && !datasets.some((d) => d.name === chosen) ? [...datasets, { name: chosen, staged: 0, below: 0, asked: 0, scans: 0 }] : datasets;
  return (
    <div className="chips pr-datasets" role="group" aria-label="Dataset">
      <a className={chosen === null ? "opt on" : "opt"} href={proposalsHref()} aria-current={chosen === null ? "page" : undefined}>
        All datasets
      </a>
      {list.map((d) => (
        <a key={d.name} className={d.name === chosen ? "opt on" : "opt"} href={proposalsHref(d.name)} aria-current={d.name === chosen ? "page" : undefined}>
          {d.name}
          <b>{n(waitingOf(d))}</b>
        </a>
      ))}
    </div>
  );
}

/** What a run's axis line may do: read the grid, commit, and accept at or above. */
export interface RunActs {
  review: boolean;
  commit: boolean;
  accept: boolean;
}

/** The run cards: the five newest, the rest under a fold drawn only once opened. */
export function RunCards({ runs, dataset, acts, onCommit, onAccept }: { runs: RunEntry[]; dataset: string | null; acts: RunActs; onCommit: (s: Standing, scope: Scope) => void; onAccept: (s: Standing, scope: Scope, p: Preview, sure: number) => void }) {
  const [older, setOlder] = useState(false);
  const shown = runs.slice(0, RUNS_SHOWN);
  const rest = runs.slice(RUNS_SHOWN);
  const card = (r: RunEntry) => <RunCard key={r.run} r={r} dataset={dataset} acts={acts} onCommit={onCommit} onAccept={onAccept} />;
  return (
    <>
      {shown.map(card)}
      {rest.length > 0 && (
        <details className="pr-older" onToggle={(e) => setOlder((e.target as HTMLDetailsElement).open)}>
          <summary>Older runs ({n(rest.length)})</summary>
          {older && <div className="stack roomy">{rest.map(card)}</div>}
        </details>
      )}
    </>
  );
}

/** One run: what ran over what, when, and a line per axis. Under a dataset, a run over others too is counted again within it. */
export function RunCard({ r, dataset, acts, onCommit, onAccept }: { r: RunEntry; dataset: string | null; acts: RunActs; onCommit: (s: Standing, scope: Scope) => void; onAccept: (s: Standing, scope: Scope, p: Preview, sure: number) => void }) {
  const whole = countsWhole(r, dataset);
  // a run over this dataset alone is counted by the run itself, always as last read; one over others too is read within it
  const [within, setWithin] = useState<{ axes: RunAxis[] | null; failed: string | null; since: number }>(() => ({ axes: null, failed: null, since: Date.now() }));
  useEffect(() => {
    if (whole) return;
    let alive = true;
    proposalsDoors.read({ run: r.run, dataset }).then(
      (doc) => alive && setWithin({ axes: axesWithin(r, doc.rows), failed: null, since: Date.now() }),
      (e: unknown) => alive && setWithin((was) => ({ ...was, failed: refusedWords(e).words })),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one read per run and dataset
  }, [r.run, dataset, whole]);
  const scope: Scope = { run: r.run, ...(dataset ? { dataset } : {}) };
  const counted = whole ? r.axes : within.axes;
  const failed = whole ? null : within.failed;
  const axes = counted ? axesShown(counted) : [];
  const when = runWhen(r.started);
  return (
    <article className="panel card run-card" aria-label={`Run ${r.run}`} data-run={r.run}>
      <div className="row card-head">
        <h2>{runTitle(r)}</h2>
        {when && <span className="meta run-when">{when}</span>}
      </div>
      <span className="meta path run-sub">{runSub(r)}</span>
      {failed && <p className="warn">{failed}</p>}
      {!counted && !failed && <Wait phase="counting the run in the dataset" since={within.since} size="line" />}
      {counted && axes.length === 0 && <p className="meta">Nothing waits{dataset ? ` in ${dataset}` : ""}.</p>}
      {axes.length > 0 && (
        <div className="run-axes">
          {axes.map((a) => {
            const s = axisStanding(r, a);
            return (
              <div key={`${a.model.id}|${a.axis}`} className="run-axis" data-axis={a.axis}>
                <span className="run-axis-name">{axisTitle(a.axis)}</span>
                <span className="meta run-axis-counts">{axisCounts(a)}</span>
                <span className="row actions run-axis-acts">
                  {acts.review && a.below > 0 && (
                    <a className="button" href={gridHref(a.model.id, a.axis, scope)}>
                      Review
                    </a>
                  )}
                  {a.staged > 0 && (
                    <button type="button" className="button secondary" disabled={!acts.commit} onClick={() => onCommit(s, scope)}>
                      Commit {n(a.staged)}
                    </button>
                  )}
                </span>
                {acts.accept && (a.staged === 0 || acts.commit) && (a.below > 0 || a.staged > 0) && <AtOrAbove s={s} scope={scope} sure={a.staged} onAsk={(p) => onAccept(s, scope, p, a.staged)} />}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

/**
 * Accept at or above X: the number, starting at the model's threshold and held to it; beside it, live, what it would
 * write (the unsure scans at or above X per value, from the scans door's counts, and the sure ones the commit takes);
 * the button opens the confirm. The card's own counts are never changed by it.
 */
export function AtOrAbove({ s, scope, sure, onAsk }: { s: Pick<Standing, "model" | "axis" | "threshold">; scope: Scope; sure: number; onAsk: (p: Preview) => void }) {
  const max = xMax(s.threshold);
  const [text, setText] = useState(() => xWords(Math.min(max, xStart(s.threshold))));
  const x = xOf(text, max);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  useEffect(() => {
    if (x === null) return;
    let alive = true;
    setReading(true);
    // the first read at once, then one once the person stops typing
    const timer = setTimeout(
      () =>
        atOrAboveDoors.preview(s, scope, x).then(
          (p) => {
            if (!alive) return;
            setPreview(p);
            setFailed(null);
            setReading(false);
          },
          (e: unknown) => {
            if (!alive) return;
            setFailed(refusedWords(e).words);
            setReading(false);
          },
        ),
      preview === null ? 0 : PREVIEW_WAIT_MS,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the number, the model, the axis and the scope are what read again
  }, [x, s.model.id, s.axis, scope.run, scope.dataset]);
  const ready = preview !== null && x !== null && preview.x === x && !reading;
  const names = preview ? preview.values.map((v) => v.value).sort((a, b) => a.localeCompare(b)) : [];
  const writes = ready ? preview.total + sure : 0;
  return (
    <div className="pr-above" role="group" aria-label={`Accept ${axisTitle(s.axis).toLowerCase()} at or above`}>
      <button type="button" className="button secondary" disabled={!ready || writes === 0} onClick={() => preview && onAsk(preview)}>
        Accept at or above
      </button>
      <span className="input pr-x">
        <input type="number" inputMode="decimal" min={0} max={max} step={0.01} value={text} aria-label="Probability at or above" aria-invalid={x === null || undefined} onChange={(e) => setText(e.target.value)} />
      </span>
      <span className={reading ? "pr-preview reading" : "pr-preview"} role="status" aria-busy={reading || undefined}>
        {x === null ? (
          <span className="meta">from 0 to {xWords(max)}</span>
        ) : failed ? (
          <span className="warn">{failed}</span>
        ) : (
          preview && (
            <>
              {preview.values.map((v) => (
                <span key={v.value} className="value-tag" {...valueTone(names, v.value)}>
                  {n(v.count)} {v.value}
                </span>
              ))}
              {sure > 0 && <span className="meta">{preview.values.length > 0 ? "· " : ""}{n(sure)} sure</span>}
              {preview.total === 0 && sure === 0 && <span className="meta">nothing at or above</span>}
            </>
          )
        )}
      </span>
    </div>
  );
}
