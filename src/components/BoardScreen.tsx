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
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchBoard, localPrefs } from '../services/untisApi';
import { BoardPost, BoardPostType, BoardStats } from '../types/untis';
import { formatGermanDate } from '../utils/dates';

type BoardFilter = 'ALL' | BoardPostType | 'DONE';

const TYPE_META: Record<BoardPostType, { label: string; color: string }> = {
  HOMEWORK: { label: 'Hausaufgabe', color: '#16A34A' },
  EXAM: { label: 'Prüfung', color: '#DC2626' },
  INFO: { label: 'Info', color: '#1D4ED8' },
  FILE: { label: 'Datei', color: '#7C3AED' },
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
  const [search, setSearch] = useState('');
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
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter === 'DONE' && !doneSet.has(p.id)) return false;
      if (filter === 'ALL' && doneSet.has(p.id)) return false;
      if (filter !== 'ALL' && filter !== 'DONE' && (p.type !== filter || doneSet.has(p.id))) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.body || ''} ${p.subject || ''} ${p.author?.nickname || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, filter, search, doneSet]);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRoute('dashboard')}
              aria-label="Zurück"
              className="md:hidden p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">
                Schwarzes Brett
              </h1>
              <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
                {posts.length} Beiträge · {doneIds.length} erledigt
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <button
              onClick={loadBoard}
              disabled={loading}
              aria-label="Aktualisieren"
              className="p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface-variant)] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={openCreate}
              className="px-3 py-2 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Neu
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-52">
            <Search className="w-3.5 h-3.5 text-[var(--on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Beiträge durchsuchen…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="inline-flex bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)] overflow-x-auto">
            {(
              [
                { id: 'ALL', label: 'Offen' },
                { id: 'HOMEWORK', label: 'Aufgabe' },
                { id: 'EXAM', label: 'Prüfung' },
                { id: 'INFO', label: 'Info' },
                { id: 'FILE', label: 'Datei' },
                { id: 'DONE', label: `Erledigt (${doneIds.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  filter === f.id
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2">
            {stats && (
              <button
                onClick={() => setStorageOpen(true)}
                aria-label="Speicherplatz"
                className="p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] hover:bg-[var(--surface-variant)]/40 text-[var(--on-surface-variant)] cursor-pointer"
              >
                <HardDrive className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={loadBoard}
              disabled={loading}
              aria-label="Aktualisieren"
              className="p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] hover:bg-[var(--surface-variant)]/40 text-[var(--on-surface-variant)] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={openCreate}
              className="px-3.5 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Neuer Beitrag
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-xl p-3 text-xs">
          {error}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-10 text-center">
          <MessageSquare className="w-9 h-9 mx-auto text-[var(--secondary)]/70 mb-2" />
          <p className="text-sm font-semibold text-[var(--on-surface)]">
            Keine Beiträge in dieser Ansicht
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtered.map((post) => {
          const meta = TYPE_META[post.type] || TYPE_META.INFO;
          const isDone = doneSet.has(post.id);

          return (
            <div
              key={post.id}
              className={`bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)] flex flex-col justify-between space-y-3 ${
                isDone ? 'opacity-65' : ''
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <span className="font-bold" style={{ color: meta.color }}>
                      {meta.label}
                    </span>
                    {post.subject && (
                      <>
                        <span className="text-[var(--outline)]">·</span>
                        <span className="font-semibold text-[var(--on-surface)]">
                          {post.subject}
                        </span>
                      </>
                    )}
                    {post.dueDate && (
                      <>
                        <span className="text-[var(--outline)]">·</span>
                        <span className="text-[var(--on-surface-variant)] tabular-nums">
                          Bis {formatGermanDate(post.dueDate, { day: '2-digit', month: '2-digit' })}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {post.canEdit && (
                      <>
                        <button
                          onClick={() => openEdit(post)}
                          aria-label="Bearbeiten"
                          className="p-1 rounded-md hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deletePost(post.id)}
                          aria-label="Löschen"
                          className="p-1 rounded-md hover:bg-[var(--error-container)] text-[var(--error)] cursor-pointer"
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
                        <CheckCircle2 className="w-4.5 h-4.5 text-[#16A34A]" />
                      ) : (
                        <Circle className="w-4.5 h-4.5 text-[var(--on-surface-variant)]" />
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
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {post.attachments.map((att) => (
                      <button
                        type="button"
                        key={att.id}
                        onClick={() =>
                          showToast(`Anhang „${att.name}“ (${formatBytes(att.size)})`)
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--outline-variant)] bg-[var(--bg)] text-[11px] font-medium text-[var(--on-surface)] cursor-pointer hover:border-[var(--primary)]"
                      >
                        <Paperclip className="w-3 h-3 text-[var(--primary)]" />
                        {att.name}
                        <span className="text-[var(--on-surface-variant)] tabular-nums">
                          ({formatBytes(att.size)})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="text-[11px] text-[var(--on-surface-variant)] flex items-center justify-between pt-2.5 border-t border-[var(--outline-variant)]">
                <span>
                  {post.author?.nickname || 'Klasse'}
                  {post.author?.mine ? ' (Du)' : ''}
                </span>
                <span className="tabular-nums">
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

      {storageOpen && stats && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setStorageOpen(false)}
        >
          <div
            className="bg-[var(--surface)] w-full max-w-sm rounded-2xl p-5 shadow-2xl border border-[var(--outline-variant)] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                Klassen-Speicherplatz
              </h2>
              <button
                onClick={() => setStorageOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--surface-variant)]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[var(--on-surface-variant)] tabular-nums">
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
            <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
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
            className="bg-[var(--surface)] w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl border border-[var(--outline-variant)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                {editingPost ? 'Beitrag bearbeiten' : 'Neuer Beitrag'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--surface-variant)]/60 cursor-pointer"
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
                  className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    formType === t
                      ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                      : 'bg-[var(--surface-variant)]/70 text-[var(--on-surface-variant)]'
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
                className="bg-[var(--bg)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
              />
              <input
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                className="bg-[var(--bg)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Titel"
              className="w-full bg-[var(--bg)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
            />

            <textarea
              rows={3}
              value={formBody}
              onChange={(e) => setFormBody(e.target.value)}
              placeholder="Beschreibung oder Hinweise…"
              className="w-full bg-[var(--bg)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm text-[var(--on-surface)] outline-none focus:border-[var(--primary)] resize-none"
            />

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold cursor-pointer"
            >
              {editingPost ? 'Speichern' : 'Veröffentlichen'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
