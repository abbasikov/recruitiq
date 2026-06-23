"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import Link from "next/link";
import { candidatesApi, applicationsApi, scoringApi, jobsApi } from "@/services/api";
import {
  ArrowLeft, Mail, Phone, MapPin, Globe, Github, Linkedin,
  Briefcase, GraduationCap, Star, Zap, Loader2, Tag, Trash2
} from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CandidateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [scoreJobId, setScoreJobId] = useState("");
  const [activeTab, setActiveTab] = useState<"profile" | "applications" | "scores">("profile");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { data: candidate, isLoading } = useQuery({
    queryKey: ["candidate", id],
    queryFn: () => candidatesApi.get(id).then((r) => r.data),
  });

  const { data: applications } = useQuery({
    queryKey: ["candidate-applications", id],
    queryFn: () => applicationsApi.list({ candidate_id: id }).then((r) => r.data),
    enabled: activeTab === "applications",
  });

  const { data: jobs } = useQuery({
    queryKey: ["jobs-all"],
    queryFn: () => jobsApi.list({ size: 100, status: "open" }).then((r) => r.data),
    enabled: activeTab === "scores",
  });

  const scoreMut = useMutation({
    mutationFn: (jobId: string) => scoringApi.match(id, jobId),
    onSuccess: (res) => {
      toast.success(`Match score: ${res.data.match_score.toFixed(0)}%`);
      qc.invalidateQueries({ queryKey: ["candidate", id] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Scoring failed"),
  });

  const deleteMut = useMutation({
    mutationFn: () => candidatesApi.delete(id),
    onSuccess: () => {
      toast.success("Candidate deleted successfully");
      router.push("/candidates");
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Failed to delete candidate"),
  });

  if (isLoading) {
    return <div className="p-6 flex items-center justify-center h-64"><Loader2 className="w-6 h-6 animate-spin text-violet-500" /></div>;
  }
  if (!candidate) return <div className="p-6 text-center text-gray-500">Candidate not found</div>;

  const stageColors: Record<string, string> = {
    applied: "bg-blue-100 text-blue-700",
    shortlisted: "bg-yellow-100 text-yellow-700",
    interview: "bg-purple-100 text-purple-700",
    offer: "bg-green-100 text-green-700",
    hired: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-700",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <Link href="/candidates" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 mt-1">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-start gap-4 flex-1">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-white font-bold text-xl flex-shrink-0">
            {candidate.full_name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900">{candidate.full_name}</h1>
            {candidate.current_title && (
              <p className="text-gray-600 mt-0.5">{candidate.current_title} {candidate.current_company ? `at ${candidate.current_company}` : ""}</p>
            )}
            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-gray-500">
              {candidate.email && <a href={`mailto:${candidate.email}`} className="flex items-center gap-1 hover:text-violet-600"><Mail className="w-3.5 h-3.5" />{candidate.email}</a>}
              {candidate.phone && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{candidate.phone}</span>}
              {candidate.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{candidate.location}</span>}
              {candidate.linkedin_url && <a href={candidate.linkedin_url} target="_blank" rel="noopener" className="flex items-center gap-1 hover:text-violet-600"><Linkedin className="w-3.5 h-3.5" />LinkedIn</a>}
              {candidate.github_url && <a href={candidate.github_url} target="_blank" rel="noopener" className="flex items-center gap-1 hover:text-violet-600"><Github className="w-3.5 h-3.5" />GitHub</a>}
            </div>
          </div>
        </div>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="flex items-center gap-2 border border-red-200 hover:border-red-300 hover:bg-red-50 text-red-600 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Trash2 className="w-4 h-4" /> Delete
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Delete Candidate</h3>
            </div>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete <strong>{candidate.full_name}</strong>? This action cannot be undone and will remove all associated applications and data.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleteMut.isPending}
                className="px-4 py-2 border border-gray-200 hover:bg-gray-50 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMut.mutate()}
                disabled={deleteMut.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                {deleteMut.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 mb-6 w-fit">
        {(["profile", "applications", "scores"] as const).map((tab) => (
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

      {activeTab === "profile" && (
        <div className="space-y-4">
          {candidate.summary && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-2">Summary</h3>
              <p className="text-gray-600 text-sm leading-relaxed">{candidate.summary}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {candidate.skills?.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-400" /> Skills
                </h3>
                <div className="flex flex-wrap gap-2">
                  {candidate.skills.map((s: string) => (
                    <span key={s} className="bg-violet-50 text-violet-700 text-xs px-2.5 py-1 rounded-full">{s}</span>
                  ))}
                </div>
              </div>
            )}

            {candidate.years_experience && (
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900 mb-2">Experience</h3>
                <div className="text-3xl font-bold text-violet-600">{candidate.years_experience}
                  <span className="text-base text-gray-500 font-normal ml-1">years</span>
                </div>
              </div>
            )}
          </div>

          {candidate.work_history?.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Briefcase className="w-4 h-4" /> Work History
              </h3>
              <div className="space-y-4">
                {candidate.work_history.map((w: any, i: number) => (
                  <div key={i} className="border-l-2 border-violet-200 pl-4">
                    <div className="font-medium text-gray-900">{w.title}</div>
                    <div className="text-sm text-gray-600">{w.company}{w.location ? ` · ${w.location}` : ""}</div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      {w.start_date} – {w.is_current ? "Present" : (w.end_date || "—")}
                    </div>
                    {w.description && <p className="text-sm text-gray-600 mt-1">{w.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {candidate.education?.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <GraduationCap className="w-4 h-4" /> Education
              </h3>
              <div className="space-y-3">
                {candidate.education.map((e: any, i: number) => (
                  <div key={i} className="border-l-2 border-indigo-200 pl-4">
                    <div className="font-medium text-gray-900">{e.degree}{e.field ? ` in ${e.field}` : ""}</div>
                    <div className="text-sm text-gray-600">{e.institution}</div>
                    {e.end_year && <div className="text-xs text-gray-400">Graduated {e.end_year}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {candidate.tags?.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Tag className="w-4 h-4" /> Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {candidate.tags.map((t: string) => (
                  <span key={t} className="bg-gray-100 text-gray-700 text-xs px-2.5 py-1 rounded-full">{t}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "applications" && (
        <div className="space-y-3">
          {applications?.items?.map((app: any) => (
            <div key={app.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
              <div>
                <Link href={`/jobs/${app.job_id}`} className="font-medium text-gray-900 hover:text-violet-600">
                  {app.job?.title}
                </Link>
                <div className="text-sm text-gray-500">{app.job?.department}</div>
              </div>
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${stageColors[app.stage]}`}>
                {app.stage}
              </span>
            </div>
          ))}
          {!applications?.items?.length && (
            <div className="text-center py-10 bg-white rounded-xl border border-gray-200">
              <Briefcase className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">No applications yet</p>
            </div>
          )}
        </div>
      )}

      {activeTab === "scores" && (
        <div>
          <div className="bg-white rounded-xl border border-gray-200 p-5 mb-4">
            <h3 className="font-semibold text-gray-900 mb-3">Score against a job</h3>
            <div className="flex gap-2">
              <select
                value={scoreJobId}
                onChange={(e) => setScoreJobId(e.target.value)}
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value="">Select a job...</option>
                {jobs?.items?.map((j: any) => (
                  <option key={j.id} value={j.id}>{j.title}</option>
                ))}
              </select>
              <button
                onClick={() => scoreJobId && scoreMut.mutate(scoreJobId)}
                disabled={!scoreJobId || scoreMut.isPending}
                className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-violet-700 disabled:opacity-50"
              >
                {scoreMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                Score
              </button>
            </div>
          </div>
          {scoreMut.data && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Match Result</h3>
                <div className="flex items-center gap-2">
                  <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center">
                    <span className="font-bold text-violet-700">{scoreMut.data.data.match_score.toFixed(0)}%</span>
                  </div>
                </div>
              </div>
              {scoreMut.data.data.summary && (
                <p className="text-sm text-gray-600 mb-4">{scoreMut.data.data.summary}</p>
              )}
              <div className="grid grid-cols-2 gap-4">
                {scoreMut.data.data.strengths?.length > 0 && (
                  <div>
                    <div className="text-xs font-medium text-green-700 mb-1">Strengths</div>
                    <ul className="space-y-1">
                      {scoreMut.data.data.strengths.map((s: string) => (
                        <li key={s} className="text-xs text-gray-600 flex items-start gap-1">
                          <span className="text-green-500 mt-0.5">✓</span>{s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {scoreMut.data.data.missing_skills?.length > 0 && (
                  <div>
                    <div className="text-xs font-medium text-red-700 mb-1">Missing Skills</div>
                    <ul className="space-y-1">
                      {scoreMut.data.data.missing_skills.map((s: string) => (
                        <li key={s} className="text-xs text-gray-600 flex items-start gap-1">
                          <span className="text-red-400 mt-0.5">✗</span>{s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
