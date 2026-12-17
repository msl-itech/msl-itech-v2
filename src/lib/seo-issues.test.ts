import { blogPosts } from "@/content/blogPosts";
import { BLOG_HUBS } from "@/lib/blog-hubs";
import { buildSitemapEntries } from "@/lib/sitemap-routes";

describe("Corrections des problèmes SEO exportés", () => {
  it("rend Sage vs Odoo indexable et présent dans le plan du site", () => {
    const slug = "sage-vs-odoo-maroc-comparatif-2026";
    const post = blogPosts.find((item) => item.slug === slug);

    expect(post).toBeDefined();
    expect(post?.noIndex).not.toBe(true);
    expect(buildSitemapEntries().some((entry) => entry.loc === `/blog/${slug}`)).toBe(true);
  });

  it("distingue les méta-descriptions des deux guides sur la facturation électronique", () => {
    const first = blogPosts.find((item) => item.slug === "facturation-electronique-obligatoire-maroc-2026-erp");
    const second = blogPosts.find((item) => item.slug === "facturation-electronique-maroc-qui-quand-que-faire");

    expect(first?.metaDescription).toBeTruthy();
    expect(second?.metaDescription).toBeTruthy();
    expect(second?.metaDescription).not.toBe(first?.metaDescription);
  });

  it("utilise une adresse en minuscules pour les liens du hub Belgique", () => {
    const hub = BLOG_HUBS.find((item) => item.slug === "belgique");

    expect(hub?.ctaPath).toBe("/contact?pays=be");
    expect(hub?.defaultServicePath).toBe("/contact?pays=be");
  });
});
