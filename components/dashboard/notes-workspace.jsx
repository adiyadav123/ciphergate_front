"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  FileText,
  Heading,
  Italic,
  Link2,
  List,
  Palette,
  Pencil,
  Save,
  Search,
  Trash2,
  Underline,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { GLASS, PILL } from "@/lib/glass";
import { createNote, deleteNote, fetchVaultData, updateNote } from "@/lib/vault-client";
import { verifySessionWithMfa } from "@/lib/utils";

const INITIAL_NOTE_COLORS = ["#ffffff", "#22c55e", "#3b82f6", "#ef4444"];
const ALLOWED_NOTE_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "div",
  "em",
  "font",
  "h1",
  "h2",
  "h3",
  "h4",
  "i",
  "li",
  "ol",
  "p",
  "pre",
  "s",
  "span",
  "strike",
  "strong",
  "sub",
  "sup",
  "u",
  "ul",
]);
const DROPPED_NOTE_TAGS = new Set(["embed", "iframe", "object", "script", "style"]);
const NOTE_CONTENT_CLASSES =
  "break-words text-sm leading-7 [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:border-l-2 [&_blockquote]:border-white/20 [&_blockquote]:pl-4 [&_blockquote]:text-white/60 [&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-3xl [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:mt-5 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-xl [&_h3]:font-medium [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6";

function safeNoteLink(value) {
  try {
    const { protocol } = new URL(value, window.location.origin);
    return ["http:", "https:", "mailto:"].includes(protocol);
  } catch {
    return false;
  }
}

function sanitizeNoteHtml(value = "") {
  if (typeof window === "undefined") return "";

  const parsed = new DOMParser().parseFromString(String(value), "text/html");

  const sanitizeNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const sourceTag = node.tagName.toLowerCase();
    if (DROPPED_NOTE_TAGS.has(sourceTag)) return null;

    const outputTag = sourceTag === "font" ? "span" : sourceTag;
    if (!ALLOWED_NOTE_TAGS.has(sourceTag)) {
      const fragment = document.createDocumentFragment();
      node.childNodes.forEach((child) => {
        const sanitizedChild = sanitizeNode(child);
        if (sanitizedChild) fragment.append(sanitizedChild);
      });
      return fragment;
    }

    const sanitized = document.createElement(outputTag);
    if (sourceTag === "a") {
      const href = node.getAttribute("href");
      if (href && safeNoteLink(href)) sanitized.setAttribute("href", href);
    }

    const color = sourceTag === "font" ? node.getAttribute("color") : node.style.color;
    if (color) {
      const colorProbe = document.createElement("span");
      colorProbe.style.color = color;
      if (colorProbe.style.color) sanitized.style.color = colorProbe.style.color;
    }

    const fontWeight = node.style.fontWeight;
    if (/^(normal|bold|[1-9]00)$/i.test(fontWeight)) {
      sanitized.style.fontWeight = fontWeight;
    }

    const fontStyle = node.style.fontStyle;
    if (/^(normal|italic|oblique)$/i.test(fontStyle)) {
      sanitized.style.fontStyle = fontStyle;
    }

    const textDecorationLine = node.style.textDecorationLine;
    if (/^(none|underline|overline|line-through)(\s+(none|underline|overline|line-through))*$/i.test(textDecorationLine)) {
      sanitized.style.textDecorationLine = textDecorationLine;
    }

    node.childNodes.forEach((child) => {
      const sanitizedChild = sanitizeNode(child);
      if (sanitizedChild) sanitized.append(sanitizedChild);
    });
    return sanitized;
  };

  const container = document.createElement("div");
  parsed.body.childNodes.forEach((child) => {
    const sanitizedChild = sanitizeNode(child);
    if (sanitizedChild) container.append(sanitizedChild);
  });
  return container.innerHTML;
}

function stripHtml(value = "") {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function NoteFormattingToolbar({
  target,
  colors,
  activeColorSlot,
  onCommand,
  onLink,
  onColor,
  onMouseDown,
}) {
  const tools = [
    { label: "Normal", icon: null, command: "formatBlock", value: "<p>" },
    { label: "Title", icon: Heading, command: "formatBlock", value: "<h2>" },
    { label: "Bold", icon: Bold, command: "bold" },
    { label: "Italic", icon: Italic, command: "italic" },
    { label: "Underline", icon: Underline, command: "underline" },
    { label: "List", icon: List, command: "insertUnorderedList" },
  ];

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.025] p-3"
      role="toolbar"
      aria-label={`${target} note formatting`}
    >
      {tools.slice(0, 5).map(({ label, icon: Icon, command, value }) => (
        <Button
          key={label}
          type="button"
          variant="outline"
          size="xs"
          className={`${PILL.subtle} h-9 px-3 text-xs`}
          onMouseDown={onMouseDown}
          onClick={() => onCommand(command, value)}
        >
          {Icon && <Icon aria-hidden="true" className="mr-1.5 size-3" />}
          {label}
        </Button>
      ))}
      <Button
        type="button"
        variant="outline"
        size="xs"
        className={`${PILL.subtle} h-9 px-3 text-xs`}
        onMouseDown={onMouseDown}
        onClick={onLink}
      >
        <Link2 aria-hidden="true" className="mr-1.5 size-3" />
        Link
      </Button>
      <Button
        type="button"
        variant="outline"
        size="xs"
        className={`${PILL.subtle} h-9 px-3 text-xs`}
        onMouseDown={onMouseDown}
        onClick={() => onCommand("insertUnorderedList")}
      >
        <List aria-hidden="true" className="mr-1.5 size-3" />
        List
      </Button>
      <div className="flex items-center gap-2 border-l border-white/10 pl-2" aria-label="Text colors">
        <Palette aria-hidden="true" className="size-3.5 text-white/45" />
        {colors.map((color, index) => (
          <button
            key={`${target}-color-${index}`}
            type="button"
            onMouseDown={onMouseDown}
            onClick={() => onColor(target, index)}
            aria-label={activeColorSlot === index ? `Customize color ${color}` : `Apply color ${color}`}
            aria-pressed={activeColorSlot === index}
            title={activeColorSlot === index ? "Active color; click again to customize" : "Apply text color"}
            className={`size-5 rounded-full border transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 ${
              activeColorSlot === index ? "border-white ring-1 ring-white/40" : "border-white/25"
            }`}
            style={{ backgroundColor: color }}
          />
        ))}
      </div>
    </div>
  );
}

function NoteEditor({
  editorRef,
  content,
  onInput,
  onMouseUp,
  onKeyUp,
  label,
  placeholder,
}) {
  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      aria-multiline="true"
      data-placeholder={placeholder}
      onMouseUp={onMouseUp}
      onKeyUp={onKeyUp}
      onInput={onInput}
      dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(content) }}
      className={`min-h-48 w-full overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm leading-7 text-white outline-none transition-[border-color,box-shadow] focus-visible:border-white/35 focus-visible:ring-2 focus-visible:ring-white/20 empty:before:pointer-events-none empty:before:text-white/30 empty:before:content-[attr(data-placeholder)] ${NOTE_CONTENT_CLASSES}`}
    />
  );
}

export function NotesWorkspace() {
  const [session, setSession] = useState(null);
  const [notes, setNotes] = useState([]);
  const [query, setQuery] = useState("");
  const [newNote, setNewNote] = useState("");
  const [selectedNote, setSelectedNote] = useState(null);
  const [editNoteContent, setEditNoteContent] = useState("");
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteColors, setNoteColors] = useState(INITIAL_NOTE_COLORS);
  const [activeNoteColorSlot, setActiveNoteColorSlot] = useState(0);
  const [pendingColorTarget, setPendingColorTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingNewNote, setSavingNewNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const addNoteEditorRef = useRef(null);
  const editNoteEditorRef = useRef(null);
  const addNoteSelectionRef = useRef(null);
  const editNoteSelectionRef = useRef(null);
  const colorPickerRefs = useRef([]);

  const loadNotes = useCallback(async (userId) => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetchVaultData(userId);
      if (!response.ok) {
        throw new Error(`Vault request failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!Array.isArray(data?.notes)) {
        throw new Error("The vault response is missing the notes collection.");
      }
      setNotes(data.notes);
    } catch (error) {
      console.error("Failed to fetch notes:", error);
      setLoadError("Notes could not be loaded. Try again to request them.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const parsed = verifySessionWithMfa();
    if (!parsed) return;

    setSession(parsed);
    void loadNotes(parsed.user.id);
  }, [loadNotes]);

  const visibleNotes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return notes;

    return notes.filter((note) =>
      stripHtml(sanitizeNoteHtml(note.note_content || ""))
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [notes, query]);

  const rememberSelection = (editorRef, selectionRef) => {
    if (!editorRef.current || !selectionRef) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (editorRef.current.contains(range.commonAncestorContainer)) {
      selectionRef.current = range.cloneRange();
    }
  };

  const restoreSelection = (editorRef, selectionRef) => {
    if (!editorRef.current || !selectionRef.current) return;
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(selectionRef.current);
  };

  const handleToolbarMouseDown = (event) => {
    event.preventDefault();
  };

  const getEditorRefs = (target) =>
    target === "edit"
      ? { editorRef: editNoteEditorRef, selectionRef: editNoteSelectionRef }
      : { editorRef: addNoteEditorRef, selectionRef: addNoteSelectionRef };

  const applyEditorCommand = (target, command, value = null) => {
    const { editorRef, selectionRef } = getEditorRefs(target);
    if (!editorRef.current) return;

    editorRef.current.focus();
    restoreSelection(editorRef, selectionRef);
    if (command === "foreColor") {
      document.execCommand("styleWithCSS", false, true);
    }
    document.execCommand(command, false, value);
    rememberSelection(editorRef, selectionRef);
    editorRef.current.dispatchEvent(new Event("input", { bubbles: true }));
    setActionError("");
  };

  const applyLink = (target) => {
    const { editorRef, selectionRef } = getEditorRefs(target);
    rememberSelection(editorRef, selectionRef);
    const value = window.prompt("Enter URL", "https://");
    if (!value) return;
    if (!safeNoteLink(value.trim())) {
      setActionError("Use an HTTP, HTTPS, or email link.");
      return;
    }
    applyEditorCommand(target, "createLink", value.trim());
  };

  const openSlotColorPicker = (target, slotIndex) => {
    setPendingColorTarget({ target, slotIndex });
    colorPickerRefs.current[slotIndex]?.click();
  };

  const handleColorSlotClick = (target, slotIndex) => {
    const wasActive = activeNoteColorSlot === slotIndex;
    setActiveNoteColorSlot(slotIndex);
    if (wasActive) {
      openSlotColorPicker(target, slotIndex);
      return;
    }
    applyEditorCommand(target, "foreColor", noteColors[slotIndex]);
  };

  const handleColorPicked = (slotIndex, colorValue) => {
    if (!colorValue) return;
    setNoteColors((currentColors) =>
      currentColors.map((color, index) => (index === slotIndex ? colorValue : color)),
    );
    setActiveNoteColorSlot(slotIndex);

    const target = pendingColorTarget?.target || "add";
    applyEditorCommand(target, "foreColor", colorValue);
    setPendingColorTarget(null);
  };

  const handleAddNote = async (event) => {
    event.preventDefault();
    setActionError("");
    if (!session?.user?.id || !stripHtml(newNote)) return;

    setSavingNewNote(true);
    try {
      const response = await createNote({
        user_id: session.user.id,
        content: newNote,
      });
      if (!response.ok) {
        throw new Error(`Note request failed with status ${response.status}.`);
      }

      setNewNote("");
      addNoteSelectionRef.current = null;
      if (addNoteEditorRef.current) addNoteEditorRef.current.innerHTML = "";
      await loadNotes(session.user.id);
    } catch (error) {
      console.error("Failed to save note:", error);
      setActionError("Note could not be saved. Please try again.");
    } finally {
      setSavingNewNote(false);
    }
  };

  const handleDeleteNote = async (id) => {
    if (!session?.user?.id) return;

    setActionError("");
    setDeletingId(id);
    try {
      const response = await deleteNote(id);
      if (!response.ok) {
        throw new Error(`Note deletion failed with status ${response.status}.`);
      }
      await loadNotes(session.user.id);
    } catch (error) {
      console.error("Failed to delete note:", error);
      setActionError("Note could not be removed. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const openNoteDialog = (note) => {
    setSelectedNote(note);
    setIsEditingNote(false);
    setEditNoteContent(note.note_content || "");
    editNoteSelectionRef.current = null;
    setActionError("");
  };

  const closeNoteDialog = () => {
    setSelectedNote(null);
    setIsEditingNote(false);
    setEditNoteContent("");
    editNoteSelectionRef.current = null;
  };

  const handleSaveNote = async () => {
    if (!selectedNote || !session?.user?.id || !stripHtml(editNoteContent)) return;

    setSavingNote(true);
    setActionError("");
    try {
      const response = await updateNote(selectedNote.id, {
        user_id: session.user.id,
        content: editNoteContent,
      });
      if (!response.ok) {
        throw new Error(`Note update failed with status ${response.status}.`);
      }

      const updatedNote = { ...selectedNote, note_content: editNoteContent };
      setSelectedNote(updatedNote);
      setIsEditingNote(false);
      editNoteSelectionRef.current = null;
      await loadNotes(session.user.id);
    } catch (error) {
      console.error("Failed to update note:", error);
      setActionError("Note could not be saved. Please try again.");
    } finally {
      setSavingNote(false);
    }
  };

  const cancelNoteEdit = () => {
    setEditNoteContent(selectedNote?.note_content || "");
    setIsEditingNote(false);
    editNoteSelectionRef.current = null;
    setActionError("");
  };

  const selectedNoteNumber = selectedNote
    ? String(notes.findIndex((note) => note.id === selectedNote.id) + 1).padStart(2, "0")
    : "";

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="new-note-heading"
        className={`rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}
      >
        <div className="mb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            Compose
          </p>
          <h2
            id="new-note-heading"
            className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl"
          >
            New note
          </h2>
          <p className="mt-2 text-sm text-white/50">
            Format text with headings, lists, links, and color.
          </p>
        </div>
        <form onSubmit={handleAddNote} className="space-y-4">
          <div className="space-y-3">
            <NoteFormattingToolbar
              target="add"
              colors={noteColors}
              activeColorSlot={activeNoteColorSlot}
              onCommand={(command, value) => applyEditorCommand("add", command, value)}
              onLink={() => applyLink("add")}
              onColor={handleColorSlotClick}
              onMouseDown={handleToolbarMouseDown}
            />
            <NoteEditor
              editorRef={addNoteEditorRef}
              content=""
              label="New note content"
              placeholder="Write a note..."
              onInput={(event) => {
                setNewNote(event.currentTarget.innerHTML);
                setActionError("");
              }}
              onMouseUp={() => rememberSelection(addNoteEditorRef, addNoteSelectionRef)}
              onKeyUp={() => rememberSelection(addNoteEditorRef, addNoteSelectionRef)}
            />
          </div>
          <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-white/45">
              Notes are saved in your existing vault.
            </p>
            <Button
              type="submit"
              className={`${PILL.primary} h-11 px-5`}
              disabled={savingNewNote || !stripHtml(newNote)}
            >
              <Save aria-hidden="true" className="size-4" />
              {savingNewNote ? "Saving..." : "Save note"}
            </Button>
          </div>
        </form>
      </section>

      {actionError && (
        <p
          role="alert"
          className="rounded-2xl border border-red-300/20 bg-red-300/[0.05] px-4 py-3 text-sm text-red-100"
        >
          {actionError}
        </p>
      )}

      <section aria-labelledby="saved-notes-heading" className="space-y-5">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              Your collection
            </p>
            <h2
              id="saved-notes-heading"
              className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl"
            >
              Saved notes
            </h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className="font-mono text-xs text-white/45">
              {String(notes.length).padStart(2, "0")}{" "}
              {notes.length === 1 ? "note" : "notes"}
            </span>
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/35"
              />
              <label htmlFor="note-search" className="sr-only">
                Search notes
              </label>
              <Input
                id="note-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search notes"
                className="h-11 rounded-full border-white/10 bg-white/[0.03] pl-11 pr-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
              />
            </div>
          </div>
        </div>

        {loading && (
          <LoadingState
            label="Loading notes..."
            className={`min-h-56 rounded-[28px] text-white/50 ${GLASS.subtle}`}
          />
        )}

        {!loading && loadError && (
          <EmptyState
            icon={FileText}
            title="Notes unavailable"
            description={loadError}
            className="min-h-56 rounded-[28px] border-white/10 bg-white/[0.025] text-white [&_h2]:font-bitcount [&_h2]:text-base [&_h2]:uppercase [&_p]:text-white/45"
            action={
              <Button
                type="button"
                variant="outline"
                className={`${PILL.secondary} h-10 px-4`}
                onClick={() => session?.user?.id && loadNotes(session.user.id)}
              >
                Try again
              </Button>
            }
          />
        )}

        {!loading && !loadError && notes.length === 0 && (
          <EmptyState
            icon={FileText}
            title="No notes yet"
            description="Your saved notes will appear here."
            className="min-h-56 rounded-[28px] border-white/10 bg-white/[0.025] text-white [&_h2]:font-bitcount [&_h2]:text-base [&_h2]:uppercase [&_p]:text-white/45"
          />
        )}

        {!loading && !loadError && notes.length > 0 && visibleNotes.length === 0 && (
          <EmptyState
            icon={Search}
            title="No notes match"
            description="Try a different search."
            className="min-h-56 rounded-[28px] border-white/10 bg-white/[0.025] text-white [&_h2]:font-bitcount [&_h2]:text-base [&_h2]:uppercase [&_p]:text-white/45"
          />
        )}

        {!loading && !loadError && visibleNotes.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleNotes.map((note) => {
              const preview = stripHtml(sanitizeNoteHtml(note.note_content || ""));
              const noteNumber = String(notes.findIndex((item) => item.id === note.id) + 1).padStart(2, "0");

              return (
                <article
                  key={note.id}
                  className={`flex min-w-0 flex-col rounded-[24px] p-5 ${GLASS.standard}`}
                >
                    <button
                      type="button"
                      onClick={() => openNoteDialog(note)}
                      aria-label={`Open note ${noteNumber}`}
                      className="group min-h-32 flex-1 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                        NOTE {noteNumber}
                      </span>
                      <span className="mt-3 block overflow-hidden text-sm leading-6 text-white/75 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:5]">
                        {preview || "Empty note"}
                      </span>
                    </button>
                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3">
                      <span className="text-xs text-white/40">Formatted note</span>
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label={`Delete note ${noteNumber}`}
                        onClick={() => handleDeleteNote(note.id)}
                        disabled={deletingId === note.id}
                        className={`${PILL.subtle} ${PILL.icon} text-white/50 hover:border-red-300/25 hover:bg-red-300/[0.06] hover:text-red-100`}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(selectedNote)}
        onOpenChange={(open) => {
          if (!open) closeNoteDialog();
        }}
      >
        {selectedNote && (
          <DialogContent
            showCloseButton={false}
            className={`flex max-h-[min(88vh,56rem)] max-w-4xl flex-col gap-0 overflow-hidden rounded-[28px] p-0 text-white ${GLASS.overlay}`}
          >
            <DialogHeader className="shrink-0 border-b border-white/10 p-5 pr-14">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <DialogTitle className="font-bitcount text-lg uppercase text-white">
                    Note {selectedNoteNumber}
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-white/45">
                    Full content view
                  </DialogDescription>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Close note"
                  onClick={closeNoteDialog}
                  className={`${PILL.subtle} ${PILL.icon} absolute right-3 top-3`}
                >
                  <X aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </DialogHeader>

            {isEditingNote && (
              <div className="shrink-0 border-b border-white/10 px-4 py-3 sm:px-5">
                <NoteFormattingToolbar
                  target="edit"
                  colors={noteColors}
                  activeColorSlot={activeNoteColorSlot}
                  onCommand={(command, value) => applyEditorCommand("edit", command, value)}
                  onLink={() => applyLink("edit")}
                  onColor={handleColorSlotClick}
                  onMouseDown={handleToolbarMouseDown}
                />
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto p-5 text-white/80 sm:p-8">
              {isEditingNote ? (
                <NoteEditor
                  editorRef={editNoteEditorRef}
                  content={editNoteContent}
                  label="Edit note content"
                  placeholder="Write a note..."
                  onInput={(event) => {
                    setEditNoteContent(event.currentTarget.innerHTML);
                    setActionError("");
                  }}
                  onMouseUp={() => rememberSelection(editNoteEditorRef, editNoteSelectionRef)}
                  onKeyUp={() => rememberSelection(editNoteEditorRef, editNoteSelectionRef)}
                />
              ) : (
                <article
                  className={NOTE_CONTENT_CLASSES}
                  dangerouslySetInnerHTML={{
                    __html: sanitizeNoteHtml(selectedNote.note_content || ""),
                  }}
                />
              )}
            </div>

            {actionError && (
              <p
                role="alert"
                className="mx-5 mb-3 rounded-2xl border border-red-300/20 bg-red-300/[0.05] px-4 py-3 text-sm text-red-100"
              >
                {actionError}
              </p>
            )}

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-white/10 p-4 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className={`${PILL.secondary} h-11 px-5`}
                onClick={closeNoteDialog}
              >
                Close
              </Button>
              {isEditingNote ? (
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="ghost"
                    className={`${PILL.ghost} h-11 px-5`}
                    onClick={cancelNoteEdit}
                  >
                    Cancel edit
                  </Button>
                  <Button
                    type="button"
                    className={`${PILL.primary} h-11 px-5`}
                    onClick={handleSaveNote}
                    disabled={
                      savingNote ||
                      !stripHtml(editNoteContent) ||
                      editNoteContent === selectedNote.note_content
                    }
                  >
                    <Save aria-hidden="true" className="mr-2 size-4" />
                    {savingNote ? "Saving..." : "Save changes"}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className={`${PILL.secondary} h-11 px-5`}
                  onClick={() => setIsEditingNote(true)}
                >
                  <Pencil aria-hidden="true" className="mr-2 size-4" />
                  Edit note
                </Button>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>

      {noteColors.map((color, index) => (
        <input
          key={`note-color-picker-${index}`}
          ref={(element) => {
            colorPickerRefs.current[index] = element;
          }}
          type="color"
          value={color}
          aria-label={`Custom note color ${index + 1}`}
          onChange={(event) => handleColorPicked(index, event.target.value)}
          className="hidden"
        />
      ))}
    </div>
  );
}
