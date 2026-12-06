import { prisma } from "@/lib/prisma";
import { CustomerInput } from "@/lib/validations/customer";
import { recordAuditLog } from "@/lib/auth/audit";
import { toNumber } from "@/lib/utils/format";
import { calculateOutstandingBalance } from "@/lib/calculations/finance";

export async function generateCustomerCode(businessId: string): Promise<string> {
  const count = await prisma.customer.count({ where: { businessId } });
  return `CUST-${String(count + 1).padStart(4, "0")}`;
}

export async function findDuplicateCustomers(
  businessId: string,
  phone: string,
  email?: string,
  excludeId?: string
) {
  const orConditions: Array<Record<string, unknown>> = [{ phone: phone.trim() }];
  if (email && email.trim()) {
    orConditions.push({ email: email.trim().toLowerCase() });
  }

  return prisma.customer.findMany({
    where: {
      businessId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: orConditions,
    },
    select: {
      id: true,
      customerCode: true,
      name: true,
      phone: true,
      email: true,
    },
  });
}

export async function createCustomer(
  businessId: string,
  userId: string,
  input: CustomerInput
) {
  const customerCode = await generateCustomerCode(businessId);
  const customer = await prisma.customer.create({
    data: {
      businessId,
      customerCode,
      name: input.name,
      phone: input.phone,
      email: input.email ? input.email.toLowerCase() : null,
      customerType: input.customerType,
      billingAddress: input.billingAddress || null,
      deliveryAddress: input.deliveryAddress || null,
      city: input.city || null,
      state: input.state || null,
      pinCode: input.pinCode || null,
      notes: input.notes || null,
    },
  });

  await recordAuditLog({
    businessId,
    userId,
    action: "CREATE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: customer.id,
    details: { customerCode, name: customer.name },
  });

  return customer;
}

export async function updateCustomer(
  businessId: string,
  userId: string,
  customerId: string,
  input: CustomerInput
) {
  const existing = await prisma.customer.findFirst({
    where: { id: customerId, businessId },
  });
  if (!existing) throw new Error("Customer not found");

  const updated = await prisma.customer.update({
    where: { id: customerId },
    data: {
      name: input.name,
      phone: input.phone,
      email: input.email ? input.email.toLowerCase() : null,
      customerType: input.customerType,
      billingAddress: input.billingAddress || null,
      deliveryAddress: input.deliveryAddress || null,
      city: input.city || null,
      state: input.state || null,
      pinCode: input.pinCode || null,
      notes: input.notes || null,
    },
  });

  await recordAuditLog({
    businessId,
    userId,
    action: "UPDATE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: updated.id,
    details: { name: updated.name },
  });

  return updated;
}

export async function toggleArchiveCustomer(
  businessId: string,
  userId: string,
  customerId: string,
  archive: boolean
) {
  const existing = await prisma.customer.findFirst({
    where: { id: customerId, businessId },
  });
  if (!existing) throw new Error("Customer not found");

  const updated = await prisma.customer.update({
    where: { id: customerId },
    data: { isArchived: archive },
  });

  await recordAuditLog({
    businessId,
    userId,
    action: archive ? "ARCHIVE_CUSTOMER" : "UNARCHIVE_CUSTOMER",
    entityType: "CUSTOMER",
    entityId: updated.id,
  });

  return updated;
}

export async function getCustomerDetails(businessId: string, customerId: string) {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, businessId },
    include: {
      orders: {
        orderBy: { orderDate: "desc" },
        include: {
          payments: true,
          refunds: true,
          items: { include: { product: true } },
        },
      },
    },
  });

  if (!customer) return null;

  let totalCompletedPurchaseValue = 0;
  let outstandingPayments = 0;
  let completedOrdersCount = 0;

  const ordersWithSummary = customer.orders.map((order) => {
    const finalAmt = toNumber(order.finalAmount);
    const bal = calculateOutstandingBalance({
      finalAmount: finalAmt,
      isCancelled: order.status === "CANCELLED",
      payments: order.payments.map((p) => ({
        amount: toNumber(p.amount),
        isReversed: p.isReversed,
      })),
      refunds: order.refunds.map((r) => ({ amount: toNumber(r.amount) })),
    });

    if (order.status === "DELIVERED") {
      completedOrdersCount += 1;
      totalCompletedPurchaseValue += finalAmt;
    }
    if (order.status !== "CANCELLED") {
      outstandingPayments += bal.outstandingBalance;
    }

    return {
      ...order,
      ...bal,
    };
  });

  return {
    customer,
    orders: ordersWithSummary,
    stats: {
      totalOrders: customer.orders.length,
      completedOrdersCount,
      totalCompletedPurchaseValue,
      outstandingPayments,
      lastOrderDate: customer.orders[0]?.orderDate ?? null,
      isRepeatCustomer: customer.orders.filter((o) => o.status !== "CANCELLED").length > 1,
    },
  };
}
