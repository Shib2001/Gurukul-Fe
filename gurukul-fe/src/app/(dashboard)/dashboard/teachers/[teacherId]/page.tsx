"use client";

import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { Suspense, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { DashboardPageFrame } from "@/app/components/dashboard/dashboard-page-frame";
import { demoLessons, demoTeachers } from "@/app/data/dashboard-demo-data";

gsap.registerPlugin(useGSAP);

type ChatMessage = {
  id: number;
  role: "student" | "teacher";
  text: string;
};

function TeacherClassroom({
  teacher,
  studentName,
}: {
  teacher: (typeof demoTeachers)[number];
  studentName: string;
}) {
  const classroomRef = useRef<HTMLElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: "teacher",
      text: `Welcome to class, ${studentName}! ${teacher.greeting} Ask me anything to try this demo conversation.`,
    },
  ]);
  const [draft, setDraft] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const [messagesRef] = useAutoAnimate<HTMLDivElement>({ duration: 220 });
  const replyTimer = useRef<number | null>(null);
  const replyIndex = useRef(0);
  const lesson = demoLessons.find((item) => item.subject === teacher.subject);
  const suggestedQuestions = [
    `Can you explain ${lesson?.title.toLowerCase() ?? teacher.subject.toLowerCase()}?`,
    "Show me a simple example",
    "Give me a quick recap",
  ];
  const sampleReplies = [
    "Good question. Let's take it one small step at a time. What do you already know?",
    "I like how you're thinking about this. Which part would you like to explore first?",
    "Let's connect it to today's class note, then try a simple example together.",
  ];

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

  useEffect(() => {
    return () => {
      if (replyTimer.current !== null) window.clearTimeout(replyTimer.current);
    };
  }, []);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isReplying) return;

    setMessages((current) => [...current, { id: Date.now(), role: "student", text }]);
    setDraft("");
    setIsReplying(true);
    replyTimer.current = window.setTimeout(() => {
      const response = sampleReplies[replyIndex.current % sampleReplies.length];
      replyIndex.current += 1;
      setMessages((current) => [...current, { id: Date.now() + 1, role: "teacher", text: response }]);
      setIsReplying(false);
      replyTimer.current = null;
    }, 650);
  }

  function fillSuggestedQuestion(question: string) {
    setDraft(question);
    document.getElementById("classroom-message")?.focus();
  }

  return (
    <section className="mx-auto max-w-[1120px]" aria-labelledby="classroom-title" ref={classroomRef}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link className="text-xs font-bold text-[#625e54] underline decoration-[#ee7066] underline-offset-4 hover:text-[#292722]" href="/dashboard/teachers">
          ← All teachers
        </Link>
        <span className="border border-[#302d29] bg-[#fff0b8] px-2.5 py-1.5 text-[9px] font-extrabold tracking-[0.12em]">
          DEMO CLASSROOM · SAMPLE REPLIES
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
              CLASS IN SESSION · {teacher.subject.toUpperCase()}
            </p>
            <h1 className="mb-0 mt-2 font-serif text-[clamp(27px,4vw,43px)] font-bold leading-[1.05] tracking-[-0.05em]" id="classroom-title">
              Welcome to {teacher.name}&apos;s class
            </h1>
            <p className="mb-0 mt-2 max-w-[540px] text-[12px] leading-relaxed text-white/80">{teacher.greeting}</p>
            <span className="mt-4 inline-flex items-center gap-2 border border-white/30 bg-black/10 px-2.5 py-1 text-[9px] font-bold tracking-[0.08em] text-white/90">
              TODAY&apos;S LESSON <span className="text-[#f2c94c]">{lesson?.title ?? `${teacher.subject} open study`}</span>
            </span>
          </div>
          <div className="relative z-10 h-[125px] sm:h-[165px]">
            <Image
              className="classroom-teacher-art object-contain drop-shadow-[0_6px_3px_rgb(0_0_0_/_25%)]"
              src={teacher.image}
              alt={`${teacher.name}, ${teacher.subject} teacher illustration`}
              fill
              sizes="(max-width: 639px) 112px, 220px"
              priority
            />
            <span className="absolute -bottom-1 left-1/2 h-2 w-[90%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-sm" aria-hidden="true" />
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-2 border-t border-[#c69a62] bg-[#9a6b42] shadow-[0_-2px_5px_rgb(0_0_0_/_20%)]" aria-hidden="true" />
      </header>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.5fr)]">
        <aside className="relative overflow-hidden border border-[#302d29] border-l-[9px] border-l-[#ee7066] bg-[#fffdf5] p-5 shadow-[4px_5px_0_#d8c8aa] [background-image:repeating-linear-gradient(to_bottom,transparent_0,transparent_30px,rgb(76_112_137_/_13%)_31px,transparent_32px)]">
          <span className="absolute right-5 top-4 h-6 w-[66px] -rotate-6 border border-[#302d29]/10 bg-[#f2c94c]/65" aria-hidden="true" />
          <p className="m-0 text-[9px] font-extrabold tracking-[0.16em] text-[#625e54]">TODAY&apos;S CLASS NOTES</p>
          <h2 className="mb-0 mt-3 font-serif text-[23px] font-bold leading-tight">{lesson?.title ?? `${teacher.subject} open study`}</h2>
          <p className="mb-0 mt-2 text-[12px] leading-relaxed text-[#625e54]">{lesson?.takeaway ?? "Bring a question and we will work through it together."}</p>
          {lesson && (
            <ol className="mt-4 grid gap-2.5 pl-4 text-[11px] leading-relaxed text-[#625e54] marker:font-bold marker:text-[#ee7066]">
              {lesson.notes.map((note, index) => (
                <li className="pl-1" key={note}>
                  <span className="mr-1 font-bold text-[#292722]">{String(index + 1).padStart(2, "0")}.</span>{note}
                </li>
              ))}
            </ol>
          )}
          <div className="mt-5 border-t border-dashed border-[#c9c0b0] pt-3">
            <p className="m-0 font-serif text-[11px] italic text-[#777267]">A good question is the start of every great lesson.</p>
            <Link className="mt-3 inline-flex text-[11px] font-bold text-[#292722] underline decoration-[#ee7066] underline-offset-4" href={`/dashboard/lessons#lesson-${lesson?.id ?? ""}`}>
              Open full class notes ↗
            </Link>
          </div>
        </aside>

        <section className="overflow-hidden border-[6px] border-[#805532] bg-[#9a6b42] shadow-[5px_6px_0_#292722]" aria-label={`Chat with ${teacher.name}`}>
          <div className="flex items-center justify-between gap-3 border-b-[3px] border-[#6e472d] bg-[#e6d0a8] px-4 py-3 sm:px-5">
            <div>
              <p className="m-0 text-[9px] font-extrabold tracking-[0.14em] text-[#4c3927]">ASK THE TEACHER</p>
              <p className="mb-0 mt-1 text-[10px] text-[#625e54]">Raise your hand—what would you like to learn?</p>
            </div>
            <span className="flex items-center gap-1.5 border border-[#38634a]/30 bg-[#dce8dc] px-2 py-1 text-[9px] font-bold text-[#315547]">
              <span className="size-2 rounded-full bg-[#78a18b]" aria-hidden="true" /> IN CLASS
            </span>
          </div>

          <div className="relative max-h-[480px] min-h-[370px] overflow-y-auto border-x-[5px] border-[#6e472d] bg-[#315547] [background-image:radial-gradient(ellipse_at_24%_20%,rgb(255_255_255_/_5%),transparent_40%),repeating-linear-gradient(2deg,transparent_0,transparent_25px,rgb(255_255_255_/_2%)_26px,transparent_27px)] px-4 py-6 sm:px-6">
            <span className="chalk-doodle pointer-events-none absolute right-8 top-7 rotate-6 font-serif text-sm text-white/30" aria-hidden="true">✳  EXPLORE</span>
            <span className="chalk-doodle pointer-events-none absolute bottom-8 left-8 -rotate-6 font-serif text-xs text-white/25" aria-hidden="true">ASK · THINK · DISCOVER</span>
            <div className="relative z-10 grid gap-4" ref={messagesRef} aria-live="polite" aria-relevant="additions">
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
                      {message.role === "student" ? "YOU" : teacher.name.toUpperCase()}
                    </p>
                    <p className="mb-0 mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-[#292722]">{message.text}</p>
                  </article>
                </div>
              ))}
              {isReplying && (
                <p className="m-0 w-fit border border-[#302d29] bg-[#fffefa] px-4 py-2 text-[11px] italic text-[#777267]" role="status">{teacher.name} is thinking…</p>
              )}
            </div>
          </div>

          <form className="border-t-[3px] border-[#6e472d] bg-[#d9bd8e] p-3 sm:p-4" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="classroom-message">Write a message to {teacher.name}</label>
            {messages.length === 1 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-extrabold tracking-[0.1em] text-[#4c3927]">TRY ASKING</span>
                {suggestedQuestions.map((question) => (
                  <button
                    className="min-h-7 border border-[#7d6040]/50 bg-[#fffaf0] px-2 text-[9px] font-semibold text-[#4c3927] transition hover:-translate-y-px hover:bg-[#fff0b8] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#ee5d58]"
                    key={question}
                    type="button"
                    onClick={() => fillSuggestedQuestion(question)}
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                className="min-h-12 flex-1 resize-y border-[1.5px] border-[#805532] bg-[#fffefa] px-3 py-2.5 text-[13px] text-[#292722] outline-none transition focus:border-[#ee5d58] focus-visible:ring-2 focus-visible:ring-[#ee5d58]/30"
                id="classroom-message"
                name="message"
                placeholder={`Ask ${teacher.name} something…`}
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={1000}
                disabled={isReplying}
              />
              <button
                className="inline-flex min-h-12 shrink-0 items-center gap-2 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-xs font-bold text-[#fffefa] shadow-[2px_3px_0_#ee7066] transition hover:-translate-y-px hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-not-allowed disabled:opacity-50"
                type="submit"
                disabled={!draft.trim() || isReplying}
              >
                Send <span aria-hidden="true">↗</span>
              </button>
            </div>
            <p className="mb-0 mt-2 text-[9px] leading-relaxed text-[#4c3927]">
              Preview mode: messages stay in this page and teacher replies are sample text until the chat API is connected.
            </p>
          </form>
        </section>
      </div>
    </section>
  );
}

function TeacherChatRoute({ studentName }: { studentName: string }) {
  const params = useParams<{ teacherId: string }>();
  const teacher = demoTeachers.find((item) => item.id === params.teacherId);

  if (teacher) return <TeacherClassroom teacher={teacher} studentName={studentName} />;
  return (
    <section className="mx-auto max-w-[520px] border-[1.5px] border-[#302d29] bg-[#fffefa] p-8 text-center shadow-[4px_5px_0_#292722]" role="alert">
      <h1 className="m-0 font-serif text-3xl font-bold">That classroom isn&apos;t on the list yet.</h1>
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
            <TeacherChatRoute studentName={studentName} />
          </Suspense>
        );
      }}
    </DashboardPageFrame>
  );
}
