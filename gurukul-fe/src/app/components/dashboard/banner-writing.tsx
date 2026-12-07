"use client";

import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
type Stroke = Point[];
type WritingPhase = "idle" | "writing" | "fading";

const eraseDelay = 1200;
const eraseDuration = 800;
const crayonColor = "rgb(238, 93, 88)";

export default function BannerWriting() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const eraseTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const [phase, setPhase] = useState<WritingPhase>("idle");
  const [markerPosition, setMarkerPosition] = useState<Point>({ x: 0.5, y: 0.5 });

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
    };

    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    redraw();
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      if (eraseTimerRef.current !== null) window.clearTimeout(eraseTimerRef.current);
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    },
    [],
  );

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

  const stopSound = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  };

  const finishStroke = () => {
    stopSound();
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
      <button
        className="absolute z-40 grid size-16 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58]"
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
          className="h-16 w-8 -rotate-[38deg] drop-shadow-[2px_3px_2px_rgb(41_39_34_/_22%)]"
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
