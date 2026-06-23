"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/services/api";
import {
  ArrowLeft, Plus, Trash2, Loader2, GripVertical, CheckCircle
} from "lucide-react";
import { toast } from "sonner";

const CATEGORIES = ["general", "hr", "it", "training", "equipment"] as const;
type Category = typeof CATEGORIES[number];

interface TaskDraft {
  title: string;
  description: string;
  category: Category;
  days_from_start: number;
  is_required: boolean;
  order_index: number;
}

const newTaskDraft = (order: number): TaskDraft => ({
  title: "",
  description: "",
  category: "general",
  days_from_start: 0,
  is_required: true,
  order_index: order,
});

const STARTER_TASKS: Omit<TaskDraft, "order_index">[] = [
  { title: "Complete I-9 employment eligibility form", description: "", category: "hr", days_from_start: 0, is_required: true },
  { title: "Set up company email & accounts", description: "", category: "it", days_from_start: 1, is_required: true },
  { title: "IT equipment setup & orientation", description: "", category: "equipment", days_from_start: 1, is_required: true },
  { title: "Complete company policy training", description: "", category: "training", days_from_start: 3, is_required: true },
  { title: "Meet with team members", description: "", category: "general", days_from_start: 5, is_required: false },
];

export default function NewTemplatePage() {
  const router = useRouter();
  const qc = useQueryClient();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tasks, setTasks] = useState<TaskDraft[]>([]);
  const [useStarters, setUseStarters] = useState<boolean | null>(null);

  const addTask = () => {
    setTasks((prev) => [...prev, newTaskDraft(prev.length)]);
  };

  const removeTask = (index: number) => {
    setTasks((prev) => prev.filter((_, i) => i !== index).map((t, i) => ({ ...t, order_index: i })));
  };

  const updateTask = (index: number, patch: Partial<TaskDraft>) => {
    setTasks((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  };

  const loadStarters = () => {
    setTasks(STARTER_TASKS.map((t, i) => ({ ...t, order_index: i })));
    setUseStarters(true);
  };

  const createMut = useMutation({
    mutationFn: () =>
      api.post("/onboarding/templates", {
        name,
        description: description || undefined,
        tasks: tasks.map(({ title, description: desc, category, days_from_start, is_required, order_index }) => ({
          title, description: desc || undefined, category, days_from_start, is_required, order_index,
        })),
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["onboarding-templates"] });
      toast.success("Template created");
      router.push(`/onboarding/templates/${res.data.id}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to create template");
    },
  });

  const isValid = name.trim().length > 0 && tasks.every((t) => t.title.trim().length > 0);

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/onboarding" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">New Onboarding Template</h1>
          <p className="text-gray-500 text-sm">Create a reusable task checklist for new hires.</p>
        </div>
      </div>

      <div className="space-y-5">
        {/* Basic info */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Template Name <span className="text-red-500">*</span>
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Standard Engineering Onboarding"
              className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Description <span className="text-gray-400 text-xs font-normal">(optional)</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Briefly describe this template…"
              className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 resize-none"
            />
          </div>
        </div>

        {/* Tasks */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <div>
              <h2 className="font-semibold text-gray-900">Tasks</h2>
              <p className="text-xs text-gray-500 mt-0.5">Define the checklist for new hires</p>
            </div>
            <button
              onClick={addTask}
              className="flex items-center gap-1.5 text-violet-600 hover:text-violet-700 text-sm font-medium"
            >
              <Plus className="w-4 h-4" /> Add Task
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <CheckCircle className="w-10 h-10 text-gray-200 mx-auto mb-3" />
              <p className="text-gray-500 text-sm mb-4">No tasks yet. Start from scratch or use a starter kit.</p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={loadStarters}
                  className="text-sm bg-violet-50 hover:bg-violet-100 text-violet-700 px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Load Starter Tasks (5)
                </button>
                <button
                  onClick={addTask}
                  className="text-sm border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Add Blank Task
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {tasks.map((task, index) => (
                <div key={index} className="px-6 py-4">
                  <div className="flex items-start gap-3">
                    <GripVertical className="w-4 h-4 text-gray-300 mt-3 flex-shrink-0" />
                    <div className="flex-1 space-y-3">
                      <div className="flex gap-3">
                        <div className="flex-1">
                          <input
                            value={task.title}
                            onChange={(e) => updateTask(index, { title: e.target.value })}
                            placeholder="Task title *"
                            className={`w-full border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-100 ${
                              task.title.trim() === "" ? "border-red-200 focus:border-red-400" : "border-gray-200 focus:border-violet-400"
                            }`}
                          />
                        </div>
                        <button
                          onClick={() => removeTask(index)}
                          className="p-2 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors flex-shrink-0 self-start"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <input
                        value={task.description}
                        onChange={(e) => updateTask(index, { description: e.target.value })}
                        placeholder="Description (optional)"
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                      />
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Category</label>
                          <select
                            value={task.category}
                            onChange={(e) => updateTask(index, { category: e.target.value as Category })}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm outline-none focus:border-violet-400 bg-white"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c} className="capitalize">{c}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Day from Start</label>
                          <input
                            type="number"
                            min={0}
                            value={task.days_from_start}
                            onChange={(e) => updateTask(index, { days_from_start: parseInt(e.target.value) || 0 })}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm outline-none focus:border-violet-400"
                          />
                        </div>
                        <div className="flex items-end pb-1.5">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={task.is_required}
                              onChange={(e) => updateTask(index, { is_required: e.target.checked })}
                              className="w-4 h-4 accent-violet-600"
                            />
                            <span className="text-sm text-gray-700">Required</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div className="px-6 py-3 bg-gray-50">
                <button
                  onClick={addTask}
                  className="flex items-center gap-1.5 text-violet-600 hover:text-violet-700 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" /> Add Another Task
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary */}
        {tasks.length > 0 && (
          <div className="bg-violet-50 rounded-xl border border-violet-100 p-4">
            <div className="flex items-center gap-6 text-sm text-violet-800">
              <span><strong>{tasks.length}</strong> task{tasks.length !== 1 ? "s" : ""}</span>
              <span><strong>{tasks.filter((t) => t.is_required).length}</strong> required</span>
              <span>
                <strong>{tasks.length > 0 ? Math.max(...tasks.map((t) => t.days_from_start)) : 0}</strong> day duration
              </span>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={() => createMut.mutate()}
            disabled={!isValid || createMut.isPending}
            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {createMut.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle className="w-4 h-4" />
            )}
            Create Template
          </button>
          <Link
            href="/onboarding"
            className="border border-gray-200 hover:bg-gray-50 text-gray-700 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors"
          >
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
}
