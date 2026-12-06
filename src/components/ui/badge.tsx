import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeVariant =
  | "default"
  | "plum"
  | "gold"
  | "success"
  | "warning"
  | "danger"
  | "info";

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-[#F3F2EF] text-[#252525] border-[#E7E7E7]",
  plum: "bg-[#35182F]/10 text-[#35182F] border-[#35182F]/20",
  gold: "bg-[#C6A15B]/15 text-[#7a5d22] border-[#C6A15B]/30",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-700 border-red-200",
  info: "bg-sky-50 text-sky-700 border-sky-200",
};

export function Badge({
  className,
  variant = "default",
  children,
}: {
  className?: string;
  variant?: BadgeVariant;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap",
        variantStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function getOrderStatusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case "NEW":
      return "info";
    case "CONFIRMED":
      return "plum";
    case "PREPARING":
      return "gold";
    case "READY_FOR_DISPATCH":
      return "warning";
    case "DISPATCHED":
      return "info";
    case "DELIVERED":
      return "success";
    case "CANCELLED":
      return "danger";
    default:
      return "default";
  }
}
