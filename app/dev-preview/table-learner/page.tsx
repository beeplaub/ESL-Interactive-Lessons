import { LessonBlockPreview, type PreviewLessonBlock } from "@/components/LessonBlockPreview";
import type { Json } from "@/types/database.types";

const blocks: PreviewLessonBlock[] = [
  {
    id: "table-without-caption",
    position: 1,
    block_type: "TABLE",
    content: {
      headers: ["Base form", "Past form"],
      rows: [["go", "went"], ["write", "wrote"]],
    } as unknown as Json,
  },
  {
    id: "table-with-bengali",
    position: 2,
    block_type: "TABLE",
    content: {
      headers: ["Base form", "Past form"],
      rows: [["go", "went"], ["write", "wrote"]],
      headers_bn: ["বর্তমান রূপ", "অতীত রূপ"],
      rows_bn: [["যাওয়া", "গিয়েছিল"], ["লেখা", "লিখেছিল"]],
    } as unknown as Json,
  },
];

export default function TableLearnerPreviewPage() {
  return (
    <main className="min-h-screen bg-[var(--br-surface-muted)] px-4 py-8 text-[var(--br-text)] sm:px-8">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-[var(--br-brand)]">Local learner preview</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Table block title and language controls</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--br-text-muted)]">The first table has no caption or Bengali text. The second has Bengali text and should show its language control, without a default “Table” title.</p>
        <div className="mt-6">
          <LessonBlockPreview blocks={blocks} alwaysOpen />
        </div>
      </div>
    </main>
  );
}
