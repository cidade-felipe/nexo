import type { ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|_[^_]+_)/g);
  return parts.map((part, index) => {
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

export function MarkdownText({ text }: { text: string }) {
  const lines = text.split("\n");
  return <div className="markdown-text">{lines.map((line, index) => {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) return <div className="markdown-list-item" key={index}><span aria-hidden="true">{numbered ? "•" : "•"}</span>{inline((bullet ?? numbered)![1])}</div>;
    if (!line.trim()) return <br key={index} />;
    if (line.startsWith("### ")) return <h4 key={index}>{inline(line.slice(4))}</h4>;
    if (line.startsWith("## ")) return <h3 key={index}>{inline(line.slice(3))}</h3>;
    if (line.startsWith("# ")) return <h2 key={index}>{inline(line.slice(2))}</h2>;
    return <div key={index}>{inline(line)}</div>;
  })}</div>;
}
