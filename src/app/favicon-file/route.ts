import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/** Serves the uploaded favicon (Admin → Branding) from file storage. */
export async function GET() {
  const settings = await getSettings();
  const id = parseInt(settings.favicon_file_id || '', 10);
  if (!id) return new Response('Not found', { status: 404 });
  const file = await prisma.uploadedFile.findUnique({ where: { id } });
  if (!file) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: { 'Content-Type': file.mimeType || 'image/x-icon', 'Cache-Control': 'public, max-age=3600' },
  });
}
