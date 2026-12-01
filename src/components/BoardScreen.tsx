import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  HardDrive,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchBoard, localPrefs } from '../services/untisApi';
import { BoardPost, BoardPostType, BoardStats } from '../types/untis';
import { formatGermanDate } from '../utils/dates';

type BoardFilter = 'ALL' | BoardPostType | 'DONE';

const TYPE_META: Record<BoardPostType, { label: string; color: string }> = {
  HOMEWORK: { label: 'Hausaufgabe', color: '#2E7D32' },
  EXAM: { label: 'Prüfung', color: '#D32F2F' },
  INFO: { label: 'Info', color: '#1565C0' },
  FILE: { label: 'Datei', color: '#6A1B9A' },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BoardScreen() {
  const { session, setRoute, showToast } = useApp();
  const [posts, setPosts] = useState<BoardPost[]>([]);
  const [stats, setStats] = useState<BoardStats | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>(() =>
    session ? localPrefs.getBoardDoneIds(session.accountId) : [],
  );
  const [filter, setFilter] = useState<BoardFilter>('ALL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [storageOpen, setStorageOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BoardPost | null>(null);
  const [formType, setFormType] = useState<BoardPostType>('INFO');
  const [formSubject, setFormSubject] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formDueDate, setFormDueDate] = useState('');

  const loadBoard = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBoard(session);
      setPosts(res.posts);
      setStats(res.stats);
      setDoneIds(localPrefs.getBoardDoneIds(session.accountId));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Schwarzes Brett konnte nicht geladen werden');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const toggleDone = (id: string) => {
    if (!session) return;
    setDoneIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localPrefs.setBoardDoneIds(session.accountId, next);
      return next;
    });
  };

  const openCreate = () => {
    setEditingPost(null);
    setFormType('INFO');
    setFormSubject('');
    setFormTitle('');
    setFormBody('');
    setFormDueDate('');
    setEditorOpen(true);
  };

  const openEdit = (post: BoardPost) => {
    setEditingPost(post);
    setFormType(post.type);
    setFormSubject(post.subject || '');
    setFormTitle(post.title);
    setFormBody(post.body || '');
    setFormDueDate(post.dueDate || '');
    setEditorOpen(true);
  };

  const savePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const now = new Date().toISOString();

    if (editingPost) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === editingPost.id
            ? {
                ...p,
                type: formType,
                subject: formSubject.trim() || undefined,
                title: formTitle.trim(),
                body: formBody.trim() || undefined,
                dueDate: formDueDate || undefined,
                updatedAt: now,
              }
            : p,
        ),
      );
      showToast('Beitrag aktualisiert');
    } else {
      const created: BoardPost = {
        id: `local-${Date.now()}`,
        type: formType,
        subject: formSubject.trim() || undefined,
        title: formTitle.trim(),
        body: formBody.trim() || undefined,
        dueDate: formDueDate || undefined,
        openEdit: true,
        canEdit: true,
        createdAt: now,
        updatedAt: now,
        author: { nickname: session?.fullName.split(' ')[0] || 'Du', mine: true },
        attachments: [],
      };
      setPosts((prev) => [created, ...prev]);
      showToast('Beitrag erstellt');
    }
    setEditorOpen(false);
  };

  const deletePost = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    showToast('Beitrag entfernt');
  };

  const doneSet = useMemo(() => new Set(doneIds), [doneIds]);

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (filter === 'DONE') return doneSet.has(p.id);
      if (filter === 'ALL') return !doneSet.has(p.id);
      return p.type === filter && !doneSet.has(p.id);
    });
  }, [posts, filter, doneSet]);

  return (
    <div className="flex flex-col h-full">
      <div className="bg-[var(--surface)] border-b border-[var(--outline-variant)]/50 px-3 md:px-6 pt-2.5 pb-3 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setRoute('dashboard')}
                aria-label="Zurück"
                className="md:hidden p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface)] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">
                Schwarzes Brett
              </h1>
            </div>

            <div className="flex items-center gap-1">
              {stats && (
                <button
                  onClick={() => setStorageOpen(true)}
                  aria-label="Speicherplatz"
                  className="p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
                >
                  <HardDrive className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={loadBoard}
                disabled={loading}
                aria-label="Aktualisieren"
                className="p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={openCreate}
                aria-label="Neuer Beitrag"
                className="ml-1 px-3 py-1.5 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Neu
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'ALL', label: 'Alle' },
                { id: 'HOMEWORK', label: 'Hausaufgabe' },
                { id: 'EXAM', label: 'Prüfung' },
                { id: 'INFO', label: 'Info' },
                { id: 'FILE', label: 'Datei' },
                { id: 'DONE', label: `Erledigt (${doneIds.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  filter === f.id
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="max-w-6xl mx-auto space-y-3">
          {error && (
            <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-2xl p-3 text-xs">
              {error}
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-10 text-center mt-2">
              <MessageSquare className="w-10 h-10 mx-auto text-[#6A1B9A]/70 mb-2" />
              <p className="text-sm font-semibold text-[var(--on-surface)]">
                Keine Beiträge in dieser Ansicht
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((post) => {
              const meta = TYPE_META[post.type] || TYPE_META.INFO;
              const isDone = doneSet.has(post.id);

              return (
                <div
                  key={post.id}
                  className={`bg-[var(--surface)] rounded-2xl p-4 border border-[var(--outline-variant)]/50 shadow-xs flex flex-col justify-between space-y-2.5 ${
                    isDone ? 'opacity-65' : ''
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          {meta.label}
                        </span>
                        {post.subject && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--surface-variant)] text-[var(--on-surface)]">
                            {post.subject}
                          </span>
                        )}
                        {post.dueDate && (
                          <span className="text-[10px] font-semibold text-[var(--on-surface-variant)]">
                            Bis{' '}
                            {formatGermanDate(post.dueDate, { day: '2-digit', month: '2-digit' })}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {post.canEdit && (
                          <>
                            <button
                              onClick={() => openEdit(post)}
                              aria-label="Bearbeiten"
                              className="p-1.5 rounded-lg hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deletePost(post.id)}
                              aria-label="Löschen"
                              className="p-1.5 rounded-lg hover:bg-[var(--error-container)] text-[var(--error)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => toggleDone(post.id)}
                          aria-label={isDone ? 'Als offen markieren' : 'Erledigt'}
                          className="p-1 cursor-pointer"
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-5 h-5 text-[#2E7D32]" />
                          ) : (
                            <Circle className="w-5 h-5 text-[var(--on-surface-variant)]" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <h2
                        className={`text-sm font-bold text-[var(--on-surface)] ${
                          isDone ? 'line-through' : ''
                        }`}
                      >
                        {post.title}
                      </h2>
                      {post.body && (
                        <p className="text-xs text-[var(--on-surface-variant)] mt-1 leading-relaxed">
                          {post.body}
                        </p>
                      )}
                    </div>

                    {post.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {post.attachments.map((att) => (
                          <span
                            key={att.id}
                            onClick={() =>
                              showToast(`Anhang „${att.name}“ (${formatBytes(att.size)})`)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface-variant)]/50 text-[11px] font-medium text-[var(--on-surface)] cursor-pointer hover:bg-[var(--surface-variant)]"
                          >
                            <Paperclip className="w-3 h-3 text-[var(--primary)]" />
                            {att.name}
                            <span className="text-[var(--on-surface-variant)]">
                              ({formatBytes(att.size)})
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-[var(--on-surface-variant)] flex items-center justify-between pt-2 border-t border-[var(--outline-variant)]/30">
                    <span>
                      {post.author?.nickname || 'Klasse'}
                      {post.author?.mine ? ' (Du)' : ''}
                    </span>
                    <span>
                      {new Date(post.createdAt).toLocaleDateString('de-DE', {
                        day: '2-digit',
                        month: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {storageOpen && stats && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setStorageOpen(false)}
        >
          <div
            className="bg-[var(--surface)] w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-[var(--outline-variant)]/50 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                Klassen-Speicherplatz
              </h2>
              <button
                onClick={() => setStorageOpen(false)}
                className="p-1 rounded-xl hover:bg-[var(--surface-variant)]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[var(--on-surface-variant)]">
                <span>Belegt: {formatBytes(stats.usedBytes)}</span>
                <span>Kontingent: {formatBytes(stats.quotaBytes)}</span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--surface-variant)] overflow-hidden">
                <div
                  className="h-full bg-[var(--primary)] rounded-full"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((stats.usedBytes / Math.max(1, stats.quotaBytes)) * 100),
                    )}%`,
                  }}
                />
              </div>
            </div>
            <p className="text-xs text-[var(--on-surface-variant)]">
              Aktive Klassenmitglieder: <strong>{stats.activeMembers}</strong>
            </p>
          </div>
        </div>
      )}

      {editorOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditorOpen(false)}
        >
          <form
            onSubmit={savePost}
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--surface)] w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[var(--outline-variant)]/50 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                {editingPost ? 'Beitrag bearbeiten' : 'Neuer Beitrag'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 rounded-xl hover:bg-[var(--surface-variant)]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(['HOMEWORK', 'EXAM', 'INFO', 'FILE'] as BoardPostType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFormType(t)}
                  className={`py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                    formType === t
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)]'
                  }`}
                >
                  {TYPE_META[t].label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                placeholder="Fach (z.B. MAT)"
                className="bg-[var(--surface-variant)]/35 border border-[var(--outline)]/50 rounded-xl px-3 py-2 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
              />
              <input
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                className="bg-[var(--surface-variant)]/35 border border-[var(--outline)]/50 rounded-xl px-3 py-2 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Titel"
              className="w-full bg-[var(--surface-variant)]/35 border border-[var(--outline)]/50 rounded-xl px-3 py-2 text-sm text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
            />

            <textarea
              rows={3}
              value={formBody}
              onChange={(e) => setFormBody(e.target.value)}
              placeholder="Beschreibung oder Hinweise…"
              className="w-full bg-[var(--surface-variant)]/35 border border-[var(--outline)]/50 rounded-xl px-3 py-2 text-sm text-[var(--on-surface)] outline-none focus:border-[var(--primary)] resize-none"
            />

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold cursor-pointer"
            >
              {editingPost ? 'Speichern' : 'Veröffentlichen'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
