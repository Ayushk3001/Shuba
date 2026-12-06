import React from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { CustomersClient } from "@/components/customers/CustomersClient";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const customers = await prisma.customer.findMany({
    where: { businessId: user.businessId, isArchived: false },
    include: { _count: { select: { orders: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <CustomersClient
      initialCustomers={customers}
      openNewModal={sp.new === "1"}
    />
  );
}
