"use client";

import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { DashboardPageFrame } from "@/app/components/dashboard/dashboard-page-frame";
import { demoTeachers } from "@/app/data/dashboard-demo-data";
import {
  answerClassroomMcq,
  getClassroomTeacherVoice,
  getClassroomSessionHistory,
  sendClassroomMessage,
  startClassroomSession,
  type ClassroomTeacherVoiceRole,
  type ClassroomMcqAnswerResult,
  type ClassroomMessage,
  type ClassroomMcq,
  type ClassroomSession,
} from "@/services/auth-service";

gsap.registerPlugin(useGSAP);

type ChatMessage = {
  id: string;
  role: "student" | "teacher";
  text: string;
  lesson_topic?: string | null;
  lesson_position?: number;
  citations: ClassroomMessage["citations"];
  mcqs: ClassroomMessage["mcqs"];
  status?: "sending" | "failed" | "sent";
  autoPlayVoice?: boolean;
};

type PendingMessage = {
  id: string;
  message: string;
  idempotencyKey: string;
  clearDraftOnSuccess: boolean;
};

type ClassroomTeacher = Extract<
  (typeof demoTeachers)[number],
  { id: "maths" | "science" | "english" }
>;

function toChatMessage(message: ClassroomMessage): ChatMessage {
  return {
    id: message.id,
    role: message.role,
    text: message.content,
    lesson_topic: message.lesson_topic,
    lesson_position: message.lesson_position,
    citations: message.citations,
    mcqs: message.mcqs,
  };
}

function formatInlineText(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part
  ));
}

function FormattedMessage({ content }: { content: string }) {
  return (
    <div className="mt-1.5 grid gap-2 text-[13px] leading-relaxed text-[#292722]">
      {content.trim().split(/\n\s*\n/).filter(Boolean).map((block, blockIndex) => {
        const lines = block.split("\n");
        if (lines.every((line) => /^[-*]\s+/.test(line.trim()))) {
          return (
            <ul className="m-0 list-disc space-y-1 pl-5" key={blockIndex}>
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>{formatInlineText(line.trim().replace(/^[-*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }

        return (
          <p className="m-0 whitespace-pre-wrap" key={blockIndex}>
            {lines.map((line, lineIndex) => (
              <span key={lineIndex}>{lineIndex > 0 && <br />}{formatInlineText(line)}</span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0?: { transcript: string };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechRecognitionErrorLike = {
  error: string;
};

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
};

function TeacherAudioPlayer({
  teacherName,
  voiceRole,
  text,
  autoPlay,
  activeAudioRef,
  onAutoPlayStart,
}: {
  teacherName: string;
  voiceRole: ClassroomTeacherVoiceRole;
  text: string;
  autoPlay: boolean;
  activeAudioRef: { current: HTMLAudioElement | null };
  onAutoPlayStart?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const autoPlayOnMountRef = useRef(autoPlay);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceRequestAttempt, setVoiceRequestAttempt] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!autoPlayOnMountRef.current) return;
    onAutoPlayStart?.();
    let isCanceled = false;
    let audio: HTMLAudioElement | null = null;
    let requestTimeout: number | null = null;
    const requestController = new AbortController();

    function releaseAudio() {
      if (!audio) return;
      audio.onended = null;
      audio.onpause = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (activeAudioRef.current === audio) activeAudioRef.current = null;
      if (audioRef.current === audio) audioRef.current = null;
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    }

    async function fetchAndPlayAudio() {
      setIsLoading(true);
      setError("");

      try {
        requestTimeout = window.setTimeout(() => requestController.abort(), 45_000);
        const blob = await getClassroomTeacherVoice(text, voiceRole, requestController.signal);
        if (!blob.size || (blob.type && !blob.type.startsWith("audio/"))) {
          throw new Error("OpenRouter returned empty audio or an unsupported format.");
        }
        if (isCanceled) return;

        const audioUrl = URL.createObjectURL(blob);
        audioUrlRef.current = audioUrl;
        const player = new Audio(audioUrl);
        audio = player;
        player.preload = "auto";
        audioRef.current = player;
        const previousAudio = activeAudioRef.current;
        activeAudioRef.current = player;
        previousAudio?.pause();
        player.onended = () => {
          if (activeAudioRef.current === player) activeAudioRef.current = null;
          player.currentTime = 0;
          setIsPlaying(false);
        };
        player.onpause = () => {
          if (activeAudioRef.current !== player) {
            releaseAudio();
            setIsPlaying(false);
          }
        };
        try {
          await player.play();
          if (!isCanceled) setIsPlaying(true);
        } catch (playError) {
          if (playError instanceof DOMException && playError.name === "NotAllowedError") {
            setError("Audio is ready. Press Listen to play the teacher's voice.");
          } else {
            throw playError;
          }
        }
      } catch (requestError) {
        releaseAudio();
        if (!isCanceled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not generate the teacher's OpenRouter voice. Please try again.",
          );
        }
      } finally {
        if (requestTimeout !== null) window.clearTimeout(requestTimeout);
        if (!isCanceled) setIsLoading(false);
      }
    }

    void fetchAndPlayAudio();
    return () => {
      isCanceled = true;
      requestController.abort();
      if (requestTimeout !== null) window.clearTimeout(requestTimeout);
      releaseAudio();
    };
  }, [
    activeAudioRef,
    text,
    voiceRole,
    voiceRequestAttempt,
    onAutoPlayStart,
  ]);

  if (!autoPlay) return null;

  async function listen() {
    const audio = audioRef.current;
    if (!audio) {
      setVoiceRequestAttempt((attempt) => attempt + 1);
      return;
    }

    activeAudioRef.current?.pause();
    activeAudioRef.current = audio;
    setError("");
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setError("Your browser blocked playback. Press Listen again to try.");
    }
  }

  return (
    <div className="mt-3 grid justify-items-start gap-2">
      {isLoading && (
        <p className="m-0 text-[10px] text-[#777267]" role="status">
          Creating teacher voice with OpenRouter…
        </p>
      )}
      {isPlaying && (
        <p className="m-0 text-[10px] text-[#55745e]" role="status">
          {teacherName} is speaking. Please listen carefully.
        </p>
      )}
      {!isLoading && !isPlaying && (
        <button
          className="min-h-8 border border-[#d5d0c5] bg-[#fbfaf6] px-2.5 text-[10px] font-bold text-[#292722] transition-colors hover:border-[#78a18b] hover:bg-[#eaf1e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58]"
          type="button"
          onClick={() => void listen()}
        >
          Listen
        </button>
      )}
      {error && <p className="m-0 text-[10px] text-[#9b3b34]" role="alert">{error}</p>}
    </div>
  );
}

function McqCard({
  question,
  index,
  sessionId,
  onAnswered,
}: {
  question: ClassroomMcq;
  index: number;
  sessionId: string;
  onAnswered: (result: ClassroomMcqAnswerResult) => void;
}) {
  const [selectedOptionId, setSelectedOptionId] = useState(question.selected_option_id);
  const [answerResult, setAnswerResult] = useState<ClassroomMcqAnswerResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocked, setIsLocked] = useState(
    question.selected_option_id !== null || question.status !== "pending",
  );
  const [error, setError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const isAnswered = answerResult !== null || question.selected_option_id !== null || question.status !== "pending";

  async function submitAnswer() {
    if (!selectedOptionId || isSubmitting) return;
    idempotencyKeyRef.current ??= crypto.randomUUID();
    setIsSubmitting(true);
    setIsLocked(true);
    setError(null);
    try {
      const result = await answerClassroomMcq(sessionId, question.id, {
        option_id: selectedOptionId,
        idempotency_key: idempotencyKeyRef.current,
      });
      setAnswerResult(result);
      onAnswered(result);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Could not submit this answer. Please retry.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <article className="mt-3 border border-[#d5d0c5] bg-[#fbfaf6] p-3">
      <div className="flex items-start gap-2">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#f2c94c] text-[9px] font-extrabold text-[#292722]">
          {index + 1}
        </span>
        <p className="m-0 text-[11px] font-bold leading-relaxed text-[#292722]">{question.question}</p>
      </div>
      <ol className="mb-0 mt-2 grid list-none gap-1.5 p-0 sm:grid-cols-2">
        {question.options.map((option) => {
          const isSelected = selectedOptionId === option.id;
          const isCorrectSelection = isSelected && (answerResult?.is_correct ?? question.is_correct) === true;
          const isIncorrectSelection = isSelected && (answerResult?.is_correct ?? question.is_correct) === false;
          const optionClass = !isSelected
            ? "border-[#e7e2d7] bg-[#fffefa] text-[#625e54]"
            : isCorrectSelection
              ? "border-[#78a18b] bg-[#eaf1e9] text-[#315547]"
              : isIncorrectSelection
                ? "border-[#ee7066] bg-[#fff0ef] text-[#8e3d37]"
                : "border-[#d5d0c5] bg-[#fffefa] text-[#292722]";
          return (
            <li key={option.id}>
              <button
                className={`flex min-h-9 w-full items-center gap-2 border px-2.5 py-2 text-left text-[10px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#ee5d58] disabled:cursor-default ${optionClass} ${isSelected ? "" : "hover:border-[#ee7066] hover:bg-[#fffaf9]"}`}
                type="button"
                aria-pressed={isSelected}
                disabled={isLocked || isSubmitting}
                onClick={() => setSelectedOptionId(option.id)}
              >
                <span className="grid size-4 shrink-0 place-items-center rounded-full border border-current text-[8px] font-bold" aria-hidden="true">
                  {isCorrectSelection ? "✓" : isIncorrectSelection ? "×" : isSelected ? "•" : ""}
                </span>
                {option.text}
              </button>
            </li>
          );
        })}
      </ol>
      {!isAnswered && !error && (
        <button
          className="mt-3 min-h-9 border border-[#292722] bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa] transition-colors hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-45"
          type="button"
          disabled={!selectedOptionId || isSubmitting}
          onClick={() => void submitAnswer()}
        >
          {isSubmitting ? "Checking…" : "Submit answer"}
        </button>
      )}
      {isSubmitting && <p className="mb-0 mt-2 text-[10px] text-[#625e54]" role="status">Checking your answer…</p>}
      {error && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-l-2 border-[#c54a45] bg-[#fff0ef] px-2.5 py-2" role="alert">
          <p className="m-0 text-[10px] leading-relaxed text-[#5b332f]">{error}</p>
          <button
            className="min-h-7 border border-[#292722] bg-[#292722] px-2.5 text-[9px] font-bold text-[#fffefa] hover:bg-[#ee5d58] disabled:opacity-50"
            type="button"
            disabled={isSubmitting}
            onClick={() => void submitAnswer()}
          >
            Retry answer
          </button>
        </div>
      )}
      {(answerResult || question.is_correct !== null) && (
        <div className={`mt-3 border-l-2 px-3 py-2 ${answerResult?.is_correct ?? question.is_correct ? "border-[#78a18b] bg-[#eaf1e9]" : "border-[#ee7066] bg-[#fff0ef]"}`} role="status" aria-live="polite">
          <p className={`m-0 text-[10px] font-extrabold ${answerResult?.is_correct ?? question.is_correct ? "text-[#315547]" : "text-[#8e3d37]"}`}>
            {answerResult?.is_correct ?? question.is_correct ? "Correct!" : "Not quite"}
          </p>
          {answerResult?.explanation && (
            <p className="mb-0 mt-1 text-[10px] leading-relaxed text-[#625e54]">{answerResult.explanation}</p>
          )}
          {answerResult && (
            <p className="mb-0 mt-1.5 text-[9px] font-semibold text-[#625e54]">
              Quiz score: {answerResult.correct_answers} / {answerResult.total_questions}
            </p>
          )}
        </div>
      )}
      {answerResult?.quiz_completed && (
        <div className="mt-2 border border-[#d5d0c5] bg-[#fffefa] px-3 py-2">
          <p className="m-0 text-[10px] font-bold text-[#292722]">Quiz complete!</p>
          {answerResult.next_lesson_topic && (
            <p className="mb-0 mt-1 text-[9px] text-[#625e54]">
              Next up: {answerResult.next_lesson_topic}
              {answerResult.next_lesson_position !== null ? ` · Lesson ${answerResult.next_lesson_position}` : ""}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

function TeacherClassroom({
  teacher,
  studentName,
  studentGradeLevel,
}: {
  teacher: ClassroomTeacher;
  studentName: string;
  studentGradeLevel: string | null;
}) {
  const classroomRef = useRef<HTMLElement>(null);
  const pendingStartRef = useRef<Promise<ClassroomSession> | null>(null);
  const pendingMessageRef = useRef<PendingMessage | null>(null);
  const shouldSpeakInitialTeacherMessageRef = useRef(true);
  const [shouldSpeakFallbackWelcome, setShouldSpeakFallbackWelcome] = useState(false);
  const markInitialTeacherVoiceStarted = useCallback(() => {
    shouldSpeakInitialTeacherMessageRef.current = false;
    setShouldSpeakFallbackWelcome(false);
  }, []);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [session, setSession] = useState<ClassroomSession | null>(null);
  const [isStartingSession, setIsStartingSession] = useState(Boolean(studentGradeLevel?.trim()));
  const [sessionError, setSessionError] = useState<string | null>(
    () => studentGradeLevel?.trim() ? null : "Add your grade to your profile before starting a classroom session.",
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechPreview, setSpeechPreview] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const [messagesRef] = useAutoAnimate<HTMLDivElement>({ duration: 220 });
  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalSpeechTranscriptRef = useRef("");
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const sessionTeacherName = session?.teacher_name.trim() || teacher.name;
  const sessionSubject = session?.subject ?? teacher.subject;
  const sessionLessonTopic = session?.lesson_topic.trim() || "current lesson";
  const hasUnansweredMcqs = messages.some((message) =>
    message.mcqs.some((question) => (
      question.status === "pending" && question.selected_option_id === null
    )),
  );
  const suggestedQuestions = [
    `Can you explain ${sessionLessonTopic.toLowerCase()}?`,
    "Show me a simple example",
    "Give me a quick recap",
  ];
  useEffect(() => {
    const gradeLevel = studentGradeLevel?.trim();
    if (!gradeLevel) return;

    let isCurrent = true;
    const subject = teacher.subject === "Maths" ? "Mathematics" : teacher.subject;
    if (!pendingStartRef.current) {
      pendingStartRef.current = startClassroomSession({
        subject,
      });
    }

    pendingStartRef.current.then(
      (startedSession) => {
        if (!isCurrent) return;
        setSession(startedSession);
        setSessionError(null);
        setIsLoadingHistory(true);
        setHistoryError(null);
        setIsStartingSession(false);
      },
      (error: unknown) => {
        if (!isCurrent) return;
        setSessionError(
          error instanceof Error ? error.message : "Could not start the classroom session. Please try again.",
        );
        setIsStartingSession(false);
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [sessionAttempt, studentGradeLevel, teacher.subject]);

  useEffect(() => {
    if (!session) return;
    let isCurrent = true;

    getClassroomSessionHistory(session.id).then(
      (history) => {
        if (!isCurrent) return;
        const initialTeacherMessageIndex = shouldSpeakInitialTeacherMessageRef.current
          ? history.findIndex((message) => message.role === "teacher")
          : -1;
        if (initialTeacherMessageIndex >= 0) {
          shouldSpeakInitialTeacherMessageRef.current = false;
        } else if (shouldSpeakInitialTeacherMessageRef.current && history.length === 0) {
          setShouldSpeakFallbackWelcome(true);
        }
        setMessages(history.map((message, index) => ({
          ...toChatMessage(message),
          ...(index === initialTeacherMessageIndex ? { autoPlayVoice: true } : {}),
        })));
        setHistoryError(null);
        setIsLoadingHistory(false);
      },
      (error: unknown) => {
        if (!isCurrent) return;
        setHistoryError(
          error instanceof Error ? error.message : "Could not load this session's history. Please try again.",
        );
        setIsLoadingHistory(false);
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [session, historyAttempt]);

  useEffect(() => () => {
    speechRecognitionRef.current?.abort();
    activeAudioRef.current?.pause();
    activeAudioRef.current = null;
  }, []);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(".classroom-teacher-art", {
          y: -5,
          rotation: 0.6,
          duration: 2.2,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
        gsap.to(".chalk-doodle", {
          opacity: 0.45,
          duration: 1.7,
          stagger: 0.35,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      });
      return () => media.revert();
    },
    { scope: classroomRef, dependencies: [teacher], revertOnUpdate: true },
  );

  async function submitMessageToApi(pending: PendingMessage, sessionId: string) {
    setIsReplying(true);
    setMessageError(null);
    setMessages((current) => current.map((message) => (
      message.id === pending.id ? { ...message, status: "sending" as const } : message
    )));

    try {
      const response = await sendClassroomMessage(sessionId, {
        message: pending.message,
        idempotency_key: pending.idempotencyKey,
      });
      setMessages((current) => [
        ...current.map((message) => (
          message.id === pending.id ? { ...message, status: "sent" as const } : message
        )),
        { ...toChatMessage(response), autoPlayVoice: true },
      ]);
      if (pending.clearDraftOnSuccess) {
        setDraft((current) => current.trim() === pending.message ? "" : current);
      }
      if (pendingMessageRef.current?.id === pending.id) pendingMessageRef.current = null;
    } catch (error) {
      setMessages((current) => current.map((message) => (
        message.id === pending.id ? { ...message, status: "failed" } : message
      )));
      setMessageError(
        error instanceof Error ? error.message : "Could not send your message. Please retry.",
      );
    } finally {
      setIsReplying(false);
    }
  }

  function queueMessage(message: string, clearDraftOnSuccess: boolean) {
    const text = message.trim();
    if (!session || isLoadingHistory || historyError || hasUnansweredMcqs || !text || isReplying || isListening) return;

    const previousPending = pendingMessageRef.current;
    const pending = {
      id: `local-${crypto.randomUUID()}`,
      message: text,
      idempotencyKey: crypto.randomUUID(),
      clearDraftOnSuccess,
    };
    pendingMessageRef.current = pending;
    setMessageError(null);
    setMessages((current) => [
      ...current.filter((message) => message.id !== previousPending?.id),
      {
        id: pending.id,
        role: "student",
        text,
        citations: [],
        mcqs: [],
        status: "sending",
      },
    ]);
    void submitMessageToApi(pending, session.id);
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    queueMessage(draft, true);
  }

  function retrySendMessage() {
    const pending = pendingMessageRef.current;
    if (!session || !pending || hasUnansweredMcqs || isReplying) return;
    void submitMessageToApi(pending, session.id);
  }

  function fillSuggestedQuestion(question: string) {
    setDraft(question);
    document.getElementById("classroom-message")?.focus();
  }

  function retryStartSession() {
    pendingStartRef.current = null;
    pendingMessageRef.current = null;
    shouldSpeakInitialTeacherMessageRef.current = true;
    setShouldSpeakFallbackWelcome(false);
    setSession(null);
    setMessages([]);
    setSessionError(null);
    setHistoryError(null);
    setMessageError(null);
    setIsLoadingHistory(false);
    setIsStartingSession(true);
    setSessionAttempt((attempt) => attempt + 1);
  }

  function retryLoadHistory() {
    setMessages([]);
    setHistoryError(null);
    setIsLoadingHistory(true);
    setHistoryAttempt((attempt) => attempt + 1);
  }

  function startVoiceInput() {
    const speechWindow = window as SpeechRecognitionWindow;
    const SpeechRecognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError("Voice input is not supported in this browser. You can type your question instead.");
      return;
    }

    setSpeechError("");
    setSpeechPreview("");
    finalSpeechTranscriptRef.current = "";
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let interimTranscript = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result?.[0]?.transcript ?? "";
        if (result?.isFinal) {
          finalSpeechTranscriptRef.current += `${finalSpeechTranscriptRef.current ? " " : ""}${transcript.trim()}`;
        } else {
          interimTranscript += transcript;
        }
      }
      setSpeechPreview(
        [finalSpeechTranscriptRef.current, interimTranscript.trim()].filter(Boolean).join(" "),
      );
    };
    recognition.onerror = (event) => {
      setSpeechError(
        event.error === "not-allowed"
          ? "Microphone access was denied. Allow microphone access or type your question."
          : event.error === "no-speech"
            ? "No speech was detected. Try again or type your question."
            : "Voice recognition failed. Please try again or type your question.",
      );
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
      if (speechRecognitionRef.current === recognition) {
        speechRecognitionRef.current = null;
      }
      const transcript = finalSpeechTranscriptRef.current.trim();
      setSpeechPreview("");
      if (transcript) {
        setDraft((current) => [current.trim(), transcript].filter(Boolean).join(" "));
      }
    };
    speechRecognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      speechRecognitionRef.current = null;
      setIsListening(false);
      setSpeechError("Could not start voice recognition. Check microphone access and try again.");
    }
  }

  function toggleVoiceInput() {
    if (isListening) {
      speechRecognitionRef.current?.stop();
      return;
    }
    startVoiceInput();
  }

  function handleMcqAnswered(result: ClassroomMcqAnswerResult) {
    setMessages((current) => current.map((message) => ({
      ...message,
      mcqs: message.mcqs.map((question) => (
        question.id === result.mcq_id
          ? {
              ...question,
              status: "answered",
              selected_option_id: result.selected_option_id,
              is_correct: result.is_correct,
            }
          : question
      )),
    })));

    const nextLessonTopic = result.next_lesson_topic;
    const nextLessonPosition = result.next_lesson_position;
    if (result.quiz_completed && nextLessonTopic && nextLessonPosition !== null) {
      setSession((current) => current
        ? {
            ...current,
            lesson_topic: nextLessonTopic,
            lesson_position: nextLessonPosition,
          }
        : current);
    }
  }

  return (
    <section className="mx-auto max-w-[1120px]" aria-labelledby="classroom-title" ref={classroomRef}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link className="text-xs font-bold text-[#625e54] underline decoration-[#ee7066] underline-offset-4 hover:text-[#292722]" href="/dashboard/teachers">
          ← All teachers
        </Link>
        <span className="border border-[#302d29] bg-[#fff0b8] px-2.5 py-1.5 text-[9px] font-extrabold tracking-[0.12em]">
          {historyError ? "SESSION HISTORY UNAVAILABLE" : isLoadingHistory ? "LOADING SESSION HISTORY" : session ? "LIVE SESSION · API MESSAGES" : "CLASSROOM SESSION"}
        </span>
      </div>

      <header className="relative overflow-hidden border-[7px] border-[#805532] bg-[#315547] text-[#fffefa] shadow-[5px_6px_0_#292722] [background-image:radial-gradient(ellipse_at_23%_18%,rgb(255_255_255_/_8%),transparent_34%),repeating-linear-gradient(2deg,transparent_0,transparent_26px,rgb(255_255_255_/_3%)_27px,transparent_28px)]">
        <div className="pointer-events-none absolute inset-[5px] border border-[#e6c997]/50" aria-hidden="true" />
        <span className="chalk-doodle pointer-events-none absolute left-[42%] top-5 hidden rotate-[-8deg] font-serif text-lg text-white/35 sm:block" aria-hidden="true">H₂O → ?</span>
        <span className="chalk-doodle pointer-events-none absolute left-[48%] bottom-7 hidden rotate-6 font-serif text-2xl text-white/30 sm:block" aria-hidden="true">✳</span>
        <div className="relative grid min-h-[205px] grid-cols-[minmax(0,1fr)_112px] items-center gap-2 px-4 py-5 sm:grid-cols-[minmax(0,1fr)_220px] sm:px-7 sm:py-6">
          <div className="relative z-10 min-w-0">
            <p className="mb-0 flex items-center gap-2 text-[9px] font-extrabold tracking-[0.18em] text-[#f2c94c]">
              <span className="size-2 rounded-full bg-[#f2c94c] shadow-[0_0_10px_rgb(242_201_76_/_70%)]" aria-hidden="true" />
              {isStartingSession ? "STARTING SESSION" : session ? session.status.toUpperCase() : "SESSION NOT STARTED"} · {sessionSubject.toUpperCase()}
            </p>
            <h1 className="mb-0 mt-2 font-serif text-[clamp(27px,4vw,43px)] font-bold leading-[1.05] tracking-[-0.05em]" id="classroom-title">
              Welcome to {sessionTeacherName}&apos;s class
            </h1>
            <p className="mb-0 mt-2 max-w-[540px] text-[12px] leading-relaxed text-white/80">
              {session
                ? `${session.subject} · ${session.lesson_topic} · Lesson ${session.lesson_position}`
                : isStartingSession
                  ? "Preparing your classroom and current lesson…"
                  : "Your classroom session has not started yet."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 border border-white/30 bg-black/10 px-2.5 py-1 text-[9px] font-bold tracking-[0.08em] text-white/90">
                CURRENT LESSON <span className="text-[#f2c94c]">{session?.lesson_topic ?? "Loading…"}</span>
              </span>
              {session && (
                <span className="border border-white/30 bg-black/10 px-2.5 py-1 text-[9px] font-bold tracking-[0.08em] text-white/90">
                  LESSON {session.lesson_position}
                </span>
              )}
            </div>
          </div>
          <div className="relative z-10 h-[125px] sm:h-[165px]">
            <Image
              className="classroom-teacher-art object-contain drop-shadow-[0_6px_3px_rgb(0_0_0_/_25%)]"
              src={teacher.image}
              alt={`${sessionTeacherName}, ${sessionSubject} teacher illustration`}
              fill
              sizes="(max-width: 639px) 112px, 220px"
              priority
            />
            <span className="absolute -bottom-1 left-1/2 h-2 w-[90%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-sm" aria-hidden="true" />
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-2 border-t border-[#c69a62] bg-[#9a6b42] shadow-[0_-2px_5px_rgb(0_0_0_/_20%)]" aria-hidden="true" />
      </header>

      {sessionError && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#ee5d58] bg-[#fff0ef] px-4 py-3" role="alert">
          <p className="m-0 text-[12px] leading-relaxed text-[#5b332f]">{sessionError}</p>
          {studentGradeLevel?.trim() && (
            <button
              className="min-h-9 shrink-0 border border-[#292722] bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa] transition-colors hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58]"
              type="button"
              onClick={retryStartSession}
            >
              Try again
            </button>
          )}
        </div>
      )}
      {historyError && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#ee5d58] bg-[#fff0ef] px-4 py-3" role="alert">
          <p className="m-0 text-[12px] leading-relaxed text-[#5b332f]">{historyError}</p>
          <button
            className="min-h-9 shrink-0 border border-[#292722] bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa] transition-colors hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58]"
            type="button"
            onClick={retryLoadHistory}
          >
            Retry history
          </button>
        </div>
      )}

      <div className="mt-5 grid items-stretch gap-5 lg:grid-cols-[minmax(0,0.6fr)_minmax(0,1.8fr)]">
        <div className="grid min-h-full grid-rows-[auto_minmax(220px,1fr)] gap-4">
          <aside className="relative overflow-hidden border border-[#302d29] border-l-[9px] border-l-[#ee7066] bg-[#fffdf5] p-5 shadow-[4px_5px_0_#d8c8aa] [background-image:repeating-linear-gradient(to_bottom,transparent_0,transparent_30px,rgb(76_112_137_/_13%)_31px,transparent_32px)]">
            <span className="absolute right-5 top-4 h-6 w-[66px] -rotate-6 border border-[#302d29]/10 bg-[#f2c94c]/65" aria-hidden="true" />
            <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#625e54]">ACTIVE SESSION</p>
            <h2 className="mb-0 mt-3 font-serif text-[23px] font-bold leading-tight">
              {session?.lesson_topic ?? (isStartingSession ? "Loading lesson…" : "Lesson unavailable")}
            </h2>
            <p className="mb-0 mt-2 text-[12px] leading-relaxed text-[#625e54]">
              {session
                ? "Your teacher is guiding you through this lesson in the current classroom session."
                : "The active lesson details will appear here when the session starts."}
            </p>
            <div className="mt-5 grid gap-2 border-t border-dashed border-[#c9c0b0] pt-3 text-[11px]">
              <div className="flex justify-between gap-3">
                <span className="text-[#777267]">Teacher</span>
                <span className="text-right font-semibold">{sessionTeacherName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#777267]">Subject</span>
                <span className="text-right font-semibold">{sessionSubject}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#777267]">Lesson</span>
                <span className="text-right font-semibold">{session ? session.lesson_position : "—"}</span>
              </div>
              {session && (
                <div className="flex justify-between gap-3">
                  <span className="text-[#777267]">Status</span>
                  <span className="text-right font-semibold capitalize">{session.status}</span>
                </div>
              )}
            </div>
          </aside>

          <aside className="relative flex flex-col overflow-hidden border border-[#302d29] border-l-[9px] border-l-[#78a18b] bg-[#fffdf5] p-5 shadow-[4px_5px_0_#d8c8aa] [background-image:repeating-linear-gradient(to_bottom,transparent_0,transparent_30px,rgb(76_112_137_/_13%)_31px,transparent_32px)]">
            <span className="absolute right-5 top-4 h-6 w-[66px] rotate-6 border border-[#302d29]/10 bg-[#78a18b]/30" aria-hidden="true" />
            <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#55745e]">LESSON NOTES</p>
            <h2 className="mb-0 mt-3 font-serif text-[22px] font-bold leading-tight">Make it stick</h2>
            <p className="mb-0 mt-2 text-[11px] leading-relaxed text-[#625e54]">
              A quick checkpoint for {session?.lesson_topic ?? "today's lesson"}:
            </p>
            <ol className="mb-0 mt-4 grid list-none gap-3 p-0 text-[11px] leading-relaxed text-[#292722]">
              <li className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#f2c94c] text-[9px] font-extrabold">1</span>
                Write the key idea in your own words.
              </li>
              <li className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#f2c94c] text-[9px] font-extrabold">2</span>
                Try one example without looking at the chat.
              </li>
              <li className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#f2c94c] text-[9px] font-extrabold">3</span>
                Note what you would like your teacher to explain again.
              </li>
            </ol>
            <p className="mb-0 mt-auto border-t border-dashed border-[#c9c0b0] pt-4 text-[9px] font-semibold text-[#777267]">
              Personalized notes and saved takeaways coming soon.
            </p>
          </aside>
        </div>

        <section className="overflow-hidden border-[6px] border-[#805532] bg-[#9a6b42] shadow-[5px_6px_0_#292722]" aria-label={`Chat with ${sessionTeacherName}`}>
          <div className="flex items-center justify-between gap-3 border-b-[3px] border-[#6e472d] bg-[#e6d0a8] px-4 py-3 sm:px-5">
            <div>
              <p className="m-0 text-[9px] font-extrabold tracking-[0.14em] text-[#4c3927]">ASK THE TEACHER</p>
              <p className="mb-0 mt-1 text-[10px] text-[#625e54]">Raise your hand—what would you like to learn?</p>
            </div>
            <span className={`flex items-center gap-1.5 border px-2 py-1 text-[9px] font-bold ${historyError || (!session && !isStartingSession) ? "border-[#c54a45]/30 bg-[#fff0ef] text-[#9b3f3a]" : isStartingSession || isLoadingHistory ? "border-[#967c35]/30 bg-[#fff0b8] text-[#6e5724]" : "border-[#38634a]/30 bg-[#dce8dc] text-[#315547]"}`}>
              <span className={`size-2 rounded-full ${historyError || (!session && !isStartingSession) ? "bg-[#ee5d58]" : isStartingSession || isLoadingHistory ? "animate-pulse bg-[#d2a72f] motion-reduce:animate-none" : "bg-[#78a18b]"}`} aria-hidden="true" />
              {isLoadingHistory ? "LOADING HISTORY" : historyError ? "HISTORY ERROR" : session ? "SESSION READY" : isStartingSession ? "STARTING" : "NOT STARTED"}
            </span>
          </div>

          <div className="relative max-h-[min(70vh,640px)] min-h-[480px] overflow-y-auto border-x-[5px] border-[#6e472d] bg-[#315547] [background-image:radial-gradient(ellipse_at_24%_20%,rgb(255_255_255_/_5%),transparent_40%),repeating-linear-gradient(2deg,transparent_0,transparent_25px,rgb(255_255_255_/_2%)_26px,transparent_27px)] px-4 py-6 sm:px-6">
            <span className="chalk-doodle pointer-events-none absolute right-8 top-7 rotate-6 font-serif text-sm text-white/30" aria-hidden="true">✳  EXPLORE</span>
            <span className="chalk-doodle pointer-events-none absolute bottom-8 left-8 -rotate-6 font-serif text-xs text-white/25" aria-hidden="true">ASK · THINK · DISCOVER</span>
            <div className="relative z-10 grid gap-4" ref={messagesRef} aria-live="polite" aria-relevant="additions">
              {isLoadingHistory && (
                <p className="m-0 w-fit border border-[#302d29] bg-[#fffefa] px-4 py-2 text-[11px] italic text-[#777267]" role="status">
                  Loading your conversation history…
                </p>
              )}
              {session && !isLoadingHistory && !historyError && messages.length === 0 && (
                <article className="max-w-[90%] rounded-md border border-[#302d29] bg-[#fffefa] px-4 py-3.5 shadow-[3px_4px_0_rgb(0_0_0_/_22%)] sm:max-w-[78%]">
                  <p className="m-0 text-[9px] font-extrabold tracking-[0.1em] text-[#777267]">{sessionTeacherName.toUpperCase()}</p>
                  <p className="mb-0 mt-1.5 text-[13px] leading-relaxed text-[#292722]">
                    Welcome to class, {studentName}! Your lesson is {session?.lesson_topic} (lesson {session?.lesson_position}).
                  </p>
                  <TeacherAudioPlayer
                    activeAudioRef={activeAudioRef}
                    autoPlay={shouldSpeakFallbackWelcome}
                    text={`Welcome to class, ${studentName}! Your lesson is ${session.lesson_topic} (lesson ${session.lesson_position}).`}
                    teacherName={sessionTeacherName}
                    voiceRole={teacher.id === "science"
                      ? "science_teacher"
                      : teacher.id === "english"
                        ? "english_teacher"
                        : "teacher"}
                    onAutoPlayStart={markInitialTeacherVoiceStarted}
                  />
                </article>
              )}
              {messages.map((message) => (
                <div className={`flex ${message.role === "student" ? "justify-end" : "justify-start"}`} key={message.id}>
                  <article className={`relative max-w-[90%] border border-[#302d29] px-4 py-3.5 shadow-[3px_4px_0_rgb(0_0_0_/_22%)] sm:max-w-[78%] ${
                    message.role === "student"
                      ? "rotate-[0.3deg] rounded-sm bg-[#fff0b8] [background-image:linear-gradient(135deg,transparent_11px,rgb(255_255_255_/_45%)_12px,transparent_22px)]"
                      : "rounded-md bg-[#fffefa]"
                  }`}>
                    <p className="m-0 flex items-center gap-2 text-[9px] font-extrabold tracking-[0.1em] text-[#777267]">
                      {message.role === "teacher" && (
                        <span className="grid size-7 place-items-center overflow-hidden rounded-full border border-[#302d29] bg-[#dce8dc] font-serif text-sm text-[#292722]" aria-hidden="true">
                          {teacher.mark}
                        </span>
                      )}
                      {message.role === "student" ? "YOU" : sessionTeacherName.toUpperCase()}
                      {message.status === "sending" && <span className="font-medium tracking-normal text-[#918a7c]">· sending</span>}
                      {message.status === "failed" && <span className="font-medium tracking-normal text-[#c54a45]">· not sent</span>}
                    </p>
                    {message.lesson_topic && (
                      <p className="mb-0 mt-1 text-[9px] font-semibold text-[#55745e]">
                        {message.lesson_topic}{typeof message.lesson_position === "number" ? ` · Lesson ${message.lesson_position}` : ""}
                      </p>
                    )}
                    <FormattedMessage content={message.text} />
                    {message.role === "teacher" &&
                      session &&
                      !message.id.startsWith("local-") &&
                      message.autoPlayVoice === true && (
                        <TeacherAudioPlayer
                          activeAudioRef={activeAudioRef}
                          autoPlay={message.autoPlayVoice === true}
                          text={message.text}
                          teacherName={sessionTeacherName}
                          voiceRole={teacher.id === "science"
                            ? "science_teacher"
                            : teacher.id === "english"
                              ? "english_teacher"
                              : "teacher"}
                        />
                      )}
                    {((message.citations?.length ?? 0) > 0 || (message.mcqs?.length ?? 0) > 0) && (
                      <p className="mb-0 mt-2 border-t border-[#e7e2d7] pt-2 text-[9px] font-semibold text-[#777267]">
                        {(message.citations?.length ?? 0) > 0 && `${message.citations?.length} ${message.citations?.length === 1 ? "reference" : "references"}`}
                        {(message.citations?.length ?? 0) > 0 && (message.mcqs?.length ?? 0) > 0 && " · "}
                        {(message.mcqs?.length ?? 0) > 0 && `${message.mcqs?.length} practice ${message.mcqs?.length === 1 ? "question" : "questions"}`}
                      </p>
                    )}
                    {message.citations.length > 0 && (
                      <div className="mt-2 grid gap-2">
                        {message.citations.map((citation) => (
                          <article className="border-l-2 border-[#78a18b] bg-[#f3f0e7] px-2.5 py-2" key={`${citation.source_id}-${citation.page_number}`}>
                            <p className="m-0 text-[9px] font-bold leading-relaxed text-[#292722]">
                              {citation.document_title} · p. {citation.page_number}
                            </p>
                            {citation.lesson_title && (
                              <p className="mb-0 mt-0.5 text-[9px] text-[#55745e]">{citation.lesson_title}</p>
                            )}
                            {citation.excerpt && (
                              <p className="mb-0 mt-1 text-[9px] leading-relaxed text-[#625e54]">{citation.excerpt}</p>
                            )}
                          </article>
                        ))}
                      </div>
                    )}
                    {session && message.mcqs.map((question, index) => (
                      <McqCard
                        index={index}
                        key={question.id}
                        question={question}
                        sessionId={session.id}
                        onAnswered={handleMcqAnswered}
                      />
                    ))}
                  </article>
                </div>
              ))}
              {isReplying && (
                <p className="m-0 w-fit border border-[#302d29] bg-[#fffefa] px-4 py-2 text-[11px] italic text-[#777267]" role="status">{sessionTeacherName} is thinking…</p>
              )}
            </div>
          </div>

          <form className="border-t-[3px] border-[#6e472d] bg-[#d9bd8e] p-3 sm:p-4" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="classroom-message">Write a message to {sessionTeacherName}</label>
            {hasUnansweredMcqs && (
              <p className="mb-3 border-l-2 border-[#ee7066] bg-[#fff0ef] px-3 py-2 text-[10px] font-semibold leading-relaxed text-[#8e3d37]" role="status">
                Please answer the MCQs before continuing the lesson with {sessionTeacherName}.
              </p>
            )}
            {session && !isLoadingHistory && !historyError && (
              <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Lesson actions">
                <button
                  className="inline-flex min-h-9 items-center gap-2 border border-[#292722] bg-[#fffefa] px-3 text-[10px] font-bold text-[#292722] transition-colors hover:bg-[#fff0b8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  disabled={isReplying || hasUnansweredMcqs}
                  onClick={() => queueMessage("continue", false)}
                >
                  <span aria-hidden="true">↻</span>
                  Continue the lesson
                </button>
                <button
                  className="inline-flex min-h-9 items-center gap-2 border border-[#ee5d58] bg-[#ee5d58] px-3 text-[10px] font-bold text-[#292722] transition-colors hover:border-[#292722] hover:bg-[#292722] hover:text-[#fffefa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  disabled={isReplying || hasUnansweredMcqs}
                  onClick={() => queueMessage("end lesson", false)}
                >
                  <span aria-hidden="true">✓</span>
                  End the lesson
                </button>
              </div>
            )}
            {session && !isLoadingHistory && !historyError && messages.length === 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-extrabold tracking-[0.1em] text-[#4c3927]">TRY ASKING</span>
                {suggestedQuestions.map((question) => (
                  <button
                    className="min-h-7 border border-[#7d6040]/50 bg-[#fffaf0] px-2 text-[9px] font-semibold text-[#4c3927] transition hover:-translate-y-px hover:bg-[#fff0b8] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#ee5d58]"
                    key={question}
                    type="button"
                    disabled={hasUnansweredMcqs}
                    onClick={() => fillSuggestedQuestion(question)}
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
            {messageError && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-l-2 border-[#c54a45] bg-[#fff0ef] px-3 py-2" role="alert">
                <p className="m-0 text-[10px] leading-relaxed text-[#5b332f]">{messageError}</p>
                <button
                  className="min-h-8 shrink-0 border border-[#292722] bg-[#292722] px-3 text-[9px] font-bold text-[#fffefa] transition-colors hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58]"
                  type="button"
                  onClick={retrySendMessage}
                  disabled={isReplying || hasUnansweredMcqs}
                >
                  Retry same message
                </button>
              </div>
            )}
            {speechPreview && (
              <p className="mb-2 border-l-2 border-[#78a18b] bg-[#fffefa]/80 px-3 py-2 text-[10px] leading-relaxed text-[#292722]" aria-live="polite">
                {isListening ? "Listening: " : "Recognized: "}{speechPreview}
              </p>
            )}
            {speechError && (
              <p className="mb-2 border-l-2 border-[#c54a45] bg-[#fff0ef] px-3 py-2 text-[10px] leading-relaxed text-[#5b332f]" role="alert">
                {speechError}
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                className="min-h-12 flex-1 resize-y border-[1.5px] border-[#805532] bg-[#fffefa] px-3 py-2.5 text-[13px] text-[#292722] outline-none transition focus:border-[#ee5d58] focus-visible:ring-2 focus-visible:ring-[#ee5d58]/30"
                id="classroom-message"
                name="message"
                placeholder={`Ask ${sessionTeacherName} something…`}
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={1000}
                disabled={!session || isStartingSession || isLoadingHistory || Boolean(historyError) || hasUnansweredMcqs || isReplying}
              />
              <button
                className={`inline-flex min-h-12 shrink-0 items-center gap-2 border-[1.5px] px-3 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50 ${isListening ? "border-[#c54a45] bg-[#fff0ef] text-[#8e3d37]" : "border-[#805532] bg-[#fffefa] text-[#292722] hover:bg-[#fff0b8]"}`}
                type="button"
                aria-pressed={isListening}
                disabled={!session || isStartingSession || isLoadingHistory || Boolean(historyError) || hasUnansweredMcqs || isReplying}
                onClick={toggleVoiceInput}
              >
                <span aria-hidden="true">{isListening ? "■" : "🎙"}</span>
                {isListening ? "Stop" : "Speak"}
              </button>
              <button
                className="inline-flex min-h-12 shrink-0 items-center gap-2 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-xs font-bold text-[#fffefa] shadow-[2px_3px_0_#ee7066] transition hover:-translate-y-px hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50"
                type="submit"
                disabled={!session || isStartingSession || isLoadingHistory || Boolean(historyError) || hasUnansweredMcqs || !draft.trim() || isReplying || isListening}
              >
                {isReplying ? "Sending…" : "Send"} <span aria-hidden="true">↗</span>
              </button>
            </div>
            <p className="mb-0 mt-2 text-[9px] leading-relaxed text-[#4c3927]">
              {hasUnansweredMcqs ? `Answer all pending MCQs to continue with ${sessionTeacherName}.` : historyError ? "Conversation history is unavailable; retry loading before continuing." : isLoadingHistory ? "Loading session history…" : session ? "Messages and quiz answers are saved to this classroom session." : "Start a classroom session to unlock the conversation."}
            </p>
          </form>
        </section>
      </div>
    </section>
  );
}

function TeacherChatRoute({
  studentName,
  studentGradeLevel,
}: {
  studentName: string;
  studentGradeLevel: string | null;
}) {
  const params = useParams<{ teacherId: string }>();
  const teacher = demoTeachers.find((item) => item.id === params.teacherId);

  if (teacher) {
    return (
      <TeacherClassroom
        teacher={teacher}
        studentName={studentName}
        studentGradeLevel={studentGradeLevel}
      />
    );
  }
  return (
    <section className="mx-auto max-w-[520px] border-[1.5px] border-[#302d29] bg-[#fffefa] p-8 text-center shadow-[4px_5px_0_#292722]" role="alert">
      <h1 className="m-0 font-serif text-3xl font-bold">
        That classroom isn&apos;t on the list yet.
      </h1>
      <Link className="mt-5 inline-flex font-bold text-[#292722] underline decoration-[#ee7066] underline-offset-4" href="/dashboard/teachers">
        Browse your teachers
      </Link>
    </section>
  );
}

export default function TeacherChatPage() {
  return (
    <DashboardPageFrame activePage="teachers">
      {(student) => {
        const studentName = student.display_name.trim().split(/\s+/)[0] || "learner";
        return (
          <Suspense fallback={<p className="text-center font-serif italic text-[#625e54]">Opening your classroom…</p>}>
            <TeacherChatRoute
              studentName={studentName}
              studentGradeLevel={student.grade_level}
            />
          </Suspense>
        );
      }}
    </DashboardPageFrame>
  );
}
