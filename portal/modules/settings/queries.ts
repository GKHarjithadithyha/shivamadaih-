import "server-only";

import { publicFileUrl } from "@/lib/storage/public-url";
import { toAppError, unwrap } from "@/lib/supabase/db-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Everything the settings page edits. The website shows one banner and one profile: the first. */
export async function getSiteContent() {
  const supabase = await createSupabaseServerClient();
  const [settings, hero, about] = await Promise.all([
    supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("hero_sections")
      .select("*")
      .order("display_order")
      .order("created_at")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("about_sections")
      .select("*")
      .order("display_order")
      .order("created_at")
      .limit(1)
      .maybeSingle(),
  ]);
  for (const { error } of [settings, hero, about]) if (error) throw toAppError(error);

  const mediaIds = [
    settings.data?.logo_media_id,
    settings.data?.footer_logo_media_id,
    hero.data?.media_id,
    about.data?.personal_media_id,
    about.data?.son_media_id,
  ].filter((id) => id != null);
  const media = unwrap(
    await supabase.from("media").select("id, bucket_name, storage_path").in("id", mediaIds),
  );
  const image = (id: string | null | undefined) => {
    const file = media.find((item) => item.id === id);
    return file ? { id: file.id, url: publicFileUrl(file) } : null;
  };
  return { settings: settings.data, hero: hero.data, about: about.data, image };
}
