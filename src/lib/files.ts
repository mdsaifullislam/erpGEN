import { prisma } from './prisma';

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

/** Store an uploaded file's bytes in the database (survives ephemeral filesystems). */
export async function storeFile(file: File, opts: { assetId?: number | null; maintenanceId?: number | null; uploadedById?: number | null }) {
  if (file.size === 0) throw new Error('Empty file');
  if (file.size > MAX_FILE_SIZE) throw new Error('File is larger than 10 MB');
  const buf = Buffer.from(await file.arrayBuffer());
  return prisma.uploadedFile.create({
    data: {
      filename: file.name || 'upload',
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      data: buf,
      assetId: opts.assetId ?? null,
      maintenanceId: opts.maintenanceId ?? null,
      uploadedById: opts.uploadedById ?? null,
    },
  });
}

export function fileUrl(id: number) {
  return `/api/files/${id}`;
}

export function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
