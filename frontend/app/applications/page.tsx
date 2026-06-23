"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { applicationsApi, jobsApi } from "@/services/api";
import { useState } from "react";
import Link from "next/link";
import { GitBranch, Loader2, User } from "lucide-react";
import { toast } from "sonner";

const STAGES = [
  { id: "applied", label: "Applied", color: "bg-blue-500" },
  { id: "shortlisted", label: "Shortlisted", color: "bg-yellow-500" },
  { id: "interview", label: "Interview", color: "bg-purple-500" },
  { id: "offer", label: "Offer", color: "bg-green-500" },
  { id: "hired", label: "Hired", color: "bg-emerald-600" },
  { id: "rejected", label: "Rejected", color: "bg-red-500" },
];

export default function PipelinePage() {
  const qc = useQueryClient();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ id: string; stage: string } | null>(null);

  const { data: jobs } = useQuery({
    queryKey: ["jobs-all"],
    queryFn: () => jobsApi.list({ size: 100 }).then((r) => r.data),
  });

  const { data: board, isLoading } = useQuery({
    queryKey: ["pipeline", selectedJobId],
    queryFn: () => applicationsApi.pipeline(selectedJobId || undefined).then((r) => r.data),
    refetchInterval: 10000,
  });

  const updateMut = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      applicationsApi.update(id, { stage }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipeline"] });
    },
    onError: () => toast.error("Failed to update stage"),
  });

  const handleDrop = (stage: string) => {
    if (!dragging || dragging.stage === stage) {
      setDragOver(null);
      return;
    }
    updateMut.mutate({ id: dragging.id, stage });
    setDragOver(null);
    setDragging(null);
  };

  const totalApps = board ? Object.values(board as Record<string, any[]>).flat().length : 0;

  return (
    <div className="p-6 h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-5 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pipeline</h1>
          <p className="text-gray-500 text-sm mt-1">{totalApps} candidates across all stages</p>
        </div>
        <select
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
        >
          <option value="">All Jobs</option>
          {jobs?.items?.map((j: any) => (
            <option key={j.id} value={j.id}>{j.title}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1">
          <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto flex-1 pb-4" style={{ minHeight: 0 }}>
          {STAGES.map((stage) => {
            const cards: any[] = board?.[stage.id] || [];
            return (
              <div
                key={stage.id}
                className={`flex-shrink-0 w-64 flex flex-col rounded-xl border-2 transition-colors ${
                  dragOver === stage.id ? "border-violet-400 bg-violet-50" : "border-gray-200 bg-gray-50"
                }`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(stage.id); }}
                onDragLeave={() => setDragOver(null)}
                onDrop={() => handleDrop(stage.id)}
              >
                {/* Column header */}
                <div className="flex items-center justify-between px-3 py-2.5 border-b border-gray-200">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${stage.color}`} />
                    <span className="text-sm font-semibold text-gray-700">{stage.label}</span>
                  </div>
                  <span className="text-xs bg-gray-200 text-gray-600 rounded-full px-1.5 py-0.5 font-medium">
                    {cards.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                  {cards.map((app: any) => (
                    <div
                      key={app.id}
                      draggable
                      onDragStart={() => setDragging({ id: app.id, stage: stage.id })}
                      onDragEnd={() => setDragging(null)}
                      className="bg-white rounded-lg border border-gray-200 p-3 cursor-grab active:cursor-grabbing hover:border-violet-200 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {app.candidate?.full_name?.[0] || "?"}
                        </div>
                        <Link
                          href={`/candidates/${app.candidate_id}`}
                          className="text-sm font-medium text-gray-900 hover:text-violet-600 truncate"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {app.candidate?.full_name}
                        </Link>
                      </div>
                      {app.candidate?.current_title && (
                        <div className="text-xs text-gray-500 truncate">{app.candidate.current_title}</div>
                      )}
                      {app.job && (
                        <div className="text-xs text-violet-600 mt-1 truncate">{app.job.title}</div>
                      )}
                    </div>
                  ))}
                  {cards.length === 0 && (
                    <div className="text-center py-6 text-xs text-gray-400">
                      Drop candidates here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
