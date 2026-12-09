import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LearnerAppShell } from "@/components/LearnerAppShell";
import { LanguageProfileDashboard } from "@/components/LanguageProfileDashboard";
import { requireUser } from "@/lib/auth";
import { getLanguageProfileSummary } from "@/lib/languageProfileService";

export default async function LanguageProfilePage() {
  const { user, profile } = await requireUser();
  const cookieStore = await cookies();
  if (profile?.role === "ADMIN" && cookieStore.get("view_mode")?.value !== "learner") redirect("/admin");

  const { profile: languageProfile } = await getLanguageProfileSummary(user.id);
  return (
    <LearnerAppShell active="language-profile" showRightSidebar>
      <LanguageProfileDashboard profile={languageProfile} />
    </LearnerAppShell>
  );
}
