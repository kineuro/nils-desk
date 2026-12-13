// SPDX-License-Identifier: AGPL-3.0-only
// The reader's parts (record 48 R1): the suggestion filled in with the
// candidates where the two systems differ, the evidence one line per axis
// beside the picture (record 55 H5), the pace counter, and the order toggle. Terse
// (record 27), theme tokens only, every act a key.

import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { valueWords, type Asked, type AskedCandidate } from "../review/asked";
import { CandidateList } from "../review/CandidateList";
import type { ReviewItem } from "../ops/client";
import type { HeaderDoc } from "./client";
import { comboWords, findCombos, hitWords, type Combination, type Vocabulary } from "./lookup";
import { CANDIDATE_KEYS, compactLine, consensusOf, fieldMark, headerLines, lineWords, markedPieces, paceWords, partPieces, reasonLines, suggestionWords, verifyWords, type AxisLine, type HeaderLine, type HeaderMarks, type MarkedPiece, type Order, type Pace, type PlacedReason, type RaterStats as RaterStatsDoc, type Reason, type ReasonLine, type Suggestion } from "./reader";

/** The suggestion as a line, and the legal candidates, each with its key, where the systems differ. */
export function SuggestionBar({ s, chosen, onChoose, busy, words = null }: { s: Suggestion; chosen: AskedCandidate | null; onChoose: (c: AskedCandidate) => void; busy: boolean; words?: string | null }) {
  // who suggested it (record 50): "agreed" only where two voices or more say it and none differs
  const stand = s.by ? (s.differ.length > 0 ? "differ" : consensusOf(s)) : s.differ.length === 0 ? "agree" : "differ";
  // a verify item (record 58 P1) says what to do, not who proposed it
  const tag = words !== null ? ["tag", "filled in"] : stand === "agree" ? ["tag ok", "agreed"] : stand === "differ" ? ["tag caution", "differ"] : ["tag", "suggested"];
  const said = words ?? suggestionWords(s);
  return (
    <div className={`suggest ${stand}`} role="status" aria-live="polite" title={said}>
      <p className="suggest-words">
        <span className={tag[0]}>{tag[1]}</span> {said}
      </p>
      {s.differ.length > 0 && s.offered.length > 0 && <CandidateList asked={askedOf(s)} chosen={chosen} keys={CANDIDATE_KEYS} onChoose={onChoose} onNone={null} busy={busy} bare />}
    </div>
  );
}

/**
 * Two sources' answers on a verify item where they differ (record 58 P1), as
 * A and B, unlabelled: no author, no probability, only the values of the
 * axes they differ on; the rest is filled in on the rows. The reader picks
 * one (z, x) or neither and chooses on the rows. Since 2026-12-12 each side
 * shows its own reason under its value, with the labels the rows use, and
 * never says whose it is.
 */
export function AbBar({ s, chosen, onChoose, busy, reasons = null, compact = false }: { s: Suggestion; chosen: 0 | 1 | null; onChoose: (i: 0 | 1) => void; busy: boolean; reasons?: [PlacedReason[], PlacedReason[]] | null; compact?: boolean }) {
  if (!s.sides) return null;
  const words = verifyWords(s);
  return (
    <div className="suggest differ ab-bar" role="status" aria-live="polite">
      <p className="suggest-words" title={words}>
        <span className="tag caution">A or B</span> {words}
      </p>
      <div className="ab-sides" role="group" aria-label="A or B">
        {s.sides.map((side, i) => {
          const own = reasons?.[i] ?? [];
          return (
            <div key={i} className={chosen === i ? "ab-choice on" : "ab-choice"} data-reason-ids={own.length > 0 ? own.map((p) => p.id).join(" ") : undefined}>
              <button type="button" className={chosen === i ? "opt on ab-side" : "opt ab-side"} aria-pressed={chosen === i} disabled={busy} onClick={() => onChoose(i === 0 ? 0 : 1)}>
                <kbd>{CANDIDATE_KEYS[i]}</kbd>
                <b>{i === 0 ? "A" : "B"}</b>
                {Object.entries(side).map(([axis, v]) => (
                  <span key={axis} className="ab-value">
                    {axis} {valueWords(v)}
                  </span>
                ))}
              </button>
              {own.map((p) => (
                <Fragment key={p.id}>
                  {own.length > 1 && <span className="reason-axis">{p.axis}</span>}
                  <ReasonLines r={p.reason} compact={compact} />
                </Fragment>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The reason for one value on a verify item (record 58 P1 as amended
 * 2026-12-12), under its axis's row or its side of an A/B axis: up to four
 * labelled lines, Read, Rule, Said and Means, each only where it has
 * something. Expanded, every line shows, and the whole meaning is a hover or
 * a focus away; compact, one line shows (the Rule's part before its first `; `, else the pack's default,
 * else Said, else Means) and the rest are a hover or a focus on it away.
 * Where the person chose another value than the one it was made for, the
 * lines stay, dimmed, under a note that they are the proposed value's.
 */
export function ReasonLines({ r, compact = false, stale = false }: { r: Reason; compact?: boolean; stale?: boolean }) {
  const lines = reasonLines(r);
  if (lines.length === 0) return null;
  const cls = ["axis-reason", compact ? "compact" : "", stale ? "stale" : ""].filter(Boolean).join(" ");
  const note = stale ? (
    <p className="reason-for">
      for the proposed value <b>{valueWords(r.value)}</b>
    </p>
  ) : null;
  if (!compact)
    return (
      <div className={cls}>
        {note}
        <dl className="reason-lines">
          {lines.map((l) => (
            <ReasonRow key={l.label} l={l} />
          ))}
        </dl>
      </div>
    );
  const one = compactLine(lines)!;
  // the rest a hover or a focus away, each line whole: the whole meaning in place of its first sentence, the whole rule in place of its first part
  const whole = (l: ReasonLine): ReasonLine => (l.whole ? { ...l, text: l.whole, whole: null } : l);
  const rest = lines.filter((l) => l !== one || one.whole).map(whole);
  const folded = one.label === "Rule" && !!one.whole;
  return (
    <div className={cls}>
      {note}
      <dl className="reason-lines">
        <dt>{one.label}</dt>
        <dd>
          {rest.length > 0 ? (
            <Tip tip={<ReasonRows lines={rest} />} className={one.label === "Read" && !one.byDefault ? "reason-read" : folded ? "reason-folded" : undefined}>
              {one.text}
            </Tip>
          ) : (
            <span className={one.label === "Read" && !one.byDefault ? "reason-read" : undefined}>{one.text}</span>
          )}
        </dd>
      </dl>
    </div>
  );
}

function ReasonRows({ lines }: { lines: ReasonLine[] }) {
  return (
    <dl className="reason-lines">
      {lines.map((l, i) => (
        <ReasonRow key={`${l.label}${i}`} l={l} />
      ))}
    </dl>
  );
}

/** One labelled line: the Read line's facts in the header's monospace, the whole text of a Means or a folded Rule line a hover or a focus away. */
function ReasonRow({ l }: { l: ReasonLine }) {
  return (
    <>
      <dt>{l.label}</dt>
      <dd>
        {l.label === "Read" && !l.byDefault ? (
          <span className="reason-read">{l.text}</span>
        ) : l.whole ? (
          <Tip tip={<span className="reason-tip-whole">{l.whole}</span>} className={l.label === "Rule" ? "reason-folded" : undefined}>
            {l.text}
          </Tip>
        ) : (
          l.text
        )}
      </dd>
    </>
  );
}

/**
 * Words with more behind them, a hover or a keyboard focus away (a tooltip,
 * not a title alone): the words take the focus, the tip opens on the pointer
 * or the focus, stays while the pointer is over it, and Escape closes it.
 * The words are described by the tip, so a screen reader says both.
 */
export function Tip({ children, tip, className }: { children: ReactNode; tip: ReactNode; className?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="reason-tip" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <span
        className={className ? `reason-tip-trigger ${className}` : "reason-tip-trigger"}
        tabIndex={0}
        aria-describedby={id}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        {children}
      </span>
      <div role="tooltip" id={id} className="reason-tip-body" hidden={!open}>
        {tip}
      </div>
    </div>
  );
}

/** The candidate list's shape from a suggestion: its offered candidates, the differing axes marked. */
function askedOf(s: Suggestion): Asked {
  return {
    item: null as unknown as ReviewItem,
    stack: null,
    candidates: s.offered,
    dropped: 0,
    rules: {},
    model: null,
    axes: [...s.agreed, ...s.differ],
    certificate: null,
    agree: s.agreed,
    differ: s.differ,
  };
}

/**
 * Why the rules decided, beside the picture and open (record 55 H5): one
 * line per asked axis, the value in force, then what decided it, the flags
 * first, the rule, the header values its clause read and the words it
 * matched; compact, the lines alone, terse. Expanded, under a head naming
 * the pack that judged, a line that needs a look (the systems differ, or the
 * rules voted for more than one value) carries the rest under it: the
 * clause, every vote, the words, System 1's word, the confidence; every
 * other line holds it on hover. An axis where the systems differ is framed
 * in the caution colour, no mark beside it. A blind item has no
 * lines: it shows the file and never the rules' answer (record 48).
 */
export function EvidenceLines({ lines, full = false, pack = null }: { lines: AxisLine[]; full?: boolean; pack?: string | null }) {
  if (lines.length === 0) return null;
  return (
    <section className={full ? "evidence-lines full" : "evidence-lines"} aria-label="why the rules decided">
      {full && (
        <p className="ev-head">
          <span className="ev-title">Why</span>
          {pack && <span className="meta mono">{pack}</span>}
        </p>
      )}
      <ul className="evidence">
        {lines.map((l) => {
          const w = lineWords(l);
          const more = full && needsALook(l);
          return (
            <li key={l.axis} className={l.agree === false ? "ev differ" : "ev"} title={full && !more ? evidenceMoreWords(l).join(" · ") : undefined}>
              <span className="ev-axis">{l.axis}</span>
              <b className="ev-value" title={w.value}>
                {w.value}
              </b>
              <span className="ev-why" title={w.why.join(" · ")}>
                {w.why.length > 0 ? w.why.join(" · ") : "no rule spoke"}
              </span>
              {more && <EvidenceMore l={l} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The rest of an axis's evidence in the expanded view: one small line under it, wrapping where it must. */
export function evidenceMoreWords(l: AxisLine): string[] {
  const more: string[] = [];
  if (l.rule) more.push(`${l.rule_set ? `${l.rule_set}/` : ""}${l.rule}${l.clause ? ` · held: ${l.clause}` : ""}`);
  if (l.votes.length > 0) more.push(`votes ${l.votes.map((v) => `${v.rule} → ${v.value ?? "none"}`).join("; ")}`);
  more.push(`words ${l.words === null ? "not at this detail" : l.words.length > 0 ? l.words.join(", ") : "none matched"}`);
  if (l.model) more.push(`System 1 ${l.model.value ?? "no value"}${l.model.p !== null ? ` · p ${l.model.p.toFixed(2)}` : ""}${l.model.weighed.length > 0 ? ` · weighed ${l.model.weighed.join(", ")}` : ""}`);
  if (l.confidence !== null) more.push(`confidence ${l.confidence.toFixed(2)}`);
  return more;
}

/** A line that needs a look: the systems differ on it, or the rules voted for more than one value. */
export const needsALook = (l: AxisLine): boolean => l.agree === false || new Set(l.votes.map((v) => v.value)).size > 1;

function EvidenceMore({ l }: { l: AxisLine }) {
  return <span className="ev-more">{evidenceMoreWords(l).join(" · ")}</span>;
}

/** The session's pace: decisions and their median time. */
export function PaceCount({ pace }: { pace: Pace }) {
  return (
    <span className="pace meta" aria-label="your pace this session">
      {paceWords(pace)}
      {pace.suggested > 0 && ` · ${pace.changed} of ${pace.suggested} suggestions changed`}
    </span>
  );
}

/** The order the next claims take: by value (what the model is least sure of first) or by position. */
export function OrderToggle({ order, onOrder }: { order: Order; onOrder: (o: Order) => void }) {
  return (
    <span className="chips order-toggle" role="group" aria-label="order">
      {(["value", "position"] as const).map((o) => (
        <button key={o} type="button" className={order === o ? "opt on" : "opt"} aria-pressed={order === o} onClick={() => onOrder(o)} title={o === "value" ? "least sure and most telling first" : "the campaign's own order"}>
          by {o}
        </button>
      ))}
    </span>
  );
}

const secs = (v: number | null) => (v === null ? "none" : v < 10 ? v.toFixed(1) : String(Math.round(v)));

/**
 * The pace on the campaign page, as the engine counts it: decisions, the
 * median and ninetieth percentile seconds, the share of suggestions changed.
 * Blind as the answers are: a rater sees their own row alone, and no totals.
 */
/** The pace's caveat (2026-11-05): a claim left open is a break, not reading, and the line says the bound. */
export function paceCaveat(stats: Pick<RaterStatsDoc, "pause_seconds">): string | null {
  const bound = stats.pause_seconds ?? null;
  if (bound === null) return null;
  return `seconds per answer read one by one; a claim open over ${bound % 60 === 0 ? `${bound / 60} min` : `${bound} s`} is a break, not reading`;
}

/** Each rater's pace; `who` names a rater (UX round 5: by display name, the principal on hover), else the door's name or the principal; `caveat` false keeps the bound's words off the heading for a page that says them elsewhere. */
export function RaterStats({ stats, who, caveat = true }: { stats: RaterStatsDoc; who?: (principal: string) => { name: string; title: string | null }; caveat?: boolean }) {
  const pct = (v: number | null) => (v === null ? "none" : `${Math.round(v * 100)}%`);
  const words = caveat ? paceCaveat(stats) : null;
  const breaks = stats.raters.some((r) => (r.paused ?? 0) > 0);
  const named = (r: RaterStatsDoc["raters"][number]) => (who ? who(r.principal) : { name: r.name ?? r.principal, title: r.principal });
  return (
    <>
      <h2>
        {stats.blind ? "Your pace" : "Pace"}
        {words !== null && <span className="meta"> · {words}</span>}
      </h2>
      <div className="table-wrap">
        <table className="thin rater-stats">
          <thead>
            <tr>
              {!stats.blind && <th>Rater</th>}
              <th className="num">Decisions</th>
              <th className="num">Median s</th>
              <th className="num">90% within s</th>
              <th className="num">Suggestions changed</th>
              <th className="num">In batches</th>
              {breaks && <th className="num">Breaks</th>}
            </tr>
          </thead>
          <tbody>
            {stats.raters.map((r) => (
              <tr key={r.principal}>
                {!stats.blind && <td title={named(r).title ?? undefined}>{named(r).name}</td>}
                <td className="num">{r.decisions.toLocaleString("en-US")}</td>
                <td className="num">{secs(r.median_seconds)}</td>
                <td className="num">{secs(r.p90_seconds)}</td>
                <td className="num">{pct(r.changed)}</td>
                <td className="num">{r.batched === null ? "none" : r.batched.toLocaleString("en-US")}</td>
                {breaks && <td className="num">{(r.paused ?? 0).toLocaleString("en-US")}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {stats.blind && <p className="meta">The others' pace is theirs, as their answers are, until the campaign closes.</p>}
    </>
  );
}

/** A blind item's raw header values, all it shows beside its pictures: nothing of how it was classified. */
export function HeaderValues({ header }: { header: [string, string][] }) {
  if (header.length === 0) return null;
  return (
    <dl className="facts header-values" aria-label="header values">
      {header.map(([k, v]) => (
        <div key={k} className="facts-pair">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The file's own words beside the pictures (record 48, after the first real
 * read): the header's text fields a reader reads first, one per line, the
 * key facts of the geometry and the field, then the timing and the scanner,
 * compact and in monospace. After the second real read nothing hides behind
 * a hover: a long line wraps inside the block, and each key fact (slices,
 * orientation, thickness, spacing, pixel spacing, matrix, field) is a piece
 * of its own that is never cut; `h` opens the whole header. Shown blind or
 * not: blind hides NILS's answers, never the file. Where the engine sends no
 * text or physics, the flat header values it sends stand in.
 */
/** Words marked where they say a field a shown reason read (record 58 P1 as amended 2026-12-12), bright where the axis in focus read it; as they were otherwise. */
function marked(keys: string[], words: ReactNode, marks: HeaderMarks | null | undefined): ReactNode {
  if (!marks || keys.length === 0) return words;
  const m = fieldMark(keys, marks);
  return m === 0 ? words : <mark className={m === 2 ? "reason-mark lit" : "reason-mark"}>{words}</mark>;
}

/** A header text as drawn with its marks: a field a shown reason read, and the words they matched, every place they stand. */
function Pieces({ pieces }: { pieces: MarkedPiece[] }) {
  return (
    <>
      {pieces.map((x, n) =>
        x.mark === 0 ? (
          <Fragment key={n}>{x.text}</Fragment>
        ) : (
          <mark key={n} className={x.mark === 2 ? "reason-mark lit" : "reason-mark"}>
            {x.text}
          </mark>
        ),
      )}
    </>
  );
}

export function HeaderBlock({ lines, flat = [], brief = false, marks = null }: { lines: HeaderLine[]; flat?: [string, string][]; brief?: boolean; marks?: HeaderMarks | null }) {
  // the other fields' lines fold under their label, kept per browser (after the first gold campaign)
  const [folded, setFolded] = useState(() => kept(MORE_KEY) === "folded");
  const fold = () =>
    setFolded((f) => {
      keep(MORE_KEY, f ? "open" : "folded");
      return !f;
    });
  // brief beside a suggestion: the lines of the other fields, the study's and the body part's give their room to the candidates, and stay one key away
  const drawn = brief ? lines.filter((l) => l.label !== "more" && l.label !== "study" && l.label !== "body part") : lines;
  const shown: HeaderLine[] = drawn.length > 0 ? drawn : flat.length > 0 ? [{ key: "flat", label: "header", value: flat.map(([k, v]) => `${k} ${v}`).join("  ") }] : [];
  if (shown.length === 0) return null;
  const more = shown.filter((l) => l.label === "more");
  const first = shown.findIndex((l) => l.label === "more");
  return (
    <div className={brief ? "header-block brief" : "header-block"} aria-label="the file's header">
      {shown.map((l, i) => {
        if (l.label === "more" && folded) {
          if (i !== first) return null;
          return (
            <div key="more-folded" className="hb-line hb-more folded">
              <button type="button" className="hb-k hb-fold" aria-expanded={false} onClick={fold} title="the other fields' lines">
                more ▸
              </button>
              <span className="hb-v meta">{more.length === 1 ? "a line" : `${more.length} lines`} folded</span>
            </div>
          );
        }
        const cls = ["hb-line", l.facts ? "hb-facts-line" : "", l.label === "more" ? "hb-more" : "", KEY_LINES.has(l.label) ? "hb-key" : ""].filter(Boolean).join(" ");
        return (
          <div key={l.key} className={cls} title={`${l.label}: ${l.value}`}>
            {l.label === "more" && i === first ? (
              <button type="button" className="hb-k hb-fold" aria-expanded onClick={fold} title="fold the other fields' lines">
                more ▾
              </button>
            ) : (
              <span className="hb-k">{l.label}</span>
            )}
            {l.facts ? (
              <span className="hb-v hb-facts">
                {l.facts.map(([k, v], n) => (
                  <span key={`${k}${v}`} className="hb-fact">
                    {marked(
                      l.parts?.[n]?.keys ?? [],
                      <>
                        {k && <span className="hb-fact-k">{k}</span>}
                        <b>{v}</b>
                      </>,
                      marks,
                    )}
                  </span>
                ))}
              </span>
            ) : (
              <span className="hb-v">
                {marks && l.parts
                  ? l.parts.map((part, n) => (
                      <Fragment key={n}>
                        {n > 0 && l.sep}
                        <Pieces pieces={partPieces(part, l.texts === true, marks)} />
                      </Fragment>
                    ))
                  : l.value}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** The lines a reader reads first, drawn a step stronger: what the series and the study were called, and the body part the file names. */
const KEY_LINES = new Set(["series", "protocol", "study", "body part"]);

const MORE_KEY = "nils.reader.more";
function kept(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function keep(key: string, v: string): void {
  try {
    localStorage.setItem(key, v);
  } catch {
    // a private window keeps nothing; the block works the same
  }
}

/** The door beside the header block: `h` the whole header where the engine serves it. */
export function HeaderDoors({ whole = false, onWhole }: { whole?: boolean; onWhole?: () => void }) {
  if (!whole) return null;
  return (
    <span className="hb-doors">
      <button type="button" className="link-button" onClick={onWhole} title="the whole header">
        <kbd>h</kbd>header
      </button>
    </span>
  );
}

/** The header block's lines from a reading: its text and physics where the engine sends them. */
export const headerLinesOf = (r: { texts?: Record<string, string>; physics?: Record<string, string | number | (string | number)[]> } | null) => (r ? headerLines(r.texts, r.physics) : []);

const fieldValue = (v: unknown) => (v === null || v === undefined ? "" : Array.isArray(v) ? v.map(String).join("\\") : typeof v === "object" ? JSON.stringify(v) : String(v));

/** A field of the file's text, where a reason's matched words are marked: words, or a list of them; not a number. */
const textField = (v: unknown) => typeof v === "string" || (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string"));
const NO_WORDS = { faint: [], bright: [] };

/**
 * The whole header one key away (record 48): a drawer over the reader with
 * a compact table of every stored field of one instance, direct identifiers
 * left out, filtered as one types; Escape or `h` closes it.
 */
export function HeaderDrawer({ doc, failed, onClose, marks = null }: { doc: HeaderDoc | null; failed: string | null; onClose: () => void; marks?: HeaderMarks | null }) {
  const [typed, setTyped] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  useEffect(() => input.current?.focus(), []);
  const rows = useMemo(() => {
    const t = typed.trim().toLowerCase();
    const all = doc?.fields ?? [];
    if (!t) return all;
    return all.filter((f) => [f.keyword, f.column, f.tag, fieldValue(f.value)].some((x) => typeof x === "string" && x.toLowerCase().includes(t)));
  }, [doc, typed]);
  const out = doc?.left_out ?? null;
  return (
    <div
      className="drawer header-drawer"
      role="dialog"
      aria-label="the whole header"
      onKeyDown={(e) => {
        if (e.key === "Escape" || (e.key === "h" && e.target !== input.current)) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="drawer-head">
        <b>Whole header</b>
        {doc?.instance?.instance_number != null && <span className="meta">instance {doc.instance.instance_number}</span>}
        <span className="meta">{doc ? `${rows.length} of ${doc.fields.length} fields` : ""}</span>
        <span className="grow" />
        <button type="button" className="button quiet small" onClick={onClose}>
          Close <kbd>Esc</kbd>
        </button>
      </div>
      <span className="input mono drawer-find">
        <input ref={input} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="type to filter: a keyword, a tag or a value" aria-label="filter the header" />
      </span>
      {failed && <p className="warn">{failed}</p>}
      {!doc && !failed && <p className="meta">reading the header</p>}
      {doc && (
        <div className="drawer-body">
          <table className="thin header-table">
            <tbody>
              {rows.map((f, i) => (
                <tr key={`${f.tag ?? f.column ?? f.keyword ?? ""}-${i}`}>
                  <td className="ht-tag">{f.tag ?? ""}</td>
                  <td className="ht-key">{f.keyword ?? f.column ?? ""}</td>
                  <td className="ht-value" title={fieldValue(f.value)}>
                    {marks ? <Pieces pieces={markedPieces(fieldValue(f.value), textField(f.value) ? marks.words : NO_WORDS, fieldMark(f.column ? [f.column] : [], marks))} /> : fieldValue(f.value)}
                  </td>
                  <td className="ht-level">{f.level ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {out && (out.identifying || out.below_detail) ? (
        <p className="meta">
          Left out: {out.identifying ?? 0} identifying, {out.below_detail ?? 0} below your detail level.
        </p>
      ) : null}
    </div>
  );
}

/** The derived axes in one line, live as the answer changes (record 48): the rater's answer carried through the pack. */
export function DerivedLine({ words }: { words: string | null }) {
  return (
    <p className="meta derived-line" role="status" aria-live="polite" title={words ?? undefined}>
      {words ?? "derived: …"}
    </p>
  );
}

/**
 * The whole answer at once (record 48, the second real read): `/` and a few
 * letters of any name in it ("bravo", "mprage t1", "3d tfe") offer whole
 * combinations of the answered axes, the registry's most common first (a
 * count across the registry that never includes this campaign's stacks or a
 * sealed one, so it says nothing of the stack being read), then what the
 * pack's shape offers for a value alone. Each says what it was found by
 * ("BRAVO → MPRAGE"). Enter fills every row it names; the rater then
 * changes what differs. Arrows move, Escape leaves.
 */
export function ComboSearch({ combos, vocab, axes, onTake, inputRef }: { combos: Combination[]; vocab: Vocabulary; axes: string[]; onTake: (c: Combination) => void; inputRef?: RefObject<HTMLInputElement | null> }) {
  const [typed, setTyped] = useState("");
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const found = useMemo(() => findCombos(combos, typed, vocab, 8), [combos, typed, vocab]);
  const i = Math.min(at, Math.max(0, found.length - 1));
  const take = (n: number) => {
    const h = found[n];
    if (!h) return;
    onTake(h.combo);
    setTyped("");
    setAt(0);
    inputRef?.current?.blur();
  };
  return (
    <div className={open ? "combo-search open" : "combo-search"}>
      <kbd>/</kbd>
      <input
        ref={inputRef}
        className="combo-find"
        value={typed}
        placeholder={open ? "a whole answer by any name: bravo, mprage t1, space flair" : "whole answer"}
        aria-label="find a whole answer"
        aria-expanded={open && typed !== ""}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setTyped(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.ctrlKey) {
            e.preventDefault();
            e.stopPropagation();
            take(i);
          } else if (e.key === "Escape") {
            e.preventDefault();
            setTyped("");
            e.currentTarget.blur();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setAt(Math.min(i + 1, found.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAt(Math.max(0, i - 1));
          }
        }}
      />
      {open && typed.trim() !== "" && (
        <ul className="combo-pop" role="listbox" aria-label="whole answers">
          {found.map((h, n) => {
            const why = h.hits.map(hitWords).filter((w): w is string => w !== null);
            return (
              <li key={`${n}:${JSON.stringify(h.combo.values)}`} role="option" aria-selected={n === i} className={n === i ? "combo lit" : "combo"} onMouseDown={(e) => e.preventDefault()} onClick={() => take(n)} title={axes.filter((a) => h.combo.values[a] !== undefined).map((a) => `${a} ${comboWords(h.combo, [a])}`).join(" · ")}>
                <span className="combo-values">{comboWords(h.combo, axes)}</span>
                {why.length > 0 && <span className="via">{why.join(", ")}</span>}
                {h.combo.seed && <span className="meta combo-seed">the pack</span>}
              </li>
            );
          })}
          {found.length === 0 && <li className="meta">no whole answer holds “{typed}”</li>}
        </ul>
      )}
    </div>
  );
}
