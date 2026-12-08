"use client";

import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  Lock,
} from "lucide-react";

interface EditorProps {
  documentId: string;
  initialContent: string;
  externalSyncVersion?: number;
  editable: boolean;
  onChange: (html: string) => void;
  onSaveShortcut: () => void;
}

export function Editor({
  documentId,
  initialContent,
  externalSyncVersion = 0,
  editable,
  onChange,
  onSaveShortcut,
}: EditorProps) {
  const [, setSelectionTick] = useState(0);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
      }),
    ],
    content: initialContent,
    editable,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "ProseMirror focus:outline-none",
      },
      handleKeyDown: (_view, event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          onSaveShortcut();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML());
    },
    onSelectionUpdate: () => {
      setSelectionTick((n) => n + 1);
    },
    onTransaction: () => {
      setSelectionTick((n) => n + 1);
    },
  });

  // Sync read-only / editable permission when switching users or roles
  useEffect(() => {
    if (editor && editor.isEditable !== editable) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  // Reset editor document when switching documents or receiving a live teammate update
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== initialContent) {
      editor.commands.setContent(initialContent, { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, documentId, externalSyncVersion]);

  if (!editor) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-10 shadow-sm">
        <div className="h-6 w-48 animate-pulse rounded bg-slate-100" />
        <div className="mt-6 space-y-3">
          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    );
  }

  const text = editor.getText().trim();
  const wordCount = text ? text.split(/\s+/).length : 0;
  const charCount = text.length;

  const toolbarBtn = (
    active: boolean,
    disabled: boolean,
    onClick: () => void,
    label: string,
    children: React.ReactNode
  ) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`inline-flex items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200"
          : "text-slate-700 hover:bg-slate-100"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );

  return (
    <div className="flex flex-col">
      {/* Sticky formatting toolbar */}
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur">
        {editable ? (
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-1">
            <div className="flex items-center gap-0.5 pr-2 border-r border-slate-200">
              {toolbarBtn(
                false,
                !editor.can().undo(),
                () => editor.chain().focus().undo().run(),
                "Undo (Ctrl+Z)",
                <Undo2 className="h-4 w-4" />
              )}
              {toolbarBtn(
                false,
                !editor.can().redo(),
                () => editor.chain().focus().redo().run(),
                "Redo (Ctrl+Y)",
                <Redo2 className="h-4 w-4" />
              )}
            </div>

            <div className="flex items-center gap-0.5 px-2 border-r border-slate-200">
              {toolbarBtn(
                editor.isActive("paragraph"),
                false,
                () => editor.chain().focus().setParagraph().run(),
                "Normal Text",
                <span>Normal</span>
              )}
              {toolbarBtn(
                editor.isActive("heading", { level: 1 }),
                false,
                () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
                "Heading 1",
                <span className="font-bold">H1</span>
              )}
              {toolbarBtn(
                editor.isActive("heading", { level: 2 }),
                false,
                () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
                "Heading 2",
                <span className="font-bold">H2</span>
              )}
              {toolbarBtn(
                editor.isActive("heading", { level: 3 }),
                false,
                () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
                "Heading 3",
                <span className="font-semibold">H3</span>
              )}
            </div>

            <div className="flex items-center gap-0.5 px-2 border-r border-slate-200">
              {toolbarBtn(
                editor.isActive("bold"),
                false,
                () => editor.chain().focus().toggleBold().run(),
                "Bold (Ctrl+B)",
                <Bold className="h-4 w-4" />
              )}
              {toolbarBtn(
                editor.isActive("italic"),
                false,
                () => editor.chain().focus().toggleItalic().run(),
                "Italic (Ctrl+I)",
                <Italic className="h-4 w-4" />
              )}
              {toolbarBtn(
                editor.isActive("underline"),
                false,
                () => editor.chain().focus().toggleUnderline().run(),
                "Underline (Ctrl+U)",
                <UnderlineIcon className="h-4 w-4" />
              )}
            </div>

            <div className="flex items-center gap-0.5 pl-2">
              {toolbarBtn(
                editor.isActive("bulletList"),
                false,
                () => editor.chain().focus().toggleBulletList().run(),
                "Bulleted List",
                <List className="h-4 w-4" />
              )}
              {toolbarBtn(
                editor.isActive("orderedList"),
                false,
                () => editor.chain().focus().toggleOrderedList().run(),
                "Numbered List",
                <ListOrdered className="h-4 w-4" />
              )}
              {toolbarBtn(
                editor.isActive("blockquote"),
                false,
                () => editor.chain().focus().toggleBlockquote().run(),
                "Quote",
                <Quote className="h-4 w-4" />
              )}
            </div>

            <span className="ml-auto hidden text-xs text-slate-400 sm:inline">
              Ctrl/Cmd + S to save
            </span>
          </div>
        ) : (
          <div className="mx-auto flex max-w-4xl items-center gap-2 rounded-md bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 border border-amber-200">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>
              You have <strong>Viewer (read-only)</strong> access to this document. Ask the owner for Editor access to make changes.
            </span>
          </div>
        )}
      </div>

      {/* Document Page Sheet */}
      <div className="px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white px-8 py-10 shadow-sm sm:px-14 sm:py-12">
          <EditorContent editor={editor} />
        </div>

        <div className="mx-auto mt-3 flex max-w-4xl items-center justify-between px-1 text-xs text-slate-400">
          <span>
            {wordCount} {wordCount === 1 ? "word" : "words"} · {charCount} characters
          </span>
          <span>Rich-text HTML persisted via Prisma + SQLite</span>
        </div>
      </div>
    </div>
  );
}
