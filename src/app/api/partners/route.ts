import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import {
  partnerContributionSchema,
  partnerProfileUpdateSchema,
  partnerSettlementSchema,
} from "@/lib/validations/partner";
import {
  getPartnerSummaries,
  recordPartnerContribution,
  recordPartnerSettlement,
} from "@/services/partner.service";
import { recordAuditLog } from "@/lib/auth/audit";
import { toNumber } from "@/lib/utils/format";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [summaries, contributions, settlements] = await Promise.all([
      getPartnerSummaries(user.businessId),
      prisma.partnerContribution.findMany({
        where: { businessId: user.businessId },
        include: {
          partner: { select: { name: true } },
          recordedBy: { select: { name: true } },
        },
        orderBy: { contributionDate: "desc" },
      }),
      prisma.partnerSettlement.findMany({
        where: { businessId: user.businessId },
        include: {
          partner: { select: { name: true } },
          recordedBy: { select: { name: true } },
        },
        orderBy: { settlementDate: "desc" },
      }),
    ]);

    return NextResponse.json({
      summaries,
      contributions: contributions.map((c) => ({
        ...c,
        amount: toNumber(c.amount),
      })),
      settlements: settlements.map((s) => ({
        ...s,
        amount: toNumber(s.amount),
      })),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load partner records" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();

    if (body.kind === "CONTRIBUTION") {
      const parsed = partnerContributionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid contribution" },
          { status: 400 }
        );
      }
      const contribution = await recordPartnerContribution(
        user.businessId,
        user.id,
        parsed.data
      );
      return NextResponse.json({ contribution }, { status: 201 });
    }

    if (body.kind === "SETTLEMENT") {
      const parsed = partnerSettlementSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid settlement" },
          { status: 400 }
        );
      }
      const settlement = await recordPartnerSettlement(
        user.businessId,
        user.id,
        parsed.data
      );
      return NextResponse.json({ settlement }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid request kind" }, { status: 400 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save record" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = partnerProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile update" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const partner = await prisma.user.findFirst({
      where: { id: d.partnerId, businessId: user.businessId },
    });
    if (!partner) {
      return NextResponse.json({ error: "Partner not found" }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id: partner.id },
      data: {
        name: d.name,
        phone: d.phone || null,
        ownershipPercent:
          d.ownershipPercent === "" || d.ownershipPercent === undefined || d.ownershipPercent === null
            ? null
            : Number(d.ownershipPercent),
        profitSharePercent:
          d.profitSharePercent === "" || d.profitSharePercent === undefined || d.profitSharePercent === null
            ? null
            : Number(d.profitSharePercent),
      },
    });

    await recordAuditLog({
      businessId: user.businessId,
      userId: user.id,
      action: "UPDATE_PARTNER_PROFILE",
      entityType: "USER",
      entityId: updated.id,
      details: {
        name: updated.name,
        ownershipPercent: updated.ownershipPercent,
        profitSharePercent: updated.profitSharePercent,
      },
    });

    return NextResponse.json({ partner: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to update partner profile" },
      { status: 500 }
    );
  }
}
