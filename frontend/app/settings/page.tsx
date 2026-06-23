"use client";
import { useAuthStore } from "@/store/auth";
import { Settings, Building2, User, Shield } from "lucide-react";

export default function SettingsPage() {
  const { user } = useAuthStore();

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 text-sm mt-1">Manage your account and organization settings.</p>
      </div>

      <div className="space-y-4">
        {/* Profile */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-4 h-4 text-gray-500" />
            <h2 className="font-semibold text-gray-900">Your Profile</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Full Name</label>
              <div className="text-sm font-medium text-gray-900">{user?.full_name}</div>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Email</label>
              <div className="text-sm font-medium text-gray-900">{user?.email}</div>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Role</label>
              <div className="text-sm font-medium text-gray-900 capitalize">{user?.role?.replace("_", " ")}</div>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">User ID</label>
              <div className="text-xs text-gray-400 font-mono">{user?.id?.slice(0, 8)}...</div>
            </div>
          </div>
        </div>

        {/* Organization */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="w-4 h-4 text-gray-500" />
            <h2 className="font-semibold text-gray-900">Organization</h2>
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Organization ID</label>
            <div className="text-xs text-gray-400 font-mono">{user?.organization_id}</div>
          </div>
        </div>

        {/* Security */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-4 h-4 text-gray-500" />
            <h2 className="font-semibold text-gray-900">Security</h2>
          </div>
          <p className="text-sm text-gray-500">Password management and 2FA settings will be available in a future update.</p>
        </div>

        {/* Version info */}
        <div className="bg-gray-50 rounded-xl border border-gray-200 p-4 text-center">
          <p className="text-xs text-gray-400">RecruitIQ v1.0.0 · AI-Powered Recruitment Platform</p>
        </div>
      </div>
    </div>
  );
}
