"use server";

import { revalidatePath } from "next/cache";

import { requireStaff } from "@/lib/auth/staff";
import { unwrap } from "@/lib/supabase/db-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runAction } from "@/lib/utils/action";
import { uuidSchema } from "@/lib/validation/common";
import type { ActionResult } from "@/types/action";

import {
  aboutSchema,
  departmentSchema,
  heroSchema,
  siteSettingsSchema,
  SOCIAL_NETWORKS,
  socialLinkSchema,
} from "./schema";

function saved(message: string): ActionResult {
  revalidatePath("/admin", "layout");
  return { ok: true, message };
}

export async function saveSiteSettings(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const values = siteSettingsSchema.parse(Object.fromEntries(form));
    await requireStaff("settings:manage");
    const supabase = await createSupabaseServerClient();
    const current = unwrap(
      await supabase.from("site_settings").select("social_links").eq("id", 1).single(),
    );
    // Keep links this form does not know about.
    const links = { ...(current.social_links as Record<string, string>) };
    for (const network of SOCIAL_NETWORKS) {
      const link = socialLinkSchema.parse(form.get(network));
      if (link) links[network] = link;
      else delete links[network];
    }
    unwrap(
      await supabase
        .from("site_settings")
        .update({ ...values, social_links: links })
        .eq("id", 1)
        .select("id")
        .single(),
    );
    return saved("Website details saved.");
  });
}

export async function saveHero(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const values = heroSchema.parse(Object.fromEntries(form));
    await requireStaff("cms:edit");
    const supabase = await createSupabaseServerClient();
    const id = form.get("id");
    unwrap(
      id
        ? await supabase
            .from("hero_sections")
            .update(values)
            .eq("id", uuidSchema.parse(id))
            .select("id")
            .single()
        : await supabase.from("hero_sections").insert(values).select("id").single(),
    );
    return saved("Homepage banner saved.");
  });
}

export async function saveAbout(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const values = aboutSchema.parse(Object.fromEntries(form));
    await requireStaff("cms:edit");
    const supabase = await createSupabaseServerClient();
    const id = form.get("id");
    unwrap(
      id
        ? await supabase
            .from("about_sections")
            .update(values)
            .eq("id", uuidSchema.parse(id))
            .select("id")
            .single()
        : await supabase.from("about_sections").insert(values).select("id").single(),
    );
    return saved("Profile saved.");
  });
}

export async function saveDepartment(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const values = departmentSchema.parse(Object.fromEntries(form));
    await requireStaff("departments:manage");
    const supabase = await createSupabaseServerClient();
    const id = form.get("id");
    unwrap(
      id
        ? await supabase
            .from("departments")
            .update(values)
            .eq("id", uuidSchema.parse(id))
            .select("id")
            .single()
        : await supabase.from("departments").insert(values).select("id").single(),
    );
    return saved("Department saved.");
  });
}
