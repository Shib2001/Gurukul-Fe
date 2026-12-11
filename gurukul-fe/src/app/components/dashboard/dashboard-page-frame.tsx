"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { DashboardFooter } from "@/app/components/dashboard/dashboard-footer";
import { DashboardFallingLeaves } from "@/app/components/dashboard/dashboard-falling-leaves";
import { DashboardHeader } from "@/app/components/dashboard/dashboard-header";
import { useHomeDashboard } from "@/app/hooks/use-home-dashboard";
import type { Student } from "@/services/auth-service";

export function DashboardPageFrame({
  activePage,
  children,
  showFallingLeaves = false,
}: {
  activePage: "dashboard" | "teachers" | "mcq";
  children: (student: Student) => ReactNode;
  showFallingLeaves?: boolean;
}) {
  const {
    student,
    isLoading,
    loadError,
    logoutError,
    isSigningOut,
    retry,
    signOut,
  } = useHomeDashboard();

  if (isLoading) {
    return (
      <main className="grid min-h-svh place-content-center justify-items-center bg-[#fbfaf6] text-[#292722]" aria-live="polite">
        <span className="animate-bounce font-serif text-[45px] text-[#ee5d58] motion-reduce:animate-none" aria-hidden="true">✎</span>
        <p className="mt-2 font-serif text-lg italic text-[#625e54]">Opening your classroom...</p>
      </main>
    );
  }

  if (loadError || !student) {
    return (
      <main className="grid min-h-svh place-content-center justify-items-center bg-[#fbfaf6] p-6 text-[#292722]">
        <section className="w-full max-w-[430px] border-[1.5px] border-[#302d29] bg-[#fffefa] p-8 text-center shadow-[5px_6px_0_#292722]" role="alert">
          <p className="m-0 text-sm leading-relaxed text-[#625e54]">{loadError || "Your student profile could not be loaded."}</p>
          <button
            className="mt-5 min-h-11 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-sm font-bold text-[#fffefa] shadow-[3px_4px_0_#ee5d58]"
            type="button"
            onClick={retry}
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-svh overflow-hidden bg-[#fbfaf6] [background-image:radial-gradient(#26231d_0.45px,transparent_0.45px)] [background-size:19px_19px] text-[#292722]">
      {showFallingLeaves && <DashboardFallingLeaves />}
      <a className="fixed left-3 top-3 z-50 -translate-y-[160%] bg-[#292722] px-4 py-2.5 text-[#fffefa] focus:translate-y-0" href="#main-content">
        Skip to content
      </a>
      <DashboardHeader
        activePage={activePage}
        student={student}
        isSigningOut={isSigningOut}
        onSignOut={signOut}
      />
      <main className="mx-auto w-full max-w-[1244px] px-4 pb-10 pt-7 sm:px-8 sm:pt-10" id="main-content">
        {logoutError && (
          <p className="mb-5 border-l-[3px] border-[#ee5d58] bg-[#fff3ef] px-4 py-3 text-[13px] text-[#5b332f]" role="alert">
            {logoutError} <Link className="ml-2 font-bold text-[#292722] underline" href="/login">Continue</Link>
          </p>
        )}
        {children(student)}
      </main>
      <DashboardFooter />
    </div>
  );
}
