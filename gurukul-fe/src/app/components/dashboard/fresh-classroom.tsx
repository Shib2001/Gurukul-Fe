"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { InkRevealCard } from "@/app/components/dashboard/ink-reveal-card";
import {
  getDashboardCurrentLessons,
  type DashboardCurrentLesson,
} from "@/services/auth-service";

type LessonPeriod = "weekly" | "monthly";

const subjectColors: Record<string, string> = {
  mathematics: "#f2c94c",
  science: "#78a18b",
  english: "#ee7066",
};

export function FreshClassroom() {
  const [period, setPeriod] = useState<LessonPeriod>("weekly");
  const [lessons, setLessons] = useState<DashboardCurrentLesson[]>([]);
  const [error, setError] = useState("");
  const [loadedPeriod, setLoadedPeriod] = useState<LessonPeriod | null>(null);
  const [errorPeriod, setErrorPeriod] = useState<LessonPeriod | null>(null);
  const isLoading = loadedPeriod !== period;

  useEffect(() => {
    let active = true;
    getDashboardCurrentLessons(period).then(
      (result) => {
        if (!active) return;
        setLessons(result);
        setError("");
        setErrorPeriod(null);
        setLoadedPeriod(period);
      },
      (requestError: unknown) => {
        if (!active) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not load your latest lessons.",
        );
        setErrorPeriod(period);
        setLoadedPeriod(period);
      },
    );
    return () => {
      active = false;
    };
  }, [period]);
  const visibleError = errorPeriod === period ? error : "";

  return (
    <section className="home-reveal mt-8" aria-labelledby="fresh-classroom-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR LATEST LEARNINGS</p>
          <h2 className="mb-0 mt-1.5 font-serif text-[28px] font-bold tracking-[-0.05em] sm:text-[32px]" id="fresh-classroom-title">
            Fresh from classroom
          </h2>
        </div>
        <Link
          className="text-[11px] font-bold text-[#292722] underline decoration-[#ee5d58] underline-offset-4 hover:decoration-[#292722]"
          href="/dashboard/lessons"
        >
          All class notes <span aria-hidden="true">↗</span>
        </Link>
      </div>

      <div className="mb-4 flex justify-end">
        <div className="flex border border-[#d5d0c5] p-0.5" aria-label="Current lessons time range">
          {(["weekly", "monthly"] as const).map((option) => (
            <button
              className={`min-h-8 px-3 text-[10px] font-bold capitalize transition-colors focus-visible:outline-2 focus-visible:outline-[#ee5d58] motion-reduce:transition-none ${period === option ? "bg-[#292722] text-[#fffefa]" : "text-[#625e54] hover:bg-[#f3f0e7]"}`}
              key={option}
              type="button"
              aria-pressed={period === option}
              onClick={() => setPeriod(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {visibleError ? (
        <p className="border-l-[3px] border-[#ee5d58] bg-[#fff3ef] px-4 py-3 text-[13px] text-[#5b332f]" role="alert">
          {visibleError}
        </p>
      ) : isLoading ? (
        <p className="border border-[#d5d0c5] bg-[#fffefa] p-5 text-[13px] text-[#625e54]" aria-live="polite">
          Loading your latest lessons...
        </p>
      ) : lessons.length === 0 ? (
        <p className="border border-[#d5d0c5] bg-[#fffefa] p-5 text-[13px] text-[#625e54]">
          Your latest lessons will appear here after you learn with a teacher.
        </p>
      ) : (
      <div className="grid gap-3 md:grid-cols-3">
        {lessons.map((lesson) => (
          <InkRevealCard
            accent={subjectColors[lesson.subject_slug] ?? subjectColors.english}
            className="fresh-classroom-card flex min-h-[190px] flex-col border border-[#d5d0c5] bg-[#fffefa] p-4 shadow-[2px_3px_0_#e7e2d7] sm:p-5"
            key={lesson.session_id}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[9px] font-extrabold tracking-[0.15em] text-[#625e54]">{lesson.subject_name}</span>
              <time className="text-[10px] text-[#777267]" dateTime={lesson.learned_at}>
                {new Date(lesson.learned_at).toLocaleDateString(undefined, {
                  weekday: "long",
                })}
              </time>
            </div>
            <h3 className="mb-0 mt-3 font-serif text-[20px] font-bold leading-tight">{lesson.lesson_topic}</h3>
            <span className="classroom-ink-underline" aria-hidden="true" />
            <p className="mb-4 mt-2 text-[12px] leading-relaxed text-[#625e54]">{lesson.summary}</p>
            <Link
              className="mt-auto inline-flex w-fit items-center gap-2 text-[11px] font-bold text-[#292722] underline decoration-[#d4cbbb] underline-offset-4 hover:decoration-[#ee5d58]"
              href={`/dashboard/teachers/${lesson.subject_slug === "mathematics" ? "maths" : lesson.subject_slug}`}
            >
              Open lesson <span aria-hidden="true">↗</span>
            </Link>
          </InkRevealCard>
        ))}
      </div>
      )}
    </section>
  );
}
