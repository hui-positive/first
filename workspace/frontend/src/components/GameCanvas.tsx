import { useEffect, useRef } from "react";
import type { GameState, ProfessionDefinition, SceneDefinition } from "../types";
import { renderGame } from "../game/renderer";

interface GameCanvasProps {
  scene: SceneDefinition;
  profession: ProfessionDefinition;
  state: GameState;
}

export function GameCanvas({ scene, profession, state }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ scene, profession, state });
  propsRef.current = { scene, profession, state };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    let width = 1;
    let height = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const animate = (now: number) => {
      const current = propsRef.current;
      renderGame(
        ctx,
        current.scene,
        current.profession,
        current.state,
        width,
        height,
        now,
      );
      frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvasRef} className="game-canvas" aria-label="游戏场景画布" />;
}