export function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "document"
  );
}

function decodeEntities(text: string): string {
  return text
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function stripInlineTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
      .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
      .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  ).trim();
}

/**
 * Converts TipTap HTML into clean Markdown (works identically on server and browser).
 */
export function htmlToMarkdown(title: string, html: string): string {
  let md = html || "";

  md = md.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_m, inner) => `# ${stripInlineTags(inner)}\n\n`);
  md = md.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_m, inner) => `## ${stripInlineTags(inner)}\n\n`);
  md = md.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_m, inner) => `### ${stripInlineTags(inner)}\n\n`);
  md = md.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner) => `> ${stripInlineTags(inner)}\n\n`);

  md = md.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_m, listBody) => {
    const items = [...listBody.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map(
      (match) => `- ${stripInlineTags(match[1])}`
    );
    return items.join("\n") + "\n\n";
  });

  md = md.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_m, listBody) => {
    const items = [...listBody.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map(
      (match, idx) => `${idx + 1}. ${stripInlineTags(match[1])}`
    );
    return items.join("\n") + "\n\n";
  });

  md = md.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_m, inner) => {
    const text = stripInlineTags(inner);
    return text ? `${text}\n\n` : "";
  });

  md = stripInlineTags(md).replace(/\n{3,}/g, "\n\n").trim();

  const heading = `# ${title.trim() || "Untitled Document"}`;
  if (md.startsWith(heading)) {
    return `${md}\n`;
  }
  return `${heading}\n\n${md}\n`;
}

export function htmlToPlainText(title: string, html: string): string {
  const plain = decodeEntities(
    (html || "")
      .replace(/<\/(h1|h2|h3|h4|p|li|blockquote|pre)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return `${title.trim() || "Untitled Document"}\n${"=".repeat(40)}\n\n${plain}\n`;
}

export function wrapStandaloneHtml(title: string, bodyHtml: string): string {
  const safeTitle = title
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 780px; margin: 48px auto; padding: 0 24px; color: #1e293b; line-height: 1.7; }
    h1, h2, h3 { color: #0f172a; margin-top: 1.4em; margin-bottom: 0.5em; }
    ul, ol { padding-left: 1.5rem; }
    blockquote { border-left: 3px solid #cbd5e1; padding-left: 1rem; color: #475569; margin: 1rem 0; }
    code { background: #f1f5f9; padding: 0.15rem 0.35rem; border-radius: 4px; font-size: 0.9em; }
  </style>
</head>
<body>
  ${bodyHtml || "<p></p>"}
</body>
</html>
`;
}
