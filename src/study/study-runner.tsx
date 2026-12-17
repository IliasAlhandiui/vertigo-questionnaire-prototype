"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { copy } from "./copy";
import { catalogueA, catalogueB, profiles, terms, yesNo } from "./fixtures";
import type { Answers, Branch, Language, Question, Stage } from "./fixtures";
import { assignment, getBranch, getQuestions, moveToBranch, pagesFor, scoreRun, scoreTerm } from "./model";
import { CatalogueProgress, StudyIcon } from "./study-visuals";
import { createLocalRecorder } from "./telemetry";
import type { EventName } from "./telemetry";

type Phase = "intro" | "permission" | "profile" | "questions" | "transition" | "review"
  | "edit" | "branch-change" | "ratings" | "term" | "preference" | "complete";
type Choice = Question["options"][number];
type Ratings = { ease?: number; clarity?: number; confidence?: number };
type PendingBranch = { next: Branch; answers: Answers; origin: "edit" | "questions" };
type EventPayload = Parameters<ReturnType<typeof createLocalRecorder>["record"]>[1];

function ChoiceList({ label, group, options, lang, value, onChange }: {
  label: ReactNode;
  group: string;
  options: readonly Choice[];
  lang: Language;
  value?: string;
  onChange: (choice: string) => void;
}) {
  return (
    <fieldset className="choice-set">
      <legend>{label}</legend>
      <div className="choices">
        {options.map((option) => (
          <label className="choice" key={option.id}>
            <input type="radio" name={group} value={option.id} checked={value === option.id}
              onChange={() => onChange(option.id)} />
            <span>{option.label[lang]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Rating({ label, group, value, onChange, low, high }: {
  label: string;
  group: string;
  value?: number;
  onChange: (value: number) => void;
  low: string;
  high: string;
}) {
  return (
    <fieldset className="rating">
      <legend>{label}</legend>
      <div className="rating-values">
        {Array.from({ length: 7 }, (_, index) => index + 1).map((number) => (
          <label key={number} className="rating-value">
            <input type="radio" name={group} checked={value === number} onChange={() => onChange(number)} />
            <span>{number}</span>
          </label>
        ))}
      </div>
      <div className="rating-scale"><span>{low}</span><span>{high}</span></div>
    </fieldset>
  );
}

export function StudyRunner() {
  const [lang, setLang] = useState<Language>("en");
  const [darkMode, setDarkMode] = useState(false);
  const [phase, setPhase] = useState<Phase>("intro");
  const [setup, setSetup] = useState(() => assignment(0, 0));
  const [runIndex, setRunIndex] = useState<0 | 1>(0);
  const [stage, setStage] = useState<Stage>("a");
  const [page, setPage] = useState(0);
  const [branch, setBranch] = useState<Branch>();
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<Question>();
  const [draft, setDraft] = useState("");
  const [pendingBranch, setPendingBranch] = useState<PendingBranch>();
  const [ratings, setRatings] = useState<Ratings>({});
  const [termIndex, setTermIndex] = useState<0 | 1>(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpSeen, setHelpSeen] = useState(false);
  const [hint, setHint] = useState(false);
  const [termAnswer, setTermAnswer] = useState("");
  const [familiar, setFamiliar] = useState("");
  const [helpful, setHelpful] = useState("");
  const [preference, setPreference] = useState("");
  const [localTest, setLocalTest] = useState(false);
  const telemetry = useRef<ReturnType<typeof createLocalRecorder> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const startedRun = useRef<0 | 1 | null>(null);
  const questionContent = useRef<HTMLElement>(null);
  const studyHeader = useRef<HTMLElement>(null);

  const t = copy[lang];
  const run = setup.runs[runIndex];
  const profile = profiles[run.profileIndex];
  const help = setup.help[termIndex];
  const term = terms[help.termIndex];
  const questions = getQuestions(stage, branch);
  const pages = pagesFor(questions, run.variant);
  const currentQuestions = pages[page] ?? [];
  const applicable = branch ? [...catalogueA, ...catalogueB[branch]] : catalogueA;
  const missing = applicable.filter((question) => !answers[question.id]);
  const screenKey = `${phase}-${runIndex}-${stage}-${page}-${termIndex}`;
  const captureActive = localTest && phase !== "complete";

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const header = studyHeader.current;
    if (!header) return;
    const updateHeight = () => {
      const height = Math.ceil(header.getBoundingClientRect().height);
      document.documentElement.style.setProperty("--study-header-height", `${height}px`);
    };
    updateHeight();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(updateHeight);
    observer?.observe(header);
    return () => {
      observer?.disconnect();
      document.documentElement.style.removeProperty("--study-header-height");
    };
  }, []);

  useEffect(() => {
    if (screenKey.startsWith("intro-")) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [screenKey]);

  useEffect(() => {
    if (!captureActive) return;
    const noteVisibility = () => telemetry.current?.record("page_visibility_changed", { state: document.visibilityState });
    let input = "";
    const noteInput = (next: string) => {
      if (input === next) return;
      input = next;
      telemetry.current?.record("input_method_changed", { input });
    };
    const pointerDown = (event: PointerEvent) => noteInput(event.pointerType || "pointer");
    const keyboardDown = () => noteInput("keyboard");
    document.addEventListener("visibilitychange", noteVisibility);
    document.addEventListener("pointerdown", pointerDown, { passive: true });
    document.addEventListener("keydown", keyboardDown);
    noteVisibility();
    return () => {
      document.removeEventListener("visibilitychange", noteVisibility);
      document.removeEventListener("pointerdown", pointerDown);
      document.removeEventListener("keydown", keyboardDown);
    };
  }, [captureActive]);

  useEffect(() => {
    if (!captureActive || phase !== "questions" || typeof IntersectionObserver === "undefined") return;
    const header = studyHeader.current;
    const prompts = questionContent.current?.querySelectorAll("[data-question-id] legend");
    const active = new Set<string>();
    let observer: IntersectionObserver | undefined;
    let previousOffset = -1;
    const onVisibilityChange: IntersectionObserverCallback = (entries) => {
      for (const entry of entries) {
        const id = entry.target.closest<HTMLElement>("[data-question-id]")?.dataset.questionId;
        if (!id) continue;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.6;
        if (visible === active.has(id)) continue;
        if (visible) active.add(id);
        else active.delete(id);
        telemetry.current?.record("question_visibility_changed", { question: id, visible, stage, run: runIndex + 1, screen: page + 1 });
      }
    };
    const observePrompts = () => {
      const offset = Math.ceil(header?.getBoundingClientRect().height ?? 0);
      if (offset === previousOffset) return;
      previousOffset = offset;
      observer?.disconnect();
      const visibility = new IntersectionObserver(onVisibilityChange, {
        threshold: 0.6, rootMargin: `-${offset}px 0px 0px 0px`,
      });
      observer = visibility;
      prompts?.forEach((prompt) => visibility.observe(prompt));
    };
    observePrompts();
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(observePrompts);
    if (header) resize?.observe(header);
    return () => {
      resize?.disconnect();
      observer?.disconnect();
    };
  }, [captureActive, page, phase, runIndex, stage]);

  function record(type: EventName, payload: EventPayload = {}) {
    telemetry.current?.record(type, { run: runIndex + 1, variant: run.variant, profile: profile.name, ...payload });
  }

  function show(next: Phase) {
    if (next !== phase && next !== "complete") telemetry.current?.record("phase_changed", { phase: next });
    setError("");
    setPhase(next);
  }

  function resetRun() {
    setStage("a");
    setPage(0);
    setBranch(undefined);
    setAnswers({});
    setRatings({});
    setEdit(undefined);
    setPendingBranch(undefined);
  }

  function start(withTelemetry: boolean) {
    const random = new Uint8Array(2);
    crypto.getRandomValues(random);
    const mainCell = random[0] % 4;
    const helpCell = random[1] % 4;
    setSetup(assignment(mainCell, helpCell));
    setRunIndex(0);
    startedRun.current = null;
    setTermIndex(0);
    setPreference("");
    resetRun();
    setLocalTest(withTelemetry);
    if (withTelemetry) {
      telemetry.current = createLocalRecorder(lang);
      telemetry.current.record("session_started", { mainCell, helpCell });
    }
    show("profile");
  }

  function exit() {
    if (phase !== "complete" && !window.confirm(t.leaveConfirm)) return;
    telemetry.current?.clear();
    telemetry.current = null;
    setLocalTest(false);
    resetRun();
    resetHelp();
    show("intro");
  }

  function openPage(nextStage: Stage, nextPage: number, nextBranch = branch) {
    setStage(nextStage);
    setPage(nextPage);
    record("screen_entered", { stage: nextStage, screen: nextPage + 1, branch: nextBranch ?? null });
    show("questions");
  }

  function beginStage(nextStage: Stage) {
    if (nextStage === "a" && startedRun.current !== runIndex) {
      record("run_started");
      startedRun.current = runIndex;
    }
    record("stage_started", { stage: nextStage, branch: branch ?? null });
    openPage(nextStage, 0);
  }

  function openReview() {
    record("review_opened", {
      missing: missing.length,
      plannedOmissionPresent: !answers[applicable[applicable.length - 1].id],
    });
    show("review");
  }

  function selectAnswer(question: Question, value: string) {
    record("answer_selected", {
      question: question.id, previous: answers[question.id] ?? null, value, stage, screen: page + 1,
    });
    setAnswers({ ...answers, [question.id]: value });
    setError("");
  }

  function assignBranch(next: Branch, updated: Answers) {
    record("branch_assigned", { branch: next, previous: branch ?? null, expected: profile.branch });
    setAnswers(moveToBranch(updated, branch, next));
    setBranch(next);
    show("transition");
  }

  function validate(code: string, message: string, question?: string) {
    record("validation_shown", { code, question: question ?? null, phase, stage });
    setError(message);
  }

  function nextQuestionPage() {
    for (const question of currentQuestions) {
      record("answer_committed", { question: question.id, value: answers[question.id] ?? null, stage, screen: page + 1 });
    }
    record("navigation_used", { direction: "next", stage, screen: page + 1 });
    if (page + 1 < pages.length) {
      openPage(stage, page + 1);
      return;
    }
    if (stage === "b") {
      openReview();
      return;
    }
    const nextBranch = getBranch(answers);
    const unanswered = catalogueA.find((question) => !answers[question.id]);
    if (!nextBranch || unanswered) {
      const missingPage = pages.findIndex((group) => group.some((item) => item.id === unanswered?.id));
      if (missingPage >= 0) openPage("a", missingPage);
      validate("catalogue_a_incomplete", t.missingA, unanswered?.id);
      return;
    }
    record("stage_finished", { stage: "a" });
    if (branch && branch !== nextBranch) {
      setPendingBranch({ next: nextBranch, answers, origin: "questions" });
      show("branch-change");
      return;
    }
    assignBranch(nextBranch, answers);
  }

  function previousQuestionPage() {
    record("navigation_used", { direction: "back", stage, screen: page + 1 });
    if (page > 0) openPage(stage, page - 1);
    else show(stage === "a" ? "profile" : "transition");
  }

  function editAnswer(question: Question) {
    setEdit(question);
    setDraft(answers[question.id] ?? "");
    record("review_edit_opened", { question: question.id, unanswered: !answers[question.id] });
    show("edit");
  }

  function saveEdit() {
    if (!edit || !draft) return;
    const updated = { ...answers, [edit.id]: draft };
    const nextBranch = getBranch(updated);
    if (nextBranch && nextBranch !== branch) {
      setPendingBranch({ next: nextBranch, answers: updated, origin: "edit" });
      show("branch-change");
      return;
    }
    record("answer_committed", { question: edit.id, previous: answers[edit.id] ?? null, value: draft, review: true });
    setAnswers(updated);
    show("review");
  }

  function finishRun() {
    if (!branch || missing.length) {
      validate("review_incomplete", t.reviewRequired, missing[0]?.id);
      return;
    }
    const score = scoreRun(answers, branch, run.profileIndex);
    record("stage_finished", { stage: "b", branch });
    record("run_finished", {
      branch, expected: score.expectedBranch, aCorrect: score.a.correct, aTotal: score.a.total,
      bCorrect: score.b?.correct ?? null, bTotal: score.b?.total ?? null, correctionApplied: score.correctionApplied,
    });
    show("ratings");
  }

  function submitRatings() {
    record("rating_submitted", { ease: ratings.ease ?? null, clarity: ratings.clarity ?? null, confidence: ratings.confidence ?? null });
    if (runIndex === 0) {
      setRunIndex(1);
      resetRun();
      show("profile");
      return;
    }
    beginHelp(0);
  }

  function resetHelp() {
    setHelpOpen(false);
    setHelpSeen(false);
    setHint(false);
    setTermAnswer("");
    setFamiliar("");
    setHelpful("");
  }

  function beginHelp(index: 0 | 1) {
    setTermIndex(index);
    resetHelp();
    const task = setup.help[index];
    telemetry.current?.record("help_trial_started", { term: terms[task.termIndex].id, affordance: task.affordance, order: index + 1 });
    show("term");
  }

  function toggleHelp() {
    telemetry.current?.record(helpOpen ? "help_closed" : "help_opened", {
      term: term.id, affordance: help.affordance, assisted: hint,
    });
    setHelpOpen(!helpOpen);
    setHelpSeen(true);
  }

  function submitTerm() {
    if (!termAnswer) {
      validate("term_answer_required", t.answerRequired);
      return;
    }
    if (helpOpen) telemetry.current?.record("help_closed", { term: term.id, affordance: help.affordance, reason: "continue" });
    telemetry.current?.record("help_trial_finished", {
      term: term.id, affordance: help.affordance, order: termIndex + 1, answer: termAnswer,
      correct: scoreTerm(help.termIndex, termAnswer), helpSeen, hint, familiar: familiar || null, helpful: helpful || null,
    });
    if (termIndex === 0) beginHelp(1);
    else show("preference");
  }

  function completeSession() {
    telemetry.current?.record("session_finished", { preference: preference || null });
    show("complete");
  }

  function download() {
    const snapshot = telemetry.current?.snapshot();
    if (!snapshot) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `vertigo-local-test-${snapshot.sessionId}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function title(text: string, className?: string) {
    return <h1 ref={heading} tabIndex={-1} className={className}>{text}</h1>;
  }

  const profilePanel = (
    <details className="profile-disclosure" onToggle={(event) => record("profile_toggled", { open: event.currentTarget.open })}>
      <summary>{t.viewProfile}<span aria-hidden="true">{profile.name}</span></summary>
      <p>{profile.story[lang]}</p>
    </details>
  );

  const alert = error && <p className="attention" role="alert">{error}</p>;

  let content: ReactNode;
  let actions: ReactNode;
  if (phase === "intro") {
    content = (
      <>
        <p className="section-label">{t.study}</p>
        {title(t.introTitle)}
        <p className="description">{t.introBody}</p>
        <ul className="overview">
          <li><span className="overview-icon icon-clock" aria-hidden="true" />{t.duration}</li>
          <li><span className="overview-icon icon-profile" aria-hidden="true" />{t.scenarioCount}</li>
          <li><span className="overview-icon icon-help" aria-hidden="true">?</span>{t.helpTask}</li>
        </ul>
        <p className="quiet-note">{t.introNote}</p>
        <section className="privacy-notice" aria-labelledby="privacy-title">
          <h2 id="privacy-title">{t.privacyTitle}</h2>
          <dl className="privacy-modes">
            <div><dt>{t.privacyPracticeTitle}</dt><dd>{t.privacyPractice}</dd></div>
            <div><dt>{t.localTitle}</dt><dd>{t.privacyOptional}</dd></div>
          </dl>
        </section>
      </>
    );
    actions = <><button className="primary" onClick={() => start(false)}>{t.practice}</button>
      <button className="text-button" onClick={() => show("permission")}>{t.localMode}</button></>;
  } else if (phase === "permission") {
    content = (
      <>
        <p className="section-label">{t.localTitle}</p>
        {title(t.privacyTitle)}
        <p className="description">{t.privacyPurpose}</p>
        <div className="privacy-details">
          <section aria-labelledby="privacy-data-title">
            <h2 id="privacy-data-title">{t.privacyDataTitle}</h2>
            <ul className="privacy-data">
              {t.privacyData.map(({ label, text }) => (
                <li key={label}><strong>{label}</strong><p>{text}</p></li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="privacy-storage-title">
            <h2 id="privacy-storage-title">{t.privacyStorageTitle}</h2>
            <p>{t.privacyStorage}</p>
          </section>
          <section aria-labelledby="privacy-withdrawal-title">
            <h2 id="privacy-withdrawal-title">{t.privacyWithdrawalTitle}</h2>
            <p>{t.privacyWithdrawal}</p>
          </section>
        </div>
      </>
    );
    actions = <div className="paired-actions privacy-actions">
      <button className="secondary" onClick={() => show("intro")}>{t.localCancel}</button>
      <button className="primary" onClick={() => start(true)}>{t.localAccept}</button>
    </div>;
  } else if (phase === "profile") {
    content = (
      <>
        <p className="section-label">{t.run} {runIndex + 1} / 2</p>
        {title(t.profile)}
        <p className="description">{t.runIntro}</p>
        <div className="profile-card"><span className="initial" aria-hidden="true">{profile.name[0]}</span>
          <h2>{profile.name}</h2><p>{profile.story[lang]}</p></div>
      </>
    );
    actions = <button className="primary" onClick={() => beginStage("a")}>{t.startQuestions}</button>;
  } else if (phase === "questions") {
    content = (
      <>
        {title(`${t.catalogue} ${stage.toUpperCase()}`, "sr-only")}
        {profilePanel}
        {currentQuestions.map((question, index) => (
          <div className="question-block" key={question.id} data-question-id={question.id}>
            <p className="question-number">
              {t.question} {page * (run.variant === "single" ? 1 : 2) + index + 1} {lang === "de" ? "von" : "of"} {questions.length}
            </p>
            <ChoiceList label={question.title[lang]} group={question.id} options={question.options}
              lang={lang} value={answers[question.id]} onChange={(value) => selectAnswer(question, value)} />
            {stage === "b" && question.id === questions.at(-1)?.id && !answers[question.id]
              && <p className="notice">{t.skipInstruction}</p>}
          </div>
        ))}
        {alert}
      </>
    );
    actions = <div className="paired-actions">
      <button className="secondary" onClick={previousQuestionPage}><StudyIcon name="left" />{t.back}</button>
      <button className="primary" onClick={nextQuestionPage}>{t.next}<StudyIcon name="right" /></button>
    </div>;
  } else if (phase === "transition") {
    content = <><p className="section-label">{t.catalogue} B</p>{title(t.transitionTitle)}
      <p className="description">{t.transitionBody}</p>{profilePanel}</>;
    actions = <div className="paired-actions">
      <button className="secondary" onClick={() => openPage("a", pagesFor(catalogueA, run.variant).length - 1)}><StudyIcon name="left" />{t.back}</button>
      <button className="primary" onClick={() => beginStage("b")}>{t.transitionButton}<StudyIcon name="right" /></button>
    </div>;
  } else if (phase === "review") {
    content = (
      <>
        {title(t.reviewTitle)}
        <p className="description">{missing.length ? t.reviewBody : t.reviewReady}</p>
        {profilePanel}
        {!missing.length && <p className="notice">{profile.correction[lang]}</p>}
        {(["a", "b"] as const).map((catalogue) => {
          const reviewQuestions = getQuestions(catalogue, branch);
          if (!reviewQuestions.length) return null;
          return (
            <section className="review-group" key={catalogue}>
              <h2>{t.catalogue} {catalogue.toUpperCase()}</h2>
              <ul className="review-list">
                {reviewQuestions.map((question) => {
                  const value = question.options.find((option) => option.id === answers[question.id]);
                  return <li key={question.id}><div>
                    <span>{question.title[lang]}</span>
                    <strong className={value ? "" : "missing"}>{value?.label[lang] ?? t.missing}</strong>
                  </div><button className="text-button" aria-label={`${t.edit} · ${question.title[lang]}`}
                    onClick={() => editAnswer(question)}><StudyIcon name="edit" />{t.edit}</button></li>;
                })}
              </ul>
            </section>
          );
        })}
        {alert}
      </>
    );
    actions = <button className="primary" onClick={finishRun}>{t.reviewAction}<StudyIcon name="right" /></button>;
  } else if (phase === "edit" && edit) {
    content = <>{title(t.edit)}{profilePanel}
      {!missing.length && edit.id === "a-company" && <p className="notice">{profile.correction[lang]}</p>}
      <div className="question-block"><ChoiceList label={edit.title[lang]} options={edit.options} group="review-edit" lang={lang}
        value={draft} onChange={setDraft} /></div></>;
    actions = <><button className="primary" disabled={!draft} onClick={saveEdit}>{t.save}</button>
      <button className="text-button" onClick={() => show("review")}>{t.cancelEdit}</button></>;
  } else if (phase === "branch-change" && pendingBranch) {
    content = <>{title(t.branchTitle)}<p className="description">{t.branchBody}</p></>;
    actions = <>
      <button className="primary" onClick={() => {
        if (pendingBranch.origin === "edit") record("answer_committed", {
          question: "a-trigger", previous: answers["a-trigger"] ?? null, value: pendingBranch.answers["a-trigger"] ?? null, review: true,
        });
        assignBranch(pendingBranch.next, pendingBranch.answers);
        setPendingBranch(undefined);
      }}>{t.branchConfirm}</button>
      <button className="text-button" onClick={() => {
        record("branch_change_cancelled", { branch: pendingBranch.next });
        if (pendingBranch.origin === "questions") setAnswers({ ...answers, "a-trigger": branch === "1" ? "movement" : "rest" });
        show(pendingBranch.origin === "edit" ? "review" : "questions");
        setPendingBranch(undefined);
      }}>{t.branchCancel}</button>
    </>;
  } else if (phase === "ratings") {
    content = <><p className="section-label">{t.run} {runIndex + 1} / 2</p>{title(t.experience)}
      <Rating label={t.ease} group="ease" value={ratings.ease} low={t.difficult} high={t.easy}
        onChange={(ease) => setRatings({ ...ratings, ease })} />
      <Rating label={t.clarity} group="clarity" value={ratings.clarity} low={t.unclear} high={t.clear}
        onChange={(clarity) => setRatings({ ...ratings, clarity })} />
      <Rating label={t.confidence} group="confidence" value={ratings.confidence} low={t.notConfident} high={t.veryConfident}
        onChange={(confidence) => setRatings({ ...ratings, confidence })} /></>;
    actions = <button className="primary" onClick={submitRatings}>{t.next}</button>;
  } else if (phase === "term") {
    content = <>
      <p className="section-label">{t.termTask} · {termIndex + 1} / 2</p>
      {title(t.termTitle)}
      <button className={`term-button ${help.affordance === "signposted" ? "signposted" : ""}`}
        aria-expanded={helpOpen} aria-controls="term-definition" onClick={toggleHelp}>
        {term.name[lang]}{help.affordance === "signposted" && <StudyIcon name="help" />}
      </button>
      <p className="notice" id="term-definition" hidden={!helpOpen}>{term.definition[lang]}</p>
      <div className="term-hint">{hint ? <p className="quiet-note" role="status">{t.hint}</p>
        : !helpSeen && <button className="text-button" onClick={() => {
          telemetry.current?.record("hint_offered", { term: term.id, affordance: help.affordance });
          setHint(true);
        }}>{t.showHint}</button>}</div>
      <ChoiceList label={term.prompt[lang]} group="term-answer" lang={lang} options={term.options}
        value={termAnswer} onChange={(value) => { setTermAnswer(value); setError(""); }} />
      <ChoiceList label={t.familiar} group="term-familiar" lang={lang} options={yesNo} value={familiar} onChange={setFamiliar} />
      {helpSeen && <ChoiceList label={t.helpful} group="term-helpful" lang={lang} options={yesNo} value={helpful} onChange={setHelpful} />}
      {alert}
    </>;
    actions = <button className="primary" onClick={submitTerm}>{t.next}</button>;
  } else if (phase === "preference") {
    content = <>{title(t.compared)}<ChoiceList label={t.comparePrompt} group="preference" lang={lang}
      options={[{ id: "single", label: { en: copy.en.single, de: copy.de.single } },
        { id: "grouped", label: { en: copy.en.grouped, de: copy.de.grouped } },
        { id: "none", label: { en: copy.en.noPreference, de: copy.de.noPreference } }]}
      value={preference} onChange={setPreference} /></>;
    actions = <button className="primary" onClick={completeSession}>{t.next}</button>;
  } else if (phase === "complete") {
    content = <><div className="completion-mark" aria-hidden="true">✓</div>{title(t.finished)}
      <p className="description">{t.finishedBody}</p>
      {localTest && <p className="notice">{t.testFinished}</p>}</>;
    actions = <>{localTest && <button className="primary" onClick={download}>{t.download}</button>}
      <button className={localTest ? "text-button" : "primary"} onClick={exit}>{t.returnHome}</button></>;
  }

  const showsProgress = phase === "questions" || phase === "transition" || phase === "review" || phase === "edit";

  return (
    <div className="study-page" lang={lang} data-theme={darkMode ? "dark" : "light"}>
      <header ref={studyHeader} className="study-header">
        <div className="top-bar">
          <div className="top-bar-inner">
            <div className="wordmark">VertiGO</div>
            <span className="header-caption">{t.study}</span>
            <div className="header-controls">
              {phase === "intro" || phase === "permission" ? (
                <div className="language-toggle" role="group" aria-label={lang === "en" ? "Language" : "Sprache"}>
                  <button type="button" lang="en" aria-label="English" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
                  <button type="button" lang="de" aria-label="Deutsch" aria-pressed={lang === "de"} onClick={() => setLang("de")}>DE</button>
                </div>
              ) : phase !== "complete" && (
                <button className="text-button end-session" onClick={exit}>{localTest ? t.withdraw : t.leave}</button>
              )}
              <button type="button" className="theme-toggle" role="switch" aria-checked={darkMode}
                onClick={() => setDarkMode((current) => !current)}>
                <span>{lang === "de" ? "Dunkelmodus" : "Dark mode"}</span><span className="theme-track" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        {showsProgress && (
          <div className="progress-shell">
            <CatalogueProgress answers={answers} branch={branch}
              current={phase === "questions" ? stage : phase === "transition" ? "a" : undefined}
              lang={lang} run={runIndex + 1} />
          </div>
        )}
      </header>
      <main className={showsProgress ? "study-shell with-progress" : "study-shell"}>
        <article className="study-panel" aria-label={t.study}>
          <section ref={questionContent} className="study-content">{content}</section>
          <footer className="study-actions">{actions}</footer>
        </article>
      </main>
    </div>
  );
}
