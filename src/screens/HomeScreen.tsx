import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDown, Atom, Award, BadgeCheck, BookOpen, ChartColumn, Check, ChevronRight, Flame, Gamepad2, Play, Puzzle, RefreshCw, Rocket, RotateCcw, Sparkles, Target, Trophy, WifiOff, Zap } from "lucide-react";
import clsx from "clsx";
import { offeredGrades, region } from "../config/regions";
import type { ChapterInfo } from "../content/api";
import type { SubjectId } from "../content/schema";
import { Button } from "../components/Button";
import { Logo, SettingsToggles, XpPill } from "../components/TopBar";
import { ROUND_SIZE } from "../engine/scoring";
import { GamesStrip } from "../games/GamesStrip";
import { SUBJECT_STYLE } from "../lib/subjects";
import { rankRounds, useCurrentGrade, useProfile, useStats } from "../store/profile";
import { useAuth } from "../store/auth";
import { useSavedRound } from "../store/progress";
import { QuizBanner } from "../components/QuizParts";
import { MyQuizzesShelf } from "../components/QuizJourney";
import { useContent, type RoundSource } from "../store/content";
import { useNav } from "../store/nav";
import { enterFrom } from "../lib/prerendered";
import { TYPE_LABEL } from "../questions/labels";

const SUBJECT_ORDER = Object.keys(region.subjects) as SubjectId[];

/** Starts a round. With a `key`, an unfinished round for that key is continued instead. */
type StartRound = (source: RoundSource, title: string, key?: string, free?: boolean, fresh?: boolean) => void;
const MIXED_KEY = "mixed";
const GLYPHS = [
  { c: "∑", x: "6%", y: "18%", s: 64, d: 7 },
  { c: "π", x: "88%", y: "12%", s: 56, d: 9 },
  { c: "λ", x: "78%", y: "70%", s: 48, d: 8 },
  { c: "√", x: "12%", y: "78%", s: 52, d: 10 },
  { c: "∫", x: "48%", y: "6%", s: 44, d: 11 },
  { c: "Δ", x: "94%", y: "44%", s: 40, d: 7.5 },
];

function FloatingGlyphs() {
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {GLYPHS.map((g) => (
        <motion.span
          key={g.c}
          className="absolute font-display font-extrabold text-fg/[0.06]"
          style={{ left: g.x, top: g.y, fontSize: g.s }}
          animate={reduce ? undefined : { y: [0, -18, 0], rotate: [0, 6, 0] }}
          transition={{ duration: g.d, repeat: Infinity, ease: "easeInOut" }}
        >
          {g.c}
        </motion.span>
      ))}
    </div>
  );
}

/** The demo's answers, drawn without KaTeX: it is far bigger than the rest of this page put together. */
const DEMO_OPTIONS = [
  <Root key="16">16</Root>,
  <span key="22/7" className="inline-flex flex-col text-center leading-tight">
    <span className="border-b border-current px-0.5">22</span>
    <span>7</span>
  </span>,
  <Root key="2">2</Root>,
  <span key="0.3">
    0.<span className="border-t border-current">3</span>
  </span>,
];

function Root({ children }: { children: string }) {
  return (
    <span className="inline-flex items-stretch leading-none">
      <svg viewBox="0 0 10 20" preserveAspectRatio="none" className="-mr-px w-2.5" role="img" aria-label="square root of">
        <path d="M0.5 12 L3 10.5 L6 19 L10 0.6" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinejoin="round" />
      </svg>
      <span className="border-t border-current px-0.5 pb-0.5 pt-1">{children}</span>
    </span>
  );
}

/** Looping mini demo of the practice flow: pick → correct → XP. */
function HeroDemo() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce && enterFrom(true) ? 3 : 0);
  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % 5), [1400, 700, 900, 1800, 600][step]);
    return () => clearTimeout(t);
  }, [step, reduce]);

  return (
    <div className="relative mx-auto w-full max-w-sm">
      <motion.div
        className="absolute inset-0 -rotate-6 rounded-3xl bg-maths/25"
        animate={reduce ? undefined : { rotate: [-6, -4, -6] }}
        transition={{ duration: 6, repeat: Infinity }}
      />
      <motion.div
        className="absolute inset-0 rotate-3 rounded-3xl bg-brand/30"
        animate={reduce ? undefined : { rotate: [3, 5, 3] }}
        transition={{ duration: 7, repeat: Infinity }}
      />
      <div className="relative rounded-3xl border-2 border-line bg-surface p-5 shadow-pop">
        <div className="mb-3 flex items-center justify-between">
          <span className="rounded-full bg-maths/12 px-2.5 py-1 text-xs font-bold text-maths">Maths · Class 9</span>
          <div className="flex items-center gap-1 text-sm font-bold text-brand">
            <Flame className="size-4 fill-brand" /> 4
          </div>
        </div>
        <p className="mb-4 font-semibold">Which of these is irrational?</p>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_OPTIONS.map((o, i) => {
            const picked = i === 2 && step >= 1;
            const right = i === 2 && step >= 2;
            return (
              <motion.div
                key={i}
                animate={right ? { scale: [1, 1.06, 1] } : undefined}
                className={clsx(
                  "flex h-14 items-center justify-center rounded-xl border-2 font-['Times_New_Roman',serif] text-lg transition-colors duration-300",
                  right ? "border-ok bg-ok-soft" : picked ? "border-brand bg-brand-soft" : "border-line",
                )}
              >
                {o}
              </motion.div>
            );
          })}
        </div>
        <AnimatePresence>
          {step >= 2 && step <= 3 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 flex items-center justify-between rounded-xl bg-ok px-4 py-2.5 font-display font-bold text-white"
            >
              <span className="flex items-center gap-2">
                <Check className="size-5" strokeWidth={3} /> Spot on!
              </span>
              <motion.span initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="flex items-center gap-1">
                <Zap className="size-4 fill-white" /> +15
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>
        {(step < 2 || step > 3) && <div className="mt-4 h-[44px]" />}
      </div>
    </div>
  );
}

function Toggle({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      className={clsx(
        "rounded-2xl border-2 font-display font-bold transition-colors",
        on ? "border-fg bg-fg text-bg" : "border-line bg-surface text-muted hover:border-fg/30 hover:text-fg",
        className,
      )}
    >
      {children}
    </motion.button>
  );
}

type Chapter = ChapterInfo;

/** Every chapter, in course order (from the server). */
function useAllChapters(): ChapterInfo[] {
  return useContent((s) => s.catalog?.chapters) ?? [];
}

/** Chapters with enough questions for a full random round get their own quiz card. */
function useChapters(): Chapter[] {
  const all = useAllChapters();
  return useMemo(() => all.filter((c) => c.count >= ROUND_SIZE), [all]);
}

/** One compact, fully tappable row per chapter so a whole subject fits on one screen. */
function ChapterRow({ chapter, onStart, index }: { chapter: Chapter; onStart: StartRound; index: number }) {
  const { rounds } = useStats();
  // By key, as on the progress page: Class 9 and Class 10 can have chapters with the same title. Older rounds without one match by title.
  const best = rankRounds(rounds.filter((r) => (r.quizKey ? r.quizKey === chapter.key : r.title === chapter.title)))[0];
  const saved = useSavedRound(chapter.key);
  const st = SUBJECT_STYLE[chapter.subject];
  const startNew = (fresh = false) => onStart({ chapter: chapter.key }, chapter.title, chapter.key, false, fresh);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ delay: index * 0.04, type: "spring", stiffness: 320, damping: 30 }}
    >
      <motion.button
        type="button"
        onClick={() => startNew()}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
        className="group flex w-full items-center gap-3 rounded-2xl border-2 border-line bg-surface p-2.5 text-left shadow-card transition-colors hover:border-fg/25 sm:gap-4 sm:p-3"
      >
        <span className={clsx("relative grid size-[72px] shrink-0 place-items-center overflow-hidden rounded-xl sm:size-20", st.soft)}>
          {chapter.cover ? (
            <img src={chapter.cover} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          ) : (
            <span className={clsx("font-display text-4xl font-extrabold", st.text)}>{st.glyph}</span>
          )}
          {chapter.no !== undefined && (
            <span className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-fg font-display text-xs font-extrabold text-bg shadow-pop">
              {chapter.no}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <h3 className="font-display text-[17px] font-extrabold leading-tight tracking-tight sm:text-lg">{chapter.title}</h3>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-muted sm:text-sm">
            <span>{chapter.count} questions</span>
            <span className="flex items-center gap-1">
              <Trophy className="size-3.5 text-brand" />
              {best ? <span className="font-bold text-fg">Best {best.accuracy}%</span> : saved ? null : "Not tried yet"}
            </span>
            {saved && (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 font-bold text-fg">
                In progress · {saved.attempts.length}/{saved.questionIds.length}
              </span>
            )}
          </span>
          {saved ? (
            <span className="mt-1.5 block h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-surface-2">
              <span
                className="block h-full rounded-full bg-brand"
                style={{ width: `${(saved.attempts.length / saved.questionIds.length) * 100}%` }}
              />
            </span>
          ) : best && (
            <span className="mt-1.5 block h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-surface-2">
              <span
                className={clsx("block h-full rounded-full", best.accuracy >= 80 ? "bg-ok" : best.accuracy >= 50 ? "bg-brand" : "bg-bad")}
                style={{ width: `${best.accuracy}%` }}
              />
            </span>
          )}
        </span>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-ink shadow-pop transition-transform group-hover:scale-110">
          <Play className="size-5 fill-current" />
          <span className="sr-only">{saved ? "Continue where you left off" : `Start ${ROUND_SIZE} questions`}</span>
        </span>
      </motion.button>
      {saved && (
        <StartOver
          onConfirm={() => startNew(true)}
        />
      )}
    </motion.article>
  );
}

/** Small "Start over" link under an unfinished chapter. Asks for a second tap, since progress is lost. */
function StartOver({ onConfirm }: { onConfirm: () => void }) {
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(t);
  }, [confirming]);
  return (
    <div className="flex justify-end px-2 pt-1">
      <button
        type="button"
        onClick={() => (confirming ? onConfirm() : setConfirming(true))}
        className={clsx(
          "flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition-colors",
          confirming ? "bg-bad text-white" : "text-muted hover:text-fg",
        )}
      >
        <RotateCcw className="size-3.5" />
        {confirming ? "Tap again to lose progress and start over" : "Start over"}
      </button>
    </div>
  );
}

/** Subject tabs + the chapter list for the selected subject. The tab bar sticks to the top while scrolling. */
function ChapterPicker({ chapters, onStart }: { chapters: Chapter[]; onStart: StartRound }) {
  const lastSubject = useProfile((p) => p.lastSubject);
  const setLastSubject = useProfile((p) => p.setLastSubject);
  const lastGrade = useProfile((p) => p.lastGrade);
  const setLastGrade = useProfile((p) => p.setLastGrade);
  const grades = [...new Set(chapters.map((c) => c.grade))].sort((a, b) => a - b);
  const grade = lastGrade && grades.includes(lastGrade) ? lastGrade : grades[0];
  const inGrade = chapters.filter((c) => c.grade === grade);
  const subjects = [...new Set(inGrade.map((c) => c.subject))];
  const active = lastSubject && subjects.includes(lastSubject) ? lastSubject : subjects[0];
  const list = inGrade.filter((c) => c.subject === active);
  const start: StartRound = (qs, title, key, free, fresh) => {
    setLastSubject(active);
    onStart(qs, title, key, free, fresh);
  };

  return (
    <section id="chapters" className="mb-12 scroll-mt-4">
      <div className="mb-1 sm:mb-3">
        <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Chapter practice</h2>
        <p className="hidden text-muted sm:block">Pick a subject, then tap a chapter. Every round is {ROUND_SIZE} random questions.</p>
      </div>

      <div className="sticky top-0 z-30 -mx-4 bg-bg/90 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6">
        {grades.length > 1 && (
          <div role="tablist" aria-label="Class" className="mb-2 flex gap-1.5 rounded-2xl border-2 border-line bg-surface p-1.5">
            {grades.map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={g === grade}
                onClick={() => setLastGrade(g)}
                className={clsx(
                  "flex-1 rounded-xl px-3 py-2.5 font-display text-sm font-bold transition-colors sm:text-base",
                  g === grade ? "bg-fg text-bg shadow-pop" : "text-muted hover:text-fg",
                )}
              >
                {region.gradeLabel(g)}
              </button>
            ))}
          </div>
        )}
        <div className="rounded-2xl border-2 border-line bg-surface">
        <div
          role="tablist"
          aria-label="Subjects"
          className="relative flex flex-wrap gap-1.5 rounded-[14px] p-1.5"
        >
          {subjects.map((s) => {
            const st = SUBJECT_STYLE[s];
            const on = s === active;
            const n = inGrade.filter((c) => c.subject === s).length;
            return (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="chapter-list"
                onClick={() => {
                  setLastSubject(s);
                  document.getElementById("chapters")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={clsx(
                  "relative flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 font-display text-sm font-bold transition-colors sm:gap-2 sm:text-base",
                  on ? "text-white" : "text-muted hover:text-fg",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="subject-tab"
                    className={clsx("absolute inset-0 rounded-xl shadow-pop", st.bg)}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <st.icon className={clsx("relative size-5 shrink-0", subjects.length > 3 && "hidden sm:block")} />
                <span className="relative">
                  <span className="sm:hidden">{region.subjects[s].split(" ")[0]}</span>
                  <span className="hidden sm:inline">{region.subjects[s]}</span>
                </span>
                <span
                  className={clsx(
                    "relative hidden rounded-full px-1.5 text-xs tabular-nums sm:inline",
                    on ? "bg-white/25" : "bg-surface-2",
                  )}
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>
        </div>
      </div>

      <div id="chapter-list" role="tabpanel" className="mt-3 grid gap-3 md:grid-cols-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((c, i) => (
            <ChapterRow key={c.key} chapter={c} onStart={start} index={i} />
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** Slim header for returning students: stats and mixed practice, so chapters sit near the top. */
function WelcomeBar({ onMixed }: { onMixed: () => void }) {
  const profile = useStats();
  const firstName = useAuth((s) => s.user?.name.split(" ")[0]);
  const go = useNav((s) => s.go);
  const bestRound = rankRounds(profile.rounds)[0];
  const stats = [
    { icon: Zap, label: "XP", value: profile.totalXp, cls: "fill-brand text-brand" },
    { icon: Flame, label: "Streak", value: profile.bestStreak, cls: "fill-bad text-bad" },
    { icon: Trophy, label: "Best", value: bestRound ? `${bestRound.accuracy}%` : "–", cls: "text-brand" },
    { icon: Award, label: "Rounds", value: profile.sessions, cls: "text-maths" },
  ];
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-4 flex items-center gap-3 rounded-[24px] border-2 border-line bg-surface p-3 shadow-card sm:mb-6 sm:justify-between sm:gap-4 sm:p-5"
    >
      {/* The stats open the progress page, which explains them in full. */}
      <motion.button
        type="button"
        onClick={() => go("progress")}
        whileTap={{ scale: 0.98 }}
        aria-label="My progress"
        className="group min-w-0 flex-1 rounded-2xl text-left"
      >
        <p className="hidden font-display text-2xl font-extrabold tracking-tight sm:block">Welcome back{firstName ? `, ${firstName}` : ""}! 👋</p>
        <dl className="grid grid-cols-4 gap-2 sm:mt-2 sm:flex sm:gap-6">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0">
              <dt className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted sm:text-xs">{s.label}</dt>
              <dd className="flex items-center gap-1 font-display text-lg font-extrabold tabular-nums">
                <s.icon className={clsx("size-4 shrink-0", s.cls)} /> {s.value}
              </dd>
            </div>
          ))}
        </dl>
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-fg transition-colors group-hover:bg-brand sm:mt-2.5">
          <ChartColumn className="size-3.5" /> My progress
          <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </motion.button>
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
        <Button onClick={() => go("board")} className="px-3 sm:px-5" aria-label="Leaderboard">
          <Trophy className="size-4" /> <span className="hidden sm:inline">Leaderboard</span>
        </Button>
        <Button variant="ghost" onClick={onMixed} className="px-3 sm:px-5" aria-label="Mixed practice">
          <Sparkles className="size-4" /> <span className="hidden sm:inline">Mixed practice</span>
        </Button>
      </div>
    </motion.section>
  );
}

/** Bar chart whose bars keep rising and falling, so the progress button catches the eye. */
function GrowingBars() {
  const reduce = useReducedMotion();
  const bars = [
    { x: 3, h: [6, 12, 6] },
    { x: 10, h: [12, 7, 12] },
    { x: 17, h: [9, 16, 9] },
  ];
  return (
    <svg viewBox="0 0 24 20" className="size-[18px]" aria-hidden>
      {bars.map((b, i) => (
        <motion.rect
          key={b.x}
          x={b.x}
          width={4.5}
          rx={1.5}
          fill="currentColor"
          initial={{ height: b.h[0], y: 20 - b.h[0] }}
          animate={reduce ? undefined : { height: b.h, y: b.h.map((h) => 20 - h) }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.2 }}
        />
      ))}
    </svg>
  );
}

/** Bright header button to the progress page: gradient, growing bars and a passing shine. */
function ProgressButton() {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={() => useNav.getState().go("progress")}
      initial={enterFrom({ opacity: 0, scale: 0.8 })}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 22, delay: 0.2 }}
      whileHover={{ y: -2, scale: 1.04 }}
      whileTap={{ scale: 0.92 }}
      aria-label="My progress"
      title="My progress"
      // Hidden on phones, where the logo and the sign-in button fill the header; the welcome bar and hero link to progress there.
      className="relative hidden h-10 items-center gap-1.5 overflow-hidden rounded-xl bg-gradient-to-r from-[#ffc53d] to-brand px-2.5 font-display text-sm font-extrabold text-brand-ink shadow-[0_3px_0_0_rgb(0_0_0/0.18)] min-[480px]:flex"
    >
      {!reduce && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-1/2 skew-x-[-20deg] bg-white/50"
          animate={{ left: ["-60%", "160%"] }}
          transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 2.4, ease: "easeInOut" }}
        />
      )}
      <span className="relative">
        <GrowingBars />
      </span>
      <span className="relative hidden md:inline">My progress</span>
    </motion.button>
  );
}

const GAME_ICONS = [Rocket, Gamepad2, Puzzle, Atom];

/** Bright banner at the top of home that jumps to the Brain games: bobbing game icons, a passing shine and a bouncing arrow. */
function BrainGamesButton() {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={() => document.getElementById("games")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })}
      initial={enterFrom({ opacity: 0, y: -8 })}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 24, delay: 0.1 }}
      whileHover={{ y: -3, scale: 1.01 }}
      whileTap={{ scale: 0.97 }}
      className="group relative mb-4 flex w-full items-center gap-3 overflow-hidden rounded-[22px] bg-gradient-to-r from-[#7c3aed] via-[#c026d3] to-[#f97316] p-3 text-left text-white shadow-[0_5px_0_0_rgb(0_0_0/0.22)] sm:mb-6 sm:gap-4 sm:p-4"
    >
      {!reduce && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-white/25"
          animate={{ left: ["-40%", "140%"] }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.2, ease: "easeInOut" }}
        />
      )}
      <span className="relative flex shrink-0 -space-x-2">
        {GAME_ICONS.map((Icon, i) => (
          <motion.span
            key={i}
            className="grid size-9 place-items-center rounded-full bg-white/95 text-[#7c3aed] shadow-md ring-2 ring-white/60 sm:size-11"
            animate={reduce ? undefined : { y: [0, -5, 0], rotate: [0, i % 2 ? 8 : -8, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut", delay: i * 0.18 }}
          >
            <Icon className="size-5 sm:size-6" />
          </motion.span>
        ))}
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block font-display text-lg font-extrabold leading-tight sm:text-2xl">Brain games 🎮</span>
        <span className="block text-xs font-semibold text-white/85 sm:text-sm">Play, have fun and sharpen your exam skills</span>
      </span>
      <motion.span
        className="relative grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#c026d3] shadow-md transition group-hover:scale-110 sm:size-12"
        animate={reduce ? undefined : { y: [0, 4, 0] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
      >
        <ArrowDown className="size-5 sm:size-6" strokeWidth={3} />
      </motion.span>
    </motion.button>
  );
}

/** Holds the chapters' place until they arrive, so the page below doesn't jump. */
function ChaptersLoading() {
  return (
    <section id="chapters" className="mb-12 scroll-mt-4" aria-busy="true">
      <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Chapter practice</h2>
      <p className="hidden text-muted sm:block">Pick a subject, then tap a chapter. Every round is {ROUND_SIZE} random questions.</p>
      <div className="mt-4 h-32 rounded-2xl border-2 border-line bg-surface" />
      <div className="mt-5 grid animate-pulse gap-3 md:grid-cols-2" role="status" aria-label="Loading chapters">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-[96px] rounded-2xl border-2 border-line bg-surface sm:h-[108px]" />
        ))}
      </div>
    </section>
  );
}

/** Shown in place of the chapters when the catalog could not be loaded (usually offline). */
function ChaptersOffline() {
  const load = useContent((s) => s.load);
  return (
    <section className="mb-12 rounded-[28px] border-2 border-dashed border-line bg-surface p-6 text-center shadow-card">
      <WifiOff className="mx-auto size-8 text-muted" />
      <h2 className="mt-3 font-display text-xl font-extrabold">Chapters need a connection</h2>
      <p className="mt-1 text-sm text-muted">Questions come from the server, so practice needs the internet. The games below work offline.</p>
      <Button variant="ghost" className="mt-4" onClick={() => void load()}>
        <RefreshCw className="size-5" /> Try again
      </Button>
    </section>
  );
}

export function HomeScreen({ onStart }: { onStart: StartRound }) {
  const profile = useStats();
  const chapters = useChapters();
  const contentStatus = useContent((s) => s.status);
  const currentGrade = useCurrentGrade();
  const mixed: RoundSource = { subjects: [], grades: [currentGrade] };
  const bestRound = rankRounds(profile.rounds)[0];
  // The logo opens the full landing page; otherwise returning students skip it.
  const landing = useNav((s) => s.landing) || profile.sessions === 0;
  const [grades, setGrades] = useState<number[]>([]);
  const [subjects, setSubjects] = useState<SubjectId[]>([]);

  const allChapters = useAllChapters();
  /** Subjects with at least one question (the old combined "social" subject is empty now that it is split). */
  const subjectsWithQuestions = SUBJECT_ORDER.filter((s) => allChapters.some((c) => c.subject === s));
  const types = useContent((s) => s.catalog?.types) ?? [];
  // No class ticked means every class the app offers, not every class in the bank.
  const chosenGrades = grades.length === 0 ? offeredGrades : grades;
  const inGrades = (c: ChapterInfo) => chosenGrades.includes(c.grade);
  const sum = (cs: ChapterInfo[]) => cs.reduce((n, c) => n + c.count, 0);
  const selectionSize = sum(allChapters.filter((c) => inGrades(c) && (subjects.length === 0 || subjects.includes(c.subject))));
  const countFor = (s: SubjectId) => sum(allChapters.filter((c) => c.subject === s && inGrades(c)));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="paper relative min-h-dvh">
      <FloatingGlyphs />
      <div className="relative mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <header className="flex items-center justify-between py-5">
          <Logo />
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <XpPill xp={profile.totalXp} />
            </div>
            <ProgressButton />
            <SettingsToggles />
          </div>
        </header>

        <BrainGamesButton />

        {/* The live or next quiz: the way in for new students. Hidden when none is scheduled. */}
        <QuizBanner />
        {/* Quizzes the student has taken, with their certificates. */}
        <MyQuizzesShelf />

        {!landing && <WelcomeBar onMixed={() => onStart(mixed, "Mixed practice", MIXED_KEY)} />}

        {/* Hero: first visit or the logo, so returning students otherwise reach their chapters without scrolling */}
        {landing && (
        <section className="grid items-center gap-12 pb-14 pt-8 md:grid-cols-[1.15fr_1fr] md:pt-14">
          <div>
            <motion.div
              initial={enterFrom({ opacity: 0, y: 10 })}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border-2 border-line bg-surface px-3 py-1.5 text-sm font-semibold"
            >
              <Sparkles className="size-4 text-brand" />
              {region.boards.join(" · ")} · {region.gradeLabel(offeredGrades[0])}{offeredGrades.length > 1 && ` & ${offeredGrades.at(-1)}`}
              <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-ok">Free</span>
            </motion.div>
            <motion.h1
              initial={enterFrom({ opacity: 0, y: 16 })}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="font-display text-[42px] font-extrabold leading-[1.02] tracking-tight sm:text-6xl"
            >
              The fun way to score{" "}
              <span className="relative whitespace-nowrap">
                <span className="relative z-10">100%.</span>
                <motion.span
                  className="absolute inset-x-0 bottom-1 z-0 h-4 rounded-sm bg-brand/45 sm:h-5"
                  initial={enterFrom({ scaleX: 0 })}
                  animate={{ scaleX: 1 }}
                  style={{ originX: 0 }}
                  transition={{ delay: 0.5, duration: 0.5, ease: "easeOut" }}
                />
              </span>
            </motion.h1>
            <motion.p
              initial={enterFrom({ opacity: 0, y: 16 })}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mt-5 max-w-md text-lg text-muted"
            >
              Short, game-like rounds make revision enjoyable. Step-by-step explanations help fix mistakes before the
              exam. For Maths, Science, Social Science and English.
            </motion.p>
            <motion.div
              initial={enterFrom({ opacity: 0, y: 16 })}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mt-8 flex flex-wrap items-center gap-4"
            >
              <Button
                onClick={() => document.getElementById("chapters")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="px-7 py-4 text-lg"
              >
                <BookOpen className="size-5" /> Choose a chapter
              </Button>
              <button
                type="button"
                onClick={() => onStart(mixed, "Mixed practice", MIXED_KEY)}
                className="py-2 font-semibold text-muted underline-offset-4 hover:text-fg hover:underline"
              >
                or start mixed practice
              </button>
            </motion.div>
            <motion.p
              initial={enterFrom({ opacity: 0 })}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-muted"
            >
              <BadgeCheck className="size-4 shrink-0 text-ok" />
              Completely free to use. Try a full round now, then sign in with Google to keep going.
            </motion.p>
            <motion.dl
              initial={enterFrom({ opacity: 0 })}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 sm:flex"
            >
              {[
                { icon: Zap, label: "Total XP", value: profile.totalXp, cls: "fill-brand text-brand" },
                { icon: Flame, label: "Best streak", value: profile.bestStreak, cls: "fill-bad text-bad" },
                { icon: Trophy, label: "Best score", value: bestRound ? `${bestRound.accuracy}%` : "–", cls: "text-brand" },
                { icon: Award, label: "Rounds", value: profile.sessions, cls: "text-maths" },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{s.label}</dt>
                  <dd className="mt-1 flex items-center gap-1.5 font-display text-2xl font-extrabold tabular-nums">
                    <s.icon className={clsx("size-5", s.cls)} /> {s.value}
                  </dd>
                </div>
              ))}
            </motion.dl>
            <motion.button
              type="button"
              initial={enterFrom({ opacity: 0 })}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35 }}
              onClick={() => useNav.getState().go("progress")}
              className="group mt-3 inline-flex items-center gap-1.5 py-2 font-semibold text-muted hover:text-fg"
            >
              <ChartColumn className="size-4 text-brand" /> See my progress
              <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </motion.button>
          </div>
          <motion.div
            initial={enterFrom({ opacity: 0, scale: 0.9, rotate: 4 })}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ delay: 0.15, type: "spring", stiffness: 140, damping: 16 }}
            className="px-4"
          >
            <HeroDemo />
          </motion.div>
        </section>
        )}

        {chapters.length > 0 ? (
          <ChapterPicker chapters={chapters} onStart={onStart} />
        ) : contentStatus === "failed" ? (
          <ChaptersOffline />
        ) : (
          contentStatus === "loading" && <ChaptersLoading />
        )}

        <div className="mb-12">
          <GamesStrip />
        </div>

        {/* Builder */}
        <section id="build" className="scroll-mt-6 rounded-[28px] border-2 border-line bg-surface p-5 shadow-card sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight">Build your practice set</h2>
              <p className="mt-1 text-muted">Leave everything unselected for a mix of all classes and subjects.</p>
            </div>
          </div>

          <h3 className="mb-3 mt-7 text-sm font-bold uppercase tracking-wider text-muted">Class</h3>
          <div className="grid grid-cols-4 gap-2 sm:flex">
            {offeredGrades.map((g) => (
              <Toggle key={g} on={grades.includes(g)} onClick={() => setGrades(toggle(grades, g))} className="px-5 py-3 sm:min-w-28">
                <span className="hidden sm:inline">{region.gradeLabel(g)}</span>
                <span className="sm:hidden">{g}</span>
              </Toggle>
            ))}
          </div>

          <h3 className="mb-3 mt-7 text-sm font-bold uppercase tracking-wider text-muted">Subject</h3>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {subjectsWithQuestions.map((s, i) => {
              const st = SUBJECT_STYLE[s];
              const on = subjects.includes(s);
              const n = countFor(s);
              return (
                <motion.button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSubjects(toggle(subjects, s))}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06 }}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  className={clsx(
                    "group relative overflow-hidden rounded-2xl border-2 p-4 text-left transition-colors sm:p-5",
                    on ? "border-fg bg-surface shadow-[0_4px_0_0_var(--fg)]" : "border-line bg-surface hover:border-fg/30",
                  )}
                >
                  <span
                    className={clsx(
                      "pointer-events-none absolute -bottom-6 -right-2 font-display text-[110px] font-extrabold leading-none opacity-10 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110",
                      st.text,
                    )}
                  >
                    {st.glyph}
                  </span>
                  <span className={clsx("grid size-11 place-items-center rounded-xl text-white", st.bg)}>
                    <st.icon className="size-6" />
                  </span>
                  <span className="mt-4 block font-display text-lg font-bold">{region.subjects[s]}</span>
                  <span className="text-sm text-muted">
                    {n} question{n === 1 ? "" : "s"}
                  </span>
                  <AnimatePresence>
                    {on && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-fg text-bg"
                      >
                        <Check className="size-4" strokeWidth={3} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              );
            })}
          </div>

          <div className="mt-7 flex flex-col gap-4 border-t-2 border-dashed border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {types.map((t) => (
                <span key={t} className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-muted">
                  {TYPE_LABEL[t]}
                </span>
              ))}
            </div>
            {/* On phones the count and the button stack, so neither pushes past the screen's edge. */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-muted">
                <Target className="size-4" />
                <motion.span key={selectionSize} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="tabular-nums">
                  {Math.min(selectionSize, ROUND_SIZE)}
                </motion.span>
                question{selectionSize === 1 ? "" : "s"}
                {selectionSize > ROUND_SIZE && <span className="whitespace-nowrap font-normal">(random from {selectionSize})</span>}
              </span>
              <Button variant="dark" className="w-full sm:w-auto" disabled={selectionSize === 0} onClick={() => onStart({ subjects, grades: chosenGrades }, "Custom set")}>
                Start <Play className="size-4 fill-current" />
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
