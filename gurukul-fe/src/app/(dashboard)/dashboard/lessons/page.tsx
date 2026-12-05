"use client";

import Link from "next/link";
import { useEffect } from "react";
import { DashboardPageFrame } from "@/app/components/dashboard/dashboard-page-frame";
import { demoLessons } from "@/app/data/dashboard-demo-data";

export default function LessonsPage() {
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    const lessonNotes = target?.querySelector<HTMLDetailsElement>("details");
    if (lessonNotes) lessonNotes.open = true;
  }, []);

  return (
    <DashboardPageFrame activePage="dashboard">
      {() => (
        <section className="mx-auto max-w-[1000px]" aria-labelledby="class-notes-title">
          <header className="mb-7">
            <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR CLASS NOTEBOOK · SAMPLE NOTES</p>
            <h1 className="mb-0 mt-2 font-serif text-[clamp(34px,5vw,48px)] font-bold leading-tight tracking-[-0.06em]" id="class-notes-title">
              Lessons to revisit.
            </h1>
            <p className="mb-0 mt-2 max-w-[580px] text-sm leading-relaxed text-[#625e54]">
              A few ideas from this week, saved here so you can learn them again whenever you like.
            </p>
          </header>

          <div className="grid gap-4">
            {demoLessons.map((lesson, index) => (
              <article
                className="scroll-mt-24 border-[1.5px] border-[#302d29] bg-[#fffefa] shadow-[4px_5px_0_#e7e2d7]"
                id={`lesson-${lesson.id}`}
                key={lesson.id}
              >
                <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`border border-[#302d29] px-2 py-1 text-[9px] font-extrabold tracking-[0.1em] ${index === 0 ? "bg-[#fff0b8]" : index === 1 ? "bg-[#dce8dc]" : "bg-[#f8d5cf]"}`}>
                        {lesson.subject.toUpperCase()}
                      </span>
                      <span className="text-[10px] text-[#777267]">Learned {lesson.learned}</span>
                    </div>
                    <h2 className="mb-0 mt-2 font-serif text-2xl font-bold">{lesson.title}</h2>
                    <p className="mb-0 mt-1.5 max-w-[680px] text-[13px] leading-relaxed text-[#625e54]">{lesson.takeaway}</p>
                  </div>
                  <details className="group min-w-[180px] border border-[#302d29] bg-[#f3f0e7] p-3 open:bg-[#fffaf0]">
                    <summary className="cursor-pointer list-none text-center text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58]">
                      <span className="group-open:hidden">Relearn this lesson ↗</span>
                      <span className="hidden group-open:inline">Hide lesson notes ↑</span>
                    </summary>
                    <ol className="mt-3 grid gap-2 border-t border-dashed border-[#d5d0c5] pt-3 pl-4 text-[11px] leading-relaxed text-[#625e54] marker:font-bold marker:text-[#ee7066]">
                      {lesson.notes.map((note) => <li key={note}>{note}</li>)}
                    </ol>
                  </details>
                </div>
              </article>
            ))}
          </div>

          <p className="mb-0 mt-5 text-[10px] leading-relaxed text-[#777267]">
            These example notes are temporary demo content. Your class-notes API can provide saved lessons later.
          </p>
          <Link className="mt-5 inline-flex text-xs font-bold text-[#292722] underline decoration-[#ee7066] underline-offset-4" href="/dashboard">
            ← Back to my desk
          </Link>
        </section>
      )}
    </DashboardPageFrame>
  );
}
