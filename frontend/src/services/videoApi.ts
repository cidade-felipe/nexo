export async function generateVideo(prompt: string, imageData?: string, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch("/api/videos/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, ...(imageData ? { image_data: imageData } : {}) }),
    signal,
  });
  if (!response.ok) throw new Error("video_generation_failed");
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("video/mp4")) throw new Error("video_response_invalid");
  return response.blob();
}
