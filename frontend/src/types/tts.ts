export type TTSStatus = "disabled" | "idle" | "generating" | "speaking" | "error";

export interface EncodedAudioChunk {
  contentType: string;
  data: string;
}

export interface TTSResponse {
  chunks: EncodedAudioChunk[];
}
