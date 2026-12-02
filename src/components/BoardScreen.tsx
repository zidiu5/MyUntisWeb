import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Download,
  HardDrive,
  ImagePlus,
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
import {
  fetchBoard,
  fetchBoardAttachmentBlob,
  isImageAttachment,
  localPrefs,
  resolveBoardAttachmentSrc,
} from '../services/untisApi';
import {
  BoardAttachment,
  BoardContext,
  BoardPost,
  BoardPostType,
  BoardStats,
} from '../types/untis';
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

function isUsableStaticPreview(url?: string): url is string {
  if (!url) return false;
  return (
    url.startsWith('data:image/') ||
    url.startsWith('blob:') ||
    url.startsWith('/assets/') ||
    (/^https?:\/\//i.test(url) && !/^https?:\/\/board\.zidiu1\.com/i.test(url))
  );
}

export function BoardScreen() {
  const { session, setRoute, showToast } = useApp();
  const [posts, setPosts] = useState<BoardPost[]>([]);
  const [stats, setStats] = useState<BoardStats | null>(null);
  const [boardContext, setBoardContext] = useState<BoardContext | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>(() =>
    session ? localPrefs.getBoardDoneIds(session.accountId) : [],
  );
  const [filter, setFilter] = useState<BoardFilter>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline image URL cache & loading states
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [loadingImageIds, setLoadingImageIds] = useState<Record<string, boolean>>({});
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name: string; size: number } | null>(
    null,
  );
  const createdObjectUrlsRef = useRef<string[]>([]);
  const attemptedImageIdsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);
  const boardGenerationRef = useRef(0);

  const [storageOpen, setStorageOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BoardPost | null>(null);
  const [formType, setFormType] = useState<BoardPostType>('INFO');
  const [formSubject, setFormSubject] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formAttachments, setFormAttachments] = useState<BoardAttachment[]>([]);
  const [localAddedBytes, setLocalAddedBytes] = useState(0);

  // Track mount lifetime (StrictMode-safe) and revoke created object URLs on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const url of createdObjectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      createdObjectUrlsRef.current = [];
    };
  }, []);

  const loadBoard = useCallback(async () => {
    if (!session) return;
    boardGenerationRef.current += 1;
    const gen = boardGenerationRef.current;
    setLoading(true);
    setError(null);
    attemptedImageIdsRef.current.clear();
    setLoadingImageIds({});
    setFailedImageIds({});
    try {
      const res = await fetchBoard(session);
      if (!mountedRef.current || boardGenerationRef.current !== gen) return;
      setPosts(res.posts);
      setStats(res.stats);
      setBoardContext(res.context);
      setLocalAddedBytes(0);
      setDoneIds(localPrefs.getBoardDoneIds(session.accountId));
    } catch (e: unknown) {
      if (!mountedRef.current || boardGenerationRef.current !== gen) return;
      setError(e instanceof Error ? e.message : 'Schwarzes Brett konnte nicht geladen werden');
    } finally {
      if (mountedRef.current && boardGenerationRef.current === gen) {
        setLoading(false);
      }
    }
  }, [session]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    if (!lightboxImage && !storageOpen && !editorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxImage) setLightboxImage(null);
      else if (storageOpen) setStorageOpen(false);
      else if (editorOpen) setEditorOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage, storageOpen, editorOpen]);

  // Preload all image attachments inline as soon as posts & context arrive
  useEffect(() => {
    if (!boardContext || posts.length === 0) return;

    const gen = boardGenerationRef.current;
    const toFetch: { postId: string; att: BoardAttachment }[] = [];
    for (const post of posts) {
      for (const att of post.attachments) {
        if (
          isImageAttachment(att) &&
          !isUsableStaticPreview(att.previewUrl) &&
          !attemptedImageIdsRef.current.has(att.id)
        ) {
          attemptedImageIdsRef.current.add(att.id);
          toFetch.push({ postId: post.id, att });
        }
      }
    }
    if (toFetch.length === 0) return;

    setLoadingImageIds((prev) => {
      const next = { ...prev };
      for (const item of toFetch) next[item.att.id] = true;
      return next;
    });

    for (const { postId, att } of toFetch) {
      resolveBoardAttachmentSrc(boardContext, postId, att)
        .then((resolved) => {
          if (!mountedRef.current || boardGenerationRef.current !== gen) {
            if (resolved?.isObjectUrl) URL.revokeObjectURL(resolved.src);
            return;
          }
          if (resolved) {
            if (resolved.isObjectUrl) createdObjectUrlsRef.current.push(resolved.src);
            setImageUrls((prev) => ({ ...prev, [att.id]: resolved.src }));
          } else {
            setFailedImageIds((prev) => ({ ...prev, [att.id]: true }));
          }
        })
        .catch(() => {
          if (!mountedRef.current || boardGenerationRef.current !== gen) return;
          setFailedImageIds((prev) => ({ ...prev, [att.id]: true }));
        })
        .finally(() => {
          if (!mountedRef.current || boardGenerationRef.current !== gen) return;
          setLoadingImageIds((prev) => {
            if (!prev[att.id]) return prev;
            const next = { ...prev };
            delete next[att.id];
            return next;
          });
        });
    }
  }, [posts, boardContext]);

  const handleDownloadAttachment = async (postId: string, att: BoardAttachment) => {
    const directUrl =
      imageUrls[att.id] || (isUsableStaticPreview(att.previewUrl) ? att.previewUrl : undefined);
    if (directUrl) {
      const a = document.createElement('a');
      a.href = directUrl;
      a.download = att.name;
      a.click();
      return;
    }
    if (!boardContext) {
      showToast(`Demo-Anhang „${att.name}“ (${formatBytes(att.size)})`);
      return;
    }
    const blob = await fetchBoardAttachmentBlob(boardContext, postId, att);
    if (!blob) {
      showToast(`Anhang „${att.name}“ konnte nicht geladen werden`);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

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
    setFormAttachments([]);
    setEditorOpen(true);
  };

  const openEdit = (post: BoardPost) => {
    setEditingPost(post);
    setFormType(post.type);
    setFormSubject(post.subject || '');
    setFormTitle(post.title);
    setFormBody(post.body || '');
    setFormDueDate(post.dueDate || '');
    setFormAttachments(post.attachments || []);
    setEditorOpen(true);
  };

  const handleLocalImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const objUrl = URL.createObjectURL(file);
      createdObjectUrlsRef.current.push(objUrl);
      setFormAttachments((prev) => [
        ...prev,
        {
          id: `local-att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mime: file.type || 'image/png',
          size: file.size,
          previewUrl: objUrl,
        },
      ]);
    });
    e.target.value = '';
  };

  const savePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const now = new Date().toISOString();

    if (editingPost) {
      const prevBytes = editingPost.attachments.reduce((s, a) => s + a.size, 0);
      const nextBytes = formAttachments.reduce((s, a) => s + a.size, 0);
      setLocalAddedBytes((b) => b + (nextBytes - prevBytes));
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
                attachments: formAttachments,
                updatedAt: now,
              }
            : p,
        ),
      );
      showToast('Beitrag aktualisiert');
    } else {
      const added = formAttachments.reduce((s, a) => s + a.size, 0);
      setLocalAddedBytes((b) => b + added);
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
        attachments: formAttachments,
      };
      setPosts((prev) => [created, ...prev]);
      showToast('Beitrag erstellt');
    }
    setEditorOpen(false);
  };

  const deletePost = (id: string) => {
    const target = posts.find((p) => p.id === id);
    if (target) {
      const removedBytes = target.attachments.reduce((s, a) => s + a.size, 0);
      setLocalAddedBytes((b) => Math.max(-statsUsedBase, b - removedBytes));
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    showToast('Beitrag entfernt');
  };

  const statsUsedBase = stats?.usedBytes ?? 0;
  const effectiveUsedBytes = Math.max(0, statsUsedBase + localAddedBytes);
  const quotaBytes = Math.max(1, stats?.quotaBytes ?? 1);
  const remainingBytes = Math.max(0, quotaBytes - effectiveUsedBytes);
  const usedPct = Math.min(100, Math.round((effectiveUsedBytes / quotaBytes) * 100));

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
            {stats && (
              <button
                onClick={() => setStorageOpen(true)}
                aria-label="Speicherplatz"
                className="p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface-variant)] cursor-pointer"
              >
                <HardDrive className="w-4 h-4" />
              </button>
            )}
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

      {/* Always-visible Remaining Storage Info Strip */}
      {stats && (
        <button
          type="button"
          onClick={() => setStorageOpen(true)}
          className="w-full text-left bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] px-4 py-3 hover:border-[var(--primary)]/50 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--on-surface)] tabular-nums">
                Noch {formatBytes(remainingBytes)} verfügbar
              </div>
              <div className="text-[11px] text-[var(--on-surface-variant)] tabular-nums">
                {formatBytes(effectiveUsedBytes)} von {formatBytes(stats.quotaBytes)} belegt ({usedPct} %) ·{' '}
                {stats.activeMembers} aktive Mitglieder
              </div>
            </div>
          </div>

          <div className="w-full sm:w-52 shrink-0 space-y-1">
            <div className="h-2 rounded-full bg-[var(--surface-variant)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${usedPct}%`,
                  backgroundColor:
                    usedPct >= 90 ? '#DC2626' : usedPct >= 75 ? '#D97706' : 'var(--primary)',
                }}
              />
            </div>
          </div>
        </button>
      )}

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
          const imageAttachments = post.attachments.filter(isImageAttachment);
          const fileAttachments = post.attachments.filter((att) => !isImageAttachment(att));

          return (
            <div
              key={post.id}
              className={`bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)] flex flex-col justify-between space-y-3 ${
                isDone ? 'opacity-65' : ''
              }`}
            >
              <div className="space-y-2.5">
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

                {/* Inline Loaded Images */}
                {imageAttachments.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {imageAttachments.map((att) => {
                      const resolvedSrc =
                        imageUrls[att.id] ||
                        (isUsableStaticPreview(att.previewUrl) ? att.previewUrl : undefined);
                      const isLoadingImg = loadingImageIds[att.id];
                      const hasFailed = failedImageIds[att.id];

                      return (
                        <div
                          key={att.id}
                          className="rounded-xl border border-[var(--outline-variant)] bg-[var(--bg)] overflow-hidden"
                        >
                          {resolvedSrc && !hasFailed ? (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxImage({ src: resolvedSrc, name: att.name, size: att.size })
                              }
                              className="w-full block cursor-zoom-in bg-[var(--surface-variant)]/30"
                              title="Bild vergrößern"
                            >
                              <img
                                src={resolvedSrc}
                                alt={att.name}
                                onError={() =>
                                  setFailedImageIds((prev) => ({ ...prev, [att.id]: true }))
                                }
                                className="w-full max-h-56 object-contain mx-auto block"
                              />
                            </button>
                          ) : isLoadingImg ? (
                            <div className="h-36 flex items-center justify-center text-xs text-[var(--on-surface-variant)]">
                              Bild wird geladen…
                            </div>
                          ) : (
                            <div className="px-3 py-4 flex items-center justify-between gap-2 text-xs text-[var(--on-surface-variant)]">
                              <span>Vorschau nicht verfügbar</span>
                              <button
                                type="button"
                                onClick={() => handleDownloadAttachment(post.id, att)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--outline-variant)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--on-surface)] cursor-pointer hover:border-[var(--primary)]"
                              >
                                <Download className="w-3 h-3" />
                                Laden
                              </button>
                            </div>
                          )}

                          <div className="px-3 py-1.5 border-t border-[var(--outline-variant)] flex items-center justify-between gap-2 text-[11px] text-[var(--on-surface-variant)]">
                            <span className="truncate font-medium text-[var(--on-surface)]">
                              {att.name}
                            </span>
                            <span className="tabular-nums shrink-0">{formatBytes(att.size)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Non-Image File Attachments */}
                {fileAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {fileAttachments.map((att) => (
                      <button
                        type="button"
                        key={att.id}
                        onClick={() => handleDownloadAttachment(post.id, att)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--outline-variant)] bg-[var(--bg)] text-[11px] font-medium text-[var(--on-surface)] cursor-pointer hover:border-[var(--primary)]"
                      >
                        <Paperclip className="w-3 h-3 text-[var(--primary)]" />
                        <span>{att.name}</span>
                        <span className="text-[var(--on-surface-variant)] tabular-nums">
                          ({formatBytes(att.size)})
                        </span>
                        <Download className="w-3 h-3 text-[var(--on-surface-variant)]" />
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

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--outline-variant)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[var(--on-surface)] truncate">
                  {lightboxImage.name}
                </div>
                <div className="text-xs text-[var(--on-surface-variant)] tabular-nums">
                  {formatBytes(lightboxImage.size)}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxImage.src}
                  download={lightboxImage.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--outline-variant)] text-xs font-semibold text-[var(--on-surface)] hover:bg-[var(--surface-variant)]/50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Herunterladen
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="p-1.5 rounded-lg hover:bg-[var(--surface-variant)]/60 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-[var(--bg)] flex justify-center">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.name}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Storage Detail Modal */}
      {storageOpen && stats && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setStorageOpen(false)}
        >
          <div
            className="bg-[var(--surface)] w-full max-w-sm rounded-2xl p-5 shadow-2xl border border-[var(--outline-variant)] space-y-4"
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

            <div className="rounded-xl bg-[var(--bg)] border border-[var(--outline-variant)] p-3.5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[var(--on-surface-variant)]">Noch verfügbar</span>
                <span className="text-lg font-extrabold text-[var(--primary)] font-mono-tabular">
                  {formatBytes(remainingBytes)}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--surface-variant)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${usedPct}%`,
                    backgroundColor:
                      usedPct >= 90 ? '#DC2626' : usedPct >= 75 ? '#D97706' : 'var(--primary)',
                  }}
                />
              </div>
              <div className="flex justify-between text-xs text-[var(--on-surface-variant)] tabular-nums">
                <span>Belegt: {formatBytes(effectiveUsedBytes)} ({usedPct} %)</span>
                <span>Gesamt: {formatBytes(stats.quotaBytes)}</span>
              </div>
            </div>

            <div className="text-xs text-[var(--on-surface-variant)] tabular-nums flex items-center justify-between">
              <span>Aktive Klassenmitglieder</span>
              <strong className="text-[var(--on-surface)]">{stats.activeMembers}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Post Editor Modal */}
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

            <div className="space-y-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)] text-xs font-medium text-[var(--on-surface)] hover:border-[var(--primary)] cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>Bild anhängen</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleLocalImagePick}
                  className="hidden"
                />
              </label>

              {formAttachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {formAttachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--outline-variant)] bg-[var(--bg)] text-[11px]"
                    >
                      <span className="truncate max-w-36">{att.name}</span>
                      <span className="text-[var(--on-surface-variant)] tabular-nums">
                        ({formatBytes(att.size)})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormAttachments((prev) => prev.filter((x) => x.id !== att.id))
                        }
                        className="text-[var(--on-surface-variant)] hover:text-[var(--error)] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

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
