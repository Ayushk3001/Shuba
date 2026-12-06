import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { businessInvestmentSchema } from "@/lib/validations/finance";
import {
  recordBusinessInvestment,
  reverseBusinessInvestment,
} from "@/services/finance.service";
import { toNumber } from "@/lib/utils/format";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [investments, partnerContributions, partnerSettlements] =
      await Promise.all([
        prisma.businessInvestment.findMany({
          where: { businessId: user.businessId },
          include: { recordedBy: { select: { name: true } } },
          orderBy: { investmentDate: "desc" },
        }),
        prisma.partnerContribution.findMany({
          where: { businessId: user.businessId },
          include: { partner: { select: { name: true } } },
          orderBy: { contributionDate: "desc" },
        }),
        prisma.partnerSettlement.findMany({
          where: { businessId: user.businessId },
          include: { partner: { select: { name: true } } },
          orderBy: { settlementDate: "desc" },
        }),
      ]);

    return NextResponse.json({
      investments: investments.map((i) => ({ ...i, amount: toNumber(i.amount) })),
      partnerContributions: partnerContributions.map((c) => ({
        ...c,
        amount: toNumber(c.amount),
      })),
      partnerSettlements: partnerSettlements.map((s) => ({
        ...s,
        amount: toNumber(s.amount),
      })),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load investments" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = businessInvestmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid investment input" },
        { status: 400 }
      );
    }

    const investment = await recordBusinessInvestment(
      user.businessId,
      user.id,
      parsed.data
    );
    return NextResponse.json({ investment }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record investment" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "Investment ID is required" }, { status: 400 });
    }
    const updated = await reverseBusinessInvestment(
      user.businessId,
      user.id,
      body.id
    );
    return NextResponse.json({ investment: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reverse investment" },
      { status: 400 }
    );
  }
}
