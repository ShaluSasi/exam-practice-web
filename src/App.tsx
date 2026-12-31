import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { AppConfig } from "./content/api";
import { scoreSession } from "./engine/scoring";
import { lazyScreen } from "./lib/lazyScreen";
import { APP_BUILD, isNative } from "./lib/platform";
import { enterFrom, takenOver } from "./lib/prerendered";
import { useApplyTheme } from "./lib/theme";
import { ADMIN_SCREENS, useAdminGuard, useNotAdmin } from "./store/admin";
import { ApiError, OFFLINE, api, useAuth } from "./store/auth";
import { useConnection } from "./store/connection";
import { SignInGate } from "./components/SignInPrompt";
import { GUEST_LIMIT, askSignIn, closeSignInGate, mustSignIn, settleGuestLimits, startGuestCount, useSignInGate } from "./store/guestLimit";
import { fetchQuestions, fetchRound, useContent, type RoundSource } from "./store/content";
import { HomeScreen } from "./screens/HomeScreen";
import { LoadingScreen, OfflineScreen, UpdateScreen } from "./screens/StatusScreens";
import { startGalaxySync } from "./games/galaxy/sync";
import { startGameScoreSync } from "./store/gameBoard";
import { invalidateBoards } from "./store/leaderboard";
import { forgetLinkedChapter, getLinkedChapter, useNav } from "./store/nav";
import { discardSavedRound, getSavedRound, progressReady, startProgressSync } from "./store/progress";
import { useProfile } from "./store/profile";
import { recordRound, startScoreSync } from "./store/scoreSync";
import { useSession } from "./store/session";

// Only home is in the script the page starts with; every other screen has its own.
const PracticeScreen = lazyScreen(() => import("./screens/PracticeScreen").then((m) => m.PracticeScreen));
const ResultsScreen = lazyScreen(() => import("./screens/ResultsScreen").then((m) => m.ResultsScreen));
const GameScreen = lazyScreen(() => import("./screens/GameScreen").then((m) => m.GameScreen));
const GameListScreen = lazyScreen(() => import("./screens/GameListScreen").then((m) => m.GameListScreen));
const ProgressScreen = lazyScreen(() => import("./screens/ProgressScreen").then((m) => m.ProgressScreen));
const QuizScreen = lazyScreen(() => import("./screens/QuizScreen").then((m) => m.QuizScreen));
const LeaderboardScreen = lazyScreen(() => import("./screens/LeaderboardScreen").then((m) => m.LeaderboardScreen));
const AdminScreen = lazyScreen(() => import("./screens/AdminScreen").then((m) => m.AdminScreen));
const ChallengeScreen = lazyScreen(() => import("./screens/ChallengeScreen").then((m) => m.ChallengeScreen));
const DifficultyScreen = lazyScreen(() => import("./screens/DifficultyScreen").then((m) => m.DifficultyScreen));
const MyReportsScreen = lazyScreen(() => import("./screens/MyReportsScreen").then((m) => m.MyReportsScreen));
const PreviewScreen = lazyScreen(() => import("./screens/PreviewScreen").then((m) => m.PreviewScreen));
const QuizAdminScreen = lazyScreen(() => import("./screens/QuizAdminScreen").then((m) => m.QuizAdminScreen));
const ReportsScreen = lazyScreen(() => import("./screens/ReportsScreen").then((m) => m.ReportsScreen));
const SequenceScreen = lazyScreen(() => import("./screens/SequenceScreen").then((m) => m.SequenceScreen));
const UserProgressScreen = lazyScreen(() => import("./screens/UserProgressScreen").then((m) => m.UserProgressScreen));
const UsersScreen = lazyScreen(() => import("./screens/UsersScreen").then((m) => m.UsersScreen));

/** Screens a student can open from home: loaded in the background once it shows, so a tap opens them at once and the games work offline. */
const FROM_HOME = [PracticeScreen, ResultsScreen, GameScreen, GameListScreen, ProgressScreen, QuizScreen, LeaderboardScreen];

/** Loads those screens one by one while the page is idle. Returns a cleanup function. */
function preloadScreens(): () => void {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return () => undefined;
  let stopped = false;
  const idle = () => new Promise<unknown>((done) => ("requestIdleCallback" in window ? requestIdleCallback(done, { timeout: 2000 }) : setTimeout(done, 200)));
  const timer = window.setTimeout(async () => {
    for (const screen of FROM_HOME) {
      await idle();
      if (stopped) return;
      await screen.preload().catch(() => undefined); // tried again when the screen is opened
    }
  }, 1500);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}

const RELOADED_KEY = "prepquest-reloaded-for";
/** Longest round time the server accepts (worker/scores.ts). */
const MAX_ROUND_MS = 7 * 86_400_000;

/** Everything the app asks the server at start-up; repeated when the connection comes back. */
function startup() {
  void checkAppVersion();
  void useContent.getState().load();
  // Sign-in is checked again too: a failed first check would otherwise leave a signed-in student as a guest.
  const auth = useAuth.getState();
  if (auth.status !== "signedIn") void auth.init();
}

/** Why a round could not start: a connection problem (null) or something the server reported. */
function problemOf(e: unknown): string | null {
  if (e instanceof ApiError && e.status === OFFLINE) return null;
  if (e instanceof ApiError) return e.message;
  return e instanceof Error && e.message === "No questions" ? "There are no questions for that choice yet." : "Couldn't load the questions. Please try again.";
}

/** Asks the server which builds it still supports. An outdated website reloads itself once; the app asks to be updated. */
async function checkAppVersion() {
  const config = await api<AppConfig>("/api/config").catch(() => null);
  settleGuestLimits(config?.guest);
  if (!config || APP_BUILD >= config.minBuild) return;
  const { minBuild } = config;
  try {
    if (!isNative && sessionStorage.getItem(RELOADED_KEY) !== String(minBuild)) {
      sessionStorage.setItem(RELOADED_KEY, String(minBuild));
      window.location.reload();
      return;
    }
  } catch {
    // No session storage: show the update screen instead of risking a reload loop.
  }
  useConnection.setState({ updateRequired: true });
}

export default function App() {
  useApplyTheme();
  const screen = useNav((s) => s.screen);
  const go = useNav((s) => s.go);
  const start = useSession((s) => s.start);
  const resume = useSession((s) => s.resume);
  const finishedAt = useSession((s) => s.finishedAt);
  const updateRequired = useConnection((s) => s.updateRequired);
  const contentStatus = useContent((s) => s.status);
  const [starting, setStarting] = useState(false);
  /** A round that could not be loaded: retried from the offline screen. `problem` when it was not a connection issue. */
  const [failedStart, setFailedStart] = useState<{ retry: () => void; problem: string | null } | null>(null);
  /** A round or game waiting for the guest to sign in; it starts once they have. */
  const gate = useSignInGate((s) => s.retry);
  const gateReason = useSignInGate((s) => s.reason);
  const authStatus = useAuth((s) => s.status);
  /** How the round on screen was started, so "Start over" can load a fresh one the same way. */
  const lastRound = useRef<{ source: RoundSource; title: string; key?: string; free: boolean } | null>(null);
  const notAdmin = useNotAdmin();
  useAdminGuard(screen);

  useEffect(() => {
    if (gate && authStatus === "signedIn") {
      closeSignInGate();
      gate();
    }
  }, [gate, authStatus]);

  useEffect(() => {
    startup();
    window.addEventListener("online", startup);
    const stopScores = startScoreSync();
    const stopProgress = startProgressSync();
    const stopGames = startGameScoreSync();
    const stopGalaxy = startGalaxySync();
    const stopGuestCount = startGuestCount();
    const stopPreload = preloadScreens();
    takenOver();
    return () => {
      stopPreload();
      stopGuestCount();
      window.removeEventListener("online", startup);
      stopScores();
      stopProgress();
      stopGames();
      stopGalaxy();
    };
  }, []);

  /**
   * Loads a round from the server and starts it; with a `key` (chapter or mixed practice), continues its unfinished round instead.
   * `fresh` starts over: a new round replaces the unfinished one, which is dropped only once the new one has loaded.
   */
  const begin = useCallback(
    async (source: RoundSource, title: string, key?: string, free = false, fresh = false) => {
      // A guest past the free round signs in first; a round they already started can still be finished, but not started over.
      const retry = () => void begin(source, title, key, free, fresh);
      if (!free && (fresh || !(key && getSavedRound(key))) && (await mustSignIn())) {
        askSignIn("round", retry);
        return;
      }
      lastRound.current = { source, title, key, free };
      setStarting(true);
      setFailedStart(null);
      void PracticeScreen.preload().catch(() => undefined); // alongside the questions
      try {
        // A signed-in student's unfinished rounds may still be loading from another device.
        if (key) await progressReady();
        const saved = key ? getSavedRound(key) : undefined;
        if (saved && !fresh) {
          // Answered questions come with their keys, so their feedback and review still show. Skipped ones stay without,
          // so they can still be answered; for a signed-in student the server reveals only those it saw checked.
          const signedIn = useAuth.getState().user !== null;
          const { questions, missing } = await fetchQuestions(
            saved.questionIds,
            saved.attempts.filter((a) => signedIn || a.response !== undefined).map((a) => a.questionId),
            saved.roundId,
          );
          // A question was removed since: start a fresh round instead.
          if (missing.length === 0) {
            resume(saved, questions);
            go("practice");
            return;
          }
          // A fresh round is a new one: a guest past the free practice signs in for it like any other.
          if (!free && (await mustSignIn())) {
            setStarting(false);
            askSignIn("round", retry);
            return;
          }
        }
        // Admin-only, for testing: a chapter round can draw fewer (or more) than the usual ROUND_SIZE questions.
        const count = "chapter" in source && !notAdmin ? useProfile.getState().adminRoundSize ?? undefined : undefined;
        const questions = await fetchRound(source, count);
        if (questions.length === 0) throw new Error("No questions");
        start(questions, title, key);
        if (fresh && key && saved) discardSavedRound(key, saved.roundId);
        go("practice");
      } catch (e) {
        // The server's daily cap on guest rounds from this network (worker/questions.ts).
        if (e instanceof ApiError && e.status === GUEST_LIMIT) askSignIn("round", retry);
        else setFailedStart({ retry, problem: problemOf(e) });
      } finally {
        setStarting(false);
      }
    },
    [go, resume, start, notAdmin],
  );

  /** A chapter's page in the search results links here to practise it: it starts once the chapters and the sign-in check are in. */
  const [linked, setLinked] = useState(getLinkedChapter);
  const catalog = useContent((s) => s.catalog);
  useEffect(() => {
    if (!linked || contentStatus === "loading" || authStatus === "loading") return;
    setLinked(null);
    forgetLinkedChapter();
    const chapter = catalog?.chapters.find((c) => c.key === linked);
    if (!chapter) return;
    useProfile.getState().setLastGrade(chapter.grade);
    void begin({ chapter: chapter.key }, chapter.title, chapter.key);
  }, [linked, contentStatus, authStatus, catalog, begin]);

  const leaveResults = () => {
    useNav.getState().setOpponent(null);
    go("home");
  };

  useEffect(() => {
    if (finishedAt && screen === "practice") {
      const { roundId, key, xp, bestStreak, title, questions, attempts, startedAt } = useSession.getState();
      // Every question of the round was removed while it was being played: nothing to record.
      if (questions.length === 0) {
        go("home");
        return;
      }
      const score = scoreSession(questions, attempts);
      recordRound(
        {
          // Same ID as the round's saved answers, so they can be linked.
          id: roundId,
          at: finishedAt,
          title,
          correct: score.correct,
          total: questions.length,
          marks: score.marks,
          maxMarks: score.maxMarks,
          accuracy: score.percent,
          xp,
          timeMs: Math.min(MAX_ROUND_MS, finishedAt - startedAt),
          ...(key ? { quizKey: key } : {}),
        },
        bestStreak,
        {
          questionIds: questions.map((q) => q.id),
          attempts: attempts.map((a) => ({ questionId: a.questionId, response: a.response, usedHint: a.usedHint })),
        },
      );
      invalidateBoards();
      go("results");
    }
  }, [finishedAt, screen, go]);

  if (updateRequired) return <UpdateScreen />;
  if (failedStart) {
    const back = () => {
      setFailedStart(null);
      // A challenge that failed to start has already been left; there is nothing to go back to but home.
      if (screen === "challenge") leaveResults();
    };
    return <OfflineScreen onRetry={failedStart.retry} onBack={back} problem={failedStart.problem ?? undefined} />;
  }
  if (starting || (linked && contentStatus !== "failed")) return <LoadingScreen />;
  // Progress is all about the chapters, which come from the server; until they arrive (or fail), a spinner.
  // Home shows straight away and fills them in.
  if (screen === "progress" && contentStatus === "loading" && !catalog) return <LoadingScreen />;
  // Admin pages wait for the sign-in check; non-admins are sent home (useAdminGuard) and never see them.
  if (ADMIN_SCREENS.includes(screen) && (authStatus === "loading" || notAdmin)) return <LoadingScreen />;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        <motion.div
          key={screen}
          initial={enterFrom({ opacity: 0, y: 12 })}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
        >
          {screen === "home" && <HomeScreen onStart={begin} />}
          {screen === "practice" && (
            <PracticeScreen
              onExit={leaveResults}
              onRestart={
                lastRound.current
                  ? () => {
                      const r = lastRound.current!;
                      void begin(r.source, r.title, r.key, r.free, true);
                    }
                  : undefined
              }
            />
          )}
          {screen === "results" && (
            <ResultsScreen
              onHome={leaveResults}
              onRetry={(ids, title) => {
                useNav.getState().setOpponent(null);
                void begin({ ids }, title);
              }}
            />
          )}
          {screen === "board" && <LeaderboardScreen />}
          {screen === "progress" && <ProgressScreen onStart={begin} />}
          {/* Challenge links stay free, so a friend can always play the challenge they were sent. */}
          {screen === "challenge" && <ChallengeScreen onStart={(source, title) => void begin(source, title, undefined, true)} />}
          {screen === "game" && <GameScreen />}
          {screen === "gamelist" && <GameListScreen />}
          {screen === "admin" && <AdminScreen />}
          {screen === "difficulty" && <DifficultyScreen />}
          {screen === "sequence" && <SequenceScreen />}
          {screen === "reports" && <ReportsScreen />}
          {screen === "preview" && <PreviewScreen />}
          {screen === "myreports" && <MyReportsScreen />}
          {screen === "quizzes" && <QuizScreen />}
          {screen === "quizadmin" && <QuizAdminScreen />}
          {screen === "users" && <UsersScreen />}
          {screen === "userprogress" && <UserProgressScreen />}
        </motion.div>
      </AnimatePresence>
      <SignInGate open={gate !== null} reason={gateReason} onClose={closeSignInGate} />
    </MotionConfig>
  );
}
