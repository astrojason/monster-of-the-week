"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dices, X } from "lucide-react";
import { rollDie, rollMove, type Roll } from "@/lib/dice";
import { errorMessage } from "@/lib/errors";
import { ErrorToast } from "./ErrorToast";

const ROLL_MS = 1200;
const FACE_MS = 90;

// Pip positions on a 3x3 grid, numbered 0-8.
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const OUTCOMES = {
  success: { label: "Full success", className: "text-success" },
  mixed: { label: "Mixed success", className: "text-warning" },
  miss: { label: "Miss: mark experience", className: "text-danger" },
};

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <div
      aria-label={`Die showing ${value}`}
      className={`grid grid-cols-3 grid-rows-3 gap-1 w-20 h-20 p-2.5 rounded-xl bg-foreground ${rolling ? "die-tumble" : "die-land"}`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`rounded-full ${PIPS[value].includes(i) ? "bg-background" : ""}`} />
      ))}
    </div>
  );
}

interface DiceRollerProps {
  hunterName: string;
  stat: string;
  modifier: number;
  onRoll?: (roll: Roll) => Promise<void>;
  onClose: () => void;
}

export function DiceRoller({ hunterName, stat, modifier, onRoll, onClose }: DiceRollerProps) {
  const [roll, setRoll] = useState<Roll>(() => rollMove(modifier));
  const [faces, setFaces] = useState<[number, number]>(roll.dice);
  const [rolling, setRolling] = useState(true);
  const [sent, setSent] = useState<Roll | null>(null);
  const [error, setError] = useState("");
  const recorded = useRef<Roll | null>(null);

  // Recorded as soon as it is rolled, so closing early can't hide a result.
  useEffect(() => {
    if (!onRoll || recorded.current === roll) return;
    recorded.current = roll;
    onRoll(roll)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setSent(roll));
  }, [roll, onRoll]);

  useEffect(() => {
    if (!rolling) return;
    const flicker = setInterval(() => setFaces([rollDie(), rollDie()]), FACE_MS);
    const land = setTimeout(() => {
      setFaces(roll.dice);
      setRolling(false);
    }, ROLL_MS);
    return () => {
      clearInterval(flicker);
      clearTimeout(land);
    };
  }, [rolling, roll]);

  const sending = !!onRoll && sent !== roll;

  const rollAgain = useCallback(() => {
    setError("");
    setRoll(rollMove(modifier));
    setRolling(true);
  }, [modifier]);

  const sign = modifier >= 0 ? `+${modifier}` : `${modifier}`;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <ErrorToast error={error} />
      <div
        role="dialog"
        aria-label={`${hunterName} rolls ${stat}`}
        className="bg-surface border border-border rounded-lg p-6 max-w-xs w-full text-center"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold capitalize">
            {stat} {sign}
          </h3>
          <button onClick={onClose} aria-label="Close dice roller" className="text-muted hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex justify-center gap-4">
          <Die value={faces[0]} rolling={rolling} />
          <Die value={faces[1]} rolling={rolling} />
        </div>

        <div aria-live="polite" className="h-28 flex flex-col items-center justify-center">
          {rolling ? (
            <p className="text-muted">Rolling…</p>
          ) : (
            <>
              <p data-testid="roll-total" className="text-5xl font-bold">{roll.total}</p>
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
    </div>
  );
}
