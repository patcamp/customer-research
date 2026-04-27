import { NextResponse } from "next/server";
import { getGlobalSummary } from "@/lib/data";
import { getServerAuthSession } from "@/lib/auth";

export async function GET() {
  const session = await getServerAuthSession();
  const companyId = session?.user?.companyId;
  if (!companyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await getGlobalSummary(companyId);
  const markdown = `# Customer Research Brief

Total feedback analyzed: ${summary.totalFeedback}

## Top Themes
${summary.lines.join("\n")}
`;

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": "attachment; filename=customer-research-brief.md",
    },
  });
}
