import { NextResponse } from "next/server";
import { requireCourseAccess } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteMediaObject } from "@/lib/storage/mediaStorage";

const EXTENSION_TYPES: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ courseId: string; resourceId: string }> }) {
  const { courseId, resourceId } = await params;
  await requireCourseAccess(courseId, "manage_curriculum");

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return jsonError("Enter valid resource details.", 400); }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (!title || title.length > 120) return jsonError("Add a title up to 120 characters.", 400);
  if (description.length > 300) return jsonError("Descriptions must be 300 characters or fewer.", 400);

  try {
    const admin = createAdminClient();
    const { data: resource, error: readError } = await (admin as any).from("course_resources")
      .select("id,resource_type,file_name,mime_type,external_url,bucket,path")
      .eq("course_id", courseId).eq("id", resourceId).maybeSingle();
    if (readError) return jsonError("Could not load this resource.", 500);
    if (!resource) return jsonError("Resource not found.", 404);

    const changes: Record<string, string | null> = {
      title: title.slice(0, 120),
      description: description ? description.slice(0, 300) : null,
    };

    if (resource.resource_type === "UPLOAD") {
      const fileName = typeof body.file_name === "string" ? body.file_name.trim() : "";
      const safeName = fileName.split(/[\\/]/).pop()?.replace(/[\r\n\0]/g, "_") ?? "";
      const originalExtension = resource.file_name.split(".").pop()?.toLowerCase() ?? "";
      const nextExtension = safeName.split(".").pop()?.toLowerCase() ?? "";
      if (!safeName || safeName.length > 180 || !originalExtension || originalExtension !== nextExtension) {
        return jsonError("Keep the existing file extension and use a filename up to 180 characters.", 400);
      }
      changes.file_name = safeName;
    } else {
      const rawUrl = typeof body.external_url === "string" ? body.external_url.trim() : "";
      let parsedUrl: URL;
      try { parsedUrl = new URL(rawUrl); }
      catch { return jsonError("Enter a valid https:// link.", 400); }
      if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
        return jsonError("Resource links must use https:// and cannot contain embedded credentials.", 400);
      }
      changes.external_url = parsedUrl.toString();
      if (resource.resource_type === "WEB_LINK") {
        changes.file_name = parsedUrl.hostname.slice(0, 180);
        changes.mime_type = "application/x-course-website-link";
      } else {
        const fileName = parsedUrl.pathname.split("/").filter(Boolean).pop()?.slice(0, 180) || parsedUrl.hostname.slice(0, 180);
        const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
        changes.file_name = fileName;
        changes.mime_type = EXTENSION_TYPES[extension] ?? "application/x-course-linked-file";
      }
    }

    const { data, error } = await (admin as any).from("course_resources").update(changes)
      .eq("course_id", courseId).eq("id", resourceId)
      .select("id,title,description,file_name,mime_type,file_size,resource_type,external_url").single();
    if (error || !data) return jsonError("The resource could not be updated. Please try again.", 500);
    return NextResponse.json({ resource: data });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Could not update this resource.", 500);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ courseId: string; resourceId: string }> }) {
  const { courseId, resourceId } = await params;
  await requireCourseAccess(courseId, "manage_curriculum");
  try {
    const admin = createAdminClient();
    const { data: resource, error: readError } = await (admin as any).from("course_resources").select("id,bucket,path").eq("course_id", courseId).eq("id", resourceId).maybeSingle();
    if (readError) return NextResponse.json({ error: "Could not load this resource." }, { status: 500 });
    if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });
    await deleteMediaObject(admin, { provider: "r2", bucket: resource.bucket, path: resource.path });
    const { error } = await (admin as any).from("course_resources").delete().eq("course_id", courseId).eq("id", resourceId);
    if (error) return NextResponse.json({ error: "The file was removed from storage, but its listing could not be deleted." }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete this resource." }, { status: 500 });
  }
}
