"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { InkRevealCard } from "@/app/components/dashboard/ink-reveal-card";
import {
  getDashboardMarks,
  type DashboardMarks,
} from "@/services/auth-service";

type MarksRange = "weekly" | "monthly";

const chartSubjects = [
  {
    id: "mathematics",
    name: "Maths",
    color: "#ee5d58",
  },
  {
    id: "science",
    name: "Science",
    color: "#72927c",
  },
  {
    id: "english",
    name: "English",
    color: "#d2a72f",
  },
] as const;

function SubjectMarksChart({
  subject,
  weeklyMarks,
  monthlyMarks,
  isLoading,
}: {
  subject: (typeof chartSubjects)[number];
  weeklyMarks: DashboardMarks | null;
  monthlyMarks: DashboardMarks | null;
  isLoading: boolean;
}) {
  const [range, setRange] = useState<MarksRange>("weekly");
  const [hasFiltered, setHasFiltered] = useState(false);
  const selectedMarks = range === "weekly" ? weeklyMarks : monthlyMarks;
  const points =
    selectedMarks?.period === range
      ? selectedMarks.subjects.find((item) => item.subject_slug === subject.id)?.points ?? []
      : [];
  const plot = { width: 320, height: 170, left: 32, right: 8, top: 12, bottom: 30 };
  const plotWidth = plot.width - plot.left - plot.right;
  const plotHeight = plot.height - plot.top - plot.bottom;
  const coordinates = points.map((point, index) => ({
    x: plot.left + (index / Math.max(points.length - 1, 1)) * plotWidth,
    y:
      point.marks === null
        ? null
        : plot.top + ((100 - point.marks) / 100) * plotHeight,
  }));
  const lineSegments: string[] = [];
  let currentSegment: string[] = [];
  for (const point of coordinates) {
    if (point.y === null) {
      if (currentSegment.length > 1) lineSegments.push(currentSegment.join(" "));
      currentSegment = [];
      continue;
    }
    currentSegment.push(`${point.x},${point.y}`);
  }
  if (currentSegment.length > 1) lineSegments.push(currentSegment.join(" "));
  const latestMark =
    [...points].reverse().find((point) => point.marks !== null)?.marks ?? null;
  const hasPeriodMarks = points.some((point) => point.marks !== null);

  return (
    <InkRevealCard
      accent={subject.color}
      className="analytics-chart-card min-w-0 border border-[#d5d0c5] bg-[#fffefa] p-4 shadow-[2px_3px_0_#e7e2d7] sm:p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[9px] font-extrabold tracking-[0.15em] text-[#777267]">MARKS IN</p>
          <h3 className="mb-0 mt-1 font-serif text-[22px] font-bold">{subject.name}</h3>
        </div>
        <div className="flex border border-[#d5d0c5] p-0.5" aria-label={`${subject.name} chart time range`}>
          {(["weekly", "monthly"] as const).map((option) => (
            <button
              className={`min-h-7 px-2 text-[9px] font-bold capitalize transition-colors focus-visible:outline-2 focus-visible:outline-[#ee5d58] motion-reduce:transition-none ${range === option ? "bg-[#292722] text-[#fffefa]" : "text-[#625e54] hover:bg-[#f3f0e7]"}`}
              key={option}
              type="button"
              aria-pressed={range === option}
              onClick={() => {
                if (range === option) return;
                setRange(option);
                setHasFiltered(true);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-2 flex items-baseline gap-1">
        <strong className="font-serif text-[27px] leading-none">
          {latestMark === null ? "—" : latestMark}
        </strong>
        <span className="text-[10px] text-[#777267]">/ 100</span>
        <span className="ml-auto text-[9px] capitalize text-[#777267]">
          {range} view · {isLoading ? "loading marks..." : hasPeriodMarks ? "quiz marks" : "no quiz marks yet"}
        </span>
      </div>

      <svg
        key={range}
        className={`marks-chart-svg mt-3 h-[170px] w-full overflow-visible ${hasFiltered ? "marks-chart-svg--filtered" : ""}`}
        viewBox={`0 0 ${plot.width} ${plot.height}`}
        role="img"
        aria-label={`${subject.name} ${range} marks: ${points.map((point) => `${point.label} ${point.marks ?? "no mark"}`).join(", ")}`}
      >
        {[0, 50, 100].map((mark) => {
          const y = plot.top + ((100 - mark) / 100) * plotHeight;
          return (
            <g key={mark}>
              <line x1={plot.left} x2={plot.width - plot.right} y1={y} y2={y} stroke="#e7e2d7" strokeDasharray="3 4" />
              <text x={plot.left - 7} y={y + 3} textAnchor="end" fill="#918a7c" fontSize="8">{mark}</text>
            </g>
          );
        })}
        {lineSegments.map((segment, index) => (
          <polyline
            className="marks-chart__line"
            key={`${range}-segment-${index}`}
            fill="none"
            points={segment}
            pathLength={1}
            stroke={subject.color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          />
        ))}
        {coordinates.map((point, index) =>
          point.y === null ? null : (
          <g
            className="marks-chart-point-group"
            key={`${points[index].period_start}-${index}`}
            tabIndex={0}
            aria-label={`${points[index].label}: ${points[index].marks} marks`}
          >
            <circle
              className="marks-chart__point"
              cx={point.x}
              cy={point.y}
              r="4"
              fill="#fffefa"
              stroke={subject.color}
              strokeWidth="2.5"
              style={{ "--point-delay": `${index * 55}ms` } as CSSProperties}
            />
            <text
              className="marks-chart-point-tooltip"
              x={point.x}
              y={point.y - 11}
              textAnchor="middle"
              fill="#292722"
              fontSize="9"
              fontWeight="700"
            >
              {points[index].marks}
            </text>
          </g>
          ),
        )}
        {points.map((point, index) => (
          <text
            key={`${point.period_start}-label`}
            x={plot.left + (index / Math.max(points.length - 1, 1)) * plotWidth}
            y={plot.height - 7}
            textAnchor="middle"
            fill="#777267"
            fontSize="8"
          >
            {point.label}
          </text>
        ))}
      </svg>
    </InkRevealCard>
  );
}

function AverageRatingChart({
  weeklyMarks,
  monthlyMarks,
  isLoading,
}: {
  weeklyMarks: DashboardMarks | null;
  monthlyMarks: DashboardMarks | null;
  isLoading: boolean;
}) {
  const [period, setPeriod] = useState<MarksRange>("weekly");
  const marks = period === "weekly" ? weeklyMarks : monthlyMarks;
  const averageRating = marks?.overall_average ?? null;
  const angle = ((averageRating ?? 0) / 100) * Math.PI * 2;
  const radius = 65;
  const center = 76;
  const endX = center + radius * Math.sin(angle);
  const endY = center - radius * Math.cos(angle);
  const largeArc = (averageRating ?? 0) > 50 ? 1 : 0;

  return (
    <InkRevealCard
      accent="#ee5d58"
      className="analytics-chart-card flex min-w-0 flex-col border border-[#d5d0c5] bg-[#fffefa] p-4 shadow-[2px_3px_0_#e7e2d7] sm:p-5"
    >
      <p className="m-0 text-[9px] font-extrabold tracking-[0.15em] text-[#777267]">OVERALL PERFORMANCE</p>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="mb-0 mt-1 font-serif text-[22px] font-bold">Average rating</h3>
        <div className="flex border border-[#d5d0c5] p-0.5" aria-label="Average rating time range">
          {(["weekly", "monthly"] as const).map((option) => (
            <button
              className={`min-h-7 px-2 text-[9px] font-bold capitalize transition-colors focus-visible:outline-2 focus-visible:outline-[#ee5d58] motion-reduce:transition-none ${period === option ? "bg-[#292722] text-[#fffefa]" : "text-[#625e54] hover:bg-[#f3f0e7]"}`}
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
      <div className="flex flex-1 flex-wrap items-center justify-center gap-5 py-4">
        <div
          className="average-pie-interaction size-36 shrink-0"
          tabIndex={0}
          role="img"
          aria-label={`Average rating ${averageRating ?? "not available"} out of 100`}
        >
          <svg className="average-pie-chart size-full" viewBox="0 0 152 152" aria-hidden="true">
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill={averageRating === 100 ? "#ee5d58" : "#e7e2d7"}
            />
            {averageRating !== null && (
              <path
                className="average-pie-slice"
                d={`M ${center} ${center} L ${center} ${center - radius} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`}
                fill="#ee5d58"
                stroke="#fffefa"
                strokeWidth="2"
              />
            )}
          </svg>
        </div>
        <div>
          <strong className="block font-serif text-[42px] leading-none">
            {averageRating === null ? "—" : `${averageRating}%`}
          </strong>
          <span className="mt-1 block text-[10px] text-[#777267]">across assessed subjects</span>
          <div className="mt-4 grid gap-2 text-[10px] text-[#625e54]">
            <span className="flex items-center gap-2"><i className="size-2.5 bg-[#ee5d58]" aria-hidden="true" />Average mark</span>
            <span className="flex items-center gap-2"><i className="size-2.5 bg-[#e7e2d7]" aria-hidden="true" />Room to grow</span>
          </div>
        </div>
      </div>
      <p className="m-0 border-t border-[#e7e2d7] pt-3 text-[10px] text-[#777267]">
        {isLoading
          ? "Loading quiz marks..."
          : marks?.overall_assessment_count
          ? `Based on ${marks.overall_assessment_count} recorded quiz assessments across all subjects.`
          : "Complete a quiz to see your overall rating."}
      </p>
    </InkRevealCard>
  );
}

export function LearningAnalytics() {
  const [weeklyMarks, setWeeklyMarks] = useState<DashboardMarks | null>(null);
  const [monthlyMarks, setMonthlyMarks] = useState<DashboardMarks | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([getDashboardMarks("weekly"), getDashboardMarks("monthly")]).then(
      ([weekly, monthly]) => {
        if (!active) return;
        setWeeklyMarks(weekly);
        setMonthlyMarks(monthly);
        setError("");
        setIsLoading(false);
      },
      (requestError: unknown) => {
        if (!active) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not load your marks analytics.",
        );
        setIsLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="home-reveal mt-8 scroll-mt-24" aria-labelledby="learning-analytics-title" id="report-card">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">YOUR PROGRESS</p>
          <h2 className="mb-0 mt-1.5 font-serif text-[28px] font-bold tracking-[-0.05em] sm:text-[32px]" id="learning-analytics-title">
            Marks &amp; ratings
          </h2>
        </div>
        <span className="border border-[#d5d0c5] bg-[#fff0b8] px-2.5 py-1.5 text-[9px] font-extrabold tracking-[0.13em]">
          QUIZ RESULTS
        </span>
      </div>

      {error && (
        <p className="mb-4 border-l-[3px] border-[#ee5d58] bg-[#fff3ef] px-4 py-3 text-[13px] text-[#5b332f]" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {chartSubjects.map((subject) => (
          <SubjectMarksChart
            key={subject.id}
            subject={subject}
            weeklyMarks={weeklyMarks}
            monthlyMarks={monthlyMarks}
            isLoading={isLoading}
          />
        ))}
        <AverageRatingChart
          weeklyMarks={weeklyMarks}
          monthlyMarks={monthlyMarks}
          isLoading={isLoading}
        />
      </div>
    </section>
  );
}
