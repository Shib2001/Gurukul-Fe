import Link from "next/link";
import { demoLessons, demoSubjectPerformance, demoWeeklySummary } from "@/app/data/dashboard-demo-data";

const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 border-[1.5px] border-[#292722] px-3 text-xs font-bold transition duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] motion-reduce:transition-none";

export function WeeklyLearningOverview() {
  return (
    <section className="home-reveal mt-7" aria-labelledby="weekly-overview-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR LEARNING, AT A GLANCE</p>
          <h2 className="mb-0 mt-1.5 font-serif text-[28px] font-bold tracking-[-0.05em] sm:text-[34px]" id="weekly-overview-title">
            This week at school
          </h2>
        </div>
        <span className="border border-[#302d29] bg-[#fff0b8] px-2.5 py-1.5 text-[9px] font-extrabold tracking-[0.13em]">
          SAMPLE WEEKLY DATA
        </span>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <article className="border-[1.5px] border-[#302d29] bg-[#fffefa] p-5 shadow-[4px_5px_0_#292722] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#625e54]">MCQ SCORE THIS WEEK</p>
              <h3 className="mb-0 mt-2 font-serif text-2xl font-bold">A little practice adds up.</h3>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#292722] bg-[#f7e7a9] font-serif text-xl" aria-hidden="true">✎</span>
          </div>
          <div className="mt-5 flex items-end gap-2">
            <strong className="font-serif text-[56px] leading-none tracking-[-0.07em]">{demoWeeklySummary.mcq.score}</strong>
            <span className="pb-1 font-serif text-2xl text-[#777267]">/ {demoWeeklySummary.mcq.total}</span>
            <span className="mb-1.5 ml-auto text-[11px] text-[#625e54]">{demoWeeklySummary.mcq.label}</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link className={`${buttonClass} bg-[#292722] text-[#fffefa] shadow-[2px_3px_0_#ee5d58] hover:bg-[#ee5d58]`} href="/dashboard/mcq#retake-mcq">
              Retake MCQ <span aria-hidden="true">↗</span>
            </Link>
            <Link className={`${buttonClass} bg-[#fffefa] text-[#292722] hover:bg-[#fff0b8]`} href="/dashboard/mcq#marks">
              View your MCQ marks
            </Link>
          </div>
        </article>

        <article className="border-[1.5px] border-[#302d29] bg-[#f3f0e7] p-5 shadow-[4px_5px_0_#e7e2d7] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#625e54]">LESSONS LEARNED THIS WEEK</p>
              <h3 className="mb-0 mt-2 font-serif text-2xl font-bold">{demoWeeklySummary.lessonsLearned} new ideas, tucked away.</h3>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#292722] bg-[#f8d5cf] font-serif text-xl" aria-hidden="true">✳</span>
          </div>
          <ul className="mt-4 grid gap-2 pl-4 text-[12px] text-[#625e54] marker:text-[#ee5d58]">
            {demoLessons.map((lesson) => (
              <li key={lesson.id}>
                <Link className="font-semibold text-[#292722] underline decoration-[#d4cbbb] underline-offset-4 hover:decoration-[#ee5d58]" href={`/dashboard/lessons#lesson-${lesson.id}`}>
                  {lesson.subject}: {lesson.title}
                </Link>
                <span className="ml-1.5 text-[10px]">{lesson.learned}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link className={`${buttonClass} bg-[#292722] text-[#fffefa] shadow-[2px_3px_0_#ee7066] hover:bg-[#ee5d58]`} href="/dashboard/lessons#lesson-fractions">
              Relearn a lesson <span aria-hidden="true">↗</span>
            </Link>
            <Link className={`${buttonClass} bg-[#fffefa] text-[#292722] hover:bg-[#fff0b8]`} href="/dashboard/lessons">
              View class notes
            </Link>
          </div>
        </article>
      </div>

      <div className="mt-4 border-[1.5px] border-[#302d29] bg-[#fffefa] p-5 shadow-[4px_5px_0_#e7e2d7] sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#625e54]">A LITTLE PROGRESS, EVERY DAY</p>
            <h3 className="mb-0 mt-1.5 font-serif text-2xl font-bold">My performance this week</h3>
          </div>
          <span className="text-[10px] text-[#777267]">Practice accuracy · sample</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {demoSubjectPerformance.map((item, index) => (
            <article className="border border-[#d5d0c5] bg-[#fbfaf6] p-4" key={item.subject}>
              <div className="flex items-center justify-between gap-3">
                <h4 className="m-0 font-serif text-lg font-bold">{item.subject}</h4>
                <strong className="font-serif text-2xl">{item.accuracy}%</strong>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-[#e7e2d7]"
                role="progressbar"
                aria-label={`${item.subject} practice accuracy`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={item.accuracy}
              >
                <span
                  className={`block h-full rounded-full ${index === 0 ? "bg-[#f2c94c]" : index === 1 ? "bg-[#78a18b]" : "bg-[#ee7066]"}`}
                  style={{ width: `${item.accuracy}%` }}
                />
              </div>
              <p className="mb-0 mt-2 text-[10px] text-[#777267]">{item.note}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
