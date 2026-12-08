"use client";

import { useState, type CSSProperties } from "react";
import { demoSubjectMarks, demoSubjectPerformance } from "@/app/data/dashboard-demo-data";
import { InkRevealCard } from "@/app/components/dashboard/ink-reveal-card";

type MarksRange = "weekly" | "monthly";
type MarkPoint = { label: string; marks: number };

const chartSubjects: {
  id: string;
  name: string;
  color: string;
  series: { weekly: readonly MarkPoint[]; monthly: readonly MarkPoint[] };
}[] = [
  { id: "maths", name: "Maths", color: "#ee5d58", series: demoSubjectMarks.maths },
  { id: "science", name: "Science", color: "#72927c", series: demoSubjectMarks.science },
  { id: "english", name: "English", color: "#d2a72f", series: demoSubjectMarks.english },
];

const averageRating = Math.round(
  demoSubjectPerformance.reduce((total, item) => total + item.accuracy, 0) /
    demoSubjectPerformance.length,
);

function SubjectMarksChart({
  subject,
}: {
  subject: (typeof chartSubjects)[number];
}) {
  const [range, setRange] = useState<MarksRange>("weekly");
  const [hasFiltered, setHasFiltered] = useState(false);
  const points = subject.series[range];
  const plot = { width: 320, height: 170, left: 32, right: 8, top: 12, bottom: 30 };
  const plotWidth = plot.width - plot.left - plot.right;
  const plotHeight = plot.height - plot.top - plot.bottom;
  const coordinates = points.map((point, index) => ({
    x: plot.left + (index / Math.max(points.length - 1, 1)) * plotWidth,
    y: plot.top + ((100 - point.marks) / 100) * plotHeight,
  }));
  const lastMark = points[points.length - 1]?.marks ?? 0;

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
        <strong className="font-serif text-[27px] leading-none">{lastMark}</strong>
        <span className="text-[10px] text-[#777267]">/ 100</span>
        <span className="ml-auto text-[9px] capitalize text-[#777267]">{range} view · sample marks</span>
      </div>

      <svg
        key={range}
        className={`marks-chart-svg mt-3 h-[170px] w-full overflow-visible ${hasFiltered ? "marks-chart-svg--filtered" : ""}`}
        viewBox={`0 0 ${plot.width} ${plot.height}`}
        role="img"
        aria-label={`${subject.name} ${range} marks: ${points.map((point) => `${point.label} ${point.marks}`).join(", ")}`}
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
        <polyline
          className="marks-chart__line"
          fill="none"
          points={coordinates.map((point) => `${point.x},${point.y}`).join(" ")}
          pathLength={1}
          stroke={subject.color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
        />
        {coordinates.map((point, index) => (
          <g
            className="marks-chart-point-group"
            key={`${points[index].label}-${index}`}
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
            <text
              x={point.x}
              y={plot.height - 7}
              textAnchor="middle"
              fill="#777267"
              fontSize="8"
            >
              {points[index].label}
            </text>
          </g>
        ))}
      </svg>
    </InkRevealCard>
  );
}

function AverageRatingChart() {
  const angle = (averageRating / 100) * Math.PI * 2;
  const radius = 65;
  const center = 76;
  const endX = center + radius * Math.sin(angle);
  const endY = center - radius * Math.cos(angle);
  const largeArc = averageRating > 50 ? 1 : 0;

  return (
    <InkRevealCard
      accent="#ee5d58"
      className="analytics-chart-card flex min-w-0 flex-col border border-[#d5d0c5] bg-[#fffefa] p-4 shadow-[2px_3px_0_#e7e2d7] sm:p-5"
    >
      <p className="m-0 text-[9px] font-extrabold tracking-[0.15em] text-[#777267]">OVERALL PERFORMANCE</p>
      <h3 className="mb-0 mt-1 font-serif text-[22px] font-bold">Average rating</h3>
      <div className="flex flex-1 flex-wrap items-center justify-center gap-5 py-4">
        <div
          className="average-pie-interaction size-36 shrink-0"
          tabIndex={0}
          role="img"
          aria-label={`Average rating ${averageRating} out of 100`}
        >
          <svg className="average-pie-chart size-full" viewBox="0 0 152 152" aria-hidden="true">
            <circle cx={center} cy={center} r={radius} fill="#e7e2d7" />
            <path
              className="average-pie-slice"
              d={`M ${center} ${center} L ${center} ${center - radius} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`}
              fill="#ee5d58"
              stroke="#fffefa"
              strokeWidth="2"
            />
          </svg>
        </div>
        <div>
          <strong className="block font-serif text-[42px] leading-none">{averageRating}%</strong>
          <span className="mt-1 block text-[10px] text-[#777267]">across all subjects</span>
          <div className="mt-4 grid gap-2 text-[10px] text-[#625e54]">
            <span className="flex items-center gap-2"><i className="size-2.5 bg-[#ee5d58]" aria-hidden="true" />Average mark</span>
            <span className="flex items-center gap-2"><i className="size-2.5 bg-[#e7e2d7]" aria-hidden="true" />Room to grow</span>
          </div>
        </div>
      </div>
      <p className="m-0 border-t border-[#e7e2d7] pt-3 text-[10px] text-[#777267]">
        Calculated from sample marks in Maths, Science, and English.
      </p>
    </InkRevealCard>
  );
}

export function LearningAnalytics() {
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
          SAMPLE DATA
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {chartSubjects.map((subject) => (
          <SubjectMarksChart key={subject.id} subject={subject} />
        ))}
        <AverageRatingChart />
      </div>
    </section>
  );
}
