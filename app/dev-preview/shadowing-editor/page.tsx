import { ShadowingEditorMock } from "@/components/dev-preview/ShadowingEditorMock";

export const metadata = { title: "Shadowing creator editor preview" };

export default function ShadowingEditorPreviewPage() {
  return <main className="min-h-dvh bg-slate-100"><ShadowingEditorMock /></main>;
}
