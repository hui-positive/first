import { useCallback, useEffect, useRef, useState } from "react";
import type { ActionKey } from "./types";

const DIRECT_KEYS: Record<string, ActionKey> = {
  a: "left",
  arrowleft: "left",
  d: "right",
  arrowright: "right",
  w: "up",
  arrowup: "up",
  s: "down",
  arrowdown: "down",
  " ": "jump",
  spacebar: "jump",
  j: "attack",
  f: "attack",
  x: "attack",
};

const CODE_KEYS: Record<string, ActionKey> = {
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  Space: "jump",
  KeyJ: "attack",
  KeyF: "attack",
  KeyX: "attack",
};

function actionForEvent(event: KeyboardEvent): ActionKey | null {
  return CODE_KEYS[event.code] ?? DIRECT_KEYS[event.key.toLowerCase()] ?? null;
}

export function useHeldKeys() {
  const heldRef = useRef<Set<ActionKey>>(new Set());
  const [held, setHeld] = useState<ActionKey[]>([]);

  const publish = useCallback(() => {
    setHeld([...heldRef.current]);
  }, []);

  const clear = useCallback(() => {
    heldRef.current.clear();
    publish();
  }, [publish]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      const action = actionForEvent(event);
      if (!action) return;
      event.preventDefault();
      if (heldRef.current.has(action)) return;
      heldRef.current.add(action);
      publish();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const action = actionForEvent(event);
      if (!action) return;
      event.preventDefault();
      heldRef.current.delete(action);
      publish();
    };

    const onBlur = () => clear();

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp, { passive: false });
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [clear, publish]);

  return { held, heldRef, clear };
}