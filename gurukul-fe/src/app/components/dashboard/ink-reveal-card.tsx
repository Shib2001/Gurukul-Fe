"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export function InkRevealCard({
  accent,
  children,
  className = "",
}: {
  accent: string;
  children: ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    if (!("IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(() => setRevealed(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      { threshold: 0.18 },
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <article
      className={`ink-reveal-card ${className}`}
      data-revealed={revealed}
      ref={cardRef}
      style={{ "--ink-card-accent": accent } as CSSProperties}
    >
      <svg className="ink-reveal-card__trace" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0.75" y="0.75" width="98.5" height="98.5" rx="1.5" pathLength="1" />
      </svg>
      <div className="ink-reveal-card__content">{children}</div>
    </article>
  );
}
