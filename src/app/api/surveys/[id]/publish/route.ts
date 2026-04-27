import { NextResponse } from "next/server";
import { SurveyStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getServerAuthSession } from "@/lib/auth";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerAuthSession();
  const companyId = session?.user?.companyId;
  if (!companyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const survey = await prisma.survey.findFirst({
    where: { id, companyId },
    select: { id: true, status: true },
  });
  if (!survey) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const updated = await prisma.survey.update({
    where: { id },
    data: {
      status: survey.status === SurveyStatus.PUBLISHED ? SurveyStatus.CLOSED : SurveyStatus.PUBLISHED,
      publishedAt: new Date(),
    },
  });
  return NextResponse.json(updated);
}
