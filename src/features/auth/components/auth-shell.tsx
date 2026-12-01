import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@/components/brand/logo";

/** Split layout: form left, photo right. On phones the photo is a short banner under an overlapping form panel. */
export function AuthShell({ title, subtitle, image, imageAlt, children }: { title: React.ReactNode; subtitle?: string; image: string; imageAlt: string; children: React.ReactNode }) {
  return (
    <main id="main" data-auth-shell className="grid min-h-dvh md:grid-cols-2">
      <div className="relative h-56 md:order-2 md:h-auto">
        <Image src={image} alt={imageAlt} fill loading="eager" fetchPriority="high" sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/40 to-transparent md:hidden" />
        <Link href="/" aria-label="Evéra home" className="absolute top-5 left-5 text-ivory md:hidden">
          <Wordmark className="text-[20px]" />
        </Link>
      </div>
      <div className="relative -mt-8 rounded-t-[28px] bg-ivory px-5 pt-10 pb-12 md:mt-0 md:flex md:items-center md:justify-center md:rounded-none md:px-12">
        <div className="mx-auto w-full max-w-md">
          <Link href="/" aria-label="Evéra home" className="mb-14 hidden md:inline-flex">
            <Wordmark className="text-[22px]" />
          </Link>
          <h1 className="display-md">{title}</h1>
          {subtitle ? <p className="lede mt-3">{subtitle}</p> : null}
          <div className="mt-9">{children}</div>
        </div>
      </div>
    </main>
  );
}
