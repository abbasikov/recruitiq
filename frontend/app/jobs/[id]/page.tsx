"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { jobsApi, applicationsApi, candidatesApi, scoringApi } from "@/services/api";
import {
  ArrowLeft, Edit, MapPin, Briefcase, DollarSign, Calendar,
  Users, Star, Loader2, Plus, Zap
} from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";

const stageColors: Record<string, string> = {
  applied: "bg-blue-100 text-blue-700",
  shortlisted: "bg-yellow-100 text-yellow-700",
  interview: "bg-purple-100 text-purple-700",
  offer: "bg-green-100 text-green-700",
  hired: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
};

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<"overview" | "candidates" | "rankings">("overview");
  const [showAddCandidate, setShowAddCandidate] = useState(false);

  const { data: job, isLoading } = useQuery({
    queryKey: ["job", id],
    queryFn: () => jobsApi.get(id).then((r) => r.data),
  });

  const { data: applications } = useQuery({
    queryKey: ["applications", id],
    queryFn: () => applicationsApi.list({ job_id: id }).then((r) => r.data),
    enabled: activeTab === "candidates",
  });

  const { data: rankings } = useQuery({
    queryKey: ["rankings", id],
    queryFn: () => scoringApi.rankings(id).then((r) => r.data),
    enabled: activeTab === "rankings",
  });

  const { data: allCandidates } = useQuery({
    queryKey: ["candidates-all"],
    queryFn: () => candidatesApi.list({ size: 100 }).then((r) => r.data),
    enabled: showAddCandidate,
  });

  const rankAllMut = useMutation({
    mutationFn: () => scoringApi.rankAll(id),
    onSuccess: () => {
      toast.success("AI ranking started — check back in a moment");
      setTimeout(() => qc.invalidateQueries({ queryKey: ["rankings", id] }), 3000);
    },
  });

  const applyMut = useMutation({
    mutationFn: (candidateId: string) => applicationsApi.create({ job_id: id, candidate_id: candidateId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["applications", id] });
      qc.invalidateQueries({ queryKey: ["job", id] });
      toast.success("Candidate added to job");
      setShowAddCandidate(false);
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Already applied"),
  });

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
      </div>
    );
  }

  if (!job) return <div className="p-6 text-center text-gray-500">Job not found</div>;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <Link href="/jobs" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 mt-1">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-gray-900">{job.title}</h1>
            <span className={`text-sm px-2.5 py-0.5 rounded-full font-medium ${
              job.status === "open" ? "bg-green-100 text-green-700" :
              job.status === "draft" ? "bg-gray-100 text-gray-600" :
              "bg-red-100 text-red-700"
            }`}>
              {job.status}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-500">
            {job.department && <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" />{job.department}</span>}
            {job.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{job.location}</span>}
            {job.salary_min && <span className="flex items-center gap-1"><DollarSign className="w-3.5 h-3.5" />{(job.salary_min/1000).toFixed(0)}k – {(job.salary_max/1000).toFixed(0)}k</span>}
            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
          </div>
        </div>
        <Link href={`/jobs/${id}/edit`} className="flex items-center gap-2 border border-gray-200 hover:border-violet-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors">
          <Edit className="w-4 h-4" /> Edit
        </Link>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-gray-900">{job.application_count}</div>
          <div className="text-xs text-gray-500 mt-0.5">Total Applicants</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-gray-900">{job.skills?.length || 0}</div>
          <div className="text-xs text-gray-500 mt-0.5">Required Skills</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <div className="text-2xl font-bold text-gray-900">{job.views}</div>
          <div className="text-xs text-gray-500 mt-0.5">Views</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 mb-6 w-fit">
        {(["overview", "candidates", "rankings"] as const).map((tab) => (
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

      {/* Tab content */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {job.skills?.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Required Skills</h3>
              <div className="flex flex-wrap gap-2">
                {job.skills.map((s: string) => (
                  <span key={s} className="bg-violet-50 text-violet-700 text-sm px-3 py-1 rounded-full">{s}</span>
                ))}
              </div>
            </div>
          )}
          {job.description && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Description</h3>
              <p className="text-gray-600 text-sm whitespace-pre-wrap leading-relaxed">{job.description}</p>
            </div>
          )}
          {job.requirements && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Requirements</h3>
              <p className="text-gray-600 text-sm whitespace-pre-wrap leading-relaxed">{job.requirements}</p>
            </div>
          )}
        </div>
      )}

      {activeTab === "candidates" && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Applicants ({applications?.total || 0})</h3>
            <button
              onClick={() => setShowAddCandidate(true)}
              className="flex items-center gap-2 bg-violet-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-violet-700"
            >
              <Plus className="w-4 h-4" /> Add Candidate
            </button>
          </div>

          {showAddCandidate && (
            <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
              <h4 className="font-medium text-sm mb-3">Select a candidate to add:</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {allCandidates?.items?.map((c: any) => (
                  <button
                    key={c.id}
                    onClick={() => applyMut.mutate(c.id)}
                    className="flex items-center justify-between w-full p-2.5 hover:bg-gray-50 rounded-lg text-left"
                  >
                    <div>
                      <div className="text-sm font-medium">{c.full_name}</div>
                      <div className="text-xs text-gray-500">{c.current_title} · {c.email}</div>
                    </div>
                    <Plus className="w-4 h-4 text-gray-400" />
                  </button>
                ))}
              </div>
              <button onClick={() => setShowAddCandidate(false)} className="mt-2 text-xs text-gray-500 hover:text-gray-700">Cancel</button>
            </div>
          )}

          <div className="space-y-3">
            {applications?.items?.map((app: any) => (
              <div key={app.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
                <div>
                  <Link href={`/candidates/${app.candidate_id}`} className="font-medium text-gray-900 hover:text-violet-600">
                    {app.candidate?.full_name}
                  </Link>
                  <div className="text-sm text-gray-500">{app.candidate?.current_title} · {app.candidate?.email}</div>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${stageColors[app.stage]}`}>
                  {app.stage}
                </span>
              </div>
            ))}
            {!applications?.items?.length && (
              <div className="text-center py-10 bg-white rounded-xl border border-gray-200">
                <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500 text-sm">No candidates yet</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "rankings" && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">AI Rankings ({rankings?.length || 0} scored)</h3>
            <button
              onClick={() => rankAllMut.mutate()}
              disabled={rankAllMut.isPending}
              className="flex items-center gap-2 bg-violet-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-violet-700 disabled:opacity-50"
            >
              {rankAllMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              Rank All Candidates
            </button>
          </div>
          <div className="space-y-3">
            {rankings?.map((score: any, i: number) => (
              <div key={score.id} className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center text-sm font-bold flex-shrink-0">
                      {i + 1}
                    </div>
                    <div>
                      <Link href={`/candidates/${score.candidate_id}`} className="font-medium text-gray-900 hover:text-violet-600">
                        {score.candidate?.full_name}
                      </Link>
                      <div className="text-sm text-gray-500">{score.candidate?.current_title}</div>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span className="font-bold text-gray-900">{score.match_score.toFixed(0)}%</span>
                    </div>
                    <div className="text-xs text-gray-500">match score</div>
                  </div>
                </div>
                {score.summary && <p className="text-sm text-gray-600 mt-3 leading-relaxed">{score.summary}</p>}
                {score.strengths?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {score.strengths.slice(0, 3).map((s: string) => (
                      <span key={s} className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full">{s}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {!rankings?.length && (
              <div className="text-center py-10 bg-white rounded-xl border border-gray-200">
                <Zap className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500 text-sm">No AI scores yet. Click "Rank All Candidates" to start.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
