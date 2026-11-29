"use client";

import { useMemo, useRef, useState } from "react";
import { AudioLines, Check, ExternalLink, FileImage, FileText, Globe2, LoaderCircle, Link2, Pencil, Plus, Search, Trash2, UploadCloud, X } from "lucide-react";
import { formatResourceSize, resourceKindLabel, type CourseResourceView } from "@/components/courseResourcesTypes";

type ResourceFilter = "All files" | "PDFs" | "Images" | "Audio" | "Links";

function resourceCategory(resource: CourseResourceView): ResourceFilter {
  if (resource.resource_type !== "UPLOAD" && resource.resource_type !== "FILE_LINK") return "Links";
  if (resource.mime_type === "application/pdf") return "PDFs";
  if (resource.mime_type.startsWith("image/")) return "Images";
  if (resource.mime_type.startsWith("audio/")) return "Audio";
  if (resource.resource_type === "FILE_LINK" && /\.(pdf|jpe?g|png|webp|mp3|m4a|wav)(?:$|[?#])/i.test(resource.file_name)) {
    if (/\.(jpe?g|png|webp)(?:$|[?#])/i.test(resource.file_name)) return "Images";
    if (/\.(mp3|m4a|wav)(?:$|[?#])/i.test(resource.file_name)) return "Audio";
    return "PDFs";
  }
  return "All files";
}

function ResourceKindIcon({ resource }: { resource: CourseResourceView }) {
  if (resource.resource_type === "WEB_LINK") return <Globe2 size={17} />;
  if (resource.resource_type === "FILE_LINK") return <ExternalLink size={17} />;
  if (resource.mime_type.startsWith("image/")) return <FileImage size={17} />;
  if (resource.mime_type.startsWith("audio/")) return <AudioLines size={17} />;
  return <FileText size={17} />;
}

export function CourseResourcesManager({ courseId, initialResources }: { courseId: string; initialResources: CourseResourceView[] }) {
  const [resources, setResources] = useState(initialResources);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resourceType, setResourceType] = useState<"UPLOAD" | "FILE_LINK" | "WEB_LINK">("UPLOAD");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CourseResourceView | null>(null);
  const [filter, setFilter] = useState<ResourceFilter>("All files");
  const [query, setQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function upload(formData: FormData) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/admin/courses/${encodeURIComponent(courseId)}/resources`, { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed.");
      setResources((current) => [...current, result.resource]);
      setMessage(resourceType === "UPLOAD" ? "Resource uploaded to private R2." : "Resource link added.");
      if (fileRef.current) fileRef.current.value = "";
      formRef.current?.reset();
      setShowAddForm(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not upload the file."); }
    finally { setBusy(false); }
  }

  async function saveEdit(resource: CourseResourceView, formData: FormData) {
    setBusy(true); setError(""); setMessage("");
    try {
      const payload = {
        title: String(formData.get("title") ?? ""),
        description: String(formData.get("description") ?? ""),
        file_name: String(formData.get("file_name") ?? ""),
        external_url: String(formData.get("external_url") ?? ""),
      };
      const response = await fetch(`/api/admin/courses/${encodeURIComponent(courseId)}/resources/${encodeURIComponent(resource.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save the resource.");
      setResources((current) => current.map((item) => item.id === resource.id ? result.resource : item));
      setEditingId(null); setMessage("Resource changes saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save the resource."); }
    finally { setBusy(false); }
  }

  async function confirmRemove() {
    if (!deleting) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/admin/courses/${encodeURIComponent(courseId)}/resources/${encodeURIComponent(deleting.id)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete the resource.");
      setResources((current) => current.filter((item) => item.id !== deleting.id));
      setMessage("Resource deleted."); setDeleting(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete this resource."); }
    finally { setBusy(false); }
  }

  const modes = [
    { id: "UPLOAD" as const, label: "Upload file", detail: "Private R2", Icon: UploadCloud },
    { id: "FILE_LINK" as const, label: "File link", detail: "PDF, image, audio…", Icon: Link2 },
    { id: "WEB_LINK" as const, label: "Website", detail: "Article or page", Icon: Globe2 },
  ];
  const filters: ResourceFilter[] = ["All files", "PDFs", "Images", "Audio", "Links"];
  const filterCounts = useMemo(() => ({
    "All files": resources.length,
    PDFs: resources.filter((item) => resourceCategory(item) === "PDFs").length,
    Images: resources.filter((item) => resourceCategory(item) === "Images").length,
    Audio: resources.filter((item) => resourceCategory(item) === "Audio").length,
    Links: resources.filter((item) => resourceCategory(item) === "Links").length,
  }), [resources]);
  const filteredResources = useMemo(() => {
    const term = query.trim().toLowerCase();
    return resources.filter((item) => (filter === "All files" || resourceCategory(item) === filter)
      && (!term || `${item.title} ${item.description ?? ""} ${item.file_name} ${item.external_url ?? ""}`.toLowerCase().includes(term)));
  }, [filter, query, resources]);

  return <div className="min-w-0">
    <section className="min-w-0 overflow-hidden rounded-2xl border border-[var(--br-border)] bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--br-border)] px-4 py-4 sm:px-5">
        <div className="min-w-0"><h3 className="font-bold text-ink">Shared resources</h3><p className="mt-1 text-sm text-[var(--br-text-muted)]">Manage the files and links learners can access.</p></div>
        <div className="flex shrink-0 items-center gap-2"><span className="rounded-full bg-[var(--br-brand-soft)] px-2.5 py-1 text-xs font-bold text-[var(--br-brand)]">{resources.length}</span><button type="button" onClick={() => { setShowAddForm((open) => !open); setError(""); setMessage(""); }} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--br-brand)] px-3 text-sm font-bold text-white shadow-sm transition hover:brightness-105"><Plus size={16} />{showAddForm ? "Close form" : "Add a resource"}</button></div>
      </header>

      {showAddForm ? <form ref={formRef} id="course-resource-upload-form" action={upload} className="border-b border-[var(--br-border)] bg-[var(--br-canvas-elevated)]/40 p-4 sm:p-5">
        <input type="hidden" name="resourceType" value={resourceType} />
        <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[var(--br-brand-soft)] text-[var(--br-brand)]">{resourceType === "UPLOAD" ? <UploadCloud size={18} /> : resourceType === "FILE_LINK" ? <Link2 size={18} /> : <Globe2 size={18} />}</span><div><h3 className="font-bold text-ink">Add a resource</h3><p className="text-xs text-[var(--br-text-muted)]">Choose how learners will open it.</p></div><button type="button" onClick={() => setShowAddForm(false)} className="ml-auto grid size-8 place-items-center rounded-lg text-[var(--br-text-muted)] hover:bg-white" aria-label="Close add resource form"><X size={17} /></button></div>
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--br-surface-muted)] p-1" role="group" aria-label="Resource type">{modes.map(({ id, label, detail, Icon }) => <button key={id} type="button" aria-pressed={resourceType === id} onClick={() => { setResourceType(id); setError(""); setMessage(""); }} className={`min-w-0 rounded-lg px-1.5 py-2 text-center transition ${resourceType === id ? "bg-surface text-[var(--br-brand)] shadow-sm ring-1 ring-[var(--br-brand)]/10" : "text-[var(--br-text-muted)] hover:text-[var(--br-text)]"}`}><Icon size={16} className="mx-auto" /><span className="mt-1 block truncate text-[11px] font-bold">{label}</span><span className="hidden truncate text-[9px] sm:block">{detail}</span></button>)}</div>
        <p className="mt-3 text-xs leading-5 text-[var(--br-text-muted)]">{resourceType === "UPLOAD" ? "Files are stored privately in R2. Only enrolled learners can download them." : resourceType === "FILE_LINK" ? "Paste a direct file URL. The file type is detected from its extension." : "Share an article or other website. It opens in a new tab."}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-ink">Display title<input name="title" required maxLength={120} placeholder="e.g. Intonation Practice Pack" className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-white px-3 py-2.5 text-sm" /></label>
          <label className="block text-sm font-semibold text-ink">Short description <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="description" maxLength={300} placeholder="What learners will find here" className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-white px-3 py-2.5 text-sm" /></label>
          {resourceType === "UPLOAD" ? <label className="block text-sm font-semibold text-ink sm:col-span-2">Choose a file<input ref={fileRef} name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.mp3,.m4a,.wav,.docx,.xlsx" className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--br-brand-soft)] file:px-3 file:py-2 file:font-bold file:text-[var(--br-brand)]" /></label> : <label className="block text-sm font-semibold text-ink sm:col-span-2">{resourceType === "FILE_LINK" ? "Direct file URL" : "Website URL"}<input name="url" type="url" required placeholder={resourceType === "FILE_LINK" ? "https://example.com/practice-pack.pdf" : "https://example.com/article"} className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-white px-3 py-2.5 text-sm" /></label>}
        </div>
        {error ? <p role="alert" className="mt-3 text-sm font-semibold text-[var(--br-danger)]">{error}</p> : null}
        <button type="submit" disabled={busy} className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[var(--br-brand)] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60 sm:w-auto">{busy ? <LoaderCircle size={16} className="animate-spin" /> : resourceType === "UPLOAD" ? <UploadCloud size={16} /> : <ExternalLink size={16} />}{busy ? "Working…" : resourceType === "UPLOAD" ? "Upload to R2" : "Add link"}</button>
      </form> : null}

      <div className="flex min-w-0 flex-col gap-3 border-b border-[var(--br-border)] p-3 sm:flex-row sm:items-center sm:px-4">
        <label className="relative block min-w-0 sm:flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--br-text-muted)]" /><span className="sr-only">Search course resources</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search resources" className="h-10 w-full rounded-xl border border-[var(--br-border)] bg-white pl-9 pr-3 text-sm outline-none transition-colors focus:border-violet-500 focus:ring-0" /></label>
        <div className="grid min-w-0 grid-cols-5 gap-1.5 sm:flex sm:shrink-0 sm:gap-2" role="group" aria-label="Filter resources">{filters.map((item) => <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={`inline-flex h-9 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-1.5 text-[10px] font-bold transition-colors sm:px-2.5 sm:text-xs ${filter === item ? "border-[#653cff] bg-[#653cff] text-white shadow-sm" : "border-[var(--br-border)] bg-white text-[var(--br-text-muted)] hover:border-[#653cff]/60 hover:text-[#653cff]"}`}><span className="truncate">{item}</span><span className="hidden text-[10px] opacity-75 sm:inline">{filterCounts[item]}</span></button>)}</div>
      </div>

      {message ? <p role="status" className="border-b border-[var(--br-border)] bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">{message}</p> : null}
      {error ? <p role="alert" className="border-b border-[var(--br-border)] bg-rose-50 px-4 py-2.5 text-sm font-semibold text-[var(--br-danger)]">{error}</p> : null}

      <div className="divide-y divide-[var(--br-border)]">
        {filteredResources.map((resource) => <article key={resource.id} className="min-w-0 px-4 py-3.5 sm:px-5">
          {editingId === resource.id ? <form action={(formData) => saveEdit(resource, formData)} className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-ink">Edit resource</p><button type="button" onClick={() => setEditingId(null)} className="grid size-8 place-items-center rounded-lg text-[var(--br-text-muted)] hover:bg-white" aria-label="Cancel editing"><X size={16} /></button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-[var(--br-text-muted)]">Display title<input name="title" required maxLength={120} defaultValue={resource.title} className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-white px-3 py-2.5 text-sm font-normal text-ink" /></label>
              <label className="block text-xs font-bold text-[var(--br-text-muted)]">Description <span className="font-normal">(optional)</span><input name="description" maxLength={300} defaultValue={resource.description ?? ""} className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-white px-3 py-2.5 text-sm font-normal text-ink" /></label>
              {resource.resource_type === "UPLOAD" ? <label className="block text-xs font-bold text-[var(--br-text-muted)] sm:col-span-2">Download filename<input name="file_name" required maxLength={180} defaultValue={resource.file_name} className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-white px-3 py-2.5 text-sm font-normal text-ink" /><span className="mt-1 block font-normal">Keep the existing file extension. This changes the downloaded filename.</span></label> : <label className="block text-xs font-bold text-[var(--br-text-muted)] sm:col-span-2">{resource.resource_type === "WEB_LINK" ? "Website URL" : "File URL"}<input name="external_url" type="url" required defaultValue={resource.external_url ?? ""} className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-white px-3 py-2.5 text-sm font-normal text-ink" /></label>}
            </div>
            <div className="flex justify-end"><button type="submit" disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--br-brand)] px-3 text-sm font-bold text-white disabled:opacity-60">{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}Save changes</button></div>
          </form> : <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--br-brand-soft)] text-[var(--br-brand)]"><ResourceKindIcon resource={resource} /></span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{resource.title}</p><p className="truncate text-xs text-[var(--br-text-muted)]">{resource.file_name} <span aria-hidden="true">·</span> {resource.resource_type === "UPLOAD" ? formatResourceSize(resource.file_size) : resourceKindLabel(resource)}</p>{resource.description ? <p className="mt-0.5 truncate text-xs text-[var(--br-text-muted)]">{resource.description}</p> : null}</div>
            <button type="button" disabled={busy} onClick={() => { setEditingId(resource.id); setError(""); setMessage(""); }} className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--br-brand)] transition hover:bg-[var(--br-brand-soft)] disabled:opacity-50" aria-label={`Edit ${resource.title}`} title="Edit resource"><Pencil size={16} /></button>
            <button type="button" disabled={busy} onClick={() => setDeleting(resource)} className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--br-danger)] transition hover:bg-[var(--br-danger)]/10 disabled:opacity-50" aria-label={`Delete ${resource.title}`} title="Delete resource"><Trash2 size={16} /></button>
          </div>}
        </article>)}
        {!filteredResources.length ? <div className="px-5 py-10 text-center"><p className="text-sm font-semibold text-[var(--br-text-muted)]">{resources.length ? "No resources in this category" : "No course resources yet"}</p><p className="mt-1 text-xs text-[var(--br-text-muted)]">{resources.length ? "Choose another category or search term." : "Select Add a resource when you’re ready to share a file or link."}</p></div> : null}
      </div>
    </section>

    {deleting ? <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.currentTarget === event.target && !busy) setDeleting(null); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="delete-course-resource-title" aria-describedby="delete-course-resource-description" className="w-full max-w-sm rounded-2xl border border-[var(--br-border)] bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-[var(--br-danger)]"><Trash2 size={18} /></span><div className="min-w-0"><h3 id="delete-course-resource-title" className="font-bold text-ink">Delete this resource?</h3><p id="delete-course-resource-description" className="mt-1 break-words text-sm leading-5 text-[var(--br-text-muted)]"><strong className="font-semibold text-ink">{deleting.title}</strong> will be removed from the course. Uploaded files will also be removed from private storage.</p></div></div>
        {error ? <p role="alert" className="mt-3 text-sm font-semibold text-[var(--br-danger)]">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => setDeleting(null)} className="h-9 rounded-lg border border-[var(--br-border)] px-3 text-sm font-semibold text-[var(--br-text)] disabled:opacity-50">Cancel</button><button type="button" disabled={busy} onClick={() => void confirmRemove()} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--br-danger)] px-3 text-sm font-bold text-white disabled:opacity-60">{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Trash2 size={15} />}Confirm delete</button></div>
      </section>
    </div> : null}
  </div>;
}
