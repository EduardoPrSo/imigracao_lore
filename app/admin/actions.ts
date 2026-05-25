"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import slugify from "slugify";
import { requireAdmin, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Figure, Guide } from "@/lib/types";

const validCategories = new Set(["resumo", "personagens", "historia", "pistas"]);

function value(formData: FormData, key: string) {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw.trim() : "";
}

function boolValue(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

function numberValue(formData: FormData, key: string) {
  const parsed = Number(value(formData, key));
  return Number.isFinite(parsed) ? parsed : 0;
}

function returnTo(formData: FormData) {
  const requested = value(formData, "return_to");
  return requested.startsWith("/admin") ? requested : "/admin/editor";
}

function withSaved(path: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}saved=1`;
}

function withImageSaved(path: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}imageSaved=1`;
}

function makeSlug(input: string) {
  return slugify(input, { lower: true, strict: true, locale: "pt" });
}

function cleanFileName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
}

function extensionFromContentType(contentType: string) {
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("gif")) return "gif";
  return "jpg";
}

async function uploadImage(guideId: string, file: File) {
  const supabase = await createClient();
  const path = `${guideId}/${crypto.randomUUID()}-${cleanFileName(file.name)}`;
  const { error } = await supabase.storage.from("figures").upload(path, file, {
    contentType: file.type || "image/jpeg",
    upsert: false
  });

  if (error) {
    throw new Error(error.message);
  }

  return path;
}

async function uploadImageFromUrl(guideId: string, imageUrl: string) {
  const supabase = await createClient();
  try {
    const response = await fetch(imageUrl);

    if (!response.ok) {
      return imageUrl;
    }

    const contentType = response.headers.get("content-type") ?? "image/jpeg";

    if (!contentType.startsWith("image/")) {
      return imageUrl;
    }

    const imageBytes = await response.arrayBuffer();
    const extension = extensionFromContentType(contentType);
    const path = `${guideId}/${crypto.randomUUID()}-imagem-link.${extension}`;
    const { error } = await supabase.storage.from("figures").upload(path, imageBytes, {
      contentType,
      upsert: false
    });

    if (error) {
      return imageUrl;
    }

    return path;
  } catch {
    return imageUrl;
  }
}

async function uploadFigures(guideId: string, formData: FormData) {
  const supabase = await createClient();
  const files = [...formData.getAll("figure_files"), ...formData.getAll("draft_figure_files")].filter(
    (item): item is File => item instanceof File && item.size > 0
  );
  const caption = value(formData, "new_figure_caption");
  const imageUrl = value(formData, "figure_image_url") || value(formData, "draft_figure_image_url");
  const requestedCategory = value(formData, "image_category") || value(formData, "draft_image_category");
  const category = validCategories.has(requestedCategory) ? requestedCategory : "historia";

  for (const [index, file] of files.entries()) {
    const imagePath = await uploadImage(guideId, file);
    await supabase.from("figures").insert({
      guide_id: guideId,
      image_path: imagePath,
      caption,
      category,
      sort_order: index
    });
  }

  if (imageUrl) {
    const imagePath = await uploadImageFromUrl(guideId, imageUrl);
    await supabase.from("figures").insert({
      guide_id: guideId,
      image_path: imagePath,
      caption,
      category,
      sort_order: files.length
    });
  }
}

export async function createGuide(formData: FormData) {
  const { user } = await requireUser();
  const supabase = await createClient();
  const title = value(formData, "title");
  const slug = makeSlug(value(formData, "slug") || title);

  if (!title || !slug) {
    redirect(`${returnTo(formData)}?error=missing-guide-data`);
  }

  const { data: guide, error } = await supabase
    .from("guides")
    .insert({
      title,
      slug,
      summary: value(formData, "summary") || null,
      content: value(formData, "content") || null,
      resumo_content: value(formData, "resumo_content") || null,
      personagens_content: value(formData, "personagens_content") || null,
      historia_content: value(formData, "historia_content") || value(formData, "content") || null,
      pistas_content: value(formData, "pistas_content") || null,
      etapas_content: value(formData, "etapas_content") || null,
      published: boolValue(formData, "published"),
      sort_order: numberValue(formData, "sort_order"),
      created_by: user.id,
      updated_by: user.id
    })
    .select("*")
    .single<Guide>();

  if (error || !guide) {
    redirect(`${returnTo(formData)}?error=${encodeURIComponent(error?.message ?? "create-failed")}`);
  }

  await uploadFigures(guide.id, formData);
  revalidatePath("/");
  redirect(`/admin/editor?guide=${guide.id}&saved=1`);
}

export async function updateGuide(formData: FormData) {
  const { user } = await requireUser();
  const supabase = await createClient();
  const id = value(formData, "id");
  const title = value(formData, "title");
  const slug = makeSlug(value(formData, "slug") || title);

  if (!id || !title || !slug) {
    redirect(`${returnTo(formData)}?error=missing-guide-data`);
  }

  const { error } = await supabase
    .from("guides")
    .update({
      title,
      slug,
      summary: value(formData, "summary") || null,
      content: value(formData, "content") || null,
      resumo_content: value(formData, "resumo_content") || null,
      personagens_content: value(formData, "personagens_content") || null,
      historia_content: value(formData, "historia_content") || value(formData, "content") || null,
      pistas_content: value(formData, "pistas_content") || null,
      etapas_content: value(formData, "etapas_content") || null,
      published: boolValue(formData, "published"),
      sort_order: numberValue(formData, "sort_order"),
      updated_by: user.id
    })
    .eq("id", id);

  if (error) {
    redirect(`${returnTo(formData)}?error=${encodeURIComponent(error.message)}`);
  }

  await uploadFigures(id, formData);
  revalidatePath("/");
  revalidatePath(`/historias/${slug}`);
  redirect(`/admin/editor?guide=${id}&saved=1`);
}

export async function addGuideImages(formData: FormData) {
  await requireUser();
  const id = value(formData, "id");

  if (!id) {
    redirect(`${returnTo(formData)}?error=missing-guide-id`);
  }

  await uploadFigures(id, formData);
  revalidatePath("/");
  redirect(withImageSaved(returnTo(formData)));
}

export async function deleteGuide(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = value(formData, "id");

  if (!id) {
    redirect(`${returnTo(formData)}?error=missing-guide-id`);
  }

  const { data: figures } = await supabase.from("figures").select("*").eq("guide_id", id).returns<Figure[]>();
  const paths = figures?.map((figure) => figure.image_path) ?? [];

  if (paths.length) {
    await supabase.storage.from("figures").remove(paths);
  }

  await supabase.from("guides").delete().eq("id", id);
  revalidatePath("/");
  redirect("/admin/editor");
}

export async function deleteFigure(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = value(formData, "id");
  const path = value(formData, "path");

  if (path) {
    await supabase.storage.from("figures").remove([path]);
  }

  if (id) {
    await supabase.from("figures").delete().eq("id", id);
  }

  revalidatePath("/");
  redirect(withSaved(returnTo(formData)));
}

export async function addAdmin(formData: FormData) {
  const { user } = await requireAdmin();
  const supabase = await createClient();
  const discordId = value(formData, "discord_id");

  const { data: profile } = await supabase.from("profiles").select("id").eq("discord_id", discordId).single<{ id: string }>();

  if (!profile) {
    redirect(`${returnTo(formData)}?error=admin-user-not-found`);
  }

  await supabase.from("admins").upsert({ user_id: profile.id, added_by: user.id }, { onConflict: "user_id" });
  revalidatePath("/admin");
  redirect(returnTo(formData));
}

export async function removeAdmin(formData: FormData) {
  const { user } = await requireAdmin();
  const supabase = await createClient();
  const userId = value(formData, "user_id");

  if (userId && userId !== user.id) {
    const [{ error: adminError }, { error: profileError }] = await Promise.all([
      supabase.from("admins").delete().eq("user_id", userId),
      supabase.from("profiles").update({ is_super_admin: false }).eq("id", userId)
    ]);

    if (adminError || profileError) {
      redirect(`${returnTo(formData)}?error=${encodeURIComponent(adminError?.message ?? profileError?.message ?? "remove-admin-failed")}`);
    }
  }

  revalidatePath("/admin");
  redirect(returnTo(formData));
}
