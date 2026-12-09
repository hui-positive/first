import type { CatalogResponse, GameSnapshot, KeyState } from "./types";

const API_ROOT = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "/api";

class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError("无法连接模拟引擎，请确认 FastAPI 服务已启动。", 0);
  }
  if (!response.ok) {
    let detail = `请求失败 (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      // Keep the status-based error when the body is not JSON.
    }
    throw new ApiError(detail, response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function fetchCatalog(): Promise<CatalogResponse> {
  return request<CatalogResponse>("/catalog");
}

export function createGame(classId: string, sceneId: string): Promise<GameSnapshot> {
  return request<GameSnapshot>("/games", {
    method: "POST",
    body: JSON.stringify({ class_id: classId, scene_id: sceneId }),
  });
}

export function stepGame(gameId: string, keys: KeyState): Promise<GameSnapshot> {
  return request<GameSnapshot>(`/games/${gameId}/step`, {
    method: "POST",
    body: JSON.stringify({ keys }),
  });
}

export function resetGame(
  gameId: string,
  classId: string,
  sceneId: string,
): Promise<GameSnapshot> {
  return request<GameSnapshot>(`/games/${gameId}/reset`, {
    method: "POST",
    body: JSON.stringify({ class_id: classId, scene_id: sceneId }),
  });
}

export function switchGame(
  gameId: string,
  classId: string,
  sceneId: string,
): Promise<GameSnapshot> {
  return request<GameSnapshot>(`/games/${gameId}/switch`, {
    method: "POST",
    body: JSON.stringify({ class_id: classId, scene_id: sceneId }),
  });
}

export { ApiError };