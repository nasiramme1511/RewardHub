import { connection } from "next/server";
import { redirect } from "next/navigation";
import ReferralDashboard from "@/components/referrals/referral-dashboard";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";

export default async function ReferralsPage() {
  await connection();
  const auth = await validateSession();
  if (!auth) redirect("/login");
  if (auth.user.role === "ADMIN") redirect("/admin");

  const account = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      referralCode: true,
      referralsMade: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true, status: true, rewardAmount: true, createdAt: true,
          referredUser: { select: { fullName: true, email: true, createdAt: true } },
        },
      },
    },
  });
  if (!account) redirect("/login");

  return (
    <ReferralDashboard
      referralCode={account.referralCode}
      referrals={account.referralsMade.map(r => ({
        ...r,
        rewardAmount: r.rewardAmount?.toString() ?? null,
        createdAt: r.createdAt.toISOString(),
        referredUser: { ...r.referredUser, createdAt: r.referredUser.createdAt.toISOString() },
      }))}
    />
  );
}
