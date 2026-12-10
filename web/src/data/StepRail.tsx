// SPDX-License-Identifier: AGPL-3.0-only
// The rail of where a dataset or a cohort is (Wave 7a, the design of
// 2026-10-09): a node a step with its name, what it did and when, the line
// between them filled as far as it got, the running step marked. A rail of
// more than six steps (body part and post-contrast among them) folds to four
// to a row on a narrower window. A step that waits on a person says so and is
// marked next; the one a dataset opens in place (its pseudonymise step) is a
// button that opens and closes it. Body part and post-contrast carry their Run
// (record 56), held with its reason behind a "?" where the engine would refuse it;
// main scans their Run, a link to their page and a line of help (2026-10-11).
// A model step whose answers wait for a person in Review / Proposals says how
// many, as a link of its own above the Run row (review round, 2026-12-10).

import type React from "react";
import { Hint } from "../ui/Hint";
import { stepWords, type StepName, type SummaryStep } from "./summary";

/** What a step says instead of its counts while it waits on a person, and that it is next. */
export type StepSays = Partial<Record<StepName, { what: string; when: string; next: boolean }>>;

/** The step the rail opens in place, whether it is open, and what opens it. */
export interface StepPick {
  step: StepName;
  open: boolean;
  /** The id of what it opens, for the button's aria-controls. */
  controls?: string;
  onPick: () => void;
}

/** A step's Run: its label, whether a press does nothing now and why, and what a press does. */
export interface StepRunOffer {
  label: string;
  disabled: boolean;
  why: string | null;
  onRun: () => void;
  /** 2026-11-05: a press opens what the run would go over under the rail; whether that is open now. */
  open?: boolean;
}

/** What else a step offers beside its Run: a link to its own page, and one line of help behind a "?". */
export interface StepMore {
  link: { label: string; href: string } | null;
  help: string;
}

/** A model step's answers that wait for a person elsewhere: how many, as a link there (`16 wait in Proposals`). */
export interface StepWaits {
  label: string;
  href: string;
}

export function StepRail({
  steps,
  now,
  says,
  pick,
  run,
  more,
  waits,
}: {
  steps: SummaryStep[];
  now: number;
  says?: StepSays;
  pick?: StepPick | null;
  run?: Partial<Record<StepName, StepRunOffer>>;
  more?: Partial<Record<StepName, StepMore>>;
  waits?: Partial<Record<StepName, StepWaits>>;
}) {
  const at = new Date(now);
  return (
    <ol className={steps.length > 6 ? "dp-steps many" : "dp-steps"} style={{ "--steps": steps.length } as React.CSSProperties}>
      {steps.map((st, i) => {
        const own = stepWords(st, at);
        const said = says?.[st.step];
        const w = said ? { ...own, what: said.what, when: said.when } : own;
        const picked = pick?.step === st.step ? pick : null;
        const offer = run?.[st.step];
        const also = more?.[st.step];
        const wait = waits?.[st.step];
        const hint = offer?.why ?? (offer || also?.link ? also?.help : null) ?? null;
        const cls = ["dp-step", st.state, said?.next ? "next" : null, picked?.open ? "open" : null].filter(Boolean).join(" ");
        return (
          <li key={st.step} className={cls} aria-current={st.state === "running" ? "step" : said?.next ? "step" : undefined} title={w.hint}>
            <span className="dp-step-mark" aria-hidden="true">
              <span className="node" />
              {i < steps.length - 1 && <span className="link" />}
            </span>
            {picked ? (
              <button type="button" className="dp-step-title dp-step-pick" aria-expanded={picked.open} aria-controls={picked.controls} onClick={picked.onPick}>
                {w.title}
              </button>
            ) : (
              <span className="dp-step-title">{w.title}</span>
            )}
            <span className="dp-step-what">{w.what}</span>
            <span className={w.now || said?.next ? "dp-step-when now" : "dp-step-when"}>{w.when || " "}</span>
            {wait && (
              <a className="dp-step-waits" href={wait.href}>
                {wait.label}
              </a>
            )}
            {(offer || also?.link) && (
              <span className="dp-step-run">
                {offer && (
                  <button type="button" className="button secondary small" disabled={offer.disabled} aria-expanded={offer.open} onClick={offer.onRun}>
                    {offer.label}
                  </button>
                )}
                {also?.link && <a href={also.link.href}>{also.link.label}</a>}
                {hint && <Hint text={hint} />}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
