export interface ParsedAdminSupportAttachment {
  id: string;
  filename: string;
  mimeType: string;
  byteSize: number;
}

const ATTACHMENT_TAG_RE = /\[\[ATTACHMENT:([^|\]]+)\|([^|\]]+)\|([^|\]]+)\|(\d+)\]\]/g;

export function encodeAdminSupportAttachmentTag(att: ParsedAdminSupportAttachment): string {
  const safeName = att.filename.replace(/[|\]]/g, '_');
  const safeMime = att.mimeType.replace(/[|\]]/g, '');
  return `[[ATTACHMENT:${att.id}|${safeName}|${safeMime}|${Math.max(0, Math.round(att.byteSize))}]]`;
}

export function parseAdminSupportMessageBody(rawBody: string): {
  text: string;
  attachments: ParsedAdminSupportAttachment[];
} {
  const attachments: ParsedAdminSupportAttachment[] = [];
  const text = rawBody
    .replace(
      ATTACHMENT_TAG_RE,
      (_match, id: string, filename: string, mimeType: string, size: string) => {
        attachments.push({
          id: id.trim(),
          filename: filename.trim(),
          mimeType: mimeType.trim(),
          byteSize: Number(size) || 0,
        });
        return '';
      },
    )
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { text, attachments };
}

export function formatAdminAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
