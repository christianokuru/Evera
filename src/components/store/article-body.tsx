import type { Block } from "@/content/articles";

export function ArticleBody({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-evera">
      {blocks.map((b, i) => {
        if ("h2" in b) return <h2 key={i}>{b.h2}</h2>;
        if ("h3" in b) return <h3 key={i}>{b.h3}</h3>;
        if ("p" in b) return <p key={i}>{b.p}</p>;
        if ("ul" in b)
          return (
            <ul key={i}>
              {b.ul.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          );
        if ("ol" in b)
          return (
            <ol key={i}>
              {b.ol.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          );
        return (
          <aside key={i} className="my-8 rounded-[22px] bg-blush p-6 font-serif text-[21px] leading-snug">
            {b.tip}
          </aside>
        );
      })}
    </div>
  );
}
