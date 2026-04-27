import { redirect } from "next/navigation";
import { getServerAuthSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireCompanySession() {
  const session = await getServerAuthSession();
  if (!session?.user?.id || !session.user.companyId) {
    redirect("/login");
  }
  return session;
}

export async function getCompanyContext() {
  const session = await requireCompanySession();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { company: true },
  });
  if (!user) {
    redirect("/login");
  }
  return {
    user,
    companyId: user.companyId,
    company: user.company,
  };
}
