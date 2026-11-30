import type { Metadata } from "next";
import { Suspense } from "react";
import { Addresses, ChangePassword, DeleteAccount, MarketingToggle, ProfileForm } from "@/features/account/components/settings-forms";
import { SignedOut } from "@/features/account/components/signed-out";
import { getProfile, listAddresses } from "@/features/account/repository";
import { getCustomer } from "@/features/account/session";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getZones } from "@/features/catalogue/repository";

export const metadata: Metadata = { title: "Settings" };

function Block({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line pt-8">
      <h2 className="display-sm mb-6">{title}</h2>
      {children}
    </section>
  );
}

async function Settings() {
  const me = await getCustomer();
  if (!me) return <SignedOut next="/account/settings" />;
  const [profile, addresses, zones] = await Promise.all([getProfile(me.id), listAddresses(me.id), getZones()]);
  return (
    <div className="flex flex-col gap-12">
      <Block title="Profile">
        <p className="mb-5 text-[14px] text-taupe">Signed in as {me.email}</p>
        <ProfileForm name={me.name} phone={profile?.phone ?? ""} />
      </Block>
      <Block title="Addresses" id="addresses">
        <Addresses
          zones={zones.map((z) => ({ id: z.id, name: z.name }))}
          addresses={addresses.map((a) => ({ ...a, zoneName: zones.find((z) => z.id === a.zoneId)?.name ?? null }))}
        />
      </Block>
      <Block title="Password">
        <ChangePassword />
      </Block>
      <Block title="Privacy" id="privacy">
        <div className="flex flex-col gap-8">
          <MarketingToggle initial={!!profile?.marketingOptIn} />
          <div>
            <p className="mb-2">Download my data</p>
            <p className="mb-4 text-[13px] text-taupe">A copy of everything we hold about you, as a JSON file.</p>
            <a href="/account/export" className="inline-flex h-10 items-center rounded-full border border-espresso px-5 text-[11px] tracking-[0.2em] uppercase hover:bg-espresso hover:text-ivory" data-testid="export-data">
              Download
            </a>
          </div>
          <div>
            <p className="mb-2">Delete my account</p>
            <DeleteAccount />
          </div>
        </div>
      </Block>
      <div className="border-t border-line pt-8">
        <SignOutButton />
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <h1 className="display-md mb-8">Settings</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[24px] bg-mist" />}>
        <Settings />
      </Suspense>
    </>
  );
}
