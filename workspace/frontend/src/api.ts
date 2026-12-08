import type {
  BootstrapResponse,
  InputKey,
  SessionResponse,
  StepResponse,
} from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep the status fallback.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  bootstrap: () => request<BootstrapResponse>("/bootstrap"),
  createSession: (professionId: string, sceneId: string) =>
    request<SessionResponse>("/sessions", {
      method: "POST",
      body: JSON.stringify({ profession_id: professionId, scene_id: sceneId }),
    }),
  step: (sessionId: string, held: InputKey[]) =>
    request<StepResponse>(`/sessions/${sessionId}/step`, {
      method: "POST",
      body: JSON.stringify({ held }),
    }),
  reset: (
    sessionId: string,
    professionId: string,
    sceneId: string,
  ) =>
    request<SessionResponse>(`/sessions/${sessionId}/reset`, {
      method: "POST",
      body: JSON.stringify({
        profession_id: professionId,
        scene_id: sceneId,
      }),
    }),
};