"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { interviewsApi, jobsApi, candidatesApi } from "@/services/api";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Calendar, Clock, Video, MapPin, Loader2, X, Trash2 } from "lucide-react";
import { format } from "date-fns";

const schema = z.object({
  job_id: z.string().min(1, "Job required"),
  candidate_id: z.string().min(1, "Candidate required"),
  title: z.string().min(1, "Title required"),
  interview_type: z.string().default("general"),
  scheduled_at: z.string().min(1, "Date required"),
  duration_minutes: z.coerce.number().default(60),
  location: z.string().optional(),
  meeting_link: z.string().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const statusColors: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
  rescheduled: "bg-yellow-100 text-yellow-700",
};

export default function InterviewsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["interviews", statusFilter],
    queryFn: () => interviewsApi.list({ status: statusFilter || undefined }).then((r) => r.data),
  });

  const { data: jobs } = useQuery({
    queryKey: ["jobs-for-interview"],
    queryFn: () => jobsApi.list({ size: 100 }).then((r) => r.data),
    enabled: showForm,
  });

  const { data: candidates } = useQuery({
    queryKey: ["candidates-for-interview"],
    queryFn: () => candidatesApi.list({ size: 100 }).then((r) => r.data),
    enabled: showForm,
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { interview_type: "general", duration_minutes: 60 },
  });

  const createMut = useMutation({
    mutationFn: (data: FormData) => interviewsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interviews"] });
      toast.success("Interview scheduled");
      setShowForm(false);
      reset();
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Failed to schedule"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => interviewsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interviews"] });
      toast.success("Interview cancelled");
    },
  });

  const updateStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => interviewsApi.update(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["interviews"] }),
  });

  const inputClass = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500";

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Interviews</h1>
          <p className="text-gray-500 text-sm mt-1">{data?.total ?? 0} scheduled</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" /> Schedule Interview
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-2 mb-5">
        {["", "scheduled", "completed", "cancelled"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
              statusFilter === s ? "bg-violet-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:border-violet-300"
            }`}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {/* New Interview Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-gray-900 text-lg">Schedule Interview</h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit((d) => createMut.mutate(d))} className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Job *</label>
                <select {...register("job_id")} className={inputClass}>
                  <option value="">Select job...</option>
                  {jobs?.items?.map((j: any) => <option key={j.id} value={j.id}>{j.title}</option>)}
                </select>
                {errors.job_id && <p className="text-red-500 text-xs mt-1">{errors.job_id.message}</p>}
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Candidate *</label>
                <select {...register("candidate_id")} className={inputClass}>
                  <option value="">Select candidate...</option>
                  {candidates?.items?.map((c: any) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                </select>
                {errors.candidate_id && <p className="text-red-500 text-xs mt-1">{errors.candidate_id.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">Title *</label>
                  <input {...register("title")} className={inputClass} placeholder="Technical Interview" />
                  {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title.message}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">Type</label>
                  <select {...register("interview_type")} className={inputClass}>
                    <option value="general">General</option>
                    <option value="technical">Technical</option>
                    <option value="behavioral">Behavioral</option>
                    <option value="final">Final Round</option>
                    <option value="phone">Phone Screen</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">Date & Time *</label>
                  <input {...register("scheduled_at")} type="datetime-local" className={inputClass} />
                  {errors.scheduled_at && <p className="text-red-500 text-xs mt-1">{errors.scheduled_at.message}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">Duration (min)</label>
                  <input {...register("duration_minutes")} type="number" className={inputClass} />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Meeting Link</label>
                <input {...register("meeting_link")} className={inputClass} placeholder="https://meet.google.com/..." />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Notes</label>
                <textarea {...register("notes")} rows={2} className={inputClass} placeholder="Interview notes or instructions..." />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 border border-gray-200 text-gray-700 py-2 rounded-lg text-sm font-medium hover:bg-gray-50">
                  Cancel
                </button>
                <button type="submit" disabled={createMut.isPending} className="flex-1 bg-violet-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-violet-700 disabled:opacity-50 flex items-center justify-center gap-2">
                  {createMut.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="bg-white rounded-xl border border-gray-200 h-28 animate-pulse" />)}
        </div>
      ) : data?.items?.length ? (
        <div className="space-y-3">
          {data.items.map((interview: any) => (
            <div key={interview.id} className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-semibold text-gray-900">{interview.title}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusColors[interview.status]}`}>
                      {interview.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                    <Link href={`/candidates/${interview.candidate_id}`} className="font-medium text-gray-700 hover:text-violet-600">
                      {interview.candidate?.full_name}
                    </Link>
                    <span className="text-gray-300">·</span>
                    <Link href={`/jobs/${interview.job_id}`} className="hover:text-violet-600">
                      {interview.job?.title}
                    </Link>
                  </div>
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {format(new Date(interview.scheduled_at), "MMM d, yyyy 'at' h:mm a")}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {interview.duration_minutes} min
                    </span>
                    {interview.meeting_link && (
                      <a href={interview.meeting_link} target="_blank" rel="noopener" className="flex items-center gap-1 text-violet-600 hover:underline">
                        <Video className="w-3.5 h-3.5" /> Join
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {interview.status === "scheduled" && (
                    <button
                      onClick={() => updateStatusMut.mutate({ id: interview.id, status: "completed" })}
                      className="text-xs bg-green-50 text-green-700 hover:bg-green-100 px-2.5 py-1.5 rounded-lg font-medium"
                    >
                      Mark Complete
                    </button>
                  )}
                  <button
                    onClick={() => { if (confirm("Delete this interview?")) deleteMut.mutate(interview.id); }}
                    className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="font-medium text-gray-900">No interviews scheduled</h3>
          <p className="text-gray-500 text-sm mt-1">Schedule your first interview to get started.</p>
        </div>
      )}
    </div>
  );
}
