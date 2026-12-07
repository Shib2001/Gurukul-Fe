import Link from "next/link";
import { demoLessons } from "@/app/data/dashboard-demo-data";
import { InkRevealCard } from "@/app/components/dashboard/ink-reveal-card";

const subjectColors = ["#f2c94c", "#78a18b", "#ee7066"];

export function FreshClassroom() {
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

      <div className="grid gap-3 md:grid-cols-3">
        {demoLessons.map((lesson, index) => (
          <InkRevealCard
            accent={subjectColors[index % subjectColors.length]}
            className="fresh-classroom-card flex min-h-[190px] flex-col border border-[#d5d0c5] bg-[#fffefa] p-4 shadow-[2px_3px_0_#e7e2d7] sm:p-5"
            key={lesson.id}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[9px] font-extrabold tracking-[0.15em] text-[#625e54]">{lesson.subject}</span>
              <span className="text-[10px] text-[#777267]">{lesson.learned}</span>
            </div>
            <h3 className="mb-0 mt-3 font-serif text-[20px] font-bold leading-tight">{lesson.title}</h3>
            <span className="classroom-ink-underline" aria-hidden="true" />
            <p className="mb-4 mt-2 text-[12px] leading-relaxed text-[#625e54]">{lesson.takeaway}</p>
            <Link
              className="mt-auto inline-flex w-fit items-center gap-2 text-[11px] font-bold text-[#292722] underline decoration-[#d4cbbb] underline-offset-4 hover:decoration-[#ee5d58]"
              href={`/dashboard/lessons#lesson-${lesson.id}`}
            >
              Open lesson <span aria-hidden="true">↗</span>
            </Link>
          </InkRevealCard>
        ))}
      </div>
    </section>
  );
}
