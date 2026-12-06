import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/session";
import { customerSchema } from "@/lib/validations/customer";
import {
  createCustomer,
  findDuplicateCustomers,
} from "@/services/customer.service";
import { buildCsv } from "@/lib/utils/csv";
import { formatDate } from "@/lib/utils/format";

export async function GET(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const type = searchParams.get("type") || "";
    const archived = searchParams.get("archived") === "true";
    const format = searchParams.get("format");

    const customers = await prisma.customer.findMany({
      where: {
        businessId: user.businessId,
        isArchived: archived,
        ...(type ? { customerType: type as "INDIVIDUAL" | "CORPORATE" | "EVENT_ORGANIZER" | "OTHER" } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { phone: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
                { customerCode: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (format === "csv") {
      const csv = buildCsv(
        [
          "Customer ID",
          "Name",
          "Phone",
          "Email",
          "Type",
          "City",
          "State",
          "PIN Code",
          "Total Orders",
          "Date Added",
        ],
        customers.map((c) => [
          c.customerCode,
          c.name,
          c.phone,
          c.email || "",
          c.customerType,
          c.city || "",
          c.state || "",
          c.pinCode || "",
          c._count.orders,
          formatDate(c.createdAt),
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="customers.csv"',
        },
      });
    }

    return NextResponse.json({ customers });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load customers" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid customer input" },
        { status: 400 }
      );
    }

    if (!body.ignoreDuplicateWarning) {
      const duplicates = await findDuplicateCustomers(
        user.businessId,
        parsed.data.phone,
        parsed.data.email
      );
      if (duplicates.length > 0) {
        return NextResponse.json(
          {
            warning: "POSSIBLE_DUPLICATE",
            duplicates,
            message: `A customer with this phone or email already exists (${duplicates[0].name} - ${duplicates[0].customerCode}).`,
          },
          { status: 409 }
        );
      }
    }

    const customer = await createCustomer(
      user.businessId,
      user.id,
      parsed.data
    );
    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create customer" },
      { status: 500 }
    );
  }
}
