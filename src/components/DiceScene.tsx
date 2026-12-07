"use client";

import { useEffect, useRef } from "react";

interface DiceSceneProps {
  values: [number, number];
  onSettled: () => void;
  onError: (error: unknown) => void;
}

/** The 3D table. three.js and the physics engine are only downloaded on the first roll. */
export function DiceScene({ values, onSettled, onError }: DiceSceneProps) {
  const container = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onSettled, onError });
  useEffect(() => {
    callbacks.current = { onSettled, onError };
  });

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    import("@/lib/diceScene")
      .then(({ playDice }) => {
        if (cancelled) return;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        dispose = playDice(container.current!, values, () => callbacks.current.onSettled(), still);
      })
      .catch((err) => {
        if (!cancelled) callbacks.current.onError(err);
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [values]);

  return <div ref={container} aria-hidden="true" className="pointer-events-none absolute inset-0" />;
}
