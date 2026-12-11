"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { DashboardPageFrame } from "@/app/components/dashboard/dashboard-page-frame";
import { QuizVoiceAnnouncer } from "@/app/components/dashboard/quiz-voice-announcer";
import { BrandLink } from "@/app/components/ui/brand-link";
import {
  AuthApiError,
  getQuizAttempt,
  getQuizAttemptResults,
  getQuizQuestionHint,
  retakeQuizAttempt,
  submitQuizAttempt,
  type QuizAttempt,
  type QuizAttemptResults,
} from "@/services/auth-service";

const QUIZ_DRAFT_PREFIX = "gurukul.quiz.draft.";

function getApiError(error: unknown) {
  return error instanceof AuthApiError
    ? error.message
    : "The request failed. Please try again.";
}

function formatRemainingTime(seconds: number | null) {
  if (seconds === null) return "--:--";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function restoreDraftAnswers(attempt: QuizAttempt) {
  const answers: Record<string, string> = {};
  for (const question of attempt.questions) {
    if (question.selected_option_id) {
      answers[question.id] = question.selected_option_id;
    }
  }

  try {
    const savedDraft = window.localStorage.getItem(`${QUIZ_DRAFT_PREFIX}${attempt.id}`);
    if (!savedDraft) return { answers, error: "" };

    const parsed: unknown = JSON.parse(savedDraft);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { answers, error: "Your saved answer draft could not be read." };
    }

    for (const [questionId, optionId] of Object.entries(parsed)) {
      const question = attempt.questions.find((item) => item.id === questionId);
      if (
        question &&
        typeof optionId === "string" &&
        question.options.some((option) => option.id === optionId)
      ) {
        answers[questionId] = optionId;
      }
    }
    return { answers, error: "" };
  } catch {
    return {
      answers,
      error: "Your saved answers could not be restored. Your current selections are still available.",
    };
  }
}

function QuizAttemptContent() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [isLoadingAttempt, setIsLoadingAttempt] = useState(true);
  const [attemptError, setAttemptError] = useState("");
  const [reloadAttempt, setReloadAttempt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [draftError, setDraftError] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [deadlinePerformanceTime, setDeadlinePerformanceTime] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [hints, setHints] = useState<Record<string, string>>({});
  const [hintErrors, setHintErrors] = useState<Record<string, string>>({});
  const [loadingHintQuestionId, setLoadingHintQuestionId] = useState<string | null>(null);
  const [results, setResults] = useState<QuizAttemptResults | null>(null);
  const [isLoadingResults, setIsLoadingResults] = useState(false);
  const [resultsError, setResultsError] = useState("");
  const [retakeQuestionCount, setRetakeQuestionCount] = useState("5");
  const [isRetakingAttempt, setIsRetakingAttempt] = useState(false);
  const [retakeError, setRetakeError] = useState("");
  const submissionInProgress = useRef(false);
  const timeoutSubmissionStartedFor = useRef<string | null>(null);

  useEffect(() => {
    timeoutSubmissionStartedFor.current = null;
    submissionInProgress.current = false;
  }, [attemptId]);

  useEffect(() => {
    let active = true;
    setIsLoadingAttempt(true);
    setAttemptError("");
    setAttempt(null);
    setResults(null);
    setResultsError("");
    setHints({});
    setHintErrors({});
    setAnswers({});
    setDraftError("");
    setRemainingSeconds(null);
    setDeadlinePerformanceTime(null);
    setIsSubmitting(false);
    setSubmitError("");
    setLoadingHintQuestionId(null);
    setIsLoadingResults(false);
    setIsRetakingAttempt(false);
    setRetakeError("");

    getQuizAttempt(attemptId)
      .then((loadedAttempt) => {
        if (!active) return;
        const restoredDraft = restoreDraftAnswers(loadedAttempt);
        setAttempt(loadedAttempt);
        setAnswers(restoredDraft.answers);
        setDraftError(restoredDraft.error);
        setRetakeQuestionCount(String(loadedAttempt.question_count));
      })
      .catch((requestError: unknown) => {
        if (active) setAttemptError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoadingAttempt(false);
      });

    return () => {
      active = false;
    };
  }, [attemptId, reloadAttempt]);

  useEffect(() => {
    if (
      !attempt ||
      attempt.status !== "completed" ||
      results?.attempt_id === attempt.id
    ) return;
    let active = true;
    setIsLoadingResults(true);
    setResultsError("");

    getQuizAttemptResults(attempt.id)
      .then((attemptResults) => {
        if (active) setResults(attemptResults);
      })
      .catch((requestError: unknown) => {
        if (active) setResultsError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoadingResults(false);
      });

    return () => {
      active = false;
    };
  }, [attempt, results?.attempt_id]);

  const timerAttemptId = attempt?.id;
  const timerAttemptStatus = attempt?.status;
  const timerExpiresAt = attempt?.expires_at;
  const timerServerTime = attempt?.server_time;
  const timerIsExpired = attempt?.is_expired;

  useEffect(() => {
    if (
      timerAttemptStatus !== "in_progress" ||
      !timerExpiresAt ||
      !timerServerTime
    ) {
      setRemainingSeconds(null);
      setDeadlinePerformanceTime(null);
      return;
    }

    const serverRemainingMs = Math.max(
      0,
      Date.parse(timerExpiresAt) - Date.parse(timerServerTime),
    );
    const localDeadline = performance.now() + serverRemainingMs;
    setDeadlinePerformanceTime(localDeadline);
    const updateRemaining = () => {
      const seconds = Math.max(
        0,
        Math.ceil((localDeadline - performance.now()) / 1000),
      );
      setRemainingSeconds(timerIsExpired ? 0 : seconds);
    };

    updateRemaining();
    const timerId = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(timerId);
  }, [
    timerExpiresAt,
    timerIsExpired,
    timerServerTime,
    timerAttemptStatus,
  ]);

  useEffect(() => {
    if (!timerAttemptId || timerAttemptStatus !== "in_progress") return;

    let active = true;
    const refreshDeadline = () => {
      if (document.visibilityState !== "visible") return;
      getQuizAttempt(timerAttemptId)
        .then((latestAttempt) => {
          if (active) setAttempt(latestAttempt);
        })
        .catch((requestError: unknown) => {
          if (active) setSubmitError(getApiError(requestError));
        });
    };
    document.addEventListener("visibilitychange", refreshDeadline);
    window.addEventListener("focus", refreshDeadline);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refreshDeadline);
      window.removeEventListener("focus", refreshDeadline);
    };
  }, [timerAttemptId, timerAttemptStatus]);

  const resultByQuestionId = new Map(
    (results?.results ?? []).map((questionResult) => [questionResult.id, questionResult]),
  );

  const isQuizExpired = Boolean(
    attempt?.status === "in_progress" &&
    (attempt.is_expired || remainingSeconds === 0),
  );
  const canInteract = Boolean(
    attempt?.status === "in_progress" &&
    !attempt.is_expired &&
    remainingSeconds !== null &&
    remainingSeconds > 0 &&
    !isSubmitting,
  );

  const submitAttempt = useCallback(async (timedOut: boolean) => {
    if (
      !attempt ||
      attempt.status !== "in_progress" ||
      submissionInProgress.current
    ) return;

    submissionInProgress.current = true;
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const submittedResults = await submitQuizAttempt(attempt.id, {
        answers: Object.entries(answers).map(([question_id, option_id]) => ({
          question_id,
          option_id,
        })),
        timed_out: timedOut,
      });
      setResults(submittedResults);
      setAttempt((currentAttempt) => currentAttempt
        ? {
            ...currentAttempt,
            status: "completed",
            answered_count: submittedResults.answered_count,
            score: submittedResults.score,
            questions: currentAttempt.questions.map((question) => ({
              ...question,
              selected_option_id: answers[question.id] ?? null,
              is_answered: Boolean(answers[question.id]),
            })),
          }
        : currentAttempt);
      try {
        window.localStorage.removeItem(`${QUIZ_DRAFT_PREFIX}${attempt.id}`);
        setDraftError("");
      } catch {
        setDraftError("Quiz submitted, but its saved draft could not be cleared from this browser.");
      }
    } catch (requestError) {
      setSubmitError(getApiError(requestError));
      if (requestError instanceof AuthApiError && requestError.status === 409) {
        try {
          const latestAttempt = await getQuizAttempt(attempt.id);
          setAttempt(latestAttempt);
          if (latestAttempt.status === "completed") {
            setSubmitError("");
          } else if (timedOut && !latestAttempt.is_expired) {
            timeoutSubmissionStartedFor.current = null;
            setSubmitError("");
          }
        } catch (refreshError) {
          setSubmitError(`${getApiError(requestError)} ${getApiError(refreshError)}`);
        }
      }
    } finally {
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  }, [answers, attempt]);

  useEffect(() => {
    if (
      !attempt ||
      attempt.status !== "in_progress" ||
      !isQuizExpired ||
      isSubmitting ||
      timeoutSubmissionStartedFor.current === attempt.id
    ) return;
    timeoutSubmissionStartedFor.current = attempt.id;
    void submitAttempt(true);
  }, [attempt, isQuizExpired, isSubmitting, submitAttempt]);

  function toggleAnswer(questionId: string, optionId: string) {
    if (!attempt || !canInteract) return;
    const nextAnswers = { ...answers };
    if (nextAnswers[questionId] === optionId) {
      delete nextAnswers[questionId];
    } else {
      nextAnswers[questionId] = optionId;
    }
    setAnswers(nextAnswers);
    setDraftError("");
    try {
      window.localStorage.setItem(
        `${QUIZ_DRAFT_PREFIX}${attempt.id}`,
        JSON.stringify(nextAnswers),
      );
    } catch {
      setDraftError("Your selection is active, but could not be saved for recovery after a refresh.");
    }
  }

  async function loadHint(questionId: string) {
    if (!attempt || hints[questionId] || loadingHintQuestionId) return;
    setLoadingHintQuestionId(questionId);
    setHintErrors((current) => ({ ...current, [questionId]: "" }));
    try {
      const hintResponse = await getQuizQuestionHint(attempt.id, questionId);
      setHints((current) => ({ ...current, [questionId]: hintResponse.hint }));
    } catch (requestError) {
      setHintErrors((current) => ({ ...current, [questionId]: getApiError(requestError) }));
    } finally {
      setLoadingHintQuestionId(null);
    }
  }

  async function retryResults() {
    if (!attempt) return;
    setIsLoadingResults(true);
    setResultsError("");
    try {
      setResults(await getQuizAttemptResults(attempt.id));
    } catch (requestError) {
      setResultsError(getApiError(requestError));
    } finally {
      setIsLoadingResults(false);
    }
  }

  async function retakeAttempt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attempt || attempt.status !== "completed" || isRetakingAttempt) return;
    const count = Number(retakeQuestionCount);
    if (!Number.isInteger(count) || count < 1 || count > 10) {
      setRetakeError("Choose between 1 and 10 questions.");
      return;
    }

    setIsRetakingAttempt(true);
    setRetakeError("");
    try {
      const response = await retakeQuizAttempt(attempt.id, { question_count: count });
      setIsRetakingAttempt(false);
      router.push(`/dashboard/mcq/${encodeURIComponent(response.attempt.id)}`);
    } catch (requestError) {
      setRetakeError(getApiError(requestError));
      setIsRetakingAttempt(false);
    }
  }

  return (
    <DashboardPageFrame activePage="mcq">
      {(student) => (
        <div className="mx-auto max-w-[1180px]">
          <QuizVoiceAnnouncer
            attemptId={attemptId}
            attempt={attempt}
            remainingSeconds={remainingSeconds}
            deadlinePerformanceTime={deadlinePerformanceTime}
            results={results}
            hints={Object.entries(hints).map(([id, message]) => ({ id, message }))}
            errors={[
              { id: "attempt", message: attemptError },
              { id: "draft", message: draftError },
              { id: "submit", message: submitError },
              { id: "results", message: resultsError },
              { id: "retake", message: retakeError },
              ...Object.entries(hintErrors).map(([id, message]) => ({
                id: `hint:${id}`,
                message,
              })),
            ]}
          />
          <Link
            className="inline-flex min-h-9 items-center gap-2 text-[11px] font-bold text-[#625e54] underline decoration-[#ee7066] underline-offset-4 hover:text-[#292722]"
            href="/dashboard/mcq"
          >
            <span aria-hidden="true">←</span> Back to subjects
          </Link>

          {isLoadingAttempt ? (
            <section className="mt-5 border-[1.5px] border-[#302d29] bg-[#fffefa] p-8 text-center shadow-[4px_5px_0_#292722]" role="status">
              <span className="animate-bounce font-serif text-4xl text-[#ee5d58] motion-reduce:animate-none" aria-hidden="true">✎</span>
              <p className="mb-0 mt-2 font-serif text-lg italic text-[#625e54]">Opening your quiz…</p>
            </section>
          ) : attemptError || !attempt ? (
            <section className="mt-5 border-l-4 border-[#ee5d58] bg-[#fff0ef] p-5" role="alert">
              <p className="m-0 text-[12px] text-[#5b332f]">{attemptError || "This quiz attempt could not be found."}</p>
              <button
                className="mt-4 min-h-9 border border-[#292722] bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa]"
                type="button"
                onClick={() => setReloadAttempt((current) => current + 1)}
              >
                Try again
              </button>
            </section>
          ) : (
            <section className="relative mt-6 overflow-hidden border-2 border-[#292722] bg-[#fffefa] shadow-[8px_9px_0_#292722]" aria-labelledby="quiz-attempt-title">
              <div className="h-2.5 bg-[#ee5d58]" aria-hidden="true" />
              <header className="border-b-2 border-[#292722] px-5 py-5 sm:px-10 sm:py-7">
                <div className="flex flex-col items-center border-b border-dashed border-[#292722]/35 pb-5 text-center">
                  <BrandLink
                    className="inline-flex items-center justify-center"
                    imageClassName="h-[112px] w-[min(88vw,360px)] object-cover object-center contrast-125"
                    href="/dashboard"
                    label="Gurukul.AI"
                    width={360}
                    height={112}
                    sizes="(max-width: 410px) 88vw, 360px"
                  />
                  <p className="mb-0 mt-1 text-[9px] font-extrabold tracking-[0.22em] text-[#ee5d58]">
                    STUDENT PRACTICE EXAM
                  </p>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4 pt-5">
                  <div>
                    <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#292722]">
                      QUIZ ATTEMPT · {attempt.status.replaceAll("_", " ").toUpperCase()}
                    </p>
                    <h1 className="mb-0 mt-1.5 font-serif text-[clamp(28px,5vw,38px)] font-bold leading-tight text-[#292722]" id="quiz-attempt-title">
                      {attempt.subject_name}
                    </h1>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {attempt.status === "in_progress" && (
                      <div
                        className={`min-w-[116px] border border-[#292722] px-3 py-2 text-center shadow-[3px_3px_0_#292722] ${isQuizExpired || (remainingSeconds !== null && remainingSeconds <= 30) ? "bg-[#ee5d58] text-[#fffefa]" : "bg-[#fffefa]"}`}
                        aria-live="polite"
                        aria-label={`Time remaining: ${formatRemainingTime(remainingSeconds)}`}
                      >
                        <span className="block text-lg font-extrabold leading-tight">{formatRemainingTime(remainingSeconds)}</span>
                        <span className="text-[9px] font-bold tracking-[0.12em]">TIME LEFT</span>
                      </div>
                    )}
                    <div className="min-w-[116px] border border-[#292722] bg-[#f2c94c] px-3 py-2 text-center shadow-[3px_3px_0_#292722]">
                      <span className="block text-lg font-extrabold leading-tight">{Object.keys(answers).length} / {attempt.question_count}</span>
                      <span className="text-[9px] font-bold tracking-[0.12em]">ANSWERED</span>
                    </div>
                  </div>
                </div>
                <dl className="mb-0 mt-5 grid gap-3 border-t border-dashed border-[#292722]/35 pt-4 text-[10px] sm:grid-cols-3">
                  <div>
                    <dt className="font-bold tracking-[0.12em] text-[#ee5d58]">STUDENT</dt>
                    <dd className="mb-0 mt-1 font-semibold text-[#292722]">{student.display_name}</dd>
                  </div>
                  <div>
                    <dt className="font-bold tracking-[0.12em] text-[#ee5d58]">SUBJECT</dt>
                    <dd className="mb-0 mt-1 font-semibold text-[#292722]">{attempt.subject_name}</dd>
                  </div>
                  <div>
                    <dt className="font-bold tracking-[0.12em] text-[#ee5d58]">GRADE</dt>
                    <dd className="mb-0 mt-1 font-semibold text-[#292722]">{attempt.grade_level}</dd>
                  </div>
                </dl>
              </header>

              <div className="px-5 py-5 sm:px-10 sm:py-7">
              {draftError && (
                <p className="mb-0 mt-4 border-l-4 border-[#ee5d58] bg-[#fff0ef] px-3 py-2.5 text-[11px] text-[#5b332f]" role="alert">
                  {draftError}
                </p>
              )}
              {submitError && (
                <p className="mb-0 mt-4 border-l-4 border-[#ee5d58] bg-[#fff0ef] px-3 py-2.5 text-[11px] text-[#5b332f]" role="alert">
                  {submitError}
                </p>
              )}

              {attempt.status === "completed" && (
                <div className="mt-4 border-[1.5px] border-[#292722] bg-[#f2c94c] p-4 shadow-[3px_3px_0_#292722]">
                  {isLoadingResults ? (
                    <p className="m-0 text-[12px] font-semibold" role="status">Loading your results…</p>
                  ) : results ? (
                    <>
                      <p className="m-0 text-[9px] font-extrabold tracking-[0.14em]">ROUND COMPLETE</p>
                      <p className="mb-0 mt-1 font-serif text-2xl font-bold">
                        {results.score ?? "—"} <span className="text-sm font-semibold">/ {results.total_questions} correct</span>
                      </p>
                      <p className="mb-0 mt-1 text-[11px]">
                        {results.answered_count} questions answered · {results.subject_name}, Grade {results.grade_level}
                      </p>
                      {results.completed_by_timeout && (
                        <p
                          className="mb-0 mt-3 border-l-4 border-[#ee5d58] bg-[#fffefa]/75 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-[#292722]"
                          role="status"
                          aria-live="polite"
                        >
                          Time&apos;s up! Your quiz has been submitted. The correct answers and explanations are below.
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="m-0 text-[11px] text-[#5b332f]" role={resultsError ? "alert" : undefined}>
                        {resultsError || "Your answers are saved. Load the results to review them."}
                      </p>
                      <button
                        className="min-h-9 border border-[#292722] bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa] disabled:opacity-50"
                        type="button"
                        disabled={isLoadingResults}
                        onClick={() => void retryResults()}
                      >
                        Load results
                      </button>
                    </div>
                  )}
                  <form
                    className="mt-4 flex flex-col gap-3 border-t border-[#302d29]/20 pt-4 sm:flex-row sm:items-end"
                    onSubmit={(event) => void retakeAttempt(event)}
                  >
                    <label className="grid gap-1.5 text-[9px] font-extrabold tracking-[0.12em]" htmlFor="retake-question-count">
                      QUESTIONS IN YOUR RETAKE
                      <input
                        className="min-h-10 w-full max-w-[220px] border border-[#302d29]/40 bg-[#fffefa] px-3 text-xs font-normal tracking-normal outline-none focus:border-[#ee5d58] focus:ring-2 focus:ring-[#ee5d58]/20"
                        id="retake-question-count"
                        type="number"
                        min="1"
                        max="10"
                        step="1"
                        required
                        value={retakeQuestionCount}
                        onChange={(event) => setRetakeQuestionCount(event.target.value)}
                      />
                    </label>
                    <button
                      className="inline-flex min-h-10 items-center justify-between gap-5 border border-[#292722] bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa] transition-colors hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                      type="submit"
                      disabled={isRetakingAttempt || isLoadingResults}
                    >
                      {isRetakingAttempt ? "Starting retake…" : "Retake quiz"}
                      <span aria-hidden="true">↻</span>
                    </button>
                    {retakeError && <p className="m-0 text-[10px] text-[#9b3b34]" role="alert">{retakeError}</p>}
                  </form>
                </div>
              )}

              <ol className="mb-0 mt-5 grid list-none gap-0 border-y border-[#292722] p-0">
                {attempt.questions.map((question) => {
                  const questionResult = resultByQuestionId.get(question.id);
                  return (
                    <li className="border-b border-dashed border-[#292722]/40 px-1 py-5 last:border-b-0 sm:py-6" key={question.id}>
                      <div className="flex items-start gap-3 sm:gap-4">
                        <span className="grid size-8 shrink-0 place-items-center border border-[#292722] bg-[#f2c94c] text-[11px] font-extrabold shadow-[2px_2px_0_#292722]">
                          {question.position}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="m-0 text-[14px] font-bold leading-relaxed text-[#292722]">{question.question}</p>
                          <ul className="mb-0 mt-3 grid list-none gap-2 p-0 sm:grid-cols-2">
                            {question.options.map((option) => {
                              const isSelected = questionResult
                                ? questionResult.selected_option_id === option.id
                                : answers[question.id] === option.id;
                              const isCorrectOption = questionResult?.correct_option_id === option.id;
                              const optionStyle = questionResult
                                ? isCorrectOption
                                  ? "border-[#292722] bg-[#f2c94c] font-bold text-[#292722]"
                                  : isSelected
                                    ? "border-[#ee5d58] bg-[#ee5d58]/10 font-bold text-[#292722]"
                                    : "border-[#292722]/25 bg-[#fffefa] text-[#292722]"
                                : isSelected
                                  ? "border-[#292722] bg-[#f2c94c] font-bold text-[#292722]"
                                  : "border-[#292722]/25 bg-[#fffefa] text-[#292722] hover:border-[#ee5d58] hover:bg-[#ee5d58]/5";
                              return (
                                <li key={option.id}>
                                  <button
                                    className={`flex min-h-11 w-full items-center justify-between gap-2 border px-3 py-2.5 text-left text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-default motion-reduce:transition-none ${optionStyle}`}
                                    type="button"
                                    disabled={Boolean(questionResult) || !canInteract}
                                    aria-pressed={isSelected}
                                    onClick={() => toggleAnswer(question.id, option.id)}
                                  >
                                    <span>{option.text}</span>
                                    <span className="shrink-0 text-[9px] font-extrabold">
                                      {questionResult
                                        ? isCorrectOption
                                          ? "Correct"
                                          : isSelected
                                            ? "Your answer"
                                            : ""
                                        : isSelected
                                          ? "Selected"
                                          : ""}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>

                          {!questionResult && attempt.status === "in_progress" && (
                            <div className="mt-3">
                              <button
                                className="min-h-9 border border-[#292722] bg-[#fffefa] px-3 text-[10px] font-bold text-[#292722] transition-colors hover:bg-[#f2c94c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-wait disabled:opacity-50"
                                type="button"
                                disabled={!canInteract || loadingHintQuestionId !== null}
                                onClick={() => void loadHint(question.id)}
                              >
                                {loadingHintQuestionId === question.id ? "Getting a hint…" : hints[question.id] ? "Hint" : "Need a hint?"}
                              </button>
                              {hintErrors[question.id] && (
                                <p className="mb-0 mt-2 text-[10px] text-[#9b3b34]" role="alert">{hintErrors[question.id]}</p>
                              )}
                              {hints[question.id] && (
                                <p className="mb-0 mt-2 border-l-2 border-[#f2c94c] bg-[#f2c94c]/15 px-3 py-2 text-[11px] leading-relaxed text-[#292722]">
                                  {hints[question.id]}
                                </p>
                              )}
                            </div>
                          )}

                          {questionResult && (
                            <div className="mt-3 border-l-2 border-[#292722] bg-[#f2c94c]/15 px-3 py-2.5">
                              <p className="m-0 text-[11px] leading-relaxed text-[#292722]">{questionResult.explanation}</p>
                              {questionResult.citations.length > 0 && (
                                <ul className="mb-0 mt-2 list-none space-y-1 p-0 text-[9px] text-[#625e54]">
                                  {questionResult.citations.map((citation) => (
                                    <li key={citation.source_id}>
                                      Source: {citation.document_title}
                                      {citation.lesson_title ? ` · ${citation.lesson_title}` : ""}
                                      {` · page ${citation.page_number}`}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {attempt.status === "in_progress" && (
                <div className="mt-5 border-t border-dashed border-[#292722]/35 pt-4">
                  {isQuizExpired ? (
                    <p className="mb-3 text-[11px] font-semibold text-[#9b3b34]" role="status">
                      Time is up. Your answers are locked and being submitted.
                    </p>
                  ) : (
                    <p className="mb-3 text-[10px] text-[#292722]">
                      Your selections stay editable until you submit. They are saved in this browser so you can recover them after a refresh.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      className="inline-flex min-h-11 items-center justify-between gap-5 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-[12px] font-bold text-[#fffefa] shadow-[3px_4px_0_#f2c94c] transition-colors hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                      type="button"
                      disabled={!canInteract}
                      onClick={() => void submitAttempt(false)}
                    >
                      {isSubmitting ? "Submitting quiz…" : "Submit test"}
                      <span aria-hidden="true">↗</span>
                    </button>
                    {isQuizExpired && submitError && (
                      <button
                        className="min-h-11 border border-[#292722] bg-[#fffefa] px-4 text-[11px] font-bold text-[#292722] disabled:opacity-50"
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void submitAttempt(true)}
                      >
                        {isSubmitting ? "Submitting…" : "Retry timed-out submission"}
                      </button>
                    )}
                    {isSubmitting && (
                      <span className="text-[10px] text-[#625e54]" role="status">
                        Sending your answers…
                      </span>
                    )}
                  </div>
                </div>
              )}
              </div>
            </section>
          )}
        </div>
      )}
    </DashboardPageFrame>
  );
}

export default function QuizAttemptPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-svh place-content-center justify-items-center bg-[#fbfaf6] text-[#292722]" aria-live="polite">
          <span className="animate-bounce font-serif text-[45px] text-[#ee5d58] motion-reduce:animate-none" aria-hidden="true">✎</span>
          <p className="mt-2 font-serif text-lg italic text-[#625e54]">Opening your quiz…</p>
        </main>
      }
    >
      <QuizAttemptContent />
    </Suspense>
  );
}
