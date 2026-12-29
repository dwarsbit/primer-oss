import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  FileText,
  Dumbbell,
  GraduationCap,
  Inbox,
  Layers,
  ListChecks,
  Menu,
  PenLine,
  Plus,
  Repeat,
  Settings as SettingsIcon,
  Sun,
  UsersRound,
} from "lucide-react";
import type {
  AssignmentSummary,
  PrimerCardInput,
  PrimerClassesResponse,
  PrimerDeck,
  PrimerStatsResponse,
  TeacherQuizSummary,
  ToGradeResponse,
} from "@scholarkit/contracts";
import { formatDate, t, tn } from "@scholarkit/i18n";
import { AppLoading } from "@scholarkit/editor/components/AppShell";
import { BUTTON, messageOf } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import type { Account, ServerProject } from "@scholarkit/editor/lib/account";
import { cn } from "@scholarkit/editor/lib/cn";
import {
  AGREEMENT_DRAFT_PDF,
  AgreementBanner,
  AgreementProvider,
  AppSwitcher,
  AccountCard,
  AccountMenu,
  FeedbackProvider,
  HelpMenu,
  TaskTray,
  UpgradeProvider,
  connectTasks,
  useUpgrade,
} from "@scholarkit/account-menu";
import {
  accountPage,
  projectPage,
  signInPage,
} from "@scholarkit/account-menu/addresses";
import { dayOf, daysBetween, type Course, type Day } from "@scholarkit/degree/year";
import { useWaypointDegree } from "@/lib/degree";
import { hasWorked } from "@/lib/worked";
import { deckFor } from "@/lib/cards";
import { courseColor } from "@/lib/labels";
import { server } from "@/lib/server";
import { classesOffer } from "@/lib/upgrade-offers";
import type { QuizStyle } from "@/lib/quiz-master";
import { AHEAD_DAYS, comingExams, spotsByCourse, spotsFor } from "@/lib/today";
import {
  currentAddress,
  go,
  pathOf,
  replaceView,
  sideOf,
  subscribeToAddress,
  viewOf,
  type Side,
  type View,
} from "@/lib/views";
import { AssignmentPage } from "./components/AssignmentPage";
import { Assignments } from "./components/Assignments";
import { Cards } from "./components/Cards";
import { ClassPage, NewClassDialog } from "./components/ClassPage";
import { CourseView } from "./components/CourseView";
import { Drills } from "./components/Drills";
import { Exams } from "./components/Exams";
import { GradingPage } from "./components/GradingPage";
import { Header } from "./components/Header";
import { KeepMissed } from "./components/KeepMissed";
import { Mark } from "./components/Mark";
import { Practice } from "./components/Practice";
import { WrittenQuiz } from "./components/WrittenQuiz";
import { QuizPage } from "./components/QuizPage";
import { Quizzes } from "./components/Quizzes";
import { Review } from "./components/Review";
import { SettingsDialog } from "./components/SettingsDialog";
import { Today } from "./components/Today";
import { ToGrade } from "./components/ToGrade";
import { DraftWork, useDraftWork } from "./lib/draft-work";

/** The app's name, which no language translates. */
const APP_NAME = "Primer";

/** The degree Primer opened last, in this browser. */
const DEGREE_KEY = "primer.degree";

function savedDegree(): string | null {
  try {
    return localStorage.getItem(DEGREE_KEY);
  } catch {
    return null;
  }
}

function saveDegree(id: string) {
  try {
    localStorage.setItem(DEGREE_KEY, id);
  } catch {
    // Private windows without storage: the newest degree opens next time.
  }
}

/** The side Primer was on last, in this browser: it opens there again. */
const SIDE_KEY = "primer.side";

function savedSide(): Side {
  try {
    return localStorage.getItem(SIDE_KEY) === "create" ? "create" : "practice";
  } catch {
    return "practice";
  }
}

function saveSide(side: Side) {
  try {
    localStorage.setItem(SIDE_KEY, side);
  } catch {
    // Private windows without storage: Primer opens on Practice.
  }
}

/**
 * The degree Waypoint's Practice in Primer names (`?degree=<id>`): it is opened, and kept as the
 * one picked.
 */
function linkedDegree(): string | null {
  const id = new URLSearchParams(window.location.search).get("degree");
  if (id) saveDegree(id);
  return id;
}

/** The degree to open: the one picked last, else the one changed last. */
function degreeToOpen(degrees: ServerProject[], picked: string | null): string | null {
  if (picked && degrees.some((degree) => degree.id === picked)) return picked;
  return (
    [...degrees].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.id ?? null
  );
}

function Loading({ problem }: { problem: string | null }) {
  return (
    <AppLoading
      mark={<Mark className="size-[22px]" />}
      name={APP_NAME}
      status={problem ?? t("Opening Primer…")}
      failed={problem !== null}
    >
      {problem && (
        <button
          type="button"
          className={BUTTON}
          onClick={() => window.location.reload()}
        >
          {t("Try again")}
        </button>
      )}
    </AppLoading>
  );
}

export function App() {
  // Primer's own address opens the side used last; every other address says which it is.
  useEffect(() => {
    if (currentAddress() === "/" && savedSide() === "create")
      replaceView({ kind: "quizzes" });
  }, []);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [degrees, setDegrees] = useState<ServerProject[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [picked, setPicked] = useState(() => linkedDegree() ?? savedDegree());

  useEffect(() => {
    server.me().then(
      async (me) => {
        if (!me) {
          window.location.assign(signInPage(window.location.href));
          return;
        }
        setAccount(me);
        setDegrees(await server.degrees());
      },
      (error: unknown) => setProblem(messageOf(error)),
    );
  }, []);

  if (!account || !degrees) return <Loading problem={problem} />;
  const id = degreeToOpen(degrees, picked);
  return (
    <UpgradeProvider
      onUpgrade={(page) => window.location.assign(accountPage(page))}
      plan={account.plan}
    >
      <FeedbackProvider
        app="primer"
        account={account}
        version={__APP_VERSION__}
        send={(feedback) => server.rateExperience(feedback)}
        shouldAsk={() => server.shouldAskRating("primer")}
      >
        <Shell
          account={account}
          degrees={degrees}
          degree={id}
          onDegree={(next) => {
            saveDegree(next);
            setPicked(next);
            go({ kind: "today" });
          }}
        />
      </FeedbackProvider>
    </UpgradeProvider>
  );
}

function Shell({
  account,
  degrees,
  degree: id,
  onDegree,
}: {
  account: Account;
  degrees: ServerProject[];
  degree: string | null;
  onDegree: (id: string) => void;
}) {
  // Today as it was when Primer opened: a page left open past midnight keeps its day.
  const [today] = useState<Day>(() => dayOf(new Date()));
  const degree = useWaypointDegree(id, today);
  const address = useSyncExternalStore(subscribeToAddress, currentAddress);
  const view = useMemo(() => {
    const cut = address.indexOf("?");
    return cut < 0
      ? viewOf(address)
      : viewOf(address.slice(0, cut), address.slice(cut));
  }, [address]);
  // What our model writes in the background, in every app.
  useEffect(() => connectTasks(server.tasks(true)), []);
  const { open: openTask, work } = useDraftWork(go, id, (next) => {
    if (!degrees.some((one) => one.id === next)) return false;
    onDegree(next);
    return true;
  });
  const [stats, setStats] = useState<PrimerStatsResponse | null>(null);
  const [settings, setSettings] = useState(false);
  // The sidebar over the page on a narrow window: open until the address changes.
  const [navOpenAt, setNavOpenAt] = useState<string | null>(null);
  const navOpen = navOpenAt === address;
  const setNavOpen = (open: boolean) => setNavOpenAt(open ? address : null);

  const side = sideOf(view);
  useEffect(() => saveSide(side), [side]);
  const [quizzes, setQuizzes] = useState<TeacherQuizSummary[] | null>(null);
  const [quizzesProblem, setQuizzesProblem] = useState<string | null>(null);
  const refreshQuizzes = useCallback(
    () =>
      server.quizzes().then(
        (found) => {
          setQuizzes(found);
          setQuizzesProblem(null);
        },
        (error: unknown) => setQuizzesProblem(messageOf(error)),
      ),
    [],
  );
  useEffect(() => void refreshQuizzes(), [refreshQuizzes]);
  // The classes they are shared with. The sidebar goes without them when they don't load.
  const [classes, setClasses] = useState<PrimerClassesResponse | null>(null);
  const [newClass, setNewClass] = useState(false);
  const upgrade = useUpgrade();
  const refreshClasses = useCallback(
    () => server.classes().then(setClasses, () => undefined),
    [],
  );
  useEffect(() => void refreshClasses(), [refreshClasses]);
  // Assignments need student accounts, which not every server has.
  const accounts = classes?.studentAccounts ?? false;
  const [assignments, setAssignments] = useState<AssignmentSummary[] | null>(null);
  const [toGrade, setToGrade] = useState<ToGradeResponse | null>(null);
  const [assignmentsProblem, setAssignmentsProblem] = useState<string | null>(null);
  const refreshAssignments = useCallback(() => {
    if (!accounts) return;
    Promise.all([server.assignments(), server.toGrade()]).then(
      ([found, waiting]) => {
        setAssignments(found);
        setToGrade(waiting);
        setAssignmentsProblem(null);
      },
      (error: unknown) => setAssignmentsProblem(messageOf(error)),
    );
  }, [accounts]);
  useEffect(() => refreshAssignments(), [refreshAssignments]);
  const refreshCreate = useCallback(() => {
    void refreshQuizzes();
    void refreshClasses();
    refreshAssignments();
  }, [refreshQuizzes, refreshClasses, refreshAssignments]);
  const addClass = () => {
    if (
      upgrade &&
      classes &&
      classes.most !== null &&
      classes.classes.length >= classes.most
    )
      upgrade(classesOffer());
    else setNewClass(true);
  };

  const [decks, setDecks] = useState<PrimerDeck[] | null>(null);
  const decksNow = useRef<PrimerDeck[]>([]);

  /** Loads the decks and the counts again, after a review or a change to the cards. */
  const refresh = useCallback(async () => {
    server.stats().then(setStats, () => setStats(null));
    const found = await server.decks();
    decksNow.current = found;
    setDecks(found);
    return found;
  }, []);
  // After an answer in Review: the counts, once for answers that follow each other.
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshSoon = useCallback(() => {
    clearTimeout(soon.current);
    soon.current = setTimeout(() => void refresh().catch(() => {}), 800);
  }, [refresh]);
  useEffect(() => {
    server.stats().then(setStats, () => setStats(null));
    server.decks().then(
      (found) => {
        decksNow.current = found;
        setDecks(found);
      },
      () => setDecks([]),
    );
  }, []);

  // A course's deck being made: a second card kept meanwhile goes into the same one.
  const making = useRef(new Map<string, Promise<PrimerDeck>>());
  const keepCards = useCallback(
    async (course: Course, cards: PrimerCardInput[]) => {
      if (!id) return;
      let deck = deckFor(decksNow.current, id, course.path);
      if (!deck) {
        let made = making.current.get(course.path);
        if (!made) {
          made = server.newDeck({
            name: course.title,
            degree: id,
            course: course.path,
          });
          making.current.set(course.path, made);
          made.catch(() => making.current.delete(course.path));
        }
        deck = await made;
      }
      await server.addCards(deck.id, cards);
      await refresh();
      making.current.delete(course.path);
    },
    [id, refresh],
  );

  const courses = useMemo<Course[]>(
    () => (degree.state === "open" ? degree.courses : []),
    [degree],
  );
  const spots = useMemo(() => spotsFor(courses, today), [courses, today]);
  const exams = useMemo(() => comingExams(courses, today), [courses, today]);
  const weakIn = useMemo(() => spotsByCourse(spots), [spots]);

  // Writing quizzes and drills need no study plan, so they don't wait for one.
  if (side === "practice" && view.kind !== "keep" && view.kind !== "drills") {
    if (id && degree.state === "loading") return <Loading problem={null} />;
    if (degree.state === "failed") return <Loading problem={degree.problem} />;
  }

  const named = degrees.find((one) => one.id === id) ?? null;
  const waypoint = projectPage("waypoint", id ?? undefined);
  const signOut = async () => {
    await server.signOut();
    window.location.assign(signInPage());
  };
  const avatar = (
    <AccountMenu
      account={{ ...account, photo: account.image }}
      plan={account.plan}
      loadUsage={() => server.usage()}
      onManage={() => window.location.assign(accountPage("/account"))}
      onUpgrade={(next) => window.location.assign(accountPage(next))}
      external={false}
      onSignOut={signOut}
    />
  );
  const menu = (
    <button
      type="button"
      className="menu-button"
      aria-label={t("Menu")}
      onClick={() => setNavOpen(true)}
    >
      <Menu className="size-4" aria-hidden />
    </button>
  );
  const header = (title: ReactNode, detail?: ReactNode, children?: ReactNode) => (
    <Header menu={menu} title={title} detail={detail} account={avatar}>
      {children}
    </Header>
  );

  const row = (
    target: View,
    label: string,
    icon: ReactNode,
    count?: number,
    countLabel?: string,
  ) => {
    const active =
      pathOf(target) === pathOf(view) ||
      ((target.kind === "review" || target.kind === "cards") &&
        target.kind === view.kind) ||
      (target.kind === "drills" && view.kind === "drills") ||
      (target.kind === "quizzes" && view.kind === "quiz") ||
      (target.kind === "assignments" && view.kind === "assignment") ||
      (target.kind === "to-grade" && view.kind === "grading") ||
      (target.kind === "class" &&
        view.kind === "class" &&
        target.class === view.class) ||
      (view.kind === "practice" &&
        target.kind === "course" &&
        target.course === view.course);
    return (
      <a
        key={pathOf(target)}
        href={pathOf(target)}
        className={cn("row", active && "row-active")}
        aria-current={active ? "page" : undefined}
        onClick={(event) => {
          event.preventDefault();
          go(target);
        }}
      >
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {count !== undefined && count > 0 && (
          <span className="count" title={countLabel}>
            {count}
          </span>
        )}
      </a>
    );
  };

  const course =
    view.kind === "course" || view.kind === "practice"
      ? (courses.find((one) => one.path === view.course) ?? null)
      : null;
  const toReview = (decks ?? []).reduce((sum, deck) => sum + deck.due + deck.new, 0);
  const cardCount = (decks ?? []).reduce((sum, deck) => sum + deck.cards, 0);
  const soonExams = exams.filter(
    (one) => daysBetween(today, one.exam.due) <= AHEAD_DAYS,
  ).length;

  let page: ReactNode;
  if (view.kind === "quizzes") {
    page = (
      <Quizzes
        header={header}
        quizzes={quizzes}
        problem={quizzesProblem}
        onRefresh={refreshQuizzes}
      />
    );
  } else if (view.kind === "quiz") {
    page = (
      <QuizPage
        key={view.quiz}
        view={view}
        header={header}
        courses={courses}
        onChanged={refreshCreate}
      />
    );
  } else if (view.kind === "assignments") {
    page = (
      <Assignments
        header={header}
        assignments={assignments}
        problem={assignmentsProblem}
        onRefresh={refreshAssignments}
      />
    );
  } else if (view.kind === "assignment") {
    page = (
      <AssignmentPage
        key={view.assignment}
        view={view}
        header={header}
        onChanged={refreshCreate}
      />
    );
  } else if (view.kind === "to-grade") {
    page = (
      <ToGrade
        header={header}
        found={toGrade}
        problem={assignmentsProblem}
        onRefresh={refreshAssignments}
      />
    );
  } else if (view.kind === "grading") {
    page = (
      <GradingPage
        key={view.share}
        view={view}
        header={header}
        onChanged={refreshAssignments}
      />
    );
  } else if (view.kind === "class") {
    page = (
      <ClassPage
        key={view.class}
        id={view.class}
        header={header}
        quizzes={quizzes ?? []}
        assignments={assignments ?? []}
        page={view.page}
        studentAccounts={accounts}
        plans={degrees}
        onChanged={refreshCreate}
      />
    );
  } else if (view.kind === "keep") {
    page = (
      <KeepMissed
        key={view.attempt}
        attempt={view.attempt}
        header={header}
        onKept={refresh}
      />
    );
  } else if (view.kind === "review") {
    page = (
      <Review
        key={view.deck ?? ""}
        deck={view.deck}
        decks={decks ?? []}
        courses={courses}
        menu={menu}
        onReviewed={refreshSoon}
        onClose={() => {
          void refresh();
          go({ kind: "today" });
        }}
      />
    );
  } else if (view.kind === "cards") {
    page = decks ? (
      <Cards
        header={(title, detail, children) => header(title, detail, children)}
        deckId={view.deck}
        decks={decks}
        courses={courses}
        degree={id}
        onDecksChanged={refresh}
        onOpen={go}
      />
    ) : (
      <>
        {header(t("Cards"))}
        <div className="flex-1" />
      </>
    );
  } else if (view.kind === "drills") {
    page = (
      <Drills
        key={`${view.drill}\n${view.level}`}
        header={header}
        drill={view.drill}
        level={view.level}
        on={hasWorked}
      />
    );
  } else if (!id) {
    page = (
      <>
        {header(t("Today"))}
        <NoDegree />
      </>
    );
  } else if (view.kind === "exams") {
    page = (
      <Exams header={header(t("Exams"))} exams={exams} today={today} onOpen={go} />
    );
  } else if (view.kind === "course" && course) {
    page = (
      <CourseView
        key={course.path}
        header={header(course.title, named?.name)}
        course={course}
        year={degree.state === "open" ? degree.year : null}
        today={today}
        waypoint={waypoint}
        onOpen={go}
      />
    );
  } else if (view.kind === "practice" && course && degree.state === "open") {
    const topic = course.topics.find((one) => one.id === view.topic);
    const plan = { id, name: named?.name ?? "" };
    const toCourse = () => go({ kind: "course", course: course.path });
    const quizHeader = (title: string, buttons?: ReactNode) =>
      header(
        title,
        course.title,
        <>
          {buttons}
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-1.5")}
            onClick={toCourse}
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {t("Back to the course")}
          </button>
        </>,
      );
    const started = (quiz: string, style: QuizStyle) =>
      go({ kind: "practice", course: course.path, topic: view.topic, style, quiz });
    page = view.quiz ? (
      <WrittenQuiz
        key={view.quiz}
        id={view.quiz}
        server={server}
        course={course}
        degree={plan}
        today={today}
        header={quizHeader}
        onSave={(checks) => degree.addChecks(course.path, checks)}
        onKeep={(cards) => keepCards(course, cards)}
        onStarted={started}
        onBack={() =>
          go({
            kind: "practice",
            course: course.path,
            topic: view.topic,
            style: view.style,
          })
        }
        onClose={toCourse}
      />
    ) : topic ? (
      <Practice
        key={`${course.path}\n${topic.id}\n${view.style}`}
        course={course}
        topic={topic}
        degree={plan}
        today={today}
        server={server}
        initialStyle={view.style}
        header={quizHeader}
        onStarted={started}
        onClose={toCourse}
      />
    ) : (
      <Missing
        header={header(course.title)}
        text={t("This course has no such topic.")}
      />
    );
  } else if (view.kind === "course" || view.kind === "practice") {
    page = (
      <Missing
        header={header(t("Course"))}
        text={t("This study plan has no such course.")}
      />
    );
  } else {
    page = (
      <Today
        header={header(
          t("Today"),
          formatDate(new Date(), { weekday: "long", day: "numeric", month: "long" }),
        )}
        courses={courses}
        spots={spots}
        exams={exams}
        today={today}
        stats={stats}
        decks={decks}
        waypoint={waypoint}
        onOpen={go}
      />
    );
  }

  return (
    <AgreementProvider
      client={server.agreements}
      name={account.name}
      openPdf={() => window.location.assign(accountPage(AGREEMENT_DRAFT_PDF))}
      off={!accounts || side !== "create"}
    >
      <DraftWork.Provider value={work}>
        <div className={cn("app", navOpen && "nav-open")}>
          <div className="scrim" onClick={() => setNavOpen(false)} />
          <aside className="sidebar">
            <div className="flex h-11 flex-none items-center gap-1 px-2 text-sm font-semibold">
              <AppSwitcher app="primer">
                <Mark className="size-[22px]" />
              </AppSwitcher>
              <span>{APP_NAME}</span>
            </div>
            {(side === "create" ||
              (quizzes?.length ?? 0) > 0 ||
              (assignments?.length ?? 0) > 0) && (
              <SideSwitch
                side={side}
                onSwitch={(next) =>
                  go(next === "create" ? { kind: "quizzes" } : { kind: "today" })
                }
              />
            )}
            <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 pt-1">
              {side === "create" ? (
                <>
                  {row(
                    { kind: "quizzes" },
                    t("Quizzes"),
                    <ListChecks aria-hidden />,
                    quizzes?.length,
                    tn(quizzes?.length ?? 0, "One quiz", "{count} quizzes"),
                  )}
                  {accounts && (
                    <>
                      {row(
                        { kind: "assignments" },
                        t("Assignments"),
                        <FileText aria-hidden />,
                        assignments?.length,
                        tn(
                          assignments?.length ?? 0,
                          "One assignment",
                          "{count} assignments",
                        ),
                      )}
                      {row(
                        { kind: "to-grade" },
                        t("To grade"),
                        <Inbox aria-hidden />,
                        toGrade?.total,
                        tn(
                          toGrade?.total ?? 0,
                          "One student's work to grade",
                          "The work of {count} students to grade",
                        ),
                      )}
                    </>
                  )}
                  {classes && (
                    <>
                      <div className="flex items-center justify-between pt-4 pr-0.5 pb-1 pl-2">
                        <h2 className="text-xs text-muted-foreground">
                          {t("Classes")}
                        </h2>
                        <button
                          type="button"
                          className="quiz-icon size-6"
                          aria-label={t("New class…")}
                          title={t("New class…")}
                          onClick={addClass}
                        >
                          <Plus className="size-3.5" aria-hidden />
                        </button>
                      </div>
                      {classes.classes.map((one) =>
                        row(
                          { kind: "class", class: one.id },
                          one.name,
                          <UsersRound aria-hidden />,
                          one.quizzes,
                          accounts
                            ? tn(
                                one.quizzes,
                                "One quiz or assignment",
                                "{count} quizzes and assignments",
                              )
                            : tn(one.quizzes, "One quiz", "{count} quizzes"),
                        ),
                      )}
                      {classes.classes.length === 0 && (
                        <p className="px-2 py-1 text-xs text-muted-foreground">
                          {t("Give a class its quizzes on one page.")}
                        </p>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  {row({ kind: "today" }, t("Today"), <Sun aria-hidden />)}
                  {row(
                    { kind: "review", deck: null },
                    t("Review"),
                    <Repeat aria-hidden />,
                    toReview,
                    tn(toReview, "One card to review", "{count} cards to review"),
                  )}
                  {row(
                    { kind: "cards", deck: null },
                    t("Cards"),
                    <Layers aria-hidden />,
                    cardCount,
                    tn(cardCount, "One card", "{count} cards"),
                  )}
                  {row(
                    { kind: "exams" },
                    t("Exams"),
                    <GraduationCap aria-hidden />,
                    soonExams,
                    tn(
                      soonExams,
                      "One exam in the next four weeks",
                      "{count} exams in the next four weeks",
                    ),
                  )}
                  {hasWorked &&
                    row(
                      { kind: "drills", drill: null, level: 1 },
                      t("Drills"),
                      <Dumbbell aria-hidden />,
                    )}
                  {named && (
                    <>
                      <div className="px-1 pt-4 pb-1">
                        {degrees.length > 1 ? (
                          <Select
                            className="h-7 w-full rounded-md border-0 bg-transparent px-1 text-xs text-muted-foreground hover:bg-accent"
                            aria-label={t("Study plan")}
                            value={named.id}
                            options={degrees.map((one) => ({
                              value: one.id,
                              label: one.name,
                            }))}
                            onChange={onDegree}
                          />
                        ) : (
                          <h2 className="truncate px-1 text-xs text-muted-foreground">
                            {named.name}
                          </h2>
                        )}
                      </div>
                      {courses.map((one) =>
                        row(
                          { kind: "course", course: one.path },
                          one.title,
                          <span
                            className="course-dot"
                            style={{ background: courseColor(one.color) }}
                            aria-hidden
                          />,
                          weakIn.get(one.path),
                          tn(
                            weakIn.get(one.path) ?? 0,
                            "One weak spot before its next exam",
                            "{count} weak spots before its next exam",
                          ),
                        ),
                      )}
                      {courses.length === 0 && (
                        <p className="px-2 py-1 text-xs text-muted-foreground">
                          {t("No courses this year yet.")}
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
            </nav>
            {side === "practice" && quizzes?.length === 0 && !assignments?.length && (
              <div className="px-1 pb-1">
                {row({ kind: "quizzes" }, t("Create a quiz"), <PenLine aria-hidden />)}
              </div>
            )}
            <div className="flex h-10 flex-none items-center gap-1 border-t px-1">
              <button
                type="button"
                className="row min-w-0 flex-1"
                onClick={() => setSettings(true)}
              >
                <SettingsIcon aria-hidden />
                {t("Settings")}
              </button>
              <HelpMenu
                start="https://scholarkit.app/docs/primer/getting-started/"
                guide={{
                  label: t("Primer on scholarkit.app"),
                  url: "https://scholarkit.app/primer",
                }}
                source="https://github.com/dwarsbit/primer-oss"
              />
            </div>
          </aside>

          <main className="relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[10px] bg-card shadow-[0_1px_2px_oklch(14.5%_0.008_326/5%),0_0_0_1px_var(--border)]">
            <AgreementBanner />
            {page}
          </main>

          {newClass && (
            <NewClassDialog
              earlier={classes?.classes ?? []}
              onMade={() => void refreshClasses()}
              onClose={() => setNewClass(false)}
            />
          )}
          {settings && (
            <SettingsDialog
              onClose={() => setSettings(false)}
              accountCard={
                <AccountCard
                  account={{ ...account, photo: account.image }}
                  plan={account.plan}
                  loadUsage={() => server.usage()}
                  onManage={() => window.location.assign(accountPage("/account"))}
                  onUpgrade={(next) => window.location.assign(accountPage(next))}
                  external={false}
                  onSignOut={signOut}
                />
              }
            />
          )}
          <TaskTray app="primer" onOpen={openTask} />
        </div>
      </DraftWork.Provider>
    </AgreementProvider>
  );
}

/** Practice, where someone learns, and Create, where they write and grade for students. */
function SideSwitch({
  side,
  onSwitch,
}: {
  side: Side;
  onSwitch: (side: Side) => void;
}) {
  const sides: Array<[Side, string]> = [
    ["practice", t("Practice")],
    ["create", t("Create")],
  ];
  return (
    <div className="side-switch" role="group" aria-label={t("Practice or Create")}>
      {sides.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={side === key}
          onClick={() => side !== key && onSwitch(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Missing({ header, text }: { header: ReactNode; text: string }) {
  return (
    <>
      {header}
      <div className="grid flex-1 place-items-center p-6 text-sm text-muted-foreground">
        {text}
      </div>
    </>
  );
}

/** Without a degree in Waypoint: what Primer needs, and where to make it. */
function NoDegree() {
  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="max-w-sm text-center">
        <Mark className="mx-auto size-9" />
        <h2 className="mt-3 text-[15px] font-semibold">
          {t("Plan your courses in Waypoint")}
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
          {t(
            "Primer practices the topics your exams ask about. Add your courses, exams and topics in Waypoint, and they show up here.",
          )}
        </p>
        <a
          href={projectPage("waypoint")}
          className={cn(BUTTON, "mt-4 inline-flex items-center")}
        >
          {t("Open Waypoint")}
        </a>
      </div>
    </div>
  );
}
