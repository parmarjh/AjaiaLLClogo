"use client";

import React from "react";
import { X, Printer, Download, FileText } from "lucide-react";
import type { DocumentDTO } from "@/lib/types";
import {
  htmlToMarkdown,
  htmlToPlainText,
  slugifyFilename,
  wrapStandaloneHtml,
} from "@/lib/export";

interface PreviewModalProps {
  document: DocumentDTO;
  title: string;
  content: string;
  isOwner: boolean;
  onClose: () => void;
}

function triggerDownload(filename: string, mimeType: string, data: string) {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PreviewModal({
  document,
  title,
  content,
  isOwner,
  onClose,
}: PreviewModalProps) {
  const displayTitle = title.trim() || document.title || "Untitled Document";
  const slug = slugifyFilename(displayTitle);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/50 backdrop-blur-xs print:static print:bg-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
    >
      {/* Top Preview Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3 shadow-xs print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileText className="h-5 w-5 text-indigo-600 shrink-0" />
          <div className="min-w-0">
            <h2
              id="preview-modal-title"
              className="truncate text-sm font-semibold text-slate-900"
            >
              Preview: {displayTitle}
            </h2>
            <p className="text-xs text-slate-500">
              Owner: {document.owner.name} ·{" "}
              {isOwner
                ? "Owner"
                : document.sharedRole === "EDITOR"
                ? "Shared Editor"
                : "Shared Viewer"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `${slug}.md`,
                "text/markdown;charset=utf-8",
                htmlToMarkdown(displayTitle, content)
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.md</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `${slug}.html`,
                "text/html;charset=utf-8",
                wrapStandaloneHtml(displayTitle, content)
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.html</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `${slug}.txt`,
                "text/plain;charset=utf-8",
                htmlToPlainText(displayTitle, content)
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.txt</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Printable Preview Sheet */}
      <div className="flex-1 overflow-y-auto p-6 sm:p-10 print:overflow-visible print:p-0">
        <article className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white px-10 py-12 shadow-lg print:max-w-none print:border-0 print:shadow-none print:p-0">
          <header className="mb-6 border-b border-slate-100 pb-4">
            <h1 className="text-2xl font-bold text-slate-900">{displayTitle}</h1>
            <p className="mt-1 text-xs text-slate-400">
              Owner: {document.owner.email} · Updated{" "}
              {new Date(document.updatedAt).toLocaleString()}
            </p>
          </header>
          <div
            className="ProseMirror"
            dangerouslySetInnerHTML={{ __html: content || "<p></p>" }}
          />
        </article>
      </div>
    </div>
  );
}
