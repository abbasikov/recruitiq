import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refreshToken = localStorage.getItem("refresh_token");
        if (refreshToken) {
          const res = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken });
          const { access_token, refresh_token } = res.data;
          localStorage.setItem("access_token", access_token);
          localStorage.setItem("refresh_token", refresh_token);
          original.headers.Authorization = `Bearer ${access_token}`;
          return api(original);
        }
      } catch {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const authApi = {
  register: (data: any) => api.post("/auth/register", data),
  login: (data: any) => api.post("/auth/login", data),
  refresh: (data: any) => api.post("/auth/refresh", data),
  logout: () => api.post("/auth/logout"),
  me: () => api.get("/auth/me"),
};

// Jobs
export const jobsApi = {
  list: (params?: any) => api.get("/jobs", { params }),
  get: (id: string) => api.get(`/jobs/${id}`),
  create: (data: any) => api.post("/jobs", data),
  update: (id: string, data: any) => api.patch(`/jobs/${id}`, data),
  delete: (id: string) => api.delete(`/jobs/${id}`),
};

// Candidates
export const candidatesApi = {
  list: (params?: any) => api.get("/candidates", { params }),
  get: (id: string) => api.get(`/candidates/${id}`),
  create: (data: any) => api.post("/candidates", data),
  update: (id: string, data: any) => api.patch(`/candidates/${id}`, data),
  delete: (id: string) => api.delete(`/candidates/${id}`),
};

// Resume
export const resumeApi = {
  upload: (file: File, jobId?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    if (jobId) formData.append("job_id", jobId);
    return api.post("/resumes/upload", formData, {
      headers: { "Content-Type": undefined },
    });
  },
};

// Applications
export const applicationsApi = {
  list: (params?: any) => api.get("/applications", { params }),
  create: (data: any) => api.post("/applications", data),
  update: (id: string, data: any) => api.patch(`/applications/${id}`, data),
  pipeline: (jobId?: string) => api.get("/applications/pipeline/board", { params: jobId ? { job_id: jobId } : {} }),
};

// Interviews
export const interviewsApi = {
  list: (params?: any) => api.get("/interviews", { params }),
  get: (id: string) => api.get(`/interviews/${id}`),
  create: (data: any) => api.post("/interviews", data),
  update: (id: string, data: any) => api.patch(`/interviews/${id}`, data),
  delete: (id: string) => api.delete(`/interviews/${id}`),
};

// Scoring
export const scoringApi = {
  match: (candidateId: string, jobId: string) =>
    api.post("/scoring/match", null, { params: { candidate_id: candidateId, job_id: jobId } }),
  rankings: (jobId: string) => api.get(`/scoring/rankings/${jobId}`),
  rankAll: (jobId: string) => api.post(`/scoring/rank-all/${jobId}`),
};

// Knowledge
export const knowledgeApi = {
  list: () => api.get("/knowledge"),
  upload: (file: File, title: string, docType: string) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("doc_type", docType);
    return api.post("/knowledge/upload", formData, {
      headers: { "Content-Type": undefined },
    });
  },
  delete: (id: string) => api.delete(`/knowledge/${id}`),
};

// Chat
export const chatApi = {
  conversations: () => api.get("/chat/conversations"),
  sendMessage: (data: { conversation_id?: string; message: string }) =>
    api.post("/chat/message", data),
};

// Dashboard
export const dashboardApi = {
  stats: () => api.get("/dashboard"),
};

// Users
export const usersApi = {
  list: () => api.get("/users"),
  invite: (data: any) => api.post("/users", data),
  update: (id: string, data: any) => api.patch(`/users/${id}`, data),
};

// Search
export const searchApi = {
  global: (q: string) => api.get("/search", { params: { q } }),
};
