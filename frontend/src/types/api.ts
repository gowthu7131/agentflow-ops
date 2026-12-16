export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue;
}

export interface User {
  id: number;
  username: string;
  email: string;
}

export interface AuthResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export type RiskLevel = "LOW" | "HIGH";

export interface MCPTool {
  id: string;
  name: string;
  description: string;
  endpoint_url: string;
  json_schema: JsonObject;
  risk_level: RiskLevel;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateToolRequest {
  name: string;
  description: string;
  endpoint_url: string;
  json_schema: JsonObject;
  risk_level: RiskLevel;
  is_active: boolean;
}

export interface UpdateToolRequest {
  id: string;
  patch: Partial<CreateToolRequest>;
}

export type RunStatus =
  | "RUNNING"
  | "AWAITING_APPROVAL"
  | "COMPLETED"
  | "REJECTED"
  | "FAILED";

export type StepType = "THOUGHT" | "TOOL_CALL" | "APPROVAL_GATE";

export interface ExecutionStep {
  id: string;
  step_number: number;
  step_type: StepType;
  tool: string | null;
  tool_name: string | null;
  tool_risk_level: RiskLevel | null;
  tool_endpoint_url: string | null;
  input_payload: JsonObject;
  output_payload: JsonObject;
  is_approved: boolean | null;
  latency_ms: number;
  tokens_used: number;
  created_at: string;
}

export interface AgentRun {
  id: string;
  goal: string;
  status: RunStatus;
  final_output: string;
  total_tokens: number;
  total_latency_ms: number;
  created_at: string;
  steps: ExecutionStep[];
}

export interface CreateRunRequest {
  goal: string;
}

export interface ObservabilityMetrics {
  total_runs: number;
  pending_approvals: number;
  completed_runs: number;
  rejected_runs: number;
  failed_runs: number;
  total_tokens: number;
  avg_latency_ms: number;
  active_tools: number;
}
