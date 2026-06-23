"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/services/api";
import {
  ArrowLeft, Calendar, CheckCircle, Clock, User, Loader2,
  AlertCircle, CheckSquare, Square, XSquare
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { useState } from "react";

const statusColors: Record<string, string> = {
  pending: "bg-gray-100 text-gray-700",
  in_progress: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  skipped: "bg-yellow-100 text-yellow-700",
};

const categoryIcons: Record<string, any> = {
  hr: User,
  it: AlertCircle,
  training: CheckCircle,
  equipment: CheckSquare,
  general: Clock,
};

export default function OnboardingPlanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [taskFilter, setTaskFilter] = useState<string>("all");

  const { data: plan, isLoading } = useQuery({
    queryKey: ["onboarding-plan", id],
    queryFn: () => api.get(`/onboarding/plans/${id}`).then((r) => r.data),
  });

  const updateTaskMut = useMutation({
    mutationFn: ({ taskId, status, notes }: { taskId: string; status: string; notes?: string }) =>
      api.patch(`/onboarding/plans/${id}/tasks/${taskId}`, { status, notes }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["onboarding-plan", id] });
      toast.success("Task updated");
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Update failed"),
  });

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
      </div>
    );
  }

  if (!plan) return <div className="p-6 text-center text-gray-500">Plan not found</div>;

  const filteredTasks = taskFilter === "all"
    ? plan.tasks
    : plan.tasks?.filter((t: any) => t.status === taskFilter);

  const completedCount = plan.tasks?.filter((t: any) => t.status === "completed").length || 0;
  const totalCount = plan.tasks?.length || 0;
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const tasksByCategory = plan.tasks?.reduce((acc: any, task: any) => {
    const cat = task.category || "general";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(task);
    return acc;
  }, {}) || {};

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <Link href="/onboarding" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 mt-1">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">
            Onboarding: {plan.candidate?.full_name}
          </h1>
          <p className="text-gray-600 text-sm mt-1">
            {plan.candidate?.current_title} · Started {format(new Date(plan.start_date), "MMM d, yyyy")}
          </p>
        </div>
      </div>

      {/* Progress Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold text-gray-900">Progress</h3>
            <p className="text-sm text-gray-500">{completedCount} of {totalCount} tasks completed</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-violet-600">{progress}%</div>
          </div>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className="bg-violet-600 h-3 rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {["pending", "in_progress", "completed", "skipped"].map((status) => {
          const count = plan.tasks?.filter((t: any) => t.status === status).length || 0;
          return (
            <button
              key={status}
              onClick={() => setTaskFilter(taskFilter === status ? "all" : status)}
              className={`bg-white rounded-xl border p-4 text-center transition-all ${
                taskFilter === status ? "border-violet-300 ring-2 ring-violet-100" : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="text-2xl font-bold text-gray-900">{count}</div>
              <div className="text-xs text-gray-500 mt-0.5 capitalize">{status.replace("_", " ")}</div>
            </button>
          );
        })}
      </div>

      {/* Filter buttons */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTaskFilter("all")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            taskFilter === "all" ? "bg-violet-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          All Tasks
        </button>
        {Object.keys(tasksByCategory).map((category) => (
          <button
            key={category}
            onClick={() => setTaskFilter(taskFilter === category ? "all" : category)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
              taskFilter === category ? "bg-violet-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Tasks */}
      <div className="space-y-3">
        {filteredTasks?.length > 0 ? (
          filteredTasks.map((task: any) => {
            const Icon = categoryIcons[task.category] || Clock;
            const isCompleted = task.status === "completed";
            const isSkipped = task.status === "skipped";

            return (
              <div
                key={task.id}
                className={`bg-white rounded-xl border p-5 transition-all ${
                  isCompleted ? "border-green-200 bg-green-50/30" :
                  isSkipped ? "border-yellow-200 bg-yellow-50/30" :
                  "border-gray-200"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    isCompleted ? "bg-green-100 text-green-600" :
                    isSkipped ? "bg-yellow-100 text-yellow-600" :
                    "bg-violet-100 text-violet-600"
                  }`}>
                    {isCompleted ? <CheckCircle className="w-5 h-5" /> :
                     isSkipped ? <XSquare className="w-5 h-5" /> :
                     <Icon className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex-1">
                        <h3 className={`font-semibold mb-1 ${isCompleted || isSkipped ? "text-gray-500" : "text-gray-900"}`}>
                          {task.title}
                        </h3>
                        {task.description && (
                          <p className="text-sm text-gray-600">{task.description}</p>
                        )}
                      </div>
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium whitespace-nowrap ${statusColors[task.status]}`}>
                        {task.status.replace("_", " ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      {task.due_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Due {format(new Date(task.due_date), "MMM d")}
                        </span>
                      )}
                      <span className="capitalize px-2 py-0.5 bg-gray-100 rounded">{task.category}</span>
                      {task.is_required && (
                        <span className="text-red-600 font-medium">Required</span>
                      )}
                    </div>
                    {!isCompleted && !isSkipped && (
                      <div className="flex gap-2 mt-3">
                        <button
                          onClick={() => updateTaskMut.mutate({ taskId: task.id, status: "completed" })}
                          disabled={updateTaskMut.isPending}
                          className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition-colors disabled:opacity-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          Mark Complete
                        </button>
                        <button
                          onClick={() => updateTaskMut.mutate({ taskId: task.id, status: "in_progress" })}
                          disabled={updateTaskMut.isPending}
                          className="flex items-center gap-1.5 border border-blue-200 hover:bg-blue-50 text-blue-700 text-xs px-3 py-1.5 rounded-lg font-medium transition-colors disabled:opacity-50"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          In Progress
                        </button>
                        <button
                          onClick={() => updateTaskMut.mutate({ taskId: task.id, status: "skipped" })}
                          disabled={updateTaskMut.isPending}
                          className="flex items-center gap-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs px-3 py-1.5 rounded-lg font-medium transition-colors disabled:opacity-50"
                        >
                          <XSquare className="w-3.5 h-3.5" />
                          Skip
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-10 bg-white rounded-xl border border-gray-200">
            <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-500 text-sm">No tasks match this filter</p>
          </div>
        )}
      </div>
    </div>
  );
}
