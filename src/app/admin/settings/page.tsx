import type { Metadata } from "next";
import { SettingsForm } from "@/features/admin/components/admin-forms";
import { AdminHeader } from "@/features/admin/components/ui";
import { storeSettingsRow } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";

export const metadata: Metadata = { title: "Settings" };
export const instant = false;

export default async function SettingsPage() {
  await requireAdmin();
  const s = await storeSettingsRow();
  return (
    <div className="flex flex-col gap-5">
      <AdminHeader title="Settings" sub="Changes show on the store straight away." />
      <SettingsForm initial={{ whatsappNumber: s?.whatsappNumber ?? "", bannerDesktop: s?.bannerDesktop ?? "", bannerMobile: s?.bannerMobile ?? "" }} />
    </div>
  );
}
