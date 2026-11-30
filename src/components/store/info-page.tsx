import { PageHeader } from "./page-header";

export function InfoPage({ slug, name, eyebrow, title, lede, children }: { slug: string; name: string; eyebrow?: string; title: React.ReactNode; lede?: string; children: React.ReactNode }) {
  return (
    <div className="container-page">
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name, path: `/${slug}` },
        ]}
        eyebrow={eyebrow}
        title={title}
        lede={lede}
      />
      <div className="prose-evera">{children}</div>
    </div>
  );
}
