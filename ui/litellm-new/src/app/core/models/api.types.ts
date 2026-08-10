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
  team_id?: string;
  models?: string[];
  spend?: number;
  created_at?: string;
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
  startTime: string;
  endTime?: string;
  model: string;
  user?: string;
  team_id?: string;
  spend: number;
  total_tokens?: number;
  prompt_tokens?: number;
  completion_tokens?: number;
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
