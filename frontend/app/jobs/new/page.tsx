"use client";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { jobsApi } from "@/services/api";
import { JobForm, JobFormData } from "@/components/features/jobs/JobForm";

export default function NewJobPage() {
  const router = useRouter();
  const qc = useQueryClient();

  const createMut = useMutation({
    mutationFn: (data: JobFormData) => jobsApi.create(data),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Job created successfully");
      router.push(`/jobs/${res.data.id}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to create job");
    },
  });

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/jobs" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Create New Job</h1>
          <p className="text-gray-500 text-sm">Fill in the details for your new job posting.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <JobForm onSubmit={(data) => createMut.mutate(data)} isLoading={createMut.isPending} />
      </div>
    </div>
  );
}
