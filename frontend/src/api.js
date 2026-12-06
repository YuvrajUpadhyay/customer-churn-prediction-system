const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const tokenStore = {
  get: () => localStorage.getItem("token"),
  set: (t) => localStorage.setItem("token", t),
  clear: () => localStorage.removeItem("token"),
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = "GET", body, form, blob } = {}) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the backend running?");
  }

  if (res.status === 401 && token) {
    tokenStore.clear();
    window.dispatchEvent(new Event("auth:logout"));
  }
  if (res.status === 204) return null;
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.details);
  }
  return blob ? res.blob() : res.json();
}

export const api = {
  register: (body) => request("/auth/register", { method: "POST", body }),
  login: (body) => request("/auth/login", { method: "POST", body }),
  me: () => request("/auth/me"),
  upload: (file) => {
    const form = new FormData();
    form.append("file", file);
    return request("/upload", { method: "POST", form });
  },
  predict: (customer) => request("/predict", { method: "POST", body: customer }),
  datasets: () => request("/datasets"),
  dataset: (id) => request(`/datasets/${id}`),
  predictions: (id, { riskLevel, sort = "desc", page = 1, limit = 25 } = {}) => {
    const q = new URLSearchParams({ sort, page, limit, ...(riskLevel ? { riskLevel } : {}) });
    return request(`/datasets/${id}/predictions?${q}`);
  },
  exportCsv: (id) => request(`/datasets/${id}/export`, { blob: true }),
  deleteDataset: (id) => request(`/datasets/${id}`, { method: "DELETE" }),
  modelMetrics: () => request("/model/metrics"),
  health: () => request("/health"),
};
