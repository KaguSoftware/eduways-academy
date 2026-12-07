import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/primitives";

/** Post tag chip. Known slugs resolve through `blog.tag.<slug>`; unknown (admin-added) slugs fall back to the raw slug. */
export async function PostTags({ tags, limit, className }: { tags: string[]; limit?: number; className?: string }) {
  const t = await getTranslations("blog.tag");
  return (
    <div className={className ?? "flex flex-wrap gap-1.5"}>
      {(limit ? tags.slice(0, limit) : tags).map((tag) => {
        const known = t.has(tag);
        return (
          <Badge key={tag} variant="brand" className={known ? undefined : "font-en"}>
            {known ? t(tag) : tag}
          </Badge>
        );
      })}
    </div>
  );
}
