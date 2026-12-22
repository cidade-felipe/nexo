interface GenerateImageResponse {
  image_data: string;
}

export async function generateImage(prompt: string, imageData?: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch("/api/images/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, ...(imageData ? { image_data: imageData } : {}) }),
    signal,
  });
  const payload = await response.json().catch(() => ({})) as GenerateImageResponse | { error?: { message?: string } };
  if (!response.ok || !("image_data" in payload) || !payload.image_data) {
    throw new Error("error" in payload ? payload.error?.message ?? "image_generation_failed" : "image_generation_failed");
  }
  return payload.image_data;
}
