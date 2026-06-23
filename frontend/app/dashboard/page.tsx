"use client";
import { useQuery } from "@tanstack/react-query";
import { dashboardApi } from "@/services/api";
import { useAuthStore } from "@/store/auth";
import { Briefcase, Users, Calendar, GitBranch, TrendingUp, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

function StatCard({ label, value, icon: Icon, color }: any) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-gray-500">{label}</span>
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
      </div>
      <div className="text-3xl font-bold text-gray-900">{value}</div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => dashboardApi.stats().then((r) => r.data),
  });

  const stageColors: Record<string, string> = {
    applied: "bg-blue-100 text-blue-700",
    shortlisted: "bg-yellow-100 text-yellow-700",
    interview: "bg-purple-100 text-purple-700",
    offer: "bg-green-100 text-green-700",
    hired: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-700",
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Good morning, {user?.full_name?.split(" ")[0]} 👋
        </h1>
        <p className="text-gray-500 mt-1">Here's what's happening with your recruitment pipeline.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatCard label="Open Jobs" value={data?.open_jobs ?? "—"} icon={Briefcase} color="bg-violet-500" />
        <StatCard label="Total Candidates" value={data?.total_candidates ?? "—"} icon={Users} color="bg-blue-500" />
        <StatCard label="Interviews Scheduled" value={data?.interviews_scheduled ?? "—"} icon={Calendar} color="bg-amber-500" />
        <StatCard label="In Pipeline" value={data?.pipeline_candidates ?? "—"} icon={GitBranch} color="bg-emerald-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Applications */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
            <TrendingUp className="w-4 h-4 text-gray-500" />
            <h2 className="font-semibold text-gray-900">Recent Applications</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {isLoading ? (
              <div className="p-5 text-center text-gray-400 text-sm">Loading...</div>
            ) : data?.recent_applications?.length ? (
              data.recent_applications.map((app: any, i: number) => (
                <div key={i} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <div className="font-medium text-sm text-gray-900">{app.candidate_name}</div>
                    <div className="text-xs text-gray-500">{app.job_title}</div>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${stageColors[app.stage] || "bg-gray-100 text-gray-600"}`}>
                    {app.stage}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-5 text-center text-gray-400 text-sm">No recent applications</div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
            <Clock className="w-4 h-4 text-gray-500" />
            <h2 className="font-semibold text-gray-900">Activity Feed</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {isLoading ? (
              <div className="p-5 text-center text-gray-400 text-sm">Loading...</div>
            ) : data?.recent_activity?.length ? (
              data.recent_activity.map((act: any, i: number) => (
                <div key={i} className="px-5 py-3">
                  <div className="text-sm text-gray-900">
                    <span className="font-medium">{act.action.replace(/_/g, " ")}</span>
                    {act.old_value && act.new_value && (
                      <span className="text-gray-500"> · {act.old_value} → {act.new_value}</span>
                    )}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {formatDistanceToNow(new Date(act.created_at), { addSuffix: true })}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-5 text-center text-gray-400 text-sm">No recent activity</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
