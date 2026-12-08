"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Plus,
  Upload,
  Share2,
  Trash2,
  Save,
  Check,
  AlertCircle,
  Users,
  FolderOpen,
  UserCheck,
  Download,
  Loader2,
  Menu,
  X,
  Eye,
  Archive,
} from "lucide-react";
import { Editor } from "./Editor";
import { ShareModal } from "./ShareModal";
import { PreviewModal } from "./PreviewModal";
import { htmlToMarkdown, slugifyFilename } from "@/lib/export";
import type { DocumentDTO, UserDTO } from "@/lib/types";

const STORAGE_USER_KEY = "ajaia_docs_active_user";
const STORAGE_DOC_KEY = "ajaia_docs_active_doc";

type SaveState = "saved" | "dirty" | "saving" | "error";

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString();
}

export function Workspace() {
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>("user-alice");
  const [ownedDocs, setOwnedDocs] = useState<DocumentDTO[]>([]);
  const [sharedDocs, setSharedDocs] = useState<DocumentDTO[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("<p></p>");
  const [saveState, setSaveState] = useState<SaveState>("saved");

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [livePeers, setLivePeers] = useState<
    Array<{ userId: string; name: string; email: string }>
  >([]);
  const [externalSyncVersion, setExternalSyncVersion] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveStateRef = useRef<SaveState>("saved");

  const allDocs = useMemo(
    () => [...ownedDocs, ...sharedDocs],
    [ownedDocs, sharedDocs]
  );

  const activeDoc = useMemo(
    () => allDocs.find((d) => d.id === activeDocId) || null,
    [allDocs, activeDocId]
  );

  const isOwner = activeDoc ? activeDoc.ownerId === activeUserId : false;
  const canEdit = activeDoc
    ? activeDoc.ownerId === activeUserId || activeDoc.sharedRole === "EDITOR"
    : false;

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) || null,
    [users, activeUserId]
  );

  useEffect(() => {
    saveStateRef.current = saveState;
  }, [saveState]);

  const selectDocument = useCallback((doc: DocumentDTO | null) => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }
    if (!doc) {
      setActiveDocId(null);
      setDraftTitle("");
      setDraftContent("<p></p>");
      setSaveState("saved");
      if (typeof window !== "undefined") {
        localStorage.removeItem(STORAGE_DOC_KEY);
      }
      return;
    }
    setActiveDocId(doc.id);
    setDraftTitle(doc.title);
    setDraftContent(doc.content);
    setSaveState("saved");
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_DOC_KEY, doc.id);
    }
  }, []);

  const loadWorkspace = useCallback(
    async (
      userId: string,
      preferredDocId?: string | null,
      showLoadingSpinner = true
    ) => {
      if (showLoadingSpinner) {
        setLoading(true);
        setBannerError(null);
      }
      try {
        const [usersRes, docsRes] = await Promise.all([
          fetch("/api/users"),
          fetch(`/api/documents?userId=${encodeURIComponent(userId)}`),
        ]);

        if (!usersRes.ok || !docsRes.ok) {
          throw new Error("Failed to load workspace data");
        }

        const usersData = await usersRes.json();
        const docsData = await docsRes.json();

        const loadedUsers: UserDTO[] = usersData.users || [];
        const loadedOwned: DocumentDTO[] = docsData.owned || [];
        const loadedShared: DocumentDTO[] = docsData.shared || [];

        setActiveUserId(userId);
        setUsers(loadedUsers);
        setOwnedDocs(loadedOwned);
        setSharedDocs(loadedShared);

        const combined = [...loadedOwned, ...loadedShared];
        const targetId =
          preferredDocId ??
          (typeof window !== "undefined"
            ? localStorage.getItem(STORAGE_DOC_KEY)
            : null);

        const matched =
          combined.find((d) => d.id === targetId) || combined[0] || null;
        selectDocument(matched);
      } catch (err) {
        console.error(err);
        setBannerError("Could not load documents. Check server & database.");
      } finally {
        setLoading(false);
      }
    },
    [selectDocument]
  );

  useEffect(() => {
    let cancelled = false;
    const savedUser =
      typeof window !== "undefined"
        ? localStorage.getItem(STORAGE_USER_KEY)
        : null;
    const initialUser = savedUser || "user-alice";

    async function bootstrapWorkspace() {
      try {
        const [usersRes, docsRes] = await Promise.all([
          fetch("/api/users"),
          fetch(`/api/documents?userId=${encodeURIComponent(initialUser)}`),
        ]);
        if (!usersRes.ok || !docsRes.ok) {
          throw new Error("Failed to load workspace data");
        }
        const usersData = await usersRes.json();
        const docsData = await docsRes.json();
        if (cancelled) return;

        const loadedUsers: UserDTO[] = usersData.users || [];
        const loadedOwned: DocumentDTO[] = docsData.owned || [];
        const loadedShared: DocumentDTO[] = docsData.shared || [];

        setActiveUserId(initialUser);
        setUsers(loadedUsers);
        setOwnedDocs(loadedOwned);
        setSharedDocs(loadedShared);

        const combined = [...loadedOwned, ...loadedShared];
        const targetId =
          typeof window !== "undefined"
            ? localStorage.getItem(STORAGE_DOC_KEY)
            : null;
        const matched =
          combined.find((d) => d.id === targetId) || combined[0] || null;
        selectDocument(matched);
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setBannerError("Could not load documents. Check server & database.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void bootstrapWorkspace();
    return () => {
      cancelled = true;
    };
  }, [selectDocument]);

  const saveDocument = useCallback(
    async (
      docId: string,
      titleToSave: string,
      contentToSave: string,
      userId: string
    ) => {
      setSaveState("saving");
      setBannerError(null);
      try {
        const res = await fetch(`/api/documents/${docId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            title: titleToSave,
            content: contentToSave,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSaveState("error");
          setBannerError(data.error || "Failed to save document");
          return;
        }

        const updated: DocumentDTO = data.document;
        setOwnedDocs((prev) =>
          prev.map((d) => (d.id === updated.id ? updated : d))
        );
        setSharedDocs((prev) =>
          prev.map((d) =>
            d.id === updated.id ? { ...updated, sharedRole: d.sharedRole } : d
          )
        );
        setSaveState("saved");
      } catch {
        setSaveState("error");
        setBannerError("Network error while saving changes");
      }
    },
    []
  );

  const scheduleAutosave = useCallback(
    (docId: string, nextTitle: string, nextContent: string) => {
      if (!canEdit) return;
      setSaveState("dirty");
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = setTimeout(() => {
        saveDocument(docId, nextTitle, nextContent, activeUserId);
      }, 1200);
    },
    [activeUserId, canEdit, saveDocument]
  );

  function handleTitleChange(nextTitle: string) {
    setDraftTitle(nextTitle);
    if (activeDoc) {
      scheduleAutosave(activeDoc.id, nextTitle, draftContent);
    }
  }

  function handleContentChange(nextContent: string) {
    setDraftContent(nextContent);
    if (activeDoc) {
      scheduleAutosave(activeDoc.id, draftTitle, nextContent);
    }
  }

  function handleManualSave() {
    if (!activeDoc || !canEdit) return;
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }
    saveDocument(activeDoc.id, draftTitle, draftContent, activeUserId);
  }

  async function handleUserSwitch(nextUserId: string) {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }
    setActiveUserId(nextUserId);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_USER_KEY, nextUserId);
    }
    setShareOpen(false);
    setBannerInfo(null);
    await loadWorkspace(nextUserId, activeDocId);
  }

  async function handleCreateDocument() {
    setBannerError(null);
    setBannerInfo(null);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Document",
          content: "<p></p>",
          ownerId: activeUserId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Failed to create document");
        return;
      }
      const created: DocumentDTO = data.document;
      setOwnedDocs((prev) => [created, ...prev]);
      selectDocument(created);
      setMobileSidebarOpen(false);
      setBannerInfo("Created new document.");
    } catch {
      setBannerError("Network error while creating document");
    }
  }

  async function handleDeleteDocument() {
    if (!activeDoc || !isOwner) return;
    const confirmed = window.confirm(
      `Delete "${activeDoc.title}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setBannerError(null);
    try {
      const res = await fetch(
        `/api/documents/${activeDoc.id}?userId=${encodeURIComponent(
          activeUserId
        )}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Failed to delete document");
        return;
      }

      const remainingOwned = ownedDocs.filter((d) => d.id !== activeDoc.id);
      setOwnedDocs(remainingOwned);
      const nextDoc = remainingOwned[0] || sharedDocs[0] || null;
      selectDocument(nextDoc);
      setBannerInfo(`Deleted "${activeDoc.title}".`);
    } catch {
      setBannerError("Network error while deleting document");
    }
  }

  async function handleFileUpload(file: File) {
    setUploading(true);
    setBannerError(null);
    setBannerInfo(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("ownerId", activeUserId);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Failed to import file");
        return;
      }

      const created: DocumentDTO = data.document;
      setOwnedDocs((prev) => [created, ...prev]);
      selectDocument(created);
      setMobileSidebarOpen(false);
      setBannerInfo(`Imported "${file.name}" into an editable document.`);
    } catch {
      setBannerError("Network error while uploading file");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleExportMarkdown() {
    if (!activeDoc) return;
    const md = htmlToMarkdown(draftTitle || activeDoc.title, draftContent);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugifyFilename(draftTitle || "document")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDownloadAll() {
    setDownloadingAll(true);
    setBannerError(null);
    try {
      const res = await fetch(
        `/api/documents/export?userId=${encodeURIComponent(activeUserId)}`
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setBannerError(err.error || "Failed to download archive");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ajaia-docs-${slugifyFilename(activeUserId)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setBannerInfo("Downloaded all accessible documents as a ZIP archive.");
    } catch {
      setBannerError("Network error while exporting all documents");
    } finally {
      setDownloadingAll(false);
    }
  }

  const refreshActiveAfterShare = async () => {
    await loadWorkspace(activeUserId, activeDocId);
  };

  // Real-time Server-Sent Events (SSE) subscription for live sync & presence
  useEffect(() => {
    if (!activeDocId || !activeUserId) return;

    const url = `/api/documents/${encodeURIComponent(
      activeDocId
    )}/events?userId=${encodeURIComponent(activeUserId)}`;
    const es = new EventSource(url);

    es.onopen = () => {
      setLiveConnected(true);
    };

    es.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data) as {
          type: string;
          updatedBy?: string;
          title?: string;
          content?: string;
          updatedAt?: string;
          activeUsers?: Array<{ userId: string; name: string; email: string }>;
        };

        if (event.type === "presence" && Array.isArray(event.activeUsers)) {
          setLivePeers(
            event.activeUsers.filter((u) => u.userId !== activeUserId)
          );
        } else if (
          event.type === "document-updated" &&
          event.updatedBy !== activeUserId
        ) {
          if (saveStateRef.current !== "dirty") {
            if (typeof event.title === "string") setDraftTitle(event.title);
            if (typeof event.content === "string") setDraftContent(event.content);
            setExternalSyncVersion((v) => v + 1);
            setOwnedDocs((prev) =>
              prev.map((d) =>
                d.id === activeDocId
                  ? {
                      ...d,
                      title: event.title ?? d.title,
                      content: event.content ?? d.content,
                      updatedAt: event.updatedAt ?? d.updatedAt,
                    }
                  : d
              )
            );
            setSharedDocs((prev) =>
              prev.map((d) =>
                d.id === activeDocId
                  ? {
                      ...d,
                      title: event.title ?? d.title,
                      content: event.content ?? d.content,
                      updatedAt: event.updatedAt ?? d.updatedAt,
                    }
                  : d
              )
            );
          } else {
            setBannerInfo(
              "A teammate saved changes to this document. Save or reload to sync."
            );
          }
        } else if (
          event.type === "shares-updated" &&
          event.updatedBy !== activeUserId
        ) {
          void loadWorkspace(activeUserId, activeDocId, false);
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };

    es.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      es.close();
      setLiveConnected(false);
      setLivePeers([]);
    };
  }, [activeDocId, activeUserId, loadWorkspace]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      {/* Top Application Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 shadow-2xs print:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle document sidebar"
          >
            {mobileSidebarOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <FileText className="h-5 w-5" />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-bold tracking-tight text-slate-900">
                Ajaia Docs
              </div>
              <div className="text-[11px] text-slate-500">
                Collaborative Editor
              </div>
            </div>
          </div>

          {activeDoc && (
            <div className="flex min-w-0 items-center gap-2 border-l border-slate-200 pl-3">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => handleTitleChange(e.target.value)}
                onBlur={() => {
                  if (saveState === "dirty") handleManualSave();
                }}
                disabled={!canEdit}
                aria-label="Document title"
                placeholder="Untitled Document"
                className="w-40 truncate rounded-md border border-transparent px-2 py-1 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-indigo-400 focus:bg-slate-50 focus:outline-none disabled:cursor-default disabled:hover:border-transparent sm:w-64 md:w-80"
              />

              {isOwner ? (
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 md:inline-flex">
                  Owner
                </span>
              ) : (
                <span
                  className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium md:inline-flex ${
                    canEdit
                      ? "border-blue-200 bg-blue-50 text-blue-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  Shared · {canEdit ? "Editor" : "Viewer"}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {activeDoc && (
            <>
              <div
                className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 lg:inline-flex"
                title={
                  liveConnected
                    ? "Real-time SSE sync connected"
                    : "Connecting live sync..."
                }
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    liveConnected ? "bg-emerald-500 animate-pulse" : "bg-slate-300"
                  }`}
                />
                <span>
                  {livePeers.length > 0
                    ? `Live · ${livePeers
                        .map((p) => p.name.split(" (")[0])
                        .join(", ")} here`
                    : liveConnected
                    ? "Live"
                    : "Connecting"}
                </span>
              </div>

              {canEdit && (
                <div className="hidden items-center gap-2 xl:flex">
                  <span
                    className={`inline-flex items-center gap-1 text-xs ${
                      saveState === "error"
                        ? "text-red-600"
                        : saveState === "dirty"
                        ? "text-amber-600"
                        : "text-slate-400"
                    }`}
                  >
                    {saveState === "saving" && (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Saving...
                      </>
                    )}
                    {saveState === "saved" && (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Saved
                      </>
                    )}
                    {saveState === "dirty" && "Unsaved changes"}
                    {saveState === "error" && "Save failed"}
                  </span>
                </div>
              )}

              {canEdit && (
                <button
                  type="button"
                  onClick={handleManualSave}
                  disabled={saveState === "saving"}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  title="Save document (Ctrl/Cmd + S)"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Save</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title="Preview document & Print / Save as PDF"
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </button>

              <button
                type="button"
                onClick={handleExportMarkdown}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 md:inline-flex"
                title="Export document as Markdown (.md)"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.md</span>
              </button>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-indigo-700"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
                {activeDoc.shares.length > 0 && (
                  <span className="rounded-full bg-indigo-500 px-1.5 py-0.2 text-[10px]">
                    {activeDoc.shares.length}
                  </span>
                )}
              </button>

              {isOwner && (
                <button
                  type="button"
                  onClick={handleDeleteDocument}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Delete document"
                  aria-label="Delete document"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </>
          )}

          {/* Active User Switcher */}
          <div className="ml-1 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <UserCheck className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            <label htmlFor="active-user-select" className="sr-only">
              Active User
            </label>
            <select
              id="active-user-select"
              value={activeUserId}
              onChange={(e) => handleUserSwitch(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
              title="Switch active seeded account to test ownership & sharing"
            >
              {users.length > 0 ? (
                users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))
              ) : (
                <option value="user-alice">Alice Chen (Owner)</option>
              )}
            </select>
          </div>
        </div>
      </header>

      {/* Alert / Feedback Banner */}
      {(bannerError || bannerInfo) && (
        <div
          className={`flex items-center justify-between px-4 py-2 text-xs font-medium ${
            bannerError
              ? "border-b border-red-200 bg-red-50 text-red-700"
              : "border-b border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerError ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <Check className="h-4 w-4 shrink-0" />
            )}
            <span>{bannerError || bannerInfo}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setBannerError(null);
              setBannerInfo(null);
            }}
            className="rounded px-2 py-0.5 hover:bg-black/5"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split Body */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden print:hidden">
        {/* Left Document Sidebar */}
        <aside
          className={`${
            mobileSidebarOpen
              ? "fixed inset-y-16 left-0 z-30 flex"
              : "hidden lg:flex"
          } w-76 shrink-0 flex-col border-r border-slate-200 bg-white`}
        >
          <div className="space-y-3 border-b border-slate-100 p-4">
            <button
              type="button"
              onClick={handleCreateDocument}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>New Document</span>
            </button>

            {/* File Import Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFileUpload(dropped);
              }}
              className={`rounded-xl border border-dashed p-3 text-center transition ${
                dragActive
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-slate-300 bg-slate-50/70 hover:border-slate-400"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.docx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>
                  {uploading ? "Importing file..." : "Import File as Document"}
                </span>
              </button>
              <p className="mt-1 text-[11px] text-slate-500">
                Supports <span className="font-mono">.txt</span>,{" "}
                <span className="font-mono">.md</span>,{" "}
                <span className="font-mono">.docx</span> (max 5 MB)
              </p>
            </div>
          </div>

          {/* Document Lists */}
          <div className="flex-1 space-y-6 overflow-y-auto p-4">
            {/* Owned Documents */}
            <section>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <FolderOpen className="h-3.5 w-3.5" />
                  Owned by Me ({ownedDocs.length})
                </h2>
              </div>
              {loading ? (
                <div className="space-y-2">
                  <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
                </div>
              ) : ownedDocs.length === 0 ? (
                <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-400">
                  No documents owned yet. Create or import one above.
                </p>
              ) : (
                <ul className="space-y-1">
                  {ownedDocs.map((doc) => {
                    const selected = doc.id === activeDocId;
                    return (
                      <li key={doc.id}>
                        <button
                          type="button"
                          onClick={() => {
                            selectDocument(doc);
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                            selected
                              ? "bg-indigo-50 text-indigo-950 ring-1 ring-indigo-200"
                              : "text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium">
                              {doc.title}
                            </span>
                            {doc.shares.length > 0 && (
                              <span
                                className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700"
                                title={`Shared with ${doc.shares.length} teammate(s)`}
                              >
                                {doc.shares.length} shared
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            Updated {formatRelativeTime(doc.updatedAt)}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Shared With Me */}
            <section>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Users className="h-3.5 w-3.5" />
                  Shared with Me ({sharedDocs.length})
                </h2>
              </div>
              {!loading && sharedDocs.length === 0 ? (
                <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-400">
                  No shared documents for {activeUser?.name.split(" (")[0] || "this user"} yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {sharedDocs.map((doc) => {
                    const selected = doc.id === activeDocId;
                    const roleLabel =
                      doc.sharedRole === "EDITOR" ? "Editor" : "Viewer";
                    return (
                      <li key={doc.id}>
                        <button
                          type="button"
                          onClick={() => {
                            selectDocument(doc);
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                            selected
                              ? "border-blue-300 bg-blue-50/70 text-slate-900"
                              : "border-slate-200/80 bg-slate-50/50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium">
                              {doc.title}
                            </span>
                            <span
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                doc.sharedRole === "EDITOR"
                                  ? "bg-blue-100 text-blue-700"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {roleLabel}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-500">
                            Owner: {doc.owner.name.split(" (")[0]}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-2 border-t border-slate-100 bg-slate-50 px-4 py-3 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={downloadingAll || allDocs.length === 0}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-100 disabled:opacity-50"
              title="Download all owned and shared documents as a ZIP archive (.md, .html, .txt)"
            >
              {downloadingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Archive className="h-3.5 w-3.5 text-indigo-600" />
              )}
              <span>
                {downloadingAll
                  ? "Packaging ZIP..."
                  : `Download All (${allDocs.length}) .zip`}
              </span>
            </button>
            <div>
              Signed in as{" "}
              <span className="font-semibold text-slate-700">
                {activeUser?.email || "alice@ajaia.ai"}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Document Canvas */}
        <main className="flex-1 overflow-y-auto bg-slate-100/70">
          {loading ? (
            <div className="mx-auto max-w-4xl p-10">
              <div className="h-96 animate-pulse rounded-xl bg-white shadow-xs" />
            </div>
          ) : activeDoc ? (
            <Editor
              documentId={activeDoc.id}
              initialContent={draftContent}
              externalSyncVersion={externalSyncVersion}
              editable={canEdit}
              onChange={handleContentChange}
              onSaveShortcut={handleManualSave}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs max-w-md">
                <FileText className="mx-auto h-10 w-10 text-indigo-500" />
                <h2 className="mt-4 text-lg font-semibold text-slate-900">
                  No document selected
                </h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Create a blank rich-text document or import an existing{" "}
                  <code>.txt</code>, <code>.md</code>, or <code>.docx</code> file.
                </p>
                <button
                  type="button"
                  onClick={handleCreateDocument}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  Create Document
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Share Modal */}
      {shareOpen && activeDoc && (
        <ShareModal
          document={activeDoc}
          users={users}
          currentUserId={activeUserId}
          onClose={() => setShareOpen(false)}
          onUpdated={refreshActiveAfterShare}
        />
      )}

      {/* Preview & Export Modal */}
      {previewOpen && activeDoc && (
        <PreviewModal
          document={activeDoc}
          title={draftTitle}
          content={draftContent}
          isOwner={isOwner}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
