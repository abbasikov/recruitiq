"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { searchApi } from "@/services/api";
import { Search, Briefcase, User, Calendar } from "lucide-react";

const typeConfig: Record<string, { icon: any; href: (id: string) => string; color: string }> = {
  job: { icon: Briefcase, href: (id) => `/jobs/${id}`, color: "bg-blue-100 text-blue-600" },
  candidate: { icon: User, href: (id) => `/candidates/${id}`, color: "bg-violet-100 text-violet-600" },
  interview: { icon: Calendar, href: (id) => `/interviews`, color: "bg-amber-100 text-amber-600" },
};

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["search", debouncedQuery],
    queryFn: () => searchApi.global(debouncedQuery).then((r) => r.data),
    enabled: debouncedQuery.length > 1,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    clearTimeout((window as any).__searchTimer);
    (window as any).__searchTimer = setTimeout(() => setDebouncedQuery(e.target.value), 300);
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Search</h1>
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            value={query}
            onChange={handleChange}
            placeholder="Search jobs, candidates, interviews..."
            autoFocus
            className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
          />
        </div>
      </div>

      {debouncedQuery.length > 1 && (
        <div>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}
            </div>
          ) : data?.results?.length ? (
            <div>
              <p className="text-sm text-gray-500 mb-3">{data.results.length} results for "{debouncedQuery}"</p>
              <div className="space-y-2">
                {data.results.map((r: any) => {
                  const cfg = typeConfig[r.type];
                  if (!cfg) return null;
                  const Icon = cfg.icon;
                  return (
                    <Link
                      key={r.id}
                      href={cfg.href(r.id)}
                      className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl p-4 hover:border-violet-300 hover:shadow-sm transition-all"
                    >
                      <div className={`p-2 rounded-lg ${cfg.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">{r.title}</div>
                        <div className="text-sm text-gray-500">{r.subtitle}</div>
                      </div>
                      <div className="ml-auto">
                        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full capitalize">{r.type}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-center py-10">
              <Search className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500">No results for "{debouncedQuery}"</p>
            </div>
          )}
        </div>
      )}

      {debouncedQuery.length <= 1 && (
        <div className="text-center py-16 text-gray-400">
          <Search className="w-10 h-10 mx-auto mb-3 text-gray-300" />
          <p>Start typing to search across jobs, candidates, and interviews</p>
        </div>
      )}
    </div>
  );
}
