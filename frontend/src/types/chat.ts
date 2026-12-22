export type MessageAuthor = "user" | "assistant";
export type MessageStatus = "streaming" | "complete" | "error";

export interface ChatMessage {
  id: string;
  role: MessageAuthor;
  content: string;
  imageData?: string;
  videoUrl?: string;
  kind?: "image-generation" | "video-generation";
  status: MessageStatus;
}

export type ChatStreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; text: string }
  | { type: "error"; code: string; message: string };
