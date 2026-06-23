"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { knowledgeApi } from "@/services/api";
import { toast } from "sonner";
import { Upload, BookOpen, Trash2, CheckCircle, Clock, FileText, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const docTypeColors: Record<string, string> = {
  handbook: "bg-blue-100 text-blue-700",
  policy: "bg-purple-100 text-purple-700",
  sop: "bg-amber-100 text-amber-700",
  general: "bg-gray-100 text-gray-600",
};

export default function KnowledgePage() {
  const qc = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState("general");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const { data: docs, isLoading } = useQuery({
    queryKey: ["knowledge"],
    queryFn: () => knowledgeApi.list().then((r) => r.data),
    refetchInterval: 5000, // poll for indexing status
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => knowledgeApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["knowledge"] });
      toast.success("Document deleted");
    },
  });

  const handleUpload = async () => {
    if (!selectedFile || !title.trim()) {
      toast.error("Please provide a title and select a file");
      return;
    }
    setUploading(true);
    try {
      await knowledgeApi.upload(selectedFile, title, docType);
      qc.invalidateQueries({ queryKey: ["knowledge"] });
      toast.success("Document uploaded and indexing started");
      setShowUploadForm(false);
      setTitle("");
      setSelectedFile(null);
      setDocType("general");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const totalChunks = docs?.reduce((sum: number, d: any) => sum + d.chunk_count, 0) || 0;
  const indexedCount = docs?.filter((d: any) => d.is_indexed).length || 0;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Knowledge Base</h1>
          <p className="text-gray-500 text-sm mt-1">
            {docs?.length ?? 0} documents · {totalChunks} indexed chunks
          </p>
        </div>
        <button
          onClick={() => setShowUploadForm(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          <Upload className="w-4 h-4" /> Upload Document
        </button>
      </div>

      {/* Upload form */}
      {showUploadForm && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="font-semibold text-gray-900 mb-4">Upload HR Document</h3>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Document Title *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                placeholder="e.g. Employee Handbook 2024"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Document Type</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="general">General</option>
                  <option value="handbook">Employee Handbook</option>
                  <option value="policy">Company Policy</option>
                  <option value="sop">Recruiting SOP</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">File (PDF / DOCX) *</label>
                <input
                  type="file"
                  accept=".pdf,.docx"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-sm text-gray-500 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-violet-50 file:text-violet-700 file:text-sm file:font-medium hover:file:bg-violet-100"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowUploadForm(false)}
                className="flex-1 border border-gray-200 text-gray-700 py-2 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                disabled={uploading || !selectedFile || !title}
                className="flex-1 bg-violet-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-violet-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                Upload & Index
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Docs list */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="bg-white rounded-xl border border-gray-200 h-20 animate-pulse" />)}
        </div>
      ) : docs?.length ? (
        <div className="space-y-3">
          {docs.map((doc: any) => (
            <div key={doc.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-gray-100 rounded-lg">
                  <FileText className="w-4 h-4 text-gray-600" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900">{doc.title}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${docTypeColors[doc.doc_type] || docTypeColors.general}`}>
                      {doc.doc_type}
                    </span>
                    {doc.is_indexed ? (
                      <span className="flex items-center gap-1 text-xs text-green-600">
                        <CheckCircle className="w-3 h-3" /> Indexed
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-amber-600">
                        <Loader2 className="w-3 h-3 animate-spin" /> Indexing...
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {doc.file_name} · {doc.chunk_count} chunks · {formatDistanceToNow(new Date(doc.created_at), { addSuffix: true })}
                  </div>
                </div>
              </div>
              <button
                onClick={() => { if (confirm("Delete this document?")) deleteMut.mutate(doc.id); }}
                className="p-2 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <BookOpen className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="font-medium text-gray-900">No documents yet</h3>
          <p className="text-gray-500 text-sm mt-1">Upload HR documents to power the AI assistant.</p>
        </div>
      )}
    </div>
  );
}
