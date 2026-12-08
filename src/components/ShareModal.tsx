"use client";

import React, { useState } from "react";
import { X, UserPlus, Trash2, Shield, CheckCircle2, AlertCircle } from "lucide-react";
import type { DocumentDTO, ShareRole, UserDTO } from "@/lib/types";

interface ShareModalProps {
  document: DocumentDTO;
  users: UserDTO[];
  currentUserId: string;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

export function ShareModal({
  document,
  users,
  currentUserId,
  onClose,
  onUpdated,
}: ShareModalProps) {
  const teammates = users.filter((u) => u.id !== document.ownerId);
  const [targetEmail, setTargetEmail] = useState(
    teammates[0]?.email || ""
  );
  const [role, setRole] = useState<ShareRole>("EDITOR");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isOwner = document.ownerId === currentUserId;

  async function handleGrantAccess(e: React.FormEvent) {
    e.preventDefault();
    if (!targetEmail.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/documents/${document.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId: currentUserId,
          targetEmail: targetEmail.trim(),
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to share document");
      } else {
        setSuccess(
          `Granted ${role === "EDITOR" ? "Editor" : "Viewer"} access to ${data.share.user.email}.`
        );
        await onUpdated();
      }
    } catch {
      setError("Network error while updating share permissions");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(email: string, nextRole: ShareRole) {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/documents/${document.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId: currentUserId,
          targetEmail: email,
          role: nextRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update role");
      } else {
        setSuccess(`Updated ${email} to ${nextRole === "EDITOR" ? "Editor" : "Viewer"}.`);
        await onUpdated();
      }
    } catch {
      setError("Network error while updating role");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(targetUserId: string, email: string) {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(
        `/api/documents/${document.id}/share?ownerId=${encodeURIComponent(
          currentUserId
        )}&userId=${encodeURIComponent(targetUserId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to revoke access");
      } else {
        setSuccess(`Revoked access for ${email}.`);
        await onUpdated();
      }
    } catch {
      setError("Network error while revoking access");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2
              id="share-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Share &ldquo;{document.title}&rdquo;
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Owner: {document.owner.name} ({document.owner.email})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close share dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {isOwner ? (
            <form onSubmit={handleGrantAccess} className="space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Grant access to a teammate
              </label>

              <div className="flex flex-wrap gap-1.5">
                {teammates.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setTargetEmail(u.email)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition ${
                      targetEmail === u.email
                        ? "border-indigo-300 bg-indigo-50 text-indigo-700 font-medium"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {u.name.split(" (")[0]} ({u.email})
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  placeholder="teammate@ajaia.ai"
                  required
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as ShareRole)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                  aria-label="Access role"
                >
                  <option value="EDITOR">Editor</option>
                  <option value="VIEWER">Viewer</option>
                </select>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Share</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
              <Shield className="h-4 w-4 shrink-0 text-slate-500" />
              <span>Only the document owner can invite or remove collaborators.</span>
            </div>
          )}

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              People with access ({1 + document.shares.length})
            </h3>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {document.owner.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {document.owner.email}
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
                  Owner
                </span>
              </div>

              {document.shares.length === 0 ? (
                <div className="px-3.5 py-3 text-xs text-slate-400">
                  Not shared with anyone else yet.
                </div>
              ) : (
                document.shares.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">
                        {s.user.name}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {s.user.email}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isOwner ? (
                        <>
                          <select
                            value={s.role}
                            disabled={submitting}
                            onChange={(e) =>
                              handleRoleChange(
                                s.user.email,
                                e.target.value as ShareRole
                              )
                            }
                            aria-label={`Change role for ${s.user.email}`}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                          >
                            <option value="EDITOR">Editor</option>
                            <option value="VIEWER">Viewer</option>
                          </select>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleRevoke(s.userId, s.user.email)}
                            title={`Revoke access for ${s.user.email}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {s.role === "EDITOR" ? "Editor" : "Viewer"}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
