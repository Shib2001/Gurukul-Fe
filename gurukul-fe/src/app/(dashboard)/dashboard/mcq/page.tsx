"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { DashboardPageFrame } from "@/app/components/dashboard/dashboard-page-frame";
import { demoMcqQuestions } from "@/app/data/dashboard-demo-data";

const weeklyMarks = [
  { subject: "Maths", marks: "3 / 4", note: "One more practice round will help." },
  { subject: "Science", marks: "2 / 3", note: "Good curiosity in class." },
  { subject: "English", marks: "3 / 3", note: "Clear and confident answers." },
];

function McqPractice() {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [score, setScore] = useState<number | null>(null);
  const [error, setError] = useState("");

  function submitPractice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMcqQuestions.some((question) => answers[question.id] === undefined)) {
      setError("Choose one answer for each question before checking your practice.");
      return;
    }

    setError("");
    setScore(demoMcqQuestions.reduce(
      (total, question) => total + Number(answers[question.id] === question.answer),
      0,
    ));
  }

  function retake() {
    setAnswers({});
    setScore(null);
    setError("");
  }

  return (
    <section className="border-[1.5px] border-[#302d29] bg-[#f3f0e7] p-5 shadow-[4px_5px_0_#292722] sm:p-7" aria-labelledby="retake-title" id="retake-mcq">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#625e54]">A SHORT PRACTICE ROUND</p>
          <h2 className="mb-0 mt-2 font-serif text-2xl font-bold" id="retake-title">Retake this week&apos;s MCQ</h2>
          <p className="mb-0 mt-2 max-w-[540px] text-[12px] leading-relaxed text-[#625e54]">
            Three sample questions, one from each subject. Take your time and give each one a try.
          </p>
        </div>
        <span className="border border-[#302d29] bg-[#fff0b8] px-2.5 py-1.5 text-[9px] font-extrabold tracking-[0.1em]">DEMO QUIZ</span>
      </div>

      {score === null ? (
        <form className="mt-5 grid gap-4" onSubmit={submitPractice}>
          {demoMcqQuestions.map((question, index) => (
            <fieldset className="border border-[#d5d0c5] bg-[#fffefa] p-4 sm:p-5" key={question.id}>
              <legend className="px-1 text-[10px] font-extrabold tracking-[0.12em] text-[#625e54]">
                QUESTION {index + 1} · {question.subject.toUpperCase()}
              </legend>
              <p className="mb-3 mt-1 text-sm font-bold text-[#292722]">{question.prompt}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {question.options.map((option, optionIndex) => (
                  <label className={`flex min-h-11 cursor-pointer items-center gap-2 border px-3 py-2 text-[12px] transition ${
                    answers[question.id] === optionIndex
                      ? "border-[#292722] bg-[#fff0b8] shadow-[2px_2px_0_#f2c94c]"
                      : "border-[#d5d0c5] bg-[#fbfaf6] hover:border-[#302d29]"
                  }`} key={option}>
                    <input
                      className="accent-[#ee5d58]"
                      type="radio"
                      name={question.id}
                      value={optionIndex}
                      checked={answers[question.id] === optionIndex}
                      onChange={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))}
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {error && <p className="m-0 text-sm text-[#9b3b34]" role="alert">{error}</p>}
          <button className="inline-flex min-h-11 w-fit items-center gap-3 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-sm font-bold text-[#fffefa] shadow-[3px_4px_0_#ee7066] transition hover:-translate-y-px hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58]" type="submit">
            Check my answers <span aria-hidden="true">↗</span>
          </button>
        </form>
      ) : (
        <div className="mt-5 border border-[#302d29] bg-[#fffefa] p-5" role="status">
          <p className="m-0 text-[9px] font-extrabold tracking-[0.14em] text-[#625e54]">YOUR PRACTICE RESULT</p>
          <p className="mb-0 mt-2 font-serif text-4xl font-bold">{score} / {demoMcqQuestions.length}</p>
          <p className="mb-0 mt-2 text-[12px] leading-relaxed text-[#625e54]">
            {score === demoMcqQuestions.length
              ? "Brilliant work! You got every sample question right."
              : "Nice effort. Review the class notes and give it another try when you’re ready."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="min-h-10 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-xs font-bold text-[#fffefa] shadow-[2px_3px_0_#f2c94c] hover:bg-[#ee5d58]" type="button" onClick={retake}>
              Retake practice
            </button>
            <Link className="inline-flex min-h-10 items-center border border-[#302d29] bg-[#fffefa] px-4 text-xs font-bold text-[#292722] hover:bg-[#fff0b8]" href="/dashboard/lessons">
              Review class notes
            </Link>
          </div>
        </div>
      )}
      <p className="mb-0 mt-4 text-[10px] text-[#777267]">This practice quiz and its result are sample-only and are not saved to your student record.</p>
    </section>
  );
}

export default function McqPage() {
  return (
    <DashboardPageFrame activePage="dashboard">
      {() => (
        <div className="mx-auto max-w-[980px]">
          <header className="mb-6">
            <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR PRACTICE BOOK</p>
            <h1 className="mb-0 mt-2 font-serif text-[clamp(34px,5vw,48px)] font-bold leading-tight tracking-[-0.06em]">MCQ marks & practice</h1>
            <p className="mb-0 mt-2 max-w-[570px] text-sm leading-relaxed text-[#625e54]">
              See a sample of this week&apos;s marks, then try a fresh round at your own pace.
            </p>
          </header>

          <section className="mb-6 border-[1.5px] border-[#302d29] bg-[#fffefa] p-5 shadow-[4px_5px_0_#292722] sm:p-7" aria-labelledby="marks-title" id="marks">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#625e54]">THIS WEEK · SAMPLE RESULT</p>
                <h2 className="mb-0 mt-1.5 font-serif text-2xl font-bold" id="marks-title">Your latest MCQ marks</h2>
              </div>
              <p className="m-0 font-serif text-3xl font-bold">8 <span className="text-xl text-[#777267]">/ 10</span></p>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {weeklyMarks.map((item, index) => (
                <article className="border border-[#d5d0c5] bg-[#fbfaf6] p-4" key={item.subject}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="m-0 font-serif text-lg font-bold">{item.subject}</h3>
                    <span className={`grid size-8 place-items-center rounded-full border border-[#302d29] font-serif text-sm ${index === 0 ? "bg-[#f7e7a9]" : index === 1 ? "bg-[#dce8dc]" : "bg-[#f8d5cf]"}`} aria-hidden="true">
                      {index === 0 ? "∑" : index === 1 ? "✳" : "Aa"}
                    </span>
                  </div>
                  <p className="mb-0 mt-3 font-serif text-2xl font-bold">{item.marks}</p>
                  <p className="mb-0 mt-1 text-[10px] leading-relaxed text-[#777267]">{item.note}</p>
                </article>
              ))}
            </div>
          </section>
          <McqPractice />
          <Link className="mt-5 inline-flex text-xs font-bold text-[#292722] underline decoration-[#ee7066] underline-offset-4" href="/dashboard">
            ← Back to my desk
          </Link>
        </div>
      )}
    </DashboardPageFrame>
  );
}
