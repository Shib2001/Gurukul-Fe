"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getQuizNarrationVoice,
  type QuizAttempt,
  type QuizAttemptResults,
} from "@/services/auth-service";

const HALF_REMINDER_PREPARATION_LEAD_SECONDS = 20;
const FINAL_REMINDER_PREPARATION_REMAINING_SECONDS = 45;

type QuizVoiceAnnouncerProps = {
  attemptId: string;
  attempt: QuizAttempt | null;
  remainingSeconds: number | null;
  deadlinePerformanceTime: number | null;
  results: QuizAttemptResults | null;
  hints: Array<{ id: string; message: string }>;
  errors: Array<{ id: string; message: string }>;
};

type SpeechRequest = {
  attemptId: string;
  text: string;
  delayBeforeMs?: number;
  playAt?: number;
  controller?: AbortController;
  timeoutId?: number;
  preparedAudio?: Promise<{ blob: Blob } | { error: unknown }>;
};

type ScheduledSpeechOptions = {
  delayBeforeMs?: number;
  playAt?: number;
  prepareNow?: boolean;
};

type AnnouncementOptions = ScheduledSpeechOptions & {
  followUp?: ScheduledSpeechOptions & { text: string };
};

function waitForSpeechTime(delayMs: number, signal: AbortSignal) {
  if (delayMs <= 0 || signal.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const timerId = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    const onAbort = () => {
      window.clearTimeout(timerId);
      signal.removeEventListener("abort", onAbort);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
  });
}

function formatSpokenDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const minuteText = minutes
    ? `${minutes} minute${minutes === 1 ? "" : "s"}`
    : "";
  const secondText = seconds
    ? `${seconds} second${seconds === 1 ? "" : "s"}`
    : "";

  if (minuteText && secondText) return `${minuteText} and ${secondText}`;
  return minuteText || secondText || "0 seconds";
}

function getResultAnnouncement(results: QuizAttemptResults) {
  const timeMessage = results.completed_by_timeout ? "Time ran out. " : "";
  if (results.score === null) {
    return `${timeMessage}Your ${results.subject_name} test is complete. You answered ${results.answered_count} of ${results.total_questions} questions. Your score is not available yet.`;
  }
  return `${timeMessage}Your ${results.subject_name} test is complete. You scored ${results.score} out of ${results.total_questions} questions, and answered ${results.answered_count}.`;
}

export function QuizVoiceAnnouncer({
  attemptId,
  attempt,
  remainingSeconds,
  deadlinePerformanceTime,
  results,
  hints,
  errors,
}: QuizVoiceAnnouncerProps) {
  const speechQueueRef = useRef<SpeechRequest[]>([]);
  const isProcessingQueueRef = useRef(false);
  const activeAttemptIdRef = useRef(attemptId);
  const requestControllersRef = useRef(new Set<AbortController>());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const finishPlaybackRef = useRef<(() => void) | null>(null);
  const resumePlaybackRef = useRef<(() => void) | null>(null);
  const announcedEventsRef = useRef(new Set<string>());
  const previousErrorsRef = useRef(new Map<string, string>());
  const previousHintsRef = useRef(new Map<string, string>());
  const [voiceError, setVoiceError] = useState("");
  const [needsUserGesture, setNeedsUserGesture] = useState(false);

  const processSpeechQueue = useCallback(async () => {
    if (isProcessingQueueRef.current) return;
    isProcessingQueueRef.current = true;

    while (speechQueueRef.current.length > 0) {
      const request = speechQueueRef.current.shift();
      if (!request || request.attemptId !== activeAttemptIdRef.current) continue;

      const controller = request.controller ?? new AbortController();
      requestControllersRef.current.add(controller);
      let timeoutId: number | null = request.timeoutId ?? null;
      let audio: HTMLAudioElement | null = null;
      let audioUrl: string | null = null;

      try {
        if (timeoutId === null) {
          timeoutId = window.setTimeout(() => controller.abort(), 45_000);
        }
        if (request.delayBeforeMs) {
          await waitForSpeechTime(request.delayBeforeMs, controller.signal);
          if (controller.signal.aborted || request.attemptId !== activeAttemptIdRef.current) {
            continue;
          }
        }
        const speechResult = request.preparedAudio
          ? await request.preparedAudio
          : { blob: await getQuizNarrationVoice(request.text, controller.signal) };
        if ("error" in speechResult) throw speechResult.error;
        const blob = speechResult.blob;
        if (request.attemptId !== activeAttemptIdRef.current) continue;
        if (!blob.size || (blob.type && !blob.type.startsWith("audio/"))) {
          throw new Error("OpenRouter returned empty audio or an unsupported format.");
        }
        if (request.playAt) {
          await waitForSpeechTime(request.playAt - performance.now(), controller.signal);
          if (controller.signal.aborted || request.attemptId !== activeAttemptIdRef.current) {
            continue;
          }
        }

        audioUrl = URL.createObjectURL(blob);
        audioUrlRef.current = audioUrl;
        audio = new Audio(audioUrl);
        audio.preload = "auto";
        audioRef.current = audio;

        const player = audio;
        const playbackFinished = new Promise<void>((resolve, reject) => {
          const cleanup = () => {
            player.removeEventListener("ended", onEnded);
            player.removeEventListener("error", onError);
            if (finishPlaybackRef.current === onEnded) finishPlaybackRef.current = null;
          };
          const onEnded = () => {
            cleanup();
            resolve();
          };
          const onError = () => {
            cleanup();
            reject(new Error("The quiz announcement audio could not be played."));
          };
          player.addEventListener("ended", onEnded, { once: true });
          player.addEventListener("error", onError, { once: true });
          finishPlaybackRef.current = onEnded;
        });

        try {
          await player.play();
        } catch (playError) {
          if (playError instanceof DOMException && playError.name === "NotAllowedError") {
            setNeedsUserGesture(true);
            await new Promise<void>((resolve) => {
              resumePlaybackRef.current = resolve;
            });
            resumePlaybackRef.current = null;
            if (request.attemptId !== activeAttemptIdRef.current) continue;
            await player.play();
          } else {
            throw playError;
          }
        }

        setNeedsUserGesture(false);
        await playbackFinished;
      } catch (requestError) {
        if (request.attemptId === activeAttemptIdRef.current) {
          setVoiceError(
            requestError instanceof Error
              ? requestError.message
              : "Could not generate the quiz voice announcement.",
          );
        }
      } finally {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        requestControllersRef.current.delete(controller);
        finishPlaybackRef.current?.();
        finishPlaybackRef.current = null;
        resumePlaybackRef.current?.();
        resumePlaybackRef.current = null;
        if (audio) {
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
          if (audioRef.current === audio) audioRef.current = null;
        }
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        if (audioUrlRef.current === audioUrl) audioUrlRef.current = null;
      }
    }

    isProcessingQueueRef.current = false;
  }, []);

  const announce = useCallback((text: string, options: AnnouncementOptions = {}) => {
    const { followUp, ...speechOptions } = options;
    const queueSpeech = (speechText: string, scheduledOptions: ScheduledSpeechOptions) => {
      const request: SpeechRequest = {
        attemptId,
        text: speechText,
        delayBeforeMs: scheduledOptions.delayBeforeMs,
        playAt: scheduledOptions.playAt,
      };
      if (scheduledOptions.prepareNow) {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 45_000);
        requestControllersRef.current.add(controller);
        request.controller = controller;
        request.timeoutId = timeoutId;
        request.preparedAudio = getQuizNarrationVoice(speechText, controller.signal)
          .then((blob) => ({ blob }))
          .catch((error: unknown) => ({ error }));
      }
      speechQueueRef.current.push(request);
    };

    queueSpeech(text, speechOptions);
    if (followUp) {
      const { text: followUpText, ...followUpOptions } = followUp;
      queueSpeech(followUpText, followUpOptions);
    }
    setVoiceError("");
    void processSpeechQueue();
  }, [attemptId, processSpeechQueue]);

  const announceOnce = useCallback((
    event: string,
    text: string,
    options: AnnouncementOptions = {},
  ) => {
    const storageKey = `gurukul.quiz.voice.${attemptId}.${event}`;
    if (announcedEventsRef.current.has(storageKey)) return;

    const timerId = window.setTimeout(() => {
      if (announcedEventsRef.current.has(storageKey)) return;
      announcedEventsRef.current.add(storageKey);
      try {
        if (window.localStorage.getItem(storageKey)) return;
        window.localStorage.setItem(storageKey, "1");
      } catch {
        // Keep the in-memory guard if browser storage is unavailable.
      }
      announce(text, options);
    }, 0);

    return timerId;
  }, [announce, attemptId]);

  useEffect(() => {
    const requestControllers = requestControllersRef.current;
    activeAttemptIdRef.current = attemptId;
    return () => {
      activeAttemptIdRef.current = "";
      for (const request of speechQueueRef.current) {
        request.controller?.abort();
        if (request.timeoutId !== undefined) window.clearTimeout(request.timeoutId);
      }
      speechQueueRef.current = [];
      for (const controller of requestControllers) controller.abort();
      requestControllers.clear();
      audioRef.current?.pause();
      audioRef.current?.removeAttribute("src");
      audioRef.current?.load();
      finishPlaybackRef.current?.();
      resumePlaybackRef.current?.();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioRef.current = null;
      audioUrlRef.current = null;
    };
  }, [attemptId]);

  useEffect(() => {
    if (
      !attempt ||
      attempt.status !== "in_progress" ||
      attempt.is_expired ||
      remainingSeconds === null
    ) return;

    const timerId = announceOnce(
      "started",
      `Your ${attempt.subject_name} test has started. You have ${formatSpokenDuration(attempt.duration_seconds)} to complete the test. All the best!`,
    );
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [attempt, announceOnce, remainingSeconds]);

  useEffect(() => {
    if (
      !attempt ||
      attempt.status !== "in_progress" ||
      remainingSeconds === null ||
      remainingSeconds <= 0
    ) return;

    const halfwaySeconds = Math.ceil(attempt.duration_seconds / 2);
    const halfwayPreparationThreshold = Math.min(
      attempt.duration_seconds,
      halfwaySeconds + HALF_REMINDER_PREPARATION_LEAD_SECONDS,
    );
    if (remainingSeconds > halfwayPreparationThreshold) return;

    const spokenTimeLeft = Math.min(remainingSeconds, halfwaySeconds);
    const halfwayAt = deadlinePerformanceTime
      ? deadlinePerformanceTime - halfwaySeconds * 1000
      : performance.now() + Math.max(0, remainingSeconds - halfwaySeconds) * 1000;
    const timerId = announceOnce(
      "halfway",
      `You have ${formatSpokenDuration(spokenTimeLeft)} left. Please be careful with your answers and check them once again.`,
      {
        playAt: Math.max(performance.now(), halfwayAt),
        prepareNow: true,
        followUp: {
          text: "If you need a hint, click the hint button for it.",
          delayBeforeMs: 3_000,
          prepareNow: true,
        },
      },
    );
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [attempt, announceOnce, deadlinePerformanceTime, remainingSeconds]);

  useEffect(() => {
    if (
      !attempt ||
      attempt.status !== "in_progress" ||
      remainingSeconds === null ||
      remainingSeconds <= 0 ||
      remainingSeconds > Math.min(
        attempt.duration_seconds,
        FINAL_REMINDER_PREPARATION_REMAINING_SECONDS,
      )
    ) return;

    const countdownStart = Math.min(10, remainingSeconds);
    const countdown = Array.from(
      { length: countdownStart },
      (_, index) => countdownStart - index,
    ).join("... ");
    const countdownAt = deadlinePerformanceTime
      ? Math.max(performance.now(), deadlinePerformanceTime - 10_000)
      : performance.now() + Math.max(0, (remainingSeconds - 10) * 1000);
    const finalReminder = remainingSeconds >= 15;
    const timerId = announceOnce(
      "countdown",
      finalReminder ? "Your test is about to be over." : countdown,
      finalReminder
        ? {
            playAt: Math.max(performance.now(), countdownAt - 5_000),
            prepareNow: true,
            followUp: {
              text: countdown,
              playAt: countdownAt,
              prepareNow: true,
            },
          }
        : { playAt: countdownAt, prepareNow: true },
    );
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [announceOnce, attempt, deadlinePerformanceTime, remainingSeconds]);

  useEffect(() => {
    if (
      !attempt ||
      attempt.status !== "completed" ||
      !results ||
      results.attempt_id !== attempt.id
    ) return;

    const timerId = announceOnce("result", getResultAnnouncement(results));
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [announceOnce, attempt, results]);

  const errorSignature = JSON.stringify(
    errors.map(({ id, message }) => [id, message]),
  );
  useEffect(() => {
    const errorEntries: Array<[string, string]> = JSON.parse(errorSignature);
    const currentErrors = new Map<string, string>(errorEntries);
    const newErrors = [...currentErrors].filter(
      ([id, message]) => message && previousErrorsRef.current.get(id) !== message,
    );
    if (newErrors.length === 0) {
      previousErrorsRef.current = currentErrors;
      return;
    }

    const timerId = window.setTimeout(() => {
      for (const [, message] of newErrors) {
        announce(`An error occurred: ${message}`);
      }
      previousErrorsRef.current = currentErrors;
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [announce, errorSignature]);

  const hintSignature = JSON.stringify(
    hints.map(({ id, message }) => [id, message]),
  );
  useEffect(() => {
    const hintEntries: Array<[string, string]> = JSON.parse(hintSignature);
    const currentHints = new Map<string, string>(hintEntries);
    const newHints = [...currentHints].filter(
      ([id, message]) => message && previousHintsRef.current.get(id) !== message,
    );
    if (newHints.length === 0) {
      previousHintsRef.current = currentHints;
      return;
    }

    const timerId = window.setTimeout(() => {
      for (const [, message] of newHints) {
        announce(`Hint: ${message}`);
      }
      previousHintsRef.current = currentHints;
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [announce, hintSignature]);

  const resumeVoice = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      await audio.play();
      setNeedsUserGesture(false);
      resumePlaybackRef.current?.();
      resumePlaybackRef.current = null;
    } catch (playError) {
      setVoiceError(
        playError instanceof Error
          ? playError.message
          : "Could not start the quiz voice announcement.",
      );
    }
  }, []);

  if (!voiceError && !needsUserGesture) return null;

  return (
    <div
      className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#ee5d58] bg-[#fff0ef] px-3 py-2.5 text-[11px] text-[#5b332f]"
      role={voiceError ? "alert" : "status"}
    >
      <p className="m-0">
        {voiceError || "Audio announcements are ready. Enable them to listen."}
      </p>
      {needsUserGesture && (
        <button
          className="min-h-9 border border-[#292722] bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa]"
          type="button"
          onClick={() => void resumeVoice()}
        >
          Enable voice announcements
        </button>
      )}
    </div>
  );
}
