import type { GameState, MetaResponse } from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new Error("无法连接规则引擎，请确认 FastAPI 服务运行在 8000 端口。");
  }
  if (!response.ok) {
    let detail = `请求失败 (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // The status code is enough when the response body is not JSON.
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export function fetchMeta(): Promise<MetaResponse> {
  return request<MetaResponse>("/api/game/meta");
}

export function createSession(professionId: string, sceneId: string): Promise<GameState> {
  return request<GameState>("/api/game/sessions", {
    method: "POST",
    body: JSON.stringify({ profession_id: professionId, scene_id: sceneId }),
  });
}

export function sendStep(sessionId: string, keys: readonly string[], steps = 1): Promise<GameState> {
  return request<GameState>(`/api/game/sessions/${encodeURIComponent(sessionId)}/step`, {
    method: "POST",
    body: JSON.stringify({ keys, steps }),
  });
}

export function resetSession(sessionId: string): Promise<GameState> {
  return request<GameState>(`/api/game/sessions/${encodeURIComponent(sessionId)}/reset`, {
    method: "POST",
  });
}