"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { api, candidatesApi } from "@/services/api";
import {
  ArrowLeft, Calendar, User, FileText, Loader2, UserCheck, ChevronDown
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function NewOnboardingPlanPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const prefillTemplateId = searchParams.get("template_id") ?? "";

  const [candidateId, setCandidateId] = useState("");
  const [templateId, setTemplateId] = useState(prefillTemplateId);
  const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");
  const [candidateSearch, setCandidateSearch] = useState("");
  const [showCandidateList, setShowCandidateList] = useState(false);

  const { data: candidatesData } = useQuery({
    queryKey: ["candidates", candidateSearch],
    queryFn: () => candidatesApi.list({ search: candidateSearch || undefined, status: "hired" }).then((r) => r.data),
  });

  const { data: templates } = useQuery({
    queryKey: ["onboarding-templates"],
    queryFn: () => api.get("/onboarding/templates").then((r) => r.data),
  });

  const candidates = candidatesData?.items ?? candidatesData ?? [];
  const selectedCandidate = candidates.find((c: any) => c.id === candidateId);
  const selectedTemplate = templates?.find((t: any) => t.id === templateId);

  const createMut = useMutation({
    mutationFn: () =>
      api.post("/onboarding/plans", {
        candidate_id: candidateId,
        template_id: templateId || undefined,
        start_date: new Date(startDate).toISOString(),
        notes: notes || undefined,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["onboarding-plans"] });
      toast.success("Onboarding plan created");
      router.push(`/onboarding/plans/${res.data.id}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to create plan");
    },
  });

  const isValid = candidateId && startDate;

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/onboarding" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">New Onboarding Plan</h1>
          <p className="text-gray-500 text-sm">Set up an onboarding plan for a new hire.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        {/* Candidate selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Employee <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <div
              onClick={() => setShowCandidateList((v) => !v)}
              className={`flex items-center gap-3 border rounded-lg px-3 py-2.5 cursor-pointer transition-colors ${
                showCandidateList ? "border-violet-400 ring-2 ring-violet-100" : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <User className="w-4 h-4 text-gray-400 flex-shrink-0" />
              {selectedCandidate ? (
                <div className="flex-1 min-w-0">
                  <span className="text-sm text-gray-900 font-medium">{selectedCandidate.full_name}</span>
                  {selectedCandidate.current_title && (
                    <span className="text-xs text-gray-500 ml-2">{selectedCandidate.current_title}</span>
                  )}
                </div>
              ) : (
                <input
                  value={candidateSearch}
                  onChange={(e) => { setCandidateSearch(e.target.value); setShowCandidateList(true); }}
                  onClick={(e) => e.stopPropagation()}
                  placeholder="Search hired candidates…"
                  className="flex-1 text-sm outline-none bg-transparent text-gray-700 placeholder-gray-400"
                />
              )}
              <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showCandidateList ? "rotate-180" : ""}`} />
            </div>

            {showCandidateList && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 max-h-48 overflow-y-auto">
                {candidates.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-500">No hired candidates found</div>
                ) : (
                  candidates.map((c: any) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setCandidateId(c.id);
                        setCandidateSearch("");
                        setShowCandidateList(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 hover:bg-violet-50 transition-colors ${c.id === candidateId ? "bg-violet-50" : ""}`}
                    >
                      <div className="text-sm font-medium text-gray-900">{c.full_name}</div>
                      {c.current_title && <div className="text-xs text-gray-500">{c.current_title}</div>}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          {candidateId && (
            <button
              onClick={() => { setCandidateId(""); setCandidateSearch(""); }}
              className="text-xs text-gray-400 hover:text-red-500 mt-1"
            >
              Clear selection
            </button>
          )}
        </div>

        {/* Template selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Template <span className="text-gray-400 text-xs font-normal">(optional)</span>
          </label>
          <div className="relative">
            <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full border border-gray-200 rounded-lg pl-9 pr-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 bg-white appearance-none"
            >
              <option value="">No template — start from scratch</option>
              {templates?.filter((t: any) => t.is_active).map((t: any) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.tasks?.length ?? 0} tasks)
                </option>
              ))}
            </select>
          </div>
          {selectedTemplate && (
            <p className="text-xs text-gray-500 mt-1">
              {selectedTemplate.tasks?.length} tasks will be added automatically
              {selectedTemplate.description ? ` · ${selectedTemplate.description}` : ""}
            </p>
          )}
        </div>

        {/* Start date */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Start Date <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full border border-gray-200 rounded-lg pl-9 pr-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Notes <span className="text-gray-400 text-xs font-normal">(optional)</span>
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Any special instructions or context for this onboarding…"
            className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 resize-none"
          />
        </div>

        {/* Preview */}
        {isValid && (
          <div className="bg-violet-50 rounded-lg border border-violet-100 p-4">
            <h4 className="text-xs font-semibold text-violet-800 uppercase tracking-wide mb-2">Plan Summary</h4>
            <div className="space-y-1 text-sm text-violet-900">
              <div className="flex gap-2">
                <UserCheck className="w-4 h-4 text-violet-500 flex-shrink-0 mt-0.5" />
                <span>{selectedCandidate?.full_name} will start onboarding on {format(new Date(startDate), "MMMM d, yyyy")}</span>
              </div>
              {selectedTemplate ? (
                <div className="flex gap-2">
                  <FileText className="w-4 h-4 text-violet-500 flex-shrink-0 mt-0.5" />
                  <span>{selectedTemplate.tasks?.length} tasks copied from "{selectedTemplate.name}"</span>
                </div>
              ) : (
                <div className="flex gap-2">
                  <FileText className="w-4 h-4 text-violet-500 flex-shrink-0 mt-0.5" />
                  <span>Empty plan — tasks can be added manually after creation</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            onClick={() => createMut.mutate()}
            disabled={!isValid || createMut.isPending}
            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {createMut.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserCheck className="w-4 h-4" />
            )}
            Create Onboarding Plan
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
