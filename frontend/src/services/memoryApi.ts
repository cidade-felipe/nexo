export type MemoryCategory = "identity" | "preference" | "project" | "other";

export interface MemoryItem {
  id: number;
  category: MemoryCategory;
  content: string;
  source: "manual" | "conversation";
  source_session_id: string | null;
  source_excerpt: string;
  created_at: string;
  updated_at: string;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(url, {
    ...init,
    headers,
  });
  if (!response.ok) throw new Error("memory_request_failed");
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function listMemories(): Promise<MemoryItem[]> {
  const result = await request<{ memories: MemoryItem[] }>("/api/memories");
  return result.memories;
}

export function createMemory(category: MemoryCategory, content: string): Promise<MemoryItem> {
  return request<MemoryItem>("/api/memories", { method: "POST", body: JSON.stringify({ category, content }) });
}

export function updateMemory(id: number, category: MemoryCategory, content: string): Promise<MemoryItem> {
  return request<MemoryItem>(`/api/memories/${id}`, { method: "PATCH", body: JSON.stringify({ category, content }) });
}

export function deleteMemory(id: number): Promise<void> {
  return request<void>(`/api/memories/${id}`, { method: "DELETE" });
}
