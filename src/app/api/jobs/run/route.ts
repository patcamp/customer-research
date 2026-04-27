import { NextResponse } from "next/server";
import { processPendingJobs } from "@/lib/jobs";
import { getServerAuthSession } from "@/lib/auth";

export async function POST() {
  try {
    const session = await getServerAuthSession();
    const companyId = session?.user?.companyId;
    if (!companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const result = await processPendingJobs(5, companyId);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process jobs" },
      { status: 500 },
    );
  }
}
