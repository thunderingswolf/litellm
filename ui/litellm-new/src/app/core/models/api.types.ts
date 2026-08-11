export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  redirect_url: string;
}

export interface Credential {
  credential_name: string;
  credential_values: Record<string, string>;
  credential_info?: Record<string, any>;
}

export interface CreateCredentialRequest {
  credential_name: string;
  credential_values: {
    api_base?: string;
    api_key?: string;
  };
  credential_info?: {
    custom_llm_provider?: string;
  };
}

export interface Deployment {
  model_name: string;
  litellm_params: {
    model: string;
    api_base?: string;
    api_key?: string;
    custom_llm_provider?: string;
  };
  model_info?: {
    id?: string;
    db_model?: boolean;
    created_at?: string;
    updated_at?: string;
  };
}

export interface Team {
  team_id: string;
  team_alias: string;
  models?: string[];
  metadata?: Record<string, any>;
  created_at?: string;
}

export interface CreateTeamRequest {
  team_alias: string;
  models?: string[];
  metadata?: Record<string, any>;
}

export interface KeyItem {
  token: string;
  key_name?: string;
  key_alias?: string;
  team_id?: string;
  team_alias?: string;
  models?: string[];
  spend?: number;
  max_budget?: number;
  created_at?: string;
  created_by?: string;
  updated_at?: string;
  last_active?: string;
  expires?: string;
  blocked?: boolean;
  status?: string;
  user_id?: string;
  organization_id?: string;
  rpm_limit?: number;
  tpm_limit?: number;
}

export interface GenerateKeyRequest {
  team_id?: string;
  key_alias?: string;
  models?: string[];
  metadata?: Record<string, any>;
}

export interface GenerateKeyResponse {
  key: string;
}

export interface KeyListResponse {
  keys: KeyItem[];
  total_count: number;
  current_page: number;
  total_pages: number;
}

export interface SpendLog {
  request_id: string;
  call_type?: string;
  api_key?: string;
  startTime: string;
  endTime?: string;
  completionStartTime?: string;
  model: string;
  model_id?: string;
  model_group?: string;
  custom_llm_provider?: string;
  api_base?: string;
  user?: string;
  end_user?: string;
  team_id?: string;
  organization_id?: string;
  spend: number;
  total_tokens?: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  cache_hit?: string;
  cache_key?: string;
  request_tags?: Record<string, any>;
  requester_ip_address?: string;
  session_id?: string;
  status?: string;
  request_duration_ms?: number;
  metadata?: Record<string, any>;
}

export interface SpendLogsResponse {
  data: SpendLog[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface SpendLogDetail {
  messages?: any;
  response?: any;
  proxy_server_request?: any;
}

export interface AuditLog {
  id: string;
  updated_at: string;
  changed_by: string;
  changed_by_api_key?: string;
  action: string;
  table_name: string;
  object_id: string;
  before_value?: string;
  updated_values?: string;
}

export interface AuditLogsResponse {
  audit_logs: AuditLog[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface UserInfo {
  user_id?: string;
  user_info?: Record<string, any>;
  keys?: KeyItem[];
  teams?: Team[];
}

// ===================== 统计/用量相关类型 =====================

export interface SpendMetrics {
  spend: number;
  prompt_tokens: number;
  completion_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
  total_tokens: number;
  successful_requests: number;
  failed_requests: number;
  api_requests: number;
}

export interface MetricWithMetadata {
  metrics: SpendMetrics;
  metadata: Record<string, any>;
  api_key_breakdown?: Record<string, KeyMetricWithMetadata>;
}

export interface KeyMetricWithMetadata {
  metrics: SpendMetrics;
  metadata: {
    key_alias?: string;
    team_id?: string;
  };
}

export interface BreakdownMetrics {
  mcp_servers: Record<string, MetricWithMetadata>;
  models: Record<string, MetricWithMetadata>;
  model_groups: Record<string, MetricWithMetadata>;
  providers: Record<string, MetricWithMetadata>;
  endpoints: Record<string, MetricWithMetadata>;
  api_keys: Record<string, KeyMetricWithMetadata>;
  entities: Record<string, MetricWithMetadata>;
}

export interface DailySpendData {
  date: string;
  metrics: SpendMetrics;
  breakdown: BreakdownMetrics;
}

export interface DailySpendMetadata {
  total_spend: number;
  total_prompt_tokens: number;
  total_completion_tokens: number;
  total_tokens: number;
  total_api_requests: number;
  total_successful_requests: number;
  total_failed_requests: number;
  total_cache_read_input_tokens: number;
  total_cache_creation_input_tokens: number;
  page: number;
  total_pages: number;
  has_more: boolean;
}

export interface SpendAnalyticsPaginatedResponse {
  results: DailySpendData[];
  metadata: DailySpendMetadata;
}
