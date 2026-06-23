"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/services/api";
import { UserCheck, Calendar, CheckCircle, Clock, Plus, Users } from "lucide-react";

export default function OnboardingPage() {
  const [activeTab, setActiveTab] = useState<"plans" | "templates">("plans");

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ["onboarding-plans"],
    queryFn: () => api.get("/onboarding/plans").then((r) => r.data),
    enabled: activeTab === "plans",
  });

  const { data: templates, isLoading: templatesLoading } = useQuery({
    queryKey: ["onboarding-templates"],
    queryFn: () => api.get("/onboarding/templates").then((r) => r.data),
    enabled: activeTab === "templates",
  });

  const getProgressPercentage = (tasks: any[]) => {
    if (!tasks || tasks.length === 0) return 0;
    const completed = tasks.filter((t: any) => t.status === "completed").length;
    return Math.round((completed / tasks.length) * 100);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employee Onboarding</h1>
          <p className="text-gray-500 text-sm mt-1">Manage onboarding plans and templates</p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/onboarding/templates/new"
            className="flex items-center gap-2 border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" /> New Template
          </Link>
          <Link
            href="/onboarding/plans/new"
            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" /> New Onboarding Plan
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 mb-6 w-fit">
        {(["plans", "templates"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${
              activeTab === tab ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Plans Tab */}
      {activeTab === "plans" && (
        <div className="space-y-4">
          {plansLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-200 p-5 animate-pulse h-48" />
              ))}
            </div>
          ) : plans?.items?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plans.items.map((plan: any) => {
                const progress = getProgressPercentage(plan.tasks);
                const completedTasks = plan.tasks.filter((t: any) => t.status === "completed").length;

                return (
                  <Link
                    key={plan.id}
                    href={`/onboarding/plans/${plan.id}`}
                    className="bg-white rounded-xl border border-gray-200 p-5 hover:border-violet-200 hover:shadow-sm transition-all block"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-white flex-shrink-0">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        progress === 100 ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                      }`}>
                        {progress}% Complete
                      </span>
                    </div>

                    <h3 className="font-semibold text-gray-900 mb-1">{plan.candidate?.full_name}</h3>
                    <p className="text-sm text-gray-500 mb-3">{plan.candidate?.current_title}</p>

                    <div className="flex items-center gap-4 text-xs text-gray-500 mb-3">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(plan.start_date).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        {completedTasks}/{plan.tasks.length} tasks
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-violet-600 h-2 rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
              <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h3 className="font-medium text-gray-900">No onboarding plans yet</h3>
              <p className="text-gray-500 text-sm mt-1">Create a plan when you hire a new employee.</p>
            </div>
          )}
        </div>
      )}

      {/* Templates Tab */}
      {activeTab === "templates" && (
        <div className="space-y-4">
          {templatesLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-200 p-5 animate-pulse h-24" />
              ))}
            </div>
          ) : templates?.length ? (
            <div className="space-y-3">
              {templates.map((template: any) => (
                <Link
                  key={template.id}
                  href={`/onboarding/templates/${template.id}`}
                  className="bg-white rounded-xl border border-gray-200 p-5 hover:border-violet-200 hover:shadow-sm transition-all block"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 mb-1">{template.name}</h3>
                      {template.description && (
                        <p className="text-sm text-gray-500 mb-2">{template.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" />
                          {template.tasks?.length || 0} tasks
                        </span>
                        <span className={`px-2 py-0.5 rounded-full ${
                          template.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                        }`}>
                          {template.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
              <Clock className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h3 className="font-medium text-gray-900">No templates yet</h3>
              <p className="text-gray-500 text-sm mt-1">Create a reusable onboarding template.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
