/**
 * Release notes reach the app as HTML (electron-updater fetches them rendered from GitHub) or as
 * Markdown (the GitHub API fallback). The update card shows plain text, so both become lines of
 * text, with list items as "• " bullets and headings on their own lines.
 */
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(value) ? String.fromCodePoint(value) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function htmlToText(html: string): string {
  return decodeEntities(
    html
      // Line breaks in HTML source are just spaces; the tags below decide where lines end.
      .replace(/\s*\n\s*/g, ' ')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<\/(h[1-6]|p|ul|ol|blockquote|div)>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  );
}

function markdownToText(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/^>\s?/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

export function releaseNotesToText(notes: unknown): string | undefined {
  let text: string;
  if (typeof notes === 'string') text = notes;
  else if (Array.isArray(notes)) text = notes.map((entry) => (entry && typeof entry.note === 'string' ? entry.note : '')).join('\n');
  else return undefined;

  const plain = /<\/?[a-z][^>]*>/i.test(text) ? htmlToText(text) : markdownToText(text);
  const lines = plain
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line !== '');
  const result = lines.join('\n').trim();
  return result || undefined;
}
