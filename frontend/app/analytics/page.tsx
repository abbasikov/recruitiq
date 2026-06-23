"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import {
  Clock, TrendingUp, Users, Target, Download, Calendar,
  BarChart3, PieChart, Activity, Loader2
} from "lucide-react";

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "all">("30d");

  const { data: timeToHire, isLoading: tthLoading } = useQuery({
    queryKey: ["analytics-time-to-hire", dateRange],
    queryFn: () => api.get("/analytics/time-to-hire").then((r) => r.data),
  });

  const { data: pipelineMetrics, isLoading: pipelineLoading } = useQuery({
    queryKey: ["analytics-pipeline"],
    queryFn: () => api.get("/analytics/pipeline-metrics").then((r) => r.data),
  });

  const { data: sourceData, isLoading: sourceLoading } = useQuery({
    queryKey: ["analytics-source"],
    queryFn: () => api.get("/analytics/source-effectiveness").then((r) => r.data),
  });

  const { data: recruiterData, isLoading: recruiterLoading } = useQuery({
    queryKey: ["analytics-recruiter"],
    queryFn: () => api.get("/analytics/recruiter-performance").then((r) => r.data),
  });

  const handleExport = async (type: "applications" | "candidates") => {
    try {
      const response = await api.get(`/analytics/export/${type}?format=csv`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${type}_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error("Export failed:", error);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics & Reports</h1>
          <p className="text-gray-500 text-sm mt-1">Track recruitment performance metrics</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleExport("applications")}
            className="flex items-center gap-2 border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" /> Export Applications
          </button>
          <button
            onClick={() => handleExport("candidates")}
            className="flex items-center gap-2 border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" /> Export Candidates
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-500">Avg Time to Hire</span>
            <Clock className="w-4 h-4 text-violet-500" />
          </div>
          {tthLoading ? (
            <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
          ) : (
            <>
              <div className="text-2xl font-bold text-gray-900">
                {timeToHire?.average_days_to_hire || 0}
                <span className="text-sm font-normal text-gray-500 ml-1">days</span>
              </div>
              <div className="text-xs text-gray-500 mt-1">{timeToHire?.total_hires || 0} hires</div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-500">Conversion Rate</span>
            <TrendingUp className="w-4 h-4 text-green-500" />
          </div>
          {pipelineLoading ? (
            <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
          ) : (
            <>
              <div className="text-2xl font-bold text-gray-900">
                {pipelineMetrics?.conversion_rate || 0}%
              </div>
              <div className="text-xs text-gray-500 mt-1">Applied → Hired</div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-500">Total Candidates</span>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          {sourceLoading ? (
            <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
          ) : (
            <>
              <div className="text-2xl font-bold text-gray-900">
                {sourceData?.total_candidates || 0}
              </div>
              <div className="text-xs text-gray-500 mt-1">All sources</div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-500">Pipeline Total</span>
            <Target className="w-4 h-4 text-amber-500" />
          </div>
          {pipelineLoading ? (
            <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
          ) : (
            <>
              <div className="text-2xl font-bold text-gray-900">
                {pipelineMetrics?.total_applications || 0}
              </div>
              <div className="text-xs text-gray-500 mt-1">Active applications</div>
            </>
          )}
        </div>
      </div>

      {/* Pipeline Funnel */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-5 h-5 text-gray-700" />
          <h3 className="font-semibold text-gray-900">Pipeline Funnel</h3>
        </div>
        {pipelineLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
          </div>
        ) : (
          <div className="space-y-3">
            {pipelineMetrics?.stages?.map((stage: any, index: number) => (
              <div key={stage.stage}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-gray-700 capitalize">{stage.stage}</span>
                  <span className="text-sm text-gray-500">{stage.count} ({stage.percentage}%)</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="h-3 rounded-full transition-all"
                    style={{
                      width: `${stage.percentage}%`,
                      backgroundColor: `hsl(${260 - index * 20}, 70%, 60%)`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Source Effectiveness */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <PieChart className="w-5 h-5 text-gray-700" />
            <h3 className="font-semibold text-gray-900">Candidate Sources</h3>
          </div>
          {sourceLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-violet-50 rounded-lg">
                <span className="text-sm font-medium text-gray-700">Resume Upload</span>
                <span className="text-lg font-bold text-violet-700">{sourceData?.from_resume_upload || 0}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <span className="text-sm font-medium text-gray-700">Manual Entry</span>
                <span className="text-lg font-bold text-blue-700">{sourceData?.from_manual_entry || 0}</span>
              </div>
            </div>
          )}
        </div>

        {/* Recruiter Performance */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-gray-700" />
            <h3 className="font-semibold text-gray-900">Recruiter Performance</h3>
          </div>
          {recruiterLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
            </div>
          ) : recruiterData?.recruiters?.length ? (
            <div className="space-y-3">
              {recruiterData.recruiters.map((recruiter: any) => (
                <div key={recruiter.user_id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-white text-xs font-bold">
                      {recruiter.name?.charAt(0)}
                    </div>
                    <span className="text-sm font-medium text-gray-700">{recruiter.name}</span>
                  </div>
                  <span className="text-sm text-gray-500">{recruiter.jobs_created} jobs</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-10 text-gray-500 text-sm">No data available</div>
          )}
        </div>
      </div>
    </div>
  );
}
