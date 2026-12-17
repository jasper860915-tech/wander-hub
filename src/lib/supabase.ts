import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://jtwspwjsimcvmiznheed.supabase.co';
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_iWTMn2_NKgPOJH-UVmh4ow_3F9JeWqb';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const COVER_BUCKET = 'trip-covers';

export async function uploadTripCoverImage(
  file: File,
  folder = 'covers'
): Promise<string> {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const safeName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(COVER_BUCKET).upload(safeName, file, {
    cacheControl: '31536000',
    upsert: true,
    contentType: file.type || 'image/jpeg',
  });
  if (error) throw error;
  const { data } = supabase.storage.from(COVER_BUCKET).getPublicUrl(safeName);
  return data.publicUrl;
}
