"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/services/api";
import {
  ArrowLeft, CheckCircle, Clock, Loader2, Edit2, Trash2,
  Plus, Save, X, GripVertical, Tag
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { useState } from "react";

const CATEGORIES = ["general", "hr", "it", "training", "equipment"] as const;
type Category = typeof CATEGORIES[number];

const categoryColors: Record<Category, string> = {
  general: "bg-gray-100 text-gray-700",
  hr: "bg-purple-100 text-purple-700",
  it: "bg-blue-100 text-blue-700",
  training: "bg-orange-100 text-orange-700",
  equipment: "bg-teal-100 text-teal-700",
};

interface TemplateTask {
  id: string;
  title: string;
  description?: string;
  category: Category;
  days_from_start: number;
  is_required: boolean;
  order_index: number;
}

interface Template {
  id: string;
  name: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  tasks: TemplateTask[];
}

interface TaskDraft {
  title: string;
  description: string;
  category: Category;
  days_from_start: number;
  is_required: boolean;
}

const emptyDraft = (): TaskDraft => ({
  title: "",
  description: "",
  category: "general",
  days_from_start: 0,
  is_required: true,
});

export default function TemplateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState("");
  const [descVal, setDescVal] = useState("");
  const [showAddTask, setShowAddTask] = useState(false);
  const [taskDraft, setTaskDraft] = useState<TaskDraft>(emptyDraft());
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);

  const { data: template, isLoading } = useQuery<Template>({
    queryKey: ["onboarding-template", id],
    queryFn: () => api.get(`/onboarding/templates/${id}`).then((r) => r.data),
    onSuccess: (data: Template) => {
      setNameVal(data.name);
      setDescVal(data.description ?? "");
    },
  } as any);

  const updateMut = useMutation({
    mutationFn: (data: Partial<Template>) =>
      api.patch(`/onboarding/templates/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["onboarding-template", id] });
      qc.invalidateQueries({ queryKey: ["onboarding-templates"] });
      toast.success("Template updated");
      setEditingName(false);
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Update failed"),
  });

  const deleteMut = useMutation({
    mutationFn: () => api.delete(`/onboarding/templates/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["onboarding-templates"] });
      toast.success("Template deleted");
      router.push("/onboarding");
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Delete failed"),
  });

  const addTaskMut = useMutation({
    mutationFn: (task: TaskDraft) =>
      api.post(`/onboarding/templates/${id}/tasks`, {
        ...task,
        order_index: template?.tasks.length ?? 0,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["onboarding-template", id] });
      toast.success("Task added");
      setShowAddTask(false);
      setTaskDraft(emptyDraft());
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Failed to add task"),
  });

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
      </div>
    );
  }

  if (!template) {
    return <div className="p-6 text-center text-gray-500">Template not found</div>;
  }

  const sortedTasks = [...template.tasks].sort((a, b) => a.order_index - b.order_index);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <Link href="/onboarding" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 mt-1">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          {editingName ? (
            <div className="space-y-2">
              <input
                value={nameVal}
                onChange={(e) => setNameVal(e.target.value)}
                className="text-2xl font-bold text-gray-900 border-b-2 border-violet-400 bg-transparent outline-none w-full"
                autoFocus
              />
              <textarea
                value={descVal}
                onChange={(e) => setDescVal(e.target.value)}
                placeholder="Description (optional)"
                rows={2}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-violet-400 resize-none"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => updateMut.mutate({ name: nameVal, description: descVal })}
                  disabled={updateMut.isPending || !nameVal.trim()}
                  className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-sm px-3 py-1.5 rounded-lg font-medium disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
                <button
                  onClick={() => { setEditingName(false); setNameVal(template.name); setDescVal(template.description ?? ""); }}
                  className="flex items-center gap-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm px-3 py-1.5 rounded-lg font-medium"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-2xl font-bold text-gray-900">{template.name}</h1>
                <button
                  onClick={() => { setEditingName(true); setNameVal(template.name); setDescVal(template.description ?? ""); }}
                  className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
              {template.description && (
                <p className="text-gray-500 text-sm">{template.description}</p>
              )}
              <p className="text-gray-400 text-xs mt-1">
                Updated {format(new Date(template.updated_at), "MMM d, yyyy")}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => updateMut.mutate({ is_active: !template.is_active })}
            disabled={updateMut.isPending}
            className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
              template.is_active
                ? "bg-green-100 text-green-700 hover:bg-green-200"
                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
            }`}
          >
            {template.is_active ? "Active" : "Inactive"}
          </button>
          <button
            onClick={() => {
              if (confirm("Delete this template? This cannot be undone.")) deleteMut.mutate();
            }}
            disabled={deleteMut.isPending}
            className="p-2 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-gray-900">{template.tasks.length}</div>
          <div className="text-xs text-gray-500 mt-0.5">Total Tasks</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-violet-600">
            {template.tasks.filter((t) => t.is_required).length}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">Required</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-gray-900">
            {template.tasks.length > 0
              ? Math.max(...template.tasks.map((t) => t.days_from_start))
              : 0}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">Day Duration</div>
        </div>
      </div>

      {/* Tasks */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-4">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Tasks</h2>
          <button
            onClick={() => setShowAddTask(true)}
            className="flex items-center gap-1.5 text-violet-600 hover:text-violet-700 text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>

        {sortedTasks.length > 0 ? (
          <div className="divide-y divide-gray-50">
            {sortedTasks.map((task) => (
              <div key={task.id} className="flex items-start gap-4 px-5 py-4 hover:bg-gray-50 group">
                <GripVertical className="w-4 h-4 text-gray-300 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-3 mb-1">
                    <span className="font-medium text-gray-900 text-sm">{task.title}</span>
                    {task.is_required && (
                      <span className="text-red-500 text-xs font-medium flex-shrink-0">Required</span>
                    )}
                  </div>
                  {task.description && (
                    <p className="text-xs text-gray-500 mb-2">{task.description}</p>
                  )}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${categoryColors[task.category as Category] ?? "bg-gray-100 text-gray-700"}`}>
                      {task.category}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-gray-500">
                      <Clock className="w-3 h-3" />
                      Day {task.days_from_start}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setDeletingTaskId(task.id);
                    api.delete(`/onboarding/templates/${id}/tasks/${task.id}`)
                      .then(() => {
                        qc.invalidateQueries({ queryKey: ["onboarding-template", id] });
                        toast.success("Task removed");
                      })
                      .catch((err: any) => toast.error(err?.response?.data?.detail || "Failed"))
                      .finally(() => setDeletingTaskId(null));
                  }}
                  disabled={deletingTaskId === task.id}
                  className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-all flex-shrink-0"
                >
                  {deletingTaskId === task.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10">
            <CheckCircle className="w-8 h-8 text-gray-200 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">No tasks yet. Add the first one.</p>
          </div>
        )}
      </div>

      {/* Add Task Form */}
      {showAddTask && (
        <div className="bg-white rounded-xl border border-violet-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">New Task</h3>
            <button onClick={() => { setShowAddTask(false); setTaskDraft(emptyDraft()); }} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Title *</label>
              <input
                value={taskDraft.title}
                onChange={(e) => setTaskDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="e.g. Complete I-9 form"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
              <textarea
                value={taskDraft.description}
                onChange={(e) => setTaskDraft((d) => ({ ...d, description: e.target.value }))}
                placeholder="Optional details…"
                rows={2}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-400 resize-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Category</label>
                <select
                  value={taskDraft.category}
                  onChange={(e) => setTaskDraft((d) => ({ ...d, category: e.target.value as Category }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-400 bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c} className="capitalize">{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Day from Start</label>
                <input
                  type="number"
                  min={0}
                  value={taskDraft.days_from_start}
                  onChange={(e) => setTaskDraft((d) => ({ ...d, days_from_start: parseInt(e.target.value) || 0 }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-400"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taskDraft.is_required}
                    onChange={(e) => setTaskDraft((d) => ({ ...d, is_required: e.target.checked }))}
                    className="w-4 h-4 accent-violet-600"
                  />
                  <span className="text-sm text-gray-700">Required</span>
                </label>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => addTaskMut.mutate(taskDraft)}
                disabled={addTaskMut.isPending || !taskDraft.title.trim()}
                className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-sm px-4 py-2 rounded-lg font-medium disabled:opacity-50"
              >
                {addTaskMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Add Task
              </button>
              <button
                onClick={() => { setShowAddTask(false); setTaskDraft(emptyDraft()); }}
                className="border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm px-4 py-2 rounded-lg font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Use Template CTA */}
      <div className="mt-6 bg-violet-50 rounded-xl border border-violet-100 p-5 flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-violet-900 text-sm">Ready to use this template?</h3>
          <p className="text-violet-700 text-xs mt-0.5">Create an onboarding plan from this template for a new hire.</p>
        </div>
        <Link
          href={`/onboarding/plans/new?template_id=${template.id}`}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white text-sm px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap"
        >
          <Tag className="w-4 h-4" /> Use Template
        </Link>
      </div>
    </div>
  );
}
