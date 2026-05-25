export type Profile = {
  id: string;
  discord_id: string | null;
  display_name: string | null;
  avatar_url: string | null;
  is_super_admin: boolean;
  created_at: string;
};

export type Guide = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  content: string | null;
  resumo_content: string | null;
  personagens_content: string | null;
  historia_content: string | null;
  pistas_content: string | null;
  etapas_content: string | null;
  cover_image_path: string | null;
  published: boolean;
  sort_order: number;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type HomeGuide = Pick<Guide, "id" | "slug" | "title" | "summary">;

export type Figure = {
  id: string;
  guide_id: string;
  image_path: string;
  caption: string | null;
  category: "resumo" | "personagens" | "historia" | "pistas" | null;
  sort_order: number;
  created_at: string;
};

export type GuideWithFigures = Guide & {
  figures: Figure[];
};

export type GuideAuthor = Pick<Profile, "id" | "display_name" | "avatar_url">;
