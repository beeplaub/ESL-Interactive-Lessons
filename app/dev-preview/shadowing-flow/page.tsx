import { ShadowingFlowMock } from "@/components/dev-preview/ShadowingFlowMock";
import { listApprovedSpeechPrompts } from "@/app/admin/speech-practice/actions";

export const metadata = { title: "Shadowing Flow Preview | BrenUp" };

export default async function ShadowingFlowPreviewPage() {
  let prompt: { id: string; title: string; text: string; cefr_level: string | null; accent: string; audio_url: string } | null = null;
  try {
    const prompts = await listApprovedSpeechPrompts("SHADOWING");
    for (const item of prompts) {
      const variants = Object.entries(item.audio_variants as Record<string, { url?: string; status?: string }>);
      const preferred = variants.find(([accent, variant]) => ["en-GB", "en-US"].includes(accent) && variant.status === "APPROVED" && Boolean(variant.url));
      const available = preferred ?? variants.find(([, variant]) => variant.status === "APPROVED" && Boolean(variant.url));
      if (!available?.[1].url) continue;
      prompt = { id: item.id, title: item.title, text: item.text, cefr_level: item.cefr_level, accent: available[0], audio_url: available[1].url };
      break;
    }
  } catch {
    // Render the empty-state guidance if the current session cannot read approved prompts.
  }
  return <ShadowingFlowMock prompt={prompt} />;
}
