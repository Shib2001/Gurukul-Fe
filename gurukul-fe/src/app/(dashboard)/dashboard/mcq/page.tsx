"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { DashboardPageFrame } from "@/app/components/dashboard/dashboard-page-frame";
import {
  AuthApiError,
  getAvailableSubjects,
  startQuizAttempt,
  type AvailableSubject,
  type Student,
} from "@/services/auth-service";

type SubjectCardData = {
  id: string;
  slug: string;
  name: string;
  description: string;
  teacherName: string;
  minGrade: number;
  maxGrade: number;
  disabled: boolean;
};

const subjectDetails: Record<string, {
  mark: string;
  tagline: string;
  focus: string;
  banner: string;
}> = {
  mathematics: {
    mark: "∑",
    tagline: "Numbers, patterns & problem solving",
    focus: "Build confidence one question at a time.",
    banner: "bg-[#f7e7a9]",
  },
  science: {
    mark: "✳",
    tagline: "Questions about the world around you",
    focus: "Observe, investigate, and discover.",
    banner: "bg-[#dce8dc]",
  },
  english: {
    mark: "Aa",
    tagline: "Language, reading & expression",
    focus: "Find the words for your next big idea.",
    banner: "bg-[#f8d5cf]",
  },
};

const comingSoonSubjects: SubjectCardData[] = [
  {
    id: "coming-science",
    slug: "science",
    name: "Science",
    description: "Explore living things, matter, energy, and the world around us.",
    teacherName: "Science Teacher",
    minGrade: 1,
    maxGrade: 10,
    disabled: true,
  },
  {
    id: "coming-english",
    slug: "english",
    name: "English",
    description: "Build confidence in reading, writing, language, and expression.",
    teacherName: "English Teacher",
    minGrade: 1,
    maxGrade: 10,
    disabled: true,
  },
];

function getApiError(error: unknown) {
  return error instanceof AuthApiError
    ? error.message
    : "The request failed. Please try again.";
}

function toSubjectCard(subject: AvailableSubject): SubjectCardData {
  return {
    id: subject.id,
    slug: subject.slug.toLowerCase(),
    name: subject.name,
    description: subject.description,
    teacherName: subject.teacher.display_name,
    minGrade: subject.teacher.min_grade,
    maxGrade: subject.teacher.max_grade,
    disabled: ["science", "english"].includes(subject.slug.toLowerCase()),
  };
}

function SubjectCard({
  subject,
  index,
  selected,
  onSelect,
}: {
  subject: SubjectCardData;
  index: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const details = subjectDetails[subject.slug] ?? {
    mark: subject.name.slice(0, 2),
    tagline: "A subject ready to explore",
    focus: "Practice at your own pace.",
    banner: "bg-[#f3f0e7]",
  };

  return (
    <article className={`group flex min-h-[480px] flex-col overflow-hidden border-[1.5px] border-[#302d29] bg-[#fffefa] shadow-[4px_5px_0_#292722] transition-[border-color,box-shadow] duration-300 motion-reduce:transition-none ${subject.disabled ? "opacity-[0.88]" : "hover:border-[#ee7066] hover:shadow-[6px_7px_0_#ee7066]"}`}>
      <div className={`relative flex min-h-[190px] items-center justify-center overflow-hidden border-b-[1.5px] border-[#302d29] ${details.banner}`}>
        <span className="absolute left-5 top-4 z-20 rotate-[-6deg] border border-[#302d29] bg-[#fffefa] px-2.5 py-1 text-[9px] font-extrabold tracking-[0.12em] shadow-[2px_2px_0_#292722]">
          {subject.disabled ? "COMING SOON" : "MCQ PRACTICE"}
        </span>
        <span className="absolute right-5 top-3 z-20 font-serif text-3xl text-[#292722]/45" aria-hidden="true">
          {details.mark}
        </span>
        <span className="absolute bottom-4 left-7 z-0 size-14 rounded-full border border-[#292722]/15 bg-[#fffefa]/35" aria-hidden="true" />
        <span className="absolute bottom-7 right-9 z-0 size-8 rounded-full border border-[#292722]/15 bg-[#fffefa]/35" aria-hidden="true" />
        <span
          className={`subject-card-emblem relative z-10 grid size-28 place-items-center rounded-full border-[1.5px] border-[#302d29] bg-[#fffefa]/75 font-serif text-5xl font-bold text-[#292722] shadow-[4px_5px_0_#292722] transition-transform duration-500 motion-reduce:transition-none ${subject.disabled ? "opacity-60" : "group-hover:rotate-6"}`}
          aria-hidden="true"
        >
          {details.mark}
        </span>
        <span className="absolute bottom-3 left-4 z-20 rotate-2 bg-[#292722] px-2 py-1 text-[9px] font-bold text-[#fffefa]">
          {subject.disabled ? "in the works" : "ready to practice"}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#777267]">
          SUBJECT {String(index + 1).padStart(2, "0")} · YOUR {subject.name.toUpperCase()} GUIDE
        </p>
        <h2 className="mb-0 mt-1.5 font-serif text-[28px] font-bold tracking-[-0.04em] text-[#292722]">
          {subject.name}
        </h2>
        <p className="mb-0 mt-2 text-[13px] leading-relaxed text-[#625e54]">{details.tagline}</p>
        <p className="mb-0 mt-3 border-l-[3px] border-[#f2c94c] bg-[#fffaf0] px-3 py-2 text-[11px] leading-relaxed text-[#625e54]">
          <strong className="mr-1 text-[#292722]">Your focus:</strong>{details.focus}
        </p>

        <dl className="mt-5 grid gap-2 border-y border-dashed border-[#d5d0c5] py-3 text-[11px]">
          <div className="flex justify-between gap-3">
            <dt className="text-[#777267]">Grade range</dt>
            <dd className="m-0 text-right font-semibold">{subject.minGrade}–{subject.maxGrade}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#777267]">Teacher</dt>
            <dd className="m-0 text-right font-semibold">{subject.teacherName}</dd>
          </div>
        </dl>

        <button
          className={`mt-auto inline-flex min-h-11 w-full items-center justify-between gap-3 border-[1.5px] border-[#292722] px-4 pt-1 text-left text-[13px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] motion-reduce:transition-none ${subject.disabled ? "cursor-not-allowed bg-[#e7e2d7] text-[#777267]" : "bg-[#292722] text-[#fffefa] shadow-[3px_4px_0_#f2c94c] hover:bg-[#ee5d58]"}`}
          type="button"
          disabled={subject.disabled}
          aria-pressed={subject.disabled ? undefined : selected}
          onClick={onSelect}
        >
          {subject.disabled ? "Not available yet" : selected ? "Subject selected" : "Choose this subject"}
          <span aria-hidden="true">{subject.disabled ? "•" : "↗"}</span>
        </button>
      </div>
    </article>
  );
}

export default function McqPage() {
  const router = useRouter();
  const [subjects, setSubjects] = useState<SubjectCardData[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [questionCount, setQuestionCount] = useState("5");
  const [isStartingAttempt, setIsStartingAttempt] = useState(false);
  const [attemptError, setAttemptError] = useState("");

  useEffect(() => {
    let active = true;
    getAvailableSubjects()
      .then((result) => {
        if (!active) return;
        const apiSubjects = result.map(toSubjectCard);
        const returnedSlugs = new Set(apiSubjects.map((subject) => subject.slug));
        const visibleSubjects = [
          ...apiSubjects,
          ...comingSoonSubjects.filter((subject) => !returnedSlugs.has(subject.slug)),
        ];
        setSubjects(visibleSubjects);
        setSelectedSubjectId(apiSubjects.find((subject) => !subject.disabled)?.id ?? null);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedSubject = subjects.find((subject) => subject.id === selectedSubjectId);

  async function beginQuiz(event: FormEvent<HTMLFormElement>, student: Student) {
    event.preventDefault();
    const count = Number(questionCount);
    if (!selectedSubject || selectedSubject.disabled) return;
    if (!Number.isInteger(count) || count < 1 || count > 10) {
      setAttemptError("Choose between 1 and 10 questions.");
      return;
    }
    if (!student.grade_level || !/^\d+$/.test(student.grade_level) || Number(student.grade_level) < 1 || Number(student.grade_level) > 10) {
      setAttemptError("Add a valid grade from 1 to 10 to your profile before starting a quiz.");
      return;
    }

    setIsStartingAttempt(true);
    setAttemptError("");
    try {
      const createdAttempt = await startQuizAttempt({
        subject_id: selectedSubject.id,
        question_count: count,
      });
      router.push(`/dashboard/mcq/${encodeURIComponent(createdAttempt.id)}`);
    } catch (requestError) {
      setAttemptError(getApiError(requestError));
    } finally {
      setIsStartingAttempt(false);
    }
  }

  return (
    <DashboardPageFrame activePage="mcq" showFallingLeaves>
      {(student) => (
        <div className="mx-auto max-w-[1180px]">
          <header className="mb-8 max-w-[700px]">
            <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR PRACTICE BOOK</p>
            <h1 className="mb-0 mt-2 font-serif text-[clamp(34px,5vw,48px)] font-bold leading-tight tracking-[-0.06em]">
              Choose a subject
            </h1>
            <p className="mb-0 mt-3 text-sm leading-relaxed text-[#625e54]">
              Pick a classroom, bring a question, and practice at your own pace.
            </p>
          </header>

          <section aria-labelledby="available-subjects-title">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="m-0 text-[9px] font-extrabold tracking-[0.15em] text-[#777267]">LEARNING PATHS</p>
                <h2 className="mb-0 mt-1 font-serif text-2xl font-bold" id="available-subjects-title">Your subjects</h2>
              </div>
              {!isLoading && !error && (
                <span className="text-[10px] font-semibold text-[#777267]">
                  {subjects.filter((subject) => !subject.disabled).length} available · {subjects.filter((subject) => subject.disabled).length} coming soon
                </span>
              )}
            </div>

            {isLoading ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading subjects">
                {[0, 1, 2].map((item) => (
                  <div className="h-[480px] animate-pulse border-[1.5px] border-[#d5d0c5] bg-[#fbfaf6] motion-reduce:animate-none" key={item} />
                ))}
              </div>
            ) : error ? (
              <div className="border-l-4 border-[#ee5d58] bg-[#fff0ef] px-4 py-4" role="alert">
                <p className="m-0 text-sm font-semibold text-[#5b332f]">{error}</p>
              </div>
            ) : (
              <>
                <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {subjects.map((subject, index) => (
                    <SubjectCard
                      key={subject.id}
                      subject={subject}
                      index={index}
                      selected={selectedSubjectId === subject.id}
                      onSelect={() => setSelectedSubjectId(subject.id)}
                    />
                  ))}
                </div>
                <p className="sr-only" aria-live="polite">
                  {subjects.find((subject) => subject.id === selectedSubjectId)?.name
                    ? `${subjects.find((subject) => subject.id === selectedSubjectId)?.name} selected.`
                    : "Choose a subject to continue."}
                </p>

                <section className="mt-7 border-[1.5px] border-[#302d29] bg-[#fffefa] p-5 shadow-[4px_5px_0_#292722] sm:p-6" aria-labelledby="quiz-setup-title">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#777267]">BUILD YOUR PRACTICE ROUND</p>
                      <h2 className="mb-0 mt-1.5 font-serif text-2xl font-bold" id="quiz-setup-title">
                        Set up your quiz
                      </h2>
                      <p className="mb-0 mt-2 text-[12px] leading-relaxed text-[#625e54]">
                        Choose how many questions you want. Your grade comes from your student profile.
                      </p>
                    </div>
                    {selectedSubject && (
                      <span className="border border-[#d5d0c5] bg-[#fff0b8] px-3 py-2 text-[10px] font-bold">
                        {selectedSubject.name} · Grade {student.grade_level ?? "not set"}
                      </span>
                    )}
                  </div>

                  <form
                    className="mt-5 flex flex-col gap-3 border-t border-dashed border-[#d5d0c5] pt-5 sm:flex-row sm:items-end"
                    onSubmit={(event) => void beginQuiz(event, student)}
                  >
                    <label className="grid flex-1 gap-1.5 text-[10px] font-bold text-[#625e54]" htmlFor="question-count">
                      NUMBER OF QUESTIONS
                      <input
                        className="min-h-11 w-full max-w-[240px] border border-[#d5d0c5] bg-[#fbfaf6] px-3 text-sm text-[#292722] outline-none focus:border-[#ee5d58] focus:ring-2 focus:ring-[#ee5d58]/20"
                        id="question-count"
                        type="number"
                        min="1"
                        max="10"
                        step="1"
                        required
                        value={questionCount}
                        onChange={(event) => setQuestionCount(event.target.value)}
                      />
                    </label>
                    <button
                      className="inline-flex min-h-11 items-center justify-between gap-5 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-[12px] font-bold text-[#fffefa] shadow-[3px_4px_0_#f2c94c] transition-colors hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                      type="submit"
                      disabled={!selectedSubject || selectedSubject.disabled || isStartingAttempt || !student.grade_level}
                    >
                      {isStartingAttempt ? "Starting quiz…" : "Start quiz"}
                      <span aria-hidden="true">↗</span>
                    </button>
                  </form>

                  {!student.grade_level && (
                    <p className="mb-0 mt-3 text-[11px] font-semibold text-[#9b3b34]">
                      Add your grade to your profile before starting a quiz.
                    </p>
                  )}
                  {attemptError && (
                    <p className="mb-0 mt-3 border-l-4 border-[#ee5d58] bg-[#fff0ef] px-3 py-2.5 text-[11px] leading-relaxed text-[#5b332f]" role="alert">
                      {attemptError}
                    </p>
                  )}
                </section>
              </>
            )}
          </section>
        </div>
      )}
    </DashboardPageFrame>
  );
}
