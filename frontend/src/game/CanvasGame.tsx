import { useEffect, useRef } from "react";
import type { ActionKey, GameState, Profession } from "../types";
import { renderGame } from "./renderer";

interface CanvasGameProps {
  state: GameState | null;
  profession?: Profession;
  heldKeys: readonly ActionKey[];
}

function drawIdle(ctx: CanvasRenderingContext2D, now: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, "#080d20");
  sky.addColorStop(0.65, "#26354f");
  sky.addColorStop(1, "#111722");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "rgba(255,173,107,.28)";
  ctx.beginPath();
  ctx.arc(960, 180, 92 + Math.sin(now * 0.001) * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(15,20,31,.78)";
  ctx.fillRect(0, 610, 1280, 110);
  ctx.strokeStyle = "rgba(255,173,107,.2)";
  ctx.lineWidth = 1;
  for (let x = 0; x < 1280; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 720);
    ctx.stroke();
  }
}

export function CanvasGame({ state, profession, heldKeys }: CanvasGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  const professionRef = useRef(profession);
  const heldRef = useRef(heldKeys);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    professionRef.current = profession;
  }, [profession]);

  useEffect(() => {
    heldRef.current = heldKeys;
  }, [heldKeys]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;

    const paint = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.max(1, Math.round(rect.width * dpr));
      const pixelHeight = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
        const current = stateRef.current;
        if (current) {
          renderGame(ctx, current, professionRef.current, heldRef.current, now);
        } else {
          drawIdle(ctx, now);
        }
      }
      frame = window.requestAnimationFrame(paint);
    };

    frame = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvasRef} className="game-canvas" aria-label="二维平台动作游戏场景" />;
}