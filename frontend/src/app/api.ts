import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { AuthState } from "../features/auth/authSlice";
import type {
  AgentRun,
  AuthResponse,
  CreateRunRequest,
  CreateToolRequest,
  LoginRequest,
  MCPTool,
  ObservabilityMetrics,
  RegisterRequest,
  UpdateToolRequest,
  User,
} from "../types/api";

const RAW_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const API_BASE_URL = RAW_BASE_URL.endsWith("/api")
  ? RAW_BASE_URL
  : `${RAW_BASE_URL}/api`;

interface StateWithAuth {
  auth: AuthState;
}

export const api = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as StateWithAuth).auth.token;
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: ["Tools", "Runs", "Metrics"],
  endpoints: (builder) => ({
    login: builder.mutation<AuthResponse, LoginRequest>({
      query: (body) => ({
        url: "/auth/login/",
        method: "POST",
        body,
      }),
    }),
    register: builder.mutation<AuthResponse, RegisterRequest>({
      query: (body) => ({
        url: "/auth/register/",
        method: "POST",
        body,
      }),
    }),
    getMe: builder.query<User, void>({
      query: () => "/auth/me/",
    }),
    getTools: builder.query<MCPTool[], void>({
      query: () => "/tools/",
      providesTags: ["Tools"],
    }),
    createTool: builder.mutation<MCPTool, CreateToolRequest>({
      query: (body) => ({
        url: "/tools/",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Tools", "Metrics"],
    }),
    updateTool: builder.mutation<MCPTool, UpdateToolRequest>({
      query: ({ id, patch }) => ({
        url: `/tools/${id}/`,
        method: "PATCH",
        body: patch,
      }),
      invalidatesTags: ["Tools", "Metrics"],
    }),
    deleteTool: builder.mutation<void, string>({
      query: (id) => ({
        url: `/tools/${id}/`,
        method: "DELETE",
      }),
      invalidatesTags: ["Tools", "Metrics"],
    }),
    getRuns: builder.query<AgentRun[], void>({
      query: () => "/runs/",
      providesTags: ["Runs"],
    }),
    getRun: builder.query<AgentRun, string>({
      query: (id) => `/runs/${id}/`,
      providesTags: (_result, _error, id) => [{ type: "Runs", id }, "Runs"],
    }),
    createRun: builder.mutation<AgentRun, CreateRunRequest>({
      query: (body) => ({
        url: "/runs/",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Runs", "Metrics"],
    }),
    approveRun: builder.mutation<AgentRun, string>({
      query: (id) => ({
        url: `/runs/${id}/approve/`,
        method: "POST",
      }),
      invalidatesTags: ["Runs", "Metrics"],
    }),
    rejectRun: builder.mutation<AgentRun, string>({
      query: (id) => ({
        url: `/runs/${id}/reject/`,
        method: "POST",
      }),
      invalidatesTags: ["Runs", "Metrics"],
    }),
    getMetrics: builder.query<ObservabilityMetrics, void>({
      query: () => "/observability/metrics/",
      providesTags: ["Metrics"],
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useGetMeQuery,
  useGetToolsQuery,
  useCreateToolMutation,
  useUpdateToolMutation,
  useDeleteToolMutation,
  useGetRunsQuery,
  useGetRunQuery,
  useCreateRunMutation,
  useApproveRunMutation,
  useRejectRunMutation,
  useGetMetricsQuery,
} = api;
