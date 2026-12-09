import { NextResponse } from "next/server";
import { guardAdminApi, isAdminGuardResponse } from "@/lib/auth/admin-api-guard";
import { getTeacherApplicationByIdFreshInDb } from "@/lib/teacher-applications/repository";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await guardAdminApi();
  if (isAdminGuardResponse(guard)) return guard;

  const { id } = await params;
  const application = await getTeacherApplicationByIdFreshInDb(id);
  if (!application) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json(
    { application },
    { headers: { "Cache-Control": "no-store" } }
  );
}
