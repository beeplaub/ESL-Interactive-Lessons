"use client";

import { useState } from "react";
import { BilingualFieldEditor } from "@/components/BilingualBlockFields";
import { ModernTableGrid, type TableMergeRegion } from "@/components/ModernTableGrid";

export default function TableEditorPreviewPage() {
  const [headers, setHeaders] = useState(["Base form", "Past simple", "Past participle"]);
  const [rows, setRows] = useState([["go", "went", "gone"], ["write", "wrote", "written"], ["see", "saw", ""], ["", "", ""]]);
  const [headersBn, setHeadersBn] = useState(["বর্তমান রূপ", "অতীত", "সম্পূর্ণ অতীত রূপ"]);
  const [rowsBn, setRowsBn] = useState([["যাওয়া", "গিয়েছিল", "গেছে"], ["লেখা", "লিখেছিল", "লিখেছে"], ["দেখা", "দেখেছিল", ""], ["", "", ""]]);
  const [merges, setMerges] = useState<TableMergeRegion[]>([]);
  const [mobileLayout, setMobileLayout] = useState("stacked");
  const [hideUntilRevealed, setHideUntilRevealed] = useState(false);
  const addColumn = () => {
    setHeaders((current) => [...current, `Column ${current.length + 1}`]); setHeadersBn((current) => [...current, ""]);
    setRows((current) => current.map((row) => [...row, ""])); setRowsBn((current) => current.map((row) => [...row, ""]));
  };
  const removeColumn = (index: number) => {
    setHeaders((current) => current.filter((_, i) => i !== index)); setHeadersBn((current) => current.filter((_, i) => i !== index));
    setRows((current) => current.map((row) => row.filter((_, i) => i !== index))); setRowsBn((current) => current.map((row) => row.filter((_, i) => i !== index)));
    setMerges((current) => current.flatMap((region) => index < region.startCol ? [{ ...region, startCol: region.startCol - 1 }] : index >= region.startCol + region.colSpan ? [region] : region.colSpan <= 1 ? [] : [{ ...region, colSpan: region.colSpan - 1 }]));
  };
  const addRow = () => { setRows((current) => [...current, headers.map(() => "")]); setRowsBn((current) => [...current, headers.map(() => "")]); };
  const removeRow = (index: number) => { setRows((current) => current.filter((_, i) => i !== index)); setRowsBn((current) => current.filter((_, i) => i !== index)); setMerges((current) => current.flatMap((region) => index < region.startRow ? [{ ...region, startRow: region.startRow - 1 }] : index >= region.startRow + region.rowSpan ? [region] : region.rowSpan <= 1 ? [] : [{ ...region, rowSpan: region.rowSpan - 1 }])); };
  const mergeProps = { merges, onMerge: (region: TableMergeRegion) => {
    const occupied = (values: string[][]) => values.some((line, row) => line.some((cell, col) => row >= region.startRow && row < region.startRow + region.rowSpan && col >= region.startCol && col < region.startCol + region.colSpan && (row !== region.startRow || col !== region.startCol) && cell.trim()));
    if (occupied(rows) || occupied(rowsBn)) return "Clear the other selected cells in both languages before merging.";
    setMerges((current) => [...current, region]); return null;
  }, onUnmerge: (region: TableMergeRegion) => setMerges((current) => current.filter((item) => !(item.startRow === region.startRow && item.startCol === region.startCol && item.rowSpan === region.rowSpan && item.colSpan === region.colSpan))) };

  return <main className="min-h-screen bg-[var(--br-page)] px-4 py-8 sm:px-8">
    <div className="mx-auto max-w-5xl">
      <div className="mb-5"><p className="text-xs font-black uppercase tracking-[0.16em] text-[var(--br-action)]">Creator preview</p><h1 className="mt-1 text-2xl font-extrabold text-[var(--br-dark-card)]">Table block editor</h1><p className="mt-1 text-sm text-[var(--br-text-muted)]">A clean grid for building and translating lesson tables.</p></div>
      <section className="rounded-3xl border border-[var(--br-border)] bg-white p-4 shadow-[var(--br-shadow)] sm:p-6">
        <BilingualFieldEditor label="Build your table" english={<><label className="block text-sm font-semibold">Caption <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input defaultValue="Common irregular verbs" className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><ModernTableGrid headers={headers} rows={rows} setHeaders={setHeaders} setRows={setRows} onAddRow={addRow} onRemoveRow={removeRow} onAddColumn={addColumn} onRemoveColumn={removeColumn} {...mergeProps} /></>} bengali={<><label className="block text-sm font-semibold">বাংলা ক্যাপশন <span className="font-normal text-[var(--br-text-muted)]">(ঐচ্ছিক)</span><input defaultValue="কিছু অনিয়মিত ক্রিয়া" lang="bn" className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><ModernTableGrid headers={headersBn} rows={rowsBn} setHeaders={setHeadersBn} setRows={setRowsBn} onAddRow={addRow} onRemoveRow={removeRow} onAddColumn={addColumn} onRemoveColumn={removeColumn} {...mergeProps} bengali /></>} />
        <details className="group mt-4 rounded-2xl border border-[var(--br-border)]"><summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold">Display options<span className="text-[var(--br-text-muted)] transition group-open:rotate-90">›</span></summary><div className="grid gap-3 border-t border-[var(--br-border)] p-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hideUntilRevealed} onChange={(event) => setHideUntilRevealed(event.target.checked)} className="size-4 accent-[var(--br-brand)]" />Hide table until learners reveal it</label><label className="text-sm font-semibold">Mobile layout<select value={mobileLayout} onChange={(event) => setMobileLayout(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25"><option value="stacked">Stacked cards</option><option value="horizontal">Horizontal table</option></select></label></div></details>
      </section>
    </div>
  </main>;
}
