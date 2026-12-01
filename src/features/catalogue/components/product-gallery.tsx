"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { cn } from "cn";

/** Swipe on phones (scroll-snap + dots), thumbnails on desktop. */
export function ProductGallery({ images, name }: { images: { id: number; url: string; alt: string }[]; name: string }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  if (!images.length) return <div className="card-photo aspect-[4/5]" aria-label={name} />;

  const go = (i: number) => {
    setActive(i);
    const el = track.current;
    if (el) el.scrollTo({ left: el.clientWidth * i, behavior: "smooth" });
  };

  return (
    <div>
      <div
        ref={track}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[28px]"
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / el.clientWidth);
          if (i !== active) setActive(i);
        }}
      >
        {images.map((img, i) => (
          <div key={img.id} className="relative aspect-[4/5] w-full shrink-0 snap-center bg-mist">
            <Image src={img.url} alt={img.alt} fill loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : "auto"} sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
        ))}
      </div>
      {images.length > 1 ? (
        <>
          <div className="mt-4 flex justify-center gap-2 md:hidden" aria-hidden="true">
            {images.map((img, i) => (
              <span key={img.id} className={cn("h-1 rounded-full transition-all", i === active ? "w-6 bg-espresso" : "w-1.5 bg-espresso/25")} />
            ))}
          </div>
          <div className="mt-4 hidden gap-3 md:flex">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show image ${i + 1}`}
                aria-current={i === active}
                className={cn("relative size-20 overflow-hidden rounded-[16px] bg-mist ring-offset-2 ring-offset-ivory transition", i === active ? "ring-1 ring-espresso" : "opacity-70 hover:opacity-100")}
              >
                <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
