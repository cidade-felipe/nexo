import { useCallback, useEffect, useState, type FormEvent } from "react";

import { getMemoryCopy, type VoiceLanguage } from "../../i18n";
import { createMemory, deleteMemory, listMemories, updateMemory, type MemoryCategory, type MemoryItem } from "../../services/memoryApi";

const categories: MemoryCategory[] = ["identity", "preference", "project", "other"];

export function MemoryPanel({ language }: { language: VoiceLanguage }) {
  const copy = getMemoryCopy(language);
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<MemoryCategory>("other");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [editingCategory, setEditingCategory] = useState<MemoryCategory>("other");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try { setItems(await listMemories()); setError(false); }
    catch { setError(true); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!content.trim() || busy) return;
    setBusy(true);
    try {
      const item = await createMemory(category, content.trim());
      setItems((current) => [item, ...current]);
      setContent("");
      setError(false);
    } catch { setError(true); }
    finally { setBusy(false); }
  };

  const saveEdit = async (item: MemoryItem) => {
    if (!editingContent.trim() || busy) return;
    setBusy(true);
    try {
      const updated = await updateMemory(item.id, editingCategory, editingContent.trim());
      setItems((current) => current.map((row) => row.id === item.id ? updated : row));
      setEditingId(null);
      setError(false);
    } catch { setError(true); }
    finally { setBusy(false); }
  };

  const forget = async (id: number) => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteMemory(id);
      setItems((current) => current.filter((item) => item.id !== id));
      setError(false);
    } catch { setError(true); }
    finally { setBusy(false); }
  };

  return (
    <section className="memory-manager" aria-label={copy.title}>
      <div className="memory-heading"><strong>{copy.title}</strong><span>{items.length}</span></div>
      <p className="memory-help">{copy.help}</p>
      <form className="memory-create" onSubmit={(event) => void add(event)}>
        <select aria-label={copy.category} value={category} onChange={(event) => setCategory(event.target.value as MemoryCategory)}>
          {categories.map((value) => <option key={value} value={value}>{copy.categories[value]}</option>)}
        </select>
        <textarea maxLength={1200} value={content} placeholder={copy.placeholder} onChange={(event) => setContent(event.target.value)} />
        <button type="submit" disabled={busy || !content.trim()}>{copy.add}</button>
      </form>
      {error && <p className="memory-error" role="status">{copy.error}</p>}
      {items.length === 0 && !error ? <p className="memory-empty">{copy.empty}</p> : (
        <ul className="memory-list">
          {items.map((item) => <li key={item.id}>
            {editingId === item.id ? (
              <div className="memory-edit">
                <select aria-label={copy.category} value={editingCategory} onChange={(event) => setEditingCategory(event.target.value as MemoryCategory)}>
                  {categories.map((value) => <option key={value} value={value}>{copy.categories[value]}</option>)}
                </select>
                <textarea maxLength={1200} value={editingContent} onChange={(event) => setEditingContent(event.target.value)} />
                <div><button type="button" disabled={busy} onClick={() => void saveEdit(item)}>{copy.save}</button><button type="button" onClick={() => setEditingId(null)}>{copy.cancel}</button></div>
              </div>
            ) : (
              <>
                <span className="memory-category">{copy.categories[item.category]}</span>
                <p>{item.content}</p>
                <small>{copy.updated}: {new Date(item.updated_at).toLocaleDateString(language)}</small>
                <small>{copy.source}: {item.source === "manual" ? copy.manual : copy.conversation}</small>
                {item.source_excerpt && <small>{copy.source}: {item.source_excerpt}</small>}
                <div className="memory-actions">
                  <button type="button" onClick={() => { setEditingId(item.id); setEditingContent(item.content); setEditingCategory(item.category); }}>{copy.edit}</button>
                  <button type="button" disabled={busy} onClick={() => void forget(item.id)}>{copy.forget}</button>
                </div>
              </>
            )}
          </li>)}
        </ul>
      )}
    </section>
  );
}
