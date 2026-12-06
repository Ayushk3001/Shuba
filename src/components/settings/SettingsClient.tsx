"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function SettingsClient({
  business,
  user,
}: {
  business: {
    id: string;
    name: string;
    currency: string;
    inventoryPolicy: "DEDUCT_ON_CONFIRM" | "RESERVE_ON_CONFIRM";
  };
  user: {
    id: string;
    username: string;
    name: string;
  };
}) {
  const router = useRouter();
  const [bizName, setBizName] = useState(business.name);
  const [inventoryPolicy, setInventoryPolicy] = useState(
    business.inventoryPolicy
  );
  const [savingBiz, setSavingBiz] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  async function handleSaveBusiness(e: React.FormEvent) {
    e.preventDefault();
    setSavingBiz(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: bizName, inventoryPolicy }),
      });
      if (!res.ok) {
        toast.error("Failed to save business settings");
        return;
      }
      toast.success("Business settings updated");
      router.refresh();
    } finally {
      setSavingBiz(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to change password");
        return;
      }
      toast.success("Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold text-[#252525] tracking-tight">
          Settings &amp; My Account
        </h1>
        <p className="text-sm text-[#777777] mt-0.5">
          Manage business configuration, inventory policy, and your partner account password.
        </p>
      </div>

      {/* Business Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Business Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveBusiness} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Business Name
                </label>
                <input
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Base Currency
                </label>
                <input
                  disabled
                  value={business.currency}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-[#FAFAF9] text-[#777777]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Order Inventory Policy
              </label>
              <select
                value={inventoryPolicy}
                onChange={(e) =>
                  setInventoryPolicy(
                    e.target.value as "DEDUCT_ON_CONFIRM" | "RESERVE_ON_CONFIRM"
                  )
                }
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white"
              >
                <option value="DEDUCT_ON_CONFIRM">
                  Deduct Stock on Order Confirmation (Restore on Cancel)
                </option>
                <option value="RESERVE_ON_CONFIRM">
                  Reserve Stock on Confirmation, Finalize on Dispatch
                </option>
              </select>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingBiz}>
                {savingBiz ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* My Account / Change Password */}
      <Card id="account">
        <CardHeader>
          <CardTitle>My Account ({user.name})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-[#777777]">
            Signed in as <strong className="text-[#252525]">@{user.username}</strong>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4 pt-2 border-t border-[#E7E7E7]">
            <h4 className="text-sm font-medium text-[#252525]">
              Change Password
            </h4>
            <div>
              <label className="block text-xs font-medium mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  New Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={savingPw}>
                {savingPw ? "Updating..." : "Update Password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
