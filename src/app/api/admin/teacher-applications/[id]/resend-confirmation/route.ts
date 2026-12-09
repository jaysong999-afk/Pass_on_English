import { NextResponse } from "next/server";
import { guardAdminApi, isAdminGuardResponse } from "@/lib/auth/admin-api-guard";
import { getTeacherApplicationByIdFreshInDb } from "@/lib/teacher-applications/repository";
import { resendTeacherSignupConfirmation } from "@/lib/teacher-onboarding/email";

export async function POST(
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
  if (application.status !== "pending") {
    return NextResponse.json({ error: "not_pending" }, { status: 409 });
  }

  const { error } = await resendTeacherSignupConfirmation(application.email);
  if (error) {
    const rateLimited = error.message.toLowerCase().includes("rate limit");
    return NextResponse.json(
      { error: rateLimited ? "resend_rate_limited" : "resend_failed" },
      { status: rateLimited ? 429 : 400 }
    );
  }
  return NextResponse.json({ sent: true });
}
