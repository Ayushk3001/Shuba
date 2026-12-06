import React from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/utils/format";
import { ProductsClient } from "@/components/inventory/ProductsClient";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;

  // Ensure BAGS category exists for this business
  await prisma.productCategory.upsert({
    where: {
      businessId_name: { businessId: user.businessId, name: "BAGS" },
    },
    update: {},
    create: { businessId: user.businessId, name: "BAGS" },
  });

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: { businessId: user.businessId },
      include: { category: true, inventoryItem: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.productCategory.findMany({
      where: { businessId: user.businessId },
      include: { _count: { select: { products: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const serialized = products.map((p) => ({
    ...p,
    sellingPrice: toNumber(p.sellingPrice),
    currentUnitCost: toNumber(p.currentUnitCost),
    inventoryItem: p.inventoryItem
      ? {
          availableQty: toNumber(p.inventoryItem.availableQty),
          minStockLevel: toNumber(p.inventoryItem.minStockLevel),
          unitOfMeasure: p.inventoryItem.unitOfMeasure,
        }
      : null,
  }));

  return (
    <ProductsClient
      initialProducts={serialized}
      initialCategories={categories}
      openNewModal={sp.new === "1"}
    />
  );
}
