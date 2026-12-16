export function normalizeUpload(content, ext) {
  const text = content.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
  if (ext === "srt") {
    return text.split(/\n\s*\n/).map(cue => cue
      .replace(/^\s*\d+\s*\n/, "")
      .replace(/^.*-->.*$/gm, "")
      .replace(/<\/?(?:i|b|u|font)\b[^>]*>|\{\\[^}]*\}/gi, "")
      .replace(/\s+/g, " ").trim()).filter(Boolean).join(" ");
  }
  if (ext === "md") {
    return text.replace(/^\s*```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, "")
      .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
      .replace(/^[ \t]*(?:#{1,6}|>|[-+*]|\d+\.)[ \t]+/gm, "")
      .replace(/[*_`~]/g, "")
      .replace(/([^\n])\n(?=[^\n])/g, "$1 ");
  }
  return text;
}
