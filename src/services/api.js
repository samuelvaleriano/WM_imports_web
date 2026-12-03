import axios from "axios";

const configuredApiUrl = (import.meta.env.VITE_API_URL || "")
  .trim()
  .replace(/\/+$/, "");
const apiRootUrl = configuredApiUrl || "http://localhost:8000";
const apiBaseUrl = /\/api\/v1$/i.test(apiRootUrl)
  ? apiRootUrl
  : `${apiRootUrl}/api/v1`;

export const API_BASE_URL = apiBaseUrl;
export const API_ORIGIN = new URL(apiBaseUrl, "http://localhost:8000").origin;

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token =
      localStorage.getItem("wm_imports_token") ||
      localStorage.getItem("@WMImports:token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);
