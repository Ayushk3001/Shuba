"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Package,
  IndianRupee,
  Handshake,
  BarChart3,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface AppShellProps {
  user: {
    id: string;
    username: string;
    name: string;
  };
  children: React.ReactNode;
}

const mainNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/orders", label: "Orders", icon: ShoppingBag },
  { href: "/customers", label: "Customers", icon: Users },
  {
    href: "/inventory",
    label: "Products & Inventory",
    icon: Package,
    matchPaths: ["/inventory", "/products"],
  },
  { href: "/finance", label: "Finance & Expenses", icon: IndianRupee },
  { href: "/partners", label: "Partners", icon: Handshake },
  { href: "/reports", label: "Reports & Analytics", icon: BarChart3 },
];

const otherNav = [
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/settings#account", label: "My Account", icon: UserCircle },
];

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(href: string, matchPaths?: string[]) {
    if (matchPaths) {
      return matchPaths.some(
        (p) => pathname === p || pathname.startsWith(p + "/")
      );
    }
    const clean = href.split("#")[0];
    return pathname === clean || pathname.startsWith(clean + "/");
  }

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E7E7E7]">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-[#E7E7E7] flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#35182F] text-[#C6A15B] flex items-center justify-center font-semibold text-base shrink-0">
          S
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#252525] truncate">
            Shubharambham
          </p>
          <p className="text-[11px] text-[#777777] truncate">
            Business Manager
          </p>
        </div>
      </div>

      {/* Main Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        <p className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#777777] mb-2">
          Main Menu
        </p>
        {mainNav.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.matchPaths);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                active
                  ? "bg-[#35182F] text-white font-medium"
                  : "text-[#252525] hover:bg-[#F3F2EF]"
              )}
            >
              <Icon
                className={cn(
                  "w-4 h-4 shrink-0",
                  active ? "text-[#C6A15B]" : "text-[#777777]"
                )}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <div className="pt-5">
          <p className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#777777] mb-2">
            Other
          </p>
          {otherNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === "/settings" && item.href === "/settings";
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                  active
                    ? "bg-[#35182F] text-white font-medium"
                    : "text-[#252525] hover:bg-[#F3F2EF]"
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    active ? "text-[#C6A15B]" : "text-[#777777]"
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[#252525] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0 text-[#777777]" />
            <span>{loggingOut ? "Logging out..." : "Logout"}</span>
          </button>
        </div>
      </nav>

      {/* Signed-in Partner */}
      <div className="px-4 py-3 border-t border-[#E7E7E7] bg-[#FAFAF9]">
        <p className="text-xs font-medium text-[#252525] truncate">
          {user.name}
        </p>
        <p className="text-[11px] text-[#777777] truncate">
          @{user.username} • Partner
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAFAF9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 no-print sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute top-4 right-3 p-1 rounded-md text-[#777777] hover:bg-[#F3F2EF]"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar (Mobile & Quick Info) */}
        <header className="h-14 bg-white border-b border-[#E7E7E7] px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg border border-[#E7E7E7] text-[#252525] hover:bg-[#F3F2EF]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="lg:hidden text-sm font-semibold text-[#35182F]">
              Shubharambham
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#777777]">
            <span className="hidden sm:inline">Currency: INR (₹)</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#35182F]/8 text-[#35182F] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C6A15B]" />
              {user.name}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
