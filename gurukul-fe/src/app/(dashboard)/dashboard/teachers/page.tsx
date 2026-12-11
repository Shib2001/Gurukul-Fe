"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { DashboardPageFrame } from "@/app/components/dashboard/dashboard-page-frame";
import { demoTeachers } from "@/app/data/dashboard-demo-data";

gsap.registerPlugin(useGSAP);

function TeacherCatalog({ firstName }: { firstName: string }) {
  const cardsRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".teacher-card", {
          y: 24,
          duration: 0.65,
          stagger: 0.12,
          ease: "power2.out",
        });
        gsap.to(".teacher-art", {
          y: -4,
          rotation: 0.8,
          duration: 1.8,
          repeat: -1,
          yoyo: true,
          stagger: 0.18,
          ease: "sine.inOut",
        });
        gsap.to(".teacher-face", {
          y: -3,
          rotation: 8,
          duration: 1.1,
          repeat: -1,
          yoyo: true,
          stagger: 0.16,
          ease: "sine.inOut",
        });
      });
      return () => media.revert();
    },
    { scope: cardsRef, dependencies: [], revertOnUpdate: true },
  );

  return (
    <section ref={cardsRef} aria-labelledby="teachers-title">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR SUBJECT GUIDES</p>
          <h1 className="mb-0 mt-2 font-serif text-[clamp(36px,5vw,52px)] font-bold leading-tight tracking-[-0.06em]" id="teachers-title">
            Meet your <span className="text-[#ee5d58] italic">teachers.</span>
          </h1>
          <p className="mb-0 mt-2 max-w-[560px] text-sm leading-relaxed text-[#625e54]">
            Pick a classroom, bring a question, and learn at your own pace, {firstName}.
          </p>
        </div>
        <span className="border border-[#302d29] bg-[#fff0b8] px-3 py-2 text-[9px] font-extrabold tracking-[0.12em]">
          DEMO TEACHER PROFILES
        </span>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {demoTeachers.map((teacher, index) => (
          <article
            className="teacher-card group relative flex min-h-[480px] flex-col overflow-hidden border-[1.5px] border-[#302d29] bg-[#fffefa] shadow-[4px_5px_0_#292722] transition duration-200 hover:-translate-y-1 hover:shadow-[6px_7px_0_#ee7066] motion-reduce:transition-none"
            key={teacher.id}
          >
            <div className={`${teacher.accent} relative flex min-h-[190px] items-center justify-center overflow-hidden border-b-[1.5px] border-[#302d29]`}>
              <span className="absolute left-5 top-4 z-20 rotate-[-8deg] border border-[#302d29] bg-[#fffefa] px-2.5 py-1 text-[9px] font-extrabold tracking-[0.12em] shadow-[2px_2px_0_#292722]">
                {teacher.subject.toUpperCase()} CLASS
              </span>
              <span className="absolute right-5 top-4 z-20 font-serif text-3xl text-[#292722]/50" aria-hidden="true">{teacher.mark}</span>
              <span className="absolute bottom-4 left-7 z-0 size-14 rounded-full border border-[#292722]/15 bg-[#fffefa]/35" aria-hidden="true" />
              <span className="absolute bottom-7 right-9 z-0 size-8 rounded-full border border-[#292722]/15 bg-[#fffefa]/35" aria-hidden="true" />
              <Image
                className="teacher-art z-10 object-contain px-8 pb-1 pt-7"
                src={teacher.image}
                alt={`${teacher.subject} teacher illustration`}
                fill
                sizes="(max-width: 767px) 90vw, (max-width: 1279px) 45vw, 30vw"
              />
              <span className="teacher-face absolute bottom-3 right-4 z-20 grid size-12 place-items-center rounded-full border-[1.5px] border-[#302d29] bg-[#fffefa] text-[24px] shadow-[2px_3px_0_#292722]" role="img" aria-label={`${teacher.name} avatar`}>
                {teacher.emoji}
              </span>
              <span className="absolute bottom-3 left-4 z-20 rotate-2 bg-[#292722] px-2 py-1 text-[9px] font-bold text-[#fffefa]">
                ready to teach
              </span>
            </div>

            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#777267]">GURU {index + 1} · YOUR {teacher.subject.toUpperCase()} GUIDE</p>
              <h2 className="mb-0 mt-1.5 font-serif text-[28px] font-bold tracking-[-0.04em]">{teacher.name}</h2>
              <p className="mb-0 mt-2 text-[13px] leading-relaxed text-[#625e54]">{teacher.greeting}</p>
              <p className="mb-0 mt-3 border-l-[3px] border-[#f2c94c] bg-[#fffaf0] px-3 py-2 text-[11px] leading-relaxed text-[#625e54]">
                <strong className="mr-1 text-[#292722]">Fun lore:</strong>{teacher.fact.replace("Storybook lore: ", "")}
              </p>

              <dl className="mt-5 grid gap-2 border-y border-dashed border-[#d5d0c5] py-3 text-[11px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#777267]">Topic focus</dt>
                  <dd className="m-0 max-w-[68%] text-right font-semibold">{teacher.focus}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#777267]">Teaching style</dt>
                  <dd className="m-0 max-w-[68%] text-right font-semibold">{teacher.style}</dd>
                </div>
              </dl>

              <Link
                className="mt-auto inline-flex min-h-11 items-center justify-between gap-3 border-[1.5px] border-[#292722] bg-[#292722] px-4 pt-1 text-[13px] font-bold text-[#fffefa] no-underline shadow-[3px_4px_0_#f2c94c] transition duration-200 hover:-translate-y-px hover:bg-[#ee5d58] hover:shadow-[4px_5px_0_#292722] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ee5d58] motion-reduce:transition-none"
                href={`/dashboard/teachers/${teacher.id}`}
              >
                Start your Shiksha <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </article>
        ))}
      </div>

      <p className="mb-0 mt-6 text-center text-[11px] leading-relaxed text-[#777267]">
        Teacher profiles are sample content for this preview; your teacher API can replace these details later.
      </p>
    </section>
  );
}

export default function TeachersPage() {
  return (
    <DashboardPageFrame activePage="teachers" showFallingLeaves>
      {(student) => {
        const firstName = student.display_name.trim().split(/\s+/)[0] || "learner";
        return <TeacherCatalog firstName={firstName} />;
      }}
    </DashboardPageFrame>
  );
}
