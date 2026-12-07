"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dices, X } from "lucide-react";
import { rollMove, type Roll } from "@/lib/dice";
import { errorMessage } from "@/lib/errors";
import { ErrorToast } from "./ErrorToast";
import { DiceScene } from "./DiceScene";

const OUTCOMES = {
  success: { label: "Full success", className: "text-success" },
  mixed: { label: "Mixed success", className: "text-warning" },
  miss: { label: "Miss: mark experience", className: "text-danger" },
};

// How long settled dice stay on the page before fading away.
const LINGER_MS = 3000;

// The page stays usable during a roll, so starting another one has to close this one.
let closeOpenRoll: (() => void) | null = null;

interface DiceRollerProps {
  hunterName: string;
  stat: string;
  modifier: number;
  onRoll?: (roll: Roll) => Promise<void>;
  onClose: () => void;
}

export function DiceRoller({ hunterName, stat, modifier, onRoll, onClose }: DiceRollerProps) {
  const [roll, setRoll] = useState<Roll>(() => rollMove(modifier));
  const [rolling, setRolling] = useState(true);
  const [sent, setSent] = useState<Roll | null>(null);
  const [error, setError] = useState("");
  const [sceneError, setSceneError] = useState("");
  const recorded = useRef<Roll | null>(null);
  const [fadedRoll, setFadedRoll] = useState<Roll | null>(null);

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const mine = () => close.current();
    closeOpenRoll?.();
    closeOpenRoll = mine;
    return () => {
      if (closeOpenRoll === mine) closeOpenRoll = null;
    };
  }, []);

  useEffect(() => {
    if (rolling) return;
    const timer = setTimeout(() => setFadedRoll(roll), LINGER_MS);
    return () => clearTimeout(timer);
  }, [rolling, roll]);

  // Recorded as soon as it is rolled, so closing early can't hide a result.
  useEffect(() => {
    if (!onRoll || recorded.current === roll) return;
    recorded.current = roll;
    onRoll(roll)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setSent(roll));
  }, [roll, onRoll]);

  const settled = useCallback(() => setRolling(false), []);
  // The result is already rolled, so show it even without the dice.
  const sceneFailed = useCallback((err: unknown) => {
    setSceneError(errorMessage(err));
    setRolling(false);
  }, []);

  const sending = !!onRoll && sent !== roll;

  const rollAgain = useCallback(() => {
    setError("");
    setRoll(rollMove(modifier));
    setSceneError("");
    setRolling(true);
  }, [modifier]);

  const sign = modifier >= 0 ? `+${modifier}` : `${modifier}`;

  return createPortal(
    <div data-testid="dice-layer" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <ErrorToast error={error} />
      <ErrorToast error={sceneError} />
      <div
        data-testid="dice-fade"
        className={`absolute inset-0 transition-opacity duration-700 ${fadedRoll === roll ? "opacity-0" : "opacity-100"}`}
      >
        <DiceScene values={roll.dice} onSettled={settled} onError={sceneFailed} />
      </div>

      {/* Bottom left, so it never sits under the toasts at bottom right. */}
      <div
        role="dialog"
        aria-label={`${hunterName} rolls ${stat}`}
        className="pointer-events-auto absolute bottom-14 left-4 bg-surface border border-border rounded-lg p-4 w-60 text-center shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold capitalize text-sm">
            {hunterName}: {stat} {sign}
          </h3>
          <button onClick={onClose} aria-label="Close dice roller" className="text-muted hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div aria-live="polite" className="h-24 flex flex-col items-center justify-center">
          {rolling ? (
            <p className="text-muted">Rolling…</p>
          ) : (
            <>
              <p data-testid="roll-total" className="text-4xl font-bold">{roll.total}</p>
              <p className="text-xs text-muted">
                {`${roll.dice[0]} + ${roll.dice[1]} ${modifier >= 0 ? "+" : "-"} ${Math.abs(modifier)}`}
              </p>
              <p className={`text-sm font-medium mt-1 ${OUTCOMES[roll.outcome].className}`}>
                {OUTCOMES[roll.outcome].label}
              </p>
            </>
          )}
        </div>

        <button
          onClick={rollAgain}
          disabled={rolling || sending}
          className="w-full flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm rounded py-2 disabled:opacity-50"
        >
          <Dices className="w-4 h-4" />
          {sending && !rolling ? "Sending to Keeper…" : "Roll again"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
