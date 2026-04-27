import { NextResponse } from "next/server";
import { SourceType, UploadStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { enqueueIngestJob } from "@/lib/jobs";
import { getServerAuthSession } from "@/lib/auth";

function parseSourceType(value?: string | null): SourceType {
  if (!value) return SourceType.OTHER;
  const upper = value.toUpperCase();
  const found = Object.values(SourceType).find((item) => item === upper);
  if (found) {
    return found;
  }
  return SourceType.OTHER;
}

export async function POST(request: Request) {
  try {
    const session = await getServerAuthSession();
    const companyId = session?.user?.companyId;
    if (!companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const sourceType = parseSourceType(String(formData.get("sourceType") ?? "OTHER"));
    const rawText = String(formData.get("rawText") ?? "");
    const file = formData.get("file");

    let fileName = "transcript.txt";
    let content = rawText;
    if (file instanceof File) {
      fileName = file.name;
      content = await file.text();
    }
    if (!content.trim()) {
      return NextResponse.json({ error: "No content provided." }, { status: 400 });
    }

    const upload = await prisma.upload.create({
      data: {
        companyId,
        sourceType,
        fileName,
        rawContent: content,
        status: UploadStatus.PENDING,
      },
    });
    const job = await enqueueIngestJob(upload.id, companyId);

    return NextResponse.json({ uploadId: upload.id, jobId: job.id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create upload" },
      { status: 500 },
    );
  }
}
