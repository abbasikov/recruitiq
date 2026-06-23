"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import { jobsApi } from "@/services/api";
import { JobForm, JobFormData } from "@/components/features/jobs/JobForm";

export default function EditJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: job, isLoading } = useQuery({
    queryKey: ["job", id],
    queryFn: () => jobsApi.get(id).then((r) => r.data),
  });

  const updateMut = useMutation({
    mutationFn: (data: JobFormData) => jobsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job", id] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Job updated");
      router.push(`/jobs/${id}`);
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

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link href={`/jobs/${id}`} className="p-2 hover:bg-gray-100 rounded-lg text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Edit Job</h1>
          <p className="text-gray-500 text-sm">{job?.title}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        {job && (
          <JobForm
            defaultValues={{ ...job }}
            onSubmit={(data) => updateMut.mutate(data)}
            isLoading={updateMut.isPending}
          />
        )}
      </div>
    </div>
  );
}
