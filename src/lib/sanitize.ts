import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "code",
  "pre",
  "hr",
];

/**
 * Sanitizes HTML produced by TipTap, Markdown conversion, or .docx import
 * to prevent stored XSS while preserving supported rich-text formatting.
 */
export function sanitizeDocumentHtml(rawHtml: string): string {
  const cleaned = sanitizeHtml(rawHtml || "", {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: "discard",
  }).trim();

  return cleaned.length > 0 ? cleaned : "<p></p>";
}

/**
 * Escapes plain text safely and converts line breaks into HTML paragraphs.
 */
export function plainTextToHtml(text: string): string {
  const escapeHtml = (str: string) =>
    str
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  const normalized = text.replace(/\r\n/g, "\n").trimEnd();
  if (!normalized) return "<p></p>";

  return normalized
    .split("\n")
    .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : "<p><br></p>"))
    .join("");
}
