"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { DashboardFallingLeaves } from "@/app/components/dashboard/dashboard-falling-leaves";
import { DashboardFooter } from "@/app/components/dashboard/dashboard-footer";
import { DashboardHeader } from "@/app/components/dashboard/dashboard-header";
import { useHomeDashboard } from "@/app/hooks/use-home-dashboard";
import { useLatestBirthDate } from "@/app/hooks/use-latest-birth-date";
import { AuthApiError, updateCurrentStudent } from "@/services/auth-service";
import type { Student } from "@/services/auth-service";
import { getErrorMessage } from "@/utils/get-error-message";

gsap.registerPlugin(useGSAP);

type ProfileValues = {
  display_name: string;
  date_of_birth: string;
  grade_level: string;
  phone_number: string;
  liked_subjects: string;
};

function getProfileValues(student: Student): ProfileValues {
  return {
    display_name: student.display_name,
    date_of_birth: student.date_of_birth?.slice(0, 10) ?? "",
    grade_level: student.grade_level ?? "",
    phone_number: student.phone_number ?? "",
    liked_subjects: student.liked_subjects.join(", "),
  };
}

function ProfileField({
  id,
  label,
  value,
  type = "text",
  readOnly = false,
  required = false,
  maxLength,
  min,
  max,
  autoComplete,
  hint,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  type?: "text" | "email" | "date" | "tel" | "number";
  readOnly?: boolean;
  required?: boolean;
  maxLength?: number;
  min?: string;
  max?: string;
  autoComplete?: string;
  hint?: string;
  onChange?: (value: string) => void;
}) {
  const hintId = `${id}-hint`;

  return (
    <div className="grid gap-1.5">
      <label className="text-[11px] font-bold text-[#4c4942]" htmlFor={id}>{label}</label>
      <input
        className={`min-h-11 w-full border-[1.5px] px-3 text-sm text-[#292722] outline-none transition-colors focus:border-[#ee5d58] focus-visible:ring-2 focus-visible:ring-[#ee5d58]/30 ${
          readOnly ? "border-[#d5d0c5] bg-[#f3f0e7]" : "border-[#aaa397] bg-[#fffefa]"
        }`}
        id={id}
        name={id}
        type={type}
        value={value}
        readOnly={readOnly}
        required={required}
        maxLength={maxLength}
        min={min}
        max={max}
        autoComplete={autoComplete}
        aria-describedby={hint ? hintId : undefined}
        onChange={onChange ? (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value) : undefined}
      />
      {hint && <small className="text-[11px] leading-relaxed text-[#777267]" id={hintId}>{hint}</small>}
    </div>
  );
}

function ProfileEditor({
  student: initialStudent,
  isSigningOut,
  logoutError,
  onSignOut,
}: {
  student: Student;
  isSigningOut: boolean;
  logoutError: string;
  onSignOut: () => void;
}) {
  const router = useRouter();
  const maxBirthDate = useLatestBirthDate();
  const [student, setStudent] = useState(initialStudent);
  const [values, setValues] = useState(() => getProfileValues(initialStudent));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const card = profileRef.current?.querySelector<HTMLElement>("[data-profile-card]");
      if (!card) return;

      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(card, {
          autoAlpha: 0,
          y: -18,
          rotationX: -8,
          duration: 0.8,
          ease: "back.out(1.35)",
        });
      });

      media.add("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
        gsap.set(card, { transformPerspective: 900, transformOrigin: "50% 0%" });
        const rotateX = gsap.quickTo(card, "rotationX", { duration: 0.45, ease: "power3.out" });
        const rotateY = gsap.quickTo(card, "rotationY", { duration: 0.45, ease: "power3.out" });
        const lift = gsap.quickTo(card, "y", { duration: 0.45, ease: "power3.out" });
        let swing: gsap.core.Timeline | null = null;

        const handlePointerMove = (event: PointerEvent) => {
          const bounds = card.getBoundingClientRect();
          const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
          const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
          rotateX(-vertical * 8);
          rotateY(horizontal * 8);
          lift(-4);
        };
        const resetTilt = () => {
          rotateX(0);
          rotateY(0);
          lift(0);
        };
        const startSwing = () => {
          if (swing) return;
          swing = gsap.timeline({ repeat: -1 })
            .to(card, { rotationZ: -3, duration: 0.4, ease: "power1.inOut" })
            .to(card, { rotationZ: 3, duration: 0.8, ease: "sine.inOut" })
            .to(card, { rotationZ: 0, duration: 0.4, ease: "power1.inOut" });
        };
        const stopSwing = () => {
          swing?.kill();
          swing = null;
          gsap.to(card, { rotationZ: 0, duration: 0.35, ease: "power2.out", overwrite: "auto" });
          resetTilt();
        };

        card.addEventListener("pointerenter", startSwing);
        card.addEventListener("pointermove", handlePointerMove);
        card.addEventListener("pointerleave", stopSwing);
        return () => {
          card.removeEventListener("pointerenter", startSwing);
          card.removeEventListener("pointermove", handlePointerMove);
          card.removeEventListener("pointerleave", stopSwing);
          swing?.kill();
        };
      });

      return () => media.revert();
    },
    { scope: profileRef, dependencies: [], revertOnUpdate: true },
  );

  function updateField(field: keyof ProfileValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const displayName = values.display_name.trim();
    const dateOfBirth = values.date_of_birth.trim();
    const gradeLevel = values.grade_level.trim();
    const phoneNumber = values.phone_number.trim();
    const currentSubjects = student.liked_subjects ?? [];
    const subjects = values.liked_subjects
      .split(/[,\n]/)
      .map((subject) => subject.trim())
      .filter(Boolean);

    if (!displayName || displayName.length > 120) {
      setError("Enter a name between 1 and 120 characters.");
      return;
    }
    if (student.date_of_birth && !dateOfBirth) {
      setError("The API does not support clearing a date of birth. Enter a date or restore the current value.");
      return;
    }
    if (dateOfBirth && maxBirthDate && dateOfBirth > maxBirthDate) {
      setError("Date of birth must be in the past.");
      return;
    }
    if (student.grade_level && !gradeLevel) {
      setError("The API does not support clearing a grade. Enter a grade from 1 to 10.");
      return;
    }
    if (gradeLevel && (!/^\d+$/.test(gradeLevel) || Number(gradeLevel) < 1 || Number(gradeLevel) > 10)) {
      setError("Grade level must be a whole number from 1 to 10.");
      return;
    }
    if (student.phone_number && !phoneNumber) {
      setError("The API does not support clearing a phone number. Enter a number or restore the current value.");
      return;
    }
    const phoneDigits = phoneNumber.replace(/\D/g, "");
    if (phoneNumber && (!/^\+?[\d\s().-]+$/.test(phoneNumber) || phoneDigits.length < 7 || phoneDigits.length > 15)) {
      setError("Enter a phone number with 7 to 15 digits.");
      return;
    }
    if (currentSubjects.length > 0 && subjects.length === 0) {
      setError("Keep at least one favorite subject in your profile.");
      return;
    }
    if (subjects.length > 20 || subjects.some((subject) => subject.length > 50)) {
      setError("Add no more than 20 subjects, with each name 50 characters or fewer.");
      return;
    }
    if (new Set(subjects.map((subject) => subject.toLowerCase())).size !== subjects.length) {
      setError("Remove duplicate subjects before saving.");
      return;
    }

    const changes: Parameters<typeof updateCurrentStudent>[0] = {};
    if (displayName !== student.display_name) changes.display_name = displayName;
    if (dateOfBirth && dateOfBirth !== (student.date_of_birth?.slice(0, 10) ?? "")) {
      changes.date_of_birth = dateOfBirth;
    }
    if (gradeLevel && gradeLevel !== (student.grade_level ?? "")) {
      changes.grade_level = Number(gradeLevel);
    }
    if (phoneNumber && phoneNumber !== (student.phone_number ?? "")) {
      changes.phone_number = phoneNumber;
    }
    if (JSON.stringify(subjects) !== JSON.stringify(currentSubjects)) {
      changes.liked_subjects = subjects;
    }

    if (Object.keys(changes).length === 0) {
      setNotice("Your profile is already up to date.");
      return;
    }

    setIsSaving(true);
    try {
      const updatedStudent = await updateCurrentStudent(changes);
      setStudent(updatedStudent);
      setValues(getProfileValues(updatedStudent));
      setNotice("Your profile has been updated.");
    } catch (submitError) {
      if (submitError instanceof AuthApiError && submitError.status === 401) {
        router.replace("/login?session=expired");
        return;
      }
      setError(getErrorMessage(submitError, "We couldn’t save your profile. Please try again."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-svh overflow-hidden bg-[#fbfaf6] [background-image:radial-gradient(#26231d_0.45px,transparent_0.45px)] [background-size:19px_19px] text-[#292722]" ref={profileRef}>
      <DashboardFallingLeaves />
      <a className="fixed left-3 top-3 z-50 -translate-y-[160%] bg-[#292722] px-4 py-2.5 text-[#fffefa] focus:translate-y-0" href="#main-content">
        Skip to content
      </a>
      <DashboardHeader
        activePage="profile"
        student={student}
        isSigningOut={isSigningOut}
        onSignOut={onSignOut}
      />

      <main className="mx-auto w-full max-w-[1244px] px-4 pb-8 pt-7 sm:px-8 sm:pt-10" id="main-content">
        {logoutError && (
          <p className="mb-5 border-l-[3px] border-[#ee5d58] bg-[#fff3ef] px-4 py-3 text-[13px] text-[#5b332f]" role="alert">
            {logoutError} <Link className="ml-2 font-bold text-[#292722] underline" href="/login">Continue</Link>
          </p>
        )}

        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR STUDENT ACCOUNT</p>
            <h1 className="mb-0 mt-2 font-serif text-[clamp(34px,5vw,48px)] font-bold leading-tight tracking-[-0.06em]">
              My profile
            </h1>
            <p className="mb-0 mt-2 max-w-[560px] text-sm leading-relaxed text-[#625e54]">
              Keep your student details and favorite subjects up to date.
            </p>
          </div>
          <span className="border border-[#302d29] bg-[#fff0b8] px-3 py-2 text-[10px] font-extrabold tracking-[0.12em] shadow-[2px_3px_0_#292722]">
            {student.grade_level ? `GRADE ${student.grade_level}` : "STUDENT"}
          </span>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-6">
          <section className="relative flex flex-col items-center px-2 pb-5 pt-1 sm:px-4" aria-labelledby="account-details-title">
            <div className="mb-4 text-center">
              <p className="m-0 text-[10px] font-extrabold tracking-[0.16em] text-[#625e54]">ACCOUNT DETAILS</p>
              <h2 className="mb-0 mt-2 font-serif text-2xl font-bold" id="account-details-title">Your school identity</h2>
            </div>
            <div className="relative flex w-full flex-col items-center" aria-label="Student identity card">
              <div className="relative z-0 flex h-[82px] w-[100px] justify-center" aria-hidden="true">
                <span className="absolute left-[24px] top-0 h-[78px] w-[15px] -rotate-[12deg] rounded-b-md border-x border-[#b39b45] bg-[#f2c94c] shadow-[inset_3px_0_4px_rgb(255_255_255_/_45%)]" />
                <span className="absolute right-[24px] top-0 h-[78px] w-[15px] rotate-[12deg] rounded-b-md border-x border-[#b39b45] bg-[#f2c94c] shadow-[inset_-3px_0_4px_rgb(255_255_255_/_45%)]" />
                <span className="absolute bottom-0 z-10 size-7 rounded-full border-[5px] border-[#d1b14a] bg-[#fbfaf6] shadow-[0_1px_2px_rgb(41_39_34_/_25%)]" />
              </div>
              <article
                className="relative z-10 -mt-2 w-full max-w-[390px] overflow-hidden rounded-[18px] border-[1.5px] border-[#302d29] bg-[#fffefa] shadow-[7px_9px_0_#292722] [transform-style:preserve-3d] motion-reduce:transform-none"
                data-profile-card
              >
                <div className="flex items-center justify-between bg-[#f2c94c] px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-full border border-[#292722] bg-[#fffefa] font-serif text-sm font-bold">G</span>
                    <span className="grid gap-0.5">
                      <span className="text-[11px] font-black tracking-[0.08em]">GURUKUL.AI</span>
                      <span className="text-[8px] font-bold tracking-[0.16em]">SCHOOL VOICE TUTORS</span>
                    </span>
                  </div>
                  <span className="border border-[#292722]/50 bg-[#fffefa]/70 px-2 py-1 text-[8px] font-extrabold tracking-[0.14em]">STUDENT ID</span>
                </div>
                <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4 px-5 py-5 sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-5 sm:px-6">
                  <div className="relative grid aspect-[4/5] place-items-center overflow-hidden rounded-lg border-[1.5px] border-[#302d29] bg-[#f3f0e7] [background-image:radial-gradient(#26231d_0.55px,transparent_0.55px)] [background-size:10px_10px]">
                    <span className="grid size-[68px] place-items-center rounded-full border-[1.5px] border-[#292722] bg-[#f8d5cf] font-serif text-4xl font-bold text-[#292722] shadow-[3px_3px_0_#292722] sm:size-[78px] sm:text-5xl" aria-label={`Initial of ${student.display_name}`}>
                      {student.display_name.trim().charAt(0).toUpperCase() || "S"}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 bg-[#292722] py-1 text-center text-[8px] font-extrabold tracking-[0.15em] text-[#fffefa]">LEARNER</span>
                  </div>
                  <div className="min-w-0">
                    <p className="m-0 text-[9px] font-extrabold tracking-[0.15em] text-[#777267]">THIS CARD BELONGS TO</p>
                    <p className="mb-3 mt-1 break-words font-serif text-[clamp(20px,3vw,27px)] font-bold leading-tight tracking-[-0.04em]">{student.display_name}</p>
                    <p className="m-0 break-all text-[11px] leading-relaxed text-[#625e54]">{student.email}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="border border-[#302d29] bg-[#fff0b8] px-2 py-1 text-[9px] font-extrabold tracking-[0.08em]">
                        {student.grade_level ? `GRADE ${student.grade_level}` : "STUDENT"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mx-5 border-t border-dashed border-[#b9b2a5] sm:mx-6" />
                <div className="flex items-end justify-between gap-3 px-5 py-4 sm:px-6">
                  <div className="min-w-0">
                    <p className="m-0 text-[8px] font-extrabold tracking-[0.16em] text-[#777267]">ROLL NUMBER</p>
                    <p className="mb-0 mt-1 truncate font-mono text-[13px] font-bold tracking-[0.03em]">{student.roll_number}</p>
                  </div>
                  <span className="grid size-10 shrink-0 place-items-center border border-[#292722] bg-[#f3f0e7] font-serif text-lg" aria-hidden="true">✳</span>
                </div>
                <div className="h-2 bg-[#ee7066]" aria-hidden="true" />
              </article>
              <p className="mt-5 max-w-[330px] text-center text-[11px] leading-relaxed text-[#777267]">
                Your email and roll number are managed by your school and can’t be changed here.
              </p>
            </div>
          </section>

          <section className="border-[1.5px] border-[#302d29] bg-[#fffefa] p-5 shadow-[4px_5px_0_#e7e2d7] sm:p-7" aria-labelledby="edit-profile-title">
            <p className="m-0 text-[10px] font-extrabold tracking-[0.16em] text-[#625e54]">PERSONAL INFORMATION</p>
            <h2 className="mb-5 mt-2 font-serif text-2xl font-bold" id="edit-profile-title">Edit your details</h2>

            <form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
              <ProfileField
                id="display_name"
                label="Display name"
                value={values.display_name}
                maxLength={120}
                autoComplete="name"
                required
                onChange={(value) => updateField("display_name", value)}
              />
              <ProfileField
                id="date_of_birth"
                label="Date of birth"
                type="date"
                value={values.date_of_birth}
                max={maxBirthDate}
                required={Boolean(student.date_of_birth)}
                hint="Leave blank only if no date is currently saved."
                onChange={(value) => updateField("date_of_birth", value)}
              />
              <ProfileField
                id="grade_level"
                label="Grade level"
                type="number"
                value={values.grade_level}
                min="1"
                max="10"
                required={Boolean(student.grade_level)}
                onChange={(value) => updateField("grade_level", value)}
              />
              <ProfileField
                id="phone_number"
                label="Phone number"
                type="tel"
                value={values.phone_number}
                autoComplete="tel"
                required={Boolean(student.phone_number)}
                hint="Use 7 to 15 digits. Formatting such as spaces and + is okay."
                onChange={(value) => updateField("phone_number", value)}
              />
              <div className="sm:col-span-2">
                <ProfileField
                  id="liked_subjects"
                  label="Favorite subjects"
                  value={values.liked_subjects}
                  hint="Separate subjects with commas. Add at least one to update this list."
                  onChange={(value) => updateField("liked_subjects", value)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1 sm:col-span-2">
                <button
                  className="inline-flex min-h-11 items-center gap-4 border-[1.5px] border-[#292722] bg-[#292722] px-4 text-sm font-bold text-[#fffefa] shadow-[3px_4px_0_#ee5d58] transition hover:-translate-y-px hover:bg-[#ee5d58] hover:shadow-[4px_5px_0_#292722] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ee5d58] disabled:cursor-wait disabled:opacity-65"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save changes"} <span aria-hidden="true">↗</span>
                </button>
                <button
                  className="min-h-11 border border-[#d5d0c5] bg-[#fbfaf6] px-4 text-sm font-semibold text-[#625e54] transition-colors hover:border-[#302d29] hover:text-[#292722] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:opacity-60"
                  type="button"
                  onClick={() => {
                    setValues(getProfileValues(student));
                    setError("");
                    setNotice("");
                  }}
                  disabled={isSaving}
                >
                  Reset changes
                </button>
              </div>
              {error && <p className="m-0 text-sm text-[#9b3b34]" role="alert">{error}</p>}
              {notice && <p className="m-0 text-sm text-[#38634a]" role="status">{notice}</p>}
            </form>
          </section>
        </div>
      </main>
      <DashboardFooter />
    </div>
  );
}

export default function ProfilePage() {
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
        <p className="mt-2 font-serif text-lg italic text-[#625e54]">Opening your profile...</p>
      </main>
    );
  }

  if (loadError || !student) {
    return (
      <main className="grid min-h-svh place-content-center justify-items-center bg-[#fbfaf6] p-6 text-[#292722]">
        <section className="w-full max-w-[430px] border-[1.5px] border-[#302d29] bg-[#fffefa] p-8 text-center shadow-[5px_6px_0_#292722]" role="alert">
          <p className="m-0 text-sm leading-relaxed text-[#625e54]">
            {loadError || "Your student profile could not be loaded."}
          </p>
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
    <ProfileEditor
      student={student}
      isSigningOut={isSigningOut}
      logoutError={logoutError}
      onSignOut={signOut}
    />
  );
}
