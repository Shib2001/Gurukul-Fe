"use client";

import { FallingLeaves } from "falling-leaves/react";

export function DashboardFallingLeaves() {
  return (
    <FallingLeaves
      fullScreen
      count={60}
      size={[12, 23]}
      speed={[0.35, 0.75]}
      wind={[-0.2, 0.45]}
      sway={[0.35, 0.8]}
      rotationSpeed={[-0.7, 0.7]}
      colors={["#ee5d58", "#f2c94c", "#c96b42", "#a94c3e"]}
      opacity={0.5}
      zIndex={20}
      respectReducedMotion
    />
  );
}
