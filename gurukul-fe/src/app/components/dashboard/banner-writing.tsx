"use client";

import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
type Stroke = Point[];
type WritingPhase = "idle" | "writing" | "fading";
type StationeryId = "eraser";
type MovableId = "crayon" | StationeryId;

const eraseDelay = 1200;
const eraseDuration = 800;
const crayonColor = "rgb(238, 93, 88)";
const eraserColor = "rgb(242, 201, 76)";

function randomCenteredPoint(id: MovableId): Point {
  const range = id === "crayon"
    ? { minX: 0.43, maxX: 0.51, minY: 0.4, maxY: 0.56 }
    : { minX: 0.51, maxX: 0.59, minY: 0.44, maxY: 0.6 };
  return {
    x: range.minX + Math.random() * (range.maxX - range.minX),
    y: range.minY + Math.random() * (range.maxY - range.minY),
  };
}

export default function BannerWriting({
  onEraseStart,
  onEraseMove,
  onEraseEnd,
}: {
  onEraseStart: (point: Point) => void;
  onEraseMove: (point: Point) => void;
  onEraseEnd: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const eraserAudioRef = useRef<HTMLAudioElement>(null);
  const redrawCanvasRef = useRef<() => void>(() => {});
  const activeStrokeRef = useRef<Stroke | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const eraserStrokesRef = useRef<Stroke[]>([]);
  const eraseTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const eraserRestoreTimerRef = useRef<number | null>(null);
  const [phase, setPhase] = useState<WritingPhase>("idle");
  const [markerPosition, setMarkerPosition] = useState<Point>(() => randomCenteredPoint("crayon"));
  const [stationeryPositions, setStationeryPositions] = useState<Record<StationeryId, Point>>(
    () => ({ eraser: randomCenteredPoint("eraser") }),
  );
  const draggingItemRef = useRef<MovableId | null>(null);
  const [draggingItem, setDraggingItem] = useState<MovableId | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const redraw = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, bounds.width, bounds.height);
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = 4;
      context.strokeStyle = crayonColor;
      context.shadowColor = "rgb(238 93 88 / 18%)";
      context.shadowBlur = 1;

      for (const stroke of strokesRef.current) {
        const [first, ...rest] = stroke;
        if (!first) continue;
        context.beginPath();
        context.moveTo(first.x * bounds.width, first.y * bounds.height);
        for (const point of rest) {
          context.lineTo(point.x * bounds.width, point.y * bounds.height);
        }
        if (rest.length === 0) {
          context.lineTo(first.x * bounds.width + 0.1, first.y * bounds.height + 0.1);
        }
        context.stroke();
      }

      context.save();
      context.globalCompositeOperation = "destination-out";
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = 56;
      context.strokeStyle = "#000";
      for (const stroke of eraserStrokesRef.current) {
        const [first, ...rest] = stroke;
        if (!first) continue;
        context.beginPath();
        context.moveTo(first.x * bounds.width, first.y * bounds.height);
        for (const point of rest) {
          context.lineTo(point.x * bounds.width, point.y * bounds.height);
        }
        if (rest.length === 0) {
          context.lineTo(first.x * bounds.width + 0.1, first.y * bounds.height + 0.1);
        }
        context.stroke();
      }
      context.restore();
    };

    redrawCanvasRef.current = redraw;
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    redraw();
    return () => {
      observer.disconnect();
      redrawCanvasRef.current = () => {};
    };
  }, []);

  useEffect(
    () => () => {
      if (eraseTimerRef.current !== null) window.clearTimeout(eraseTimerRef.current);
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      if (eraserRestoreTimerRef.current !== null) window.clearTimeout(eraserRestoreTimerRef.current);
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      const eraserAudio = eraserAudioRef.current;
      if (eraserAudio) {
        eraserAudio.pause();
        eraserAudio.currentTime = 0;
      }
    },
    [],
  );

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number;
    const wander = () => {
      timer = window.setTimeout(() => {
        const crayonTarget = randomCenteredPoint("crayon");
        const eraserTarget = randomCenteredPoint("eraser");
        const activeDrag = draggingItemRef.current;
        if (activeDrag !== "crayon") setMarkerPosition(crayonTarget);
        setStationeryPositions((current) => ({
          ...current,
          ...(activeDrag === "eraser" ? {} : { eraser: eraserTarget }),
        }));
        wander();
      }, 14000 + Math.random() * 4000);
    };
    wander();
    return () => window.clearTimeout(timer);
  }, []);

  const resetEraseTimer = () => {
    if (eraseTimerRef.current !== null) window.clearTimeout(eraseTimerRef.current);
    if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    eraseTimerRef.current = window.setTimeout(() => {
      setPhase("fading");
      clearTimerRef.current = window.setTimeout(() => {
        strokesRef.current = [];
        activeStrokeRef.current = null;
        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d");
        if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
        setPhase("idle");
      }, eraseDuration);
    }, eraseDelay);
  };

  const getPoint = (event: React.PointerEvent<HTMLButtonElement>): Point => {
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!bounds) return { x: 0.5, y: 0.5 };
    return {
      x: (event.clientX - bounds.left) / bounds.width,
      y: (event.clientY - bounds.top) / bounds.height,
    };
  };

  const moveStationery = (id: StationeryId, point: Point) => {
    setStationeryPositions((current) => ({
      ...current,
      [id]: {
        x: Math.max(0.035, Math.min(0.965, point.x)),
        y: Math.max(0.075, Math.min(0.925, point.y)),
      },
    }));
  };

  const handleStationeryPointerDown = (
    id: StationeryId,
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    draggingItemRef.current = id;
    setDraggingItem(id);
    event.currentTarget.setPointerCapture(event.pointerId);
    if (id === "eraser") {
      if (eraseTimerRef.current !== null) window.clearTimeout(eraseTimerRef.current);
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      activeStrokeRef.current = null;
      setPhase("idle");
      if (eraserRestoreTimerRef.current !== null) {
        window.clearTimeout(eraserRestoreTimerRef.current);
        eraserRestoreTimerRef.current = null;
      }
      const point = getPoint(event);
      eraserStrokesRef.current.push([point]);
      redrawCanvasRef.current();
      onEraseStart(point);
      const audio = eraserAudioRef.current;
      if (audio) {
        audio.currentTime = 0;
        void audio.play();
      }
    }
  };

  const handleStationeryPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const id = draggingItemRef.current;
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!id || id === "crayon" || !bounds) return;
    event.preventDefault();
    const point = {
      x: (event.clientX - bounds.left) / bounds.width,
      y: (event.clientY - bounds.top) / bounds.height,
    };
    moveStationery(id, point);
    if (id === "eraser") {
      const stroke = eraserStrokesRef.current[eraserStrokesRef.current.length - 1];
      const previous = stroke?.[stroke.length - 1];
      if (stroke && previous) {
        const distance = Math.hypot(
          (point.x - previous.x) * bounds.width,
          (point.y - previous.y) * bounds.height,
        );
        const steps = Math.max(1, Math.ceil(distance / 20));
        for (let step = 1; step <= steps; step += 1) {
          const progress = step / steps;
          const interpolated = {
            x: previous.x + (point.x - previous.x) * progress,
            y: previous.y + (point.y - previous.y) * progress,
          };
          stroke.push(interpolated);
          onEraseMove(interpolated);
        }
        redrawCanvasRef.current();
      }
    }
  };

  const finishStationeryDrag = () => {
    const activeId = draggingItemRef.current;
    draggingItemRef.current = null;
    setDraggingItem(null);
    if (activeId === "eraser") {
      const audio = eraserAudioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      if (eraserRestoreTimerRef.current !== null) {
        window.clearTimeout(eraserRestoreTimerRef.current);
      }
      eraserRestoreTimerRef.current = window.setTimeout(() => {
        eraserStrokesRef.current = [];
        redrawCanvasRef.current();
        eraserRestoreTimerRef.current = null;
      }, 2000);
      onEraseEnd();
    }
  };

  const handleStationeryKeyDown = (
    id: StationeryId,
    event: React.KeyboardEvent<HTMLButtonElement>,
  ) => {
    const step = event.shiftKey ? 0.05 : 0.02;
    const movement: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const delta = movement[event.key];
    if (!delta) return;
    event.preventDefault();
    moveStationery(id, {
      x: stationeryPositions[id].x + delta.x,
      y: stationeryPositions[id].y + delta.y,
    });
  };

  const stopSound = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  };

  const finishStroke = () => {
    stopSound();
    if (draggingItemRef.current === "crayon") {
      draggingItemRef.current = null;
      setDraggingItem(null);
    }
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current = null;
    setPhase("idle");
    resetEraseTimer();
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (phase === "fading") return;
    event.preventDefault();
    if (eraseTimerRef.current !== null) window.clearTimeout(eraseTimerRef.current);
    if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);

    const canvas = canvasRef.current;
    if (!canvas) return;
    draggingItemRef.current = "crayon";
    setDraggingItem("crayon");
    const point = getPoint(event);
    setMarkerPosition(point);
    activeStrokeRef.current = [point];
    strokesRef.current.push(activeStrokeRef.current);
    setPhase("writing");
    event.currentTarget.setPointerCapture(event.pointerId);
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      void audio.play();
    }

    const context = canvas.getContext("2d");
    if (context) {
      const bounds = canvas.getBoundingClientRect();
      context.beginPath();
      context.arc(point.x * bounds.width, point.y * bounds.height, 1.5, 0, Math.PI * 2);
      context.fillStyle = crayonColor;
      context.fill();
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!activeStrokeRef.current) return;
    const point = getPoint(event);
    setMarkerPosition(point);
    const stroke = activeStrokeRef.current;
    if (!stroke) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const bounds = canvas.getBoundingClientRect();
    const previous = stroke[stroke.length - 1];
    if (!previous) return;
    stroke.push(point);
    context.beginPath();
    context.strokeStyle = crayonColor;
    context.moveTo(previous.x * bounds.width, previous.y * bounds.height);
    context.lineTo(point.x * bounds.width, point.y * bounds.height);
    context.stroke();
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        className={`pointer-events-none absolute inset-0 z-20 h-full w-full touch-none transition-[opacity,filter] duration-[800ms] ease-out motion-reduce:transition-none ${phase === "fading" ? "opacity-0 blur-sm" : "opacity-100"}`}
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute left-1/2 top-[16%] z-25 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-sans text-[10px] font-black italic text-[#625e54] sm:text-xs"
        style={{ WebkitTextStroke: "0.35px currentColor" }}
      >
        &quot;Drag the eraser and pencil to see the magic&quot;
      </span>
      {(["eraser"] as const).map((id) => (
        <button
          className={`absolute z-30 grid size-14 -translate-x-1/2 -translate-y-1/2 touch-none cursor-grab place-items-center rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] active:cursor-grabbing motion-reduce:transition-none ${draggingItem === id ? "transition-none" : "transition-[left,top] duration-[14000ms] ease-in-out"}`}
          key={id}
          style={{
            left: `${stationeryPositions[id].x * 100}%`,
            top: `${stationeryPositions[id].y * 100}%`,
          }}
          type="button"
          onPointerDown={(event) => handleStationeryPointerDown(id, event)}
          onPointerMove={handleStationeryPointerMove}
          onPointerUp={finishStationeryDrag}
          onPointerCancel={finishStationeryDrag}
          onKeyDown={(event) => handleStationeryKeyDown(id, event)}
          aria-label={`Move the ${id} around the banner. Use arrow keys to reposition.`}
        >
          <svg
            className="stationery-float h-11 w-11 drop-shadow-[2px_3px_2px_rgb(41_39_34_/_22%)]"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
          >
            <g transform="rotate(-24 32 32)">
              <rect x="8" y="18" width="48" height="28" rx="7" fill={eraserColor} stroke="#292722" strokeWidth="2" />
              <path d="M32 18h17a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7H32V18Z" fill={eraserColor} stroke="#292722" strokeWidth="2" />
              <path d="M32 19v26" stroke="#D7C6B9" strokeWidth="2" />
            </g>
          </svg>
        </button>
      ))}
      <button
        className={`absolute z-40 grid size-16 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] motion-reduce:transition-none ${draggingItem === "crayon" ? "transition-none" : "transition-[left,top] duration-[14000ms] ease-in-out"}`}
        style={{
          left: `${markerPosition.x * 100}%`,
          top: `${markerPosition.y * 100}%`,
        }}
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        disabled={phase === "fading"}
        aria-label="Drag the chalk to write on the banner"
      >
        <svg
          className="stationery-float h-16 w-8 -rotate-[38deg] drop-shadow-[2px_3px_2px_rgb(41_39_34_/_22%)]"
          viewBox="0 0 48 96"
          fill="none"
          aria-hidden="true"
        >
          <path d="M17 14c0-5 14-5 14 0v62c0 6-4 10-7 13-3-3-7-7-7-13V14Z" fill={crayonColor} />
          <ellipse cx="24" cy="14" rx="7" ry="3" fill="#f48c85" />
          <path d="M17 23h14M17 26h14" stroke="#ffd0cc" strokeWidth="1.5" />
          <path d="M19 78c3 2 7 2 10 0" stroke="#d94b45" strokeWidth="1" />
        </svg>
      </button>
      <audio ref={audioRef} src="/audio/Chalk.mp3" loop preload="auto" className="hidden" />
      <audio ref={eraserAudioRef} src="/audio/Eraser.mp3" loop preload="auto" className="hidden" />
      <span className="sr-only" aria-live="polite">
        {phase === "writing"
          ? "Drawing with the chalk. The writing fades away two seconds after your last stroke."
          : phase === "fading"
            ? "Your writing is fading away."
            : "Press and drag the chalk to write on the banner."}
      </span>
    </>
  );
}
