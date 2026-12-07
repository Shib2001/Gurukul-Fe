import { InkRevealCard } from "@/app/components/dashboard/ink-reveal-card";

export function ProfileStats({
  displayName,
  gradeLevel,
  rollNumber,
}: {
  displayName: string;
  gradeLevel: string | null;
  rollNumber: string;
}) {
  return (
    <section className="home-reveal mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Your student profile">
      <InkRevealCard accent="#ee5d58" className="stat-ink-card flex min-h-[112px] items-center gap-3 border border-[#d5d0c5] bg-[#fffefa] px-5 py-4 shadow-[3px_4px_0_#e7e2d7] sm:px-6">
        <div className="grid min-w-0 gap-1">
          <span className="text-[10px] font-extrabold tracking-[0.14em] text-[#777267]">NAME</span>
          <strong className="truncate font-serif text-[24px] leading-tight">{displayName}</strong>
          <span className="stat-ink-underline" aria-hidden="true" />
        </div>
      </InkRevealCard>
      <InkRevealCard accent="#f2c94c" className="stat-ink-card flex min-h-[112px] items-center gap-3 border border-[#d5d0c5] bg-[#fffefa] px-5 py-4 shadow-[3px_4px_0_#e7e2d7] sm:px-6">
        <div className="grid min-w-0 gap-1">
          <span className="text-[10px] font-extrabold tracking-[0.14em] text-[#777267]">GRADE</span>
          <strong className="truncate font-serif text-[24px] leading-tight">{gradeLevel ?? "—"}</strong>
          <span className="stat-ink-underline" aria-hidden="true" />
        </div>
      </InkRevealCard>
      <InkRevealCard accent="#78a18b" className="stat-ink-card flex min-h-[112px] items-center gap-3 border border-[#d5d0c5] bg-[#fffefa] px-5 py-4 shadow-[3px_4px_0_#e7e2d7] sm:px-6">
        <div className="grid min-w-0 gap-1">
          <span className="text-[10px] font-extrabold tracking-[0.14em] text-[#777267]">ROLL NUMBER</span>
          <strong className="truncate font-serif text-[19px] leading-tight">{rollNumber}</strong>
          <span className="stat-ink-underline" aria-hidden="true" />
        </div>
      </InkRevealCard>
    </section>
  );
}
