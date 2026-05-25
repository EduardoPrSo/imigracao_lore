import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

function getDiscordId(userMetadata: Record<string, unknown>) {
  const providerId = userMetadata.provider_id;
  const sub = userMetadata.sub;
  return typeof providerId === "string" ? providerId : typeof sub === "string" ? sub : null;
}

function getAvatarUrl(userMetadata: Record<string, unknown>) {
  const avatarUrl = userMetadata.avatar_url ?? userMetadata.picture;
  return typeof avatarUrl === "string" ? avatarUrl : null;
}

function getDisplayName(userMetadata: Record<string, unknown>) {
  const name = userMetadata.full_name ?? userMetadata.name ?? userMetadata.user_name ?? userMetadata.preferred_username;
  return typeof name === "string" ? name : null;
}

export const ensureProfile = cache(async function ensureProfile() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, profile: null, isAdmin: false };
  }

  const discordId = getDiscordId(user.user_metadata);
  const bootstrapAdminIds = (process.env.BOOTSTRAP_ADMIN_DISCORD_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  await supabase.rpc("sync_own_profile", {
    p_discord_id: discordId,
    p_display_name: getDisplayName(user.user_metadata),
    p_avatar_url: getAvatarUrl(user.user_metadata)
  });

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  const { data: isAdmin } = await supabase.rpc("is_admin", { uid: user.id });
  const isBootstrapAdmin = Boolean(discordId && bootstrapAdminIds.includes(discordId));

  return { user, profile, isAdmin: Boolean(isAdmin) || isBootstrapAdmin };
});

export async function requireAdmin() {
  const auth = await ensureProfile();

  if (!auth.user) {
    redirect("/login");
  }

  if (!auth.isAdmin) {
    redirect("/admin/sem-acesso");
  }

  return auth;
}

export async function requireUser() {
  const auth = await ensureProfile();

  if (!auth.user) {
    redirect("/login");
  }

  return auth;
}
