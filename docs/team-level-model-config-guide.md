# Team-Level Model Config 方案实施指南

## 一、方案概述

### 1.1 方案名称

Team-Level Model Config（Team 级别的模型配置）

### 1.2 核心目标

通过 Team 级别的 `model_config` 配置，实现不同 Team 使用不同的 LLM Credential（API Key），而无需为每个 Team 创建独立的 deployment。

### 1.3 总体思路

#### 1.3.1 为什么需要这个方案

在传统 LiteLLM 代理模式中，每个 deployment 只能绑定一组固定的 `api_key` 和 `api_base`。如果 Team A 和 Team B 需要使用不同的大模型供应商 Key，通常的做法是：

- **方案 A**：为每个 Team 创建独立的 deployment（如 `auto-team-a`、`auto-team-b`）
- **方案 B**：所有 Team 共用同一个 Key，在供应商侧无法区分调用方

方案 A 的缺陷是部署爆炸（N 个 Team × M 个模型 = N×M 个 deployment），维护成本高；方案 B 的缺陷是无法实现调用隔离、成本拆分和权限管控。

本方案的核心思想是**"路由与凭证分离"**：
- **Deployment（路由层）**：只定义模型名称和供应商类型，不绑定具体凭证
- **Credential（凭证层）**：集中管理各供应商的 API Key 和 Base URL
- **Team（隔离层）**：通过 `model_config` 声明本 Team 使用哪个 Credential
- **Key（访问层）**：用户拿到的虚拟 Key 关联到特定 Team，从而间接使用 Team 指定的 Credential

这样，1 个 Deployment + N 个 Credential 即可服务 N 个 Team，极大简化运维。

#### 1.3.2 核心设计原则

1. **单 deployment 多租户**：所有 Team 共享同一个 `model_name`（如 `auto`），由 Team 配置决定实际调用哪个供应商 Key
2. **运行时动态覆盖**：Credential 在请求处理阶段（pre-call）动态注入，不影响 deployment 的静态配置
3. **Team 级隔离**：不同 Team 的 Key 即使请求同一个 `model_name`，也会被路由到不同的供应商 Key，实现物理隔离
4. **内存加速**：Credential 加载到进程内存，避免每次请求查库，保证性能

#### 1.3.3 完整数据流

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              用户请求                                    │
│  Authorization: Bearer sk-xxx (LiteLLM 虚拟 Key)                         │
│  { "model": "auto", "messages": [...] }                                 │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  ① Proxy 认证层：验证虚拟 Key，解析出 team_id、team_metadata              │
│     → 得到 user_api_key_dict.team_id = "team-a"                         │
│     → 得到 user_api_key_dict.team_metadata.model_config                  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  ② Pre-Call 处理层：读取 Team 的 model_config                            │
│     → 解析出 "litellm_credentials": "tencent-cred-1"                    │
│     → 从 litellm.credential_list 查找该 credential 的值                  │
│     → 注入 api_key、api_base 到请求数据中                                │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  ③ Router 路由层：根据 model_name 匹配 deployment                        │
│     → 匹配到 deployment "auto"（OpenAI 兼容协议）                        │
│     → 使用步骤②注入的 credential 调用供应商 API                          │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  ④ 供应商 API：腾讯 Token Hub（或其他兼容 OpenAI 协议的供应商）           │
│     → 收到的是 Team A 的真实 API Key，请求被正确计费                     │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 1.3.4 与传统方案的对比

| 维度 | 传统方案（每 Team 独立 Deployment） | 本方案（Team-Level Model Config） |
|------|-----------------------------------|----------------------------------|
| Deployment 数量 | N 个 Team × M 个模型 | 1 个（或按模型种类） |
| 新增 Team 成本 | 需要新建 deployment + key | 只需创建 Team + Credential + Key |
| 供应商 Key 变更 | 需修改 deployment 配置 | 只需更新 Credential，所有关联 Team 自动生效 |
| 模型扩展 | 每新增模型需为每个 Team 创建 deployment | 新增 deployment 一次，所有 Team 自动可用 |
| 隔离性 | 强（物理隔离） | 强（运行时动态隔离，效果等价） |
| 性能 | 正常 | 正常（Credential 缓存在内存） |

### 1.4 架构设计（精简版）

```
用户请求（Team A Key）
  ↓
LiteLLM Proxy 认证 → 识别 Team A
  ↓
查找 Team A 的 metadata.model_config
  ↓
解析 credential_name = "tencent-cred-1"
  ↓
从 litellm.credential_list 获取 credential_values
  ↓
覆盖 deployment 的 api_key 和 api_base
  ↓
使用 Team A 的 Key 调用腾讯 API
```

---

## 二、环境准备

### 2.1 前提条件

- [x] LiteLLM Proxy 已部署（Docker Compose）
- [x] PostgreSQL 数据库已运行
- [x] HAProxy 反向代理已配置（HTTPS 端口 18443）
- [x] Master Key 已配置（`***`）

### 2.2 必须配置项

在 `docker-compose.yml` 的 `litellm` 服务中，必须配置以下环境变量：

```yaml
services:
  litellm:
    environment:
      LITELLM_ENABLE_MODEL_CONFIG_CREDENTIAL_OVERRIDES: "true"  # ⚠️ 必须启用
```

**注意**：此配置通过环境变量生效，不需要在 `proxy_server_config.yaml` 中重复声明。修改 `docker-compose.yml` 后，需执行 `docker-compose up -d` 使配置生效。

### 2.3 配置顺序速查单

按以下顺序执行，**切勿颠倒**：

1. **创建 Credential**（凭证层）— 先定义好供应商 Key，后续 Team metadata 才能引用
2. **创建 Deployment**（路由层）— 定义模型名和供应商协议，后续 Team 才能精确指定可访问的模型
3. **创建 Team + 配置 metadata**（隔离层）— 引用已存在的 Credential，并指定可访问的 Deployment
4. **创建 LiteLLM Key**（访问层）— 关联到 Team，用户凭此访问

> **为什么是这个顺序？**  
> - **Credential 在最前**：Team 的 `model_config` 中 `litellm_credentials` 需要引用 Credential 名称，先创建避免手写拼写错误。
> - **Deployment 在 Team 之前**：Team 的 **Models** 字段需要指定可访问的 Deployment，只有 Deployment 先创建，才能在 UI 中直接选择（如 `auto`），实现精准控制。
> - **Team 在 Key 之前**：Key 必须关联到已存在的 Team。

---

## 三、配置步骤

### 3.1 创建 LLM Credential（完整 UI 操作）

#### 3.1.1 打开 Credentials 管理页面

1. 打开浏览器访问 LiteLLM Dashboard：`https://localhost:18443/ui`
2. 使用 Master Key 登录：`***`
3. 在左侧导航栏点击 **LLM Credentials**（或 **Credentials**）
4. 页面显示当前所有已配置的 Credential 列表

#### 3.1.2 创建 Credential 1（Team A）

1. 点击页面右上角的 **Create Credential** 按钮
2. 填写表单：
   - **Credential Name**：`tencent-cred-1`
   - **API Base**：`https://tokenhub.tencentmaas.com/plan/v3`
   - **API Key**：`sk-***`
   - **Provider**：选择或输入 `OpenAI-Compatible Endpoints`
3. 点击 **Create** 保存

**验证**：创建成功后，页面上会显示新创建的 Credential，API Key 会被部分隐藏显示（如 `sk****XE`）。

#### 3.1.3 创建 Credential 2（Team B）

1. 再次点击 **Create Credential**
2. 填写表单：
   - **Credential Name**：`tencent-cred-2`
   - **API Base**：`https://tokenhub.tencentmaas.com/plan/v3`
   - **API Key**：`sk-tp-***`
   - **Provider**：`OpenAI-Compatible Endpoints`
3. 点击 **Create** 保存

**⚠️ 注意事项**：
- Credential Name 必须唯一，且与后续 Team metadata 中的 `litellm_credentials` 值完全一致
- API Base 不要带末尾斜杠（正确：`/plan/v3`，错误：`/plan/v3/`）
- API Key 必须完整复制，不要有空格或换行

---

### 3.2 创建 Deployment（完整 UI 操作）

#### 3.2.1 打开 Models 管理页面

1. 在左侧导航栏点击 **Models**
2. 页面显示当前所有已部署的 Model 列表

#### 3.2.2 创建 Deployment

1. 点击页面右上角的 **Add Model** 按钮
2. 填写表单：
   - **Provider**：选择 `OpenAI-Compatible Endpoints`
   - **LiteLLM Model Names**：选择Custom Model Name，下面输入框输入`auto`（这是发送给目标厂商使用的模型名，对应厂商提供外部Key）
   - **Public Model Name**：根据上面输入值，自动填充：`auto`（这是提供给客户端使用的模型名，对应litellm签发的虚拟key）
   - **API Base**：（随意填写URL）
   - **API Key**：（随意填写值）
3. 点击 **Add** 或 **Create** 保存

**⚠️ 重要说明**：
- **不需要**在 deployment 中配置真实 `api_key` 和 `api_base`
- 这些值会在运行时通过 Team 的 `model_config` 动态覆盖
- 如果配置了，可能会被客户端传递的 credential 或 Team credential 覆盖（根据优先级）

#### 3.2.3 验证 Deployment

创建成功后，在 Models 列表中应该能看到：

```
Model Name: auto
Provider: openai
Model: auto
```

---

### 3.3 创建 Team（完整 UI 操作）

#### 3.3.1 打开 Teams 管理页面

1. 在左侧导航栏点击 **Teams**
2. 页面显示当前 Team 列表

#### 3.3.2 创建 Team A

1. 点击页面右上角的 **Create Team** 按钮
2. 填写表单：
   - **Team Name**：`Team A`（显示名称）
   - **Models**：选择 `auto`（即步骤 3.2.2 创建的 Deployment）
     - 若需限制多个模型，用英文逗号分隔（如 `auto,gpt-4`）
     - **不建议**使用 `*`（失去模型级访问控制），应按需精确指定
3. 找到**Additional Settings** --> **Metadata** 配置区域，输入以下 JSON：

```json
{
  "model_config": {
    "defaultconfig": {
      "openai": {
        "litellm_credentials": "tencent-cred-1"
      }
    }
  }
}
```
4. 点击 **Create Team** 创建 Team

**⚠️ 注意事项**：
- JSON 格式必须严格正确（注意引号、逗号、大括号）
- `litellm_credentials` 的值必须与步骤 3.1.2 中创建的 Credential 名称完全一致
- `openai` 是 provider 标识，腾讯 Token Hub 使用 OpenAI 兼容协议

#### 3.3.3 创建 Team B


1. 点击页面右上角的 **Create Team** 按钮
2. 填写表单：
   - **Team Name**：`Team B`（显示名称）
   - **Models**：选择 `auto`（即步骤 3.2.2 创建的 Deployment）
     - 若需限制多个模型，用英文逗号分隔（如 `auto,gpt-4`）
     - **不建议**使用 `*`（失去模型级访问控制），应按需精确指定
3. 找到**Additional Settings** --> **Metadata** 配置区域，输入以下 JSON：

```json
{
  "model_config": {
    "defaultconfig": {
      "openai": {
        "litellm_credentials": "tencent-cred-2"
      }
    }
  }
}
```
4. 点击 **Create Team** 创建 Team

**配置说明**：
- `defaultconfig`：默认配置，适用于所有模型
- `openai`：provider 标识（腾讯 Token Hub 使用 OpenAI 兼容协议）
- `litellm_credentials`：引用的 credential 名称
- **Models 字段**：强烈建议**精确指定**可访问的模型列表（如 `auto`），而非使用 `*`。精确控制有以下好处：
  - 新增 Deployment 不会自动暴露给该 Team，避免未授权访问
  - 便于审计和权限管控，每个 Team 的模型权限边界清晰
  - 若后续需要扩展，手动编辑 Team 的 Models 字段即可

---

### 3.4 创建 LiteLLM Key（完整 UI 操作）

#### 3.4.1 打开 Keys 管理页面

1. 在左侧导航栏点击 **Keys**（或 **Virtual Keys**）
2. 页面显示当前所有已生成的 Key 列表

#### 3.4.2 为 Team A 创建 Key

1. 点击页面右上角的 **Create Key** 按钮
2. 填写表单：
   - **Team**：选择 `team-a`（**关键步骤**：必须关联到正确的 Team）
   - **Key Name**：`Team A Key`
3. 点击 **Create Key** 生成 Key
4. **立即复制生成的 Key**：`sk-***`
   - ⚠️ Key 只在创建时显示一次，关闭页面后无法再次查看完整 Key

#### 3.4.3 为 Team B 创建 Key

1. 再次点击 **Create Key**
2. 填写表单：
   - **Team**：选择 `team-b`（**关键步骤**）
   - **Key Name**：`Team B Key`
3. 点击 **Create** 生成 Key
4. **立即复制生成的 Key**：`sk-***`

**⚠️ 注意事项**：
- Key 必须关联到正确的 Team，否则 credential override 不会生效
- Models 可以不填，默认访问全部；但是会继承Team可访问Models范围；

---


## 四、完整调试过程

### 4.1 验证配置是否生效

#### 4.1.1 检查 Feature Flag

```bash
# 进入容器（根据实际部署项目名调整容器名）
docker exec deploy-ha-litellm-1 python3 -c "
import litellm
print('enable_model_config_credential_overrides:', litellm.enable_model_config_credential_overrides)
"
```

**预期输出**：
```
enable_model_config_credential_overrides: True
```

**如果输出为 False**：
- 检查 `docker-compose.yml` 中是否配置了 `LITELLM_ENABLE_MODEL_CONFIG_CREDENTIAL_OVERRIDES: "true"`
- 执行 `docker-compose up -d` 使配置生效

#### 4.1.2 检查 Credential 是否在内存中

```bash
curl -k -s 'https://localhost:18443/credentials' \
  -H 'Authorization: Bearer ***' | python3 -m json.tool
```

**预期输出**：
```json
{
  "success": true,
  "credentials": [
    {
      "credential_name": "tencent-cred-1",
      "credential_values": {
        "api_key": "sk****XE",
        "api_base": "https://tokenhub.tencentmaas.com/plan/v3"
      },
      "credential_info": {
        "custom_llm_provider": "OpenAI_Compatible"
      }
    },
    {
      "credential_name": "tencent-cred-2",
      "credential_values": {
        "api_key": "sk****ss",
        "api_base": "https://tokenhub.tencentmaas.com/plan/v3"
      },
      "credential_info": {
        "custom_llm_provider": "OpenAI_Compatible"
      }
    }
  ]
}
```

**如果 credentials 为空**：
- 说明 proxy 重启后内存被清空
- 需要通过 UI 更新一次 credential（触发内存同步）
- 或参考"常见问题"章节的解决方案

### 4.2 测试请求

#### 4.2.1 Team A Key 测试

```bash
curl -k --location 'https://localhost:18443/v1/chat/completions' \
  --header 'Authorization: Bearer sk-***' \
  --header 'Content-Type: application/json' \
  --data '{
    "model": "auto",
    "messages": [{"role": "user", "content": "你好"}],
    "stream": false
  }'
```

**预期响应**：
```json
{
  "id": "69cdfc95-47b7-4b7c-aadc-2a060d9b4b74",
  "created": 1780406002,
  "model": "auto",
  "object": "chat.completion",
  "choices": [
    {
      "finish_reason": "stop",
      "index": 0,
      "message": {
        "content": "你好！有什么我可以帮助你的吗？",
        "role": "assistant"
      }
    }
  ],
  "usage": {
    "completion_tokens": 29,
    "prompt_tokens": 44,
    "total_tokens": 73
  }
}
```

#### 4.2.2 Team B Key 测试

```bash
curl -k --location 'https://localhost:18443/v1/chat/completions' \
  --header 'Authorization: Bearer sk-***' \
  --header 'Content-Type: application/json' \
  --data '{
    "model": "auto",
    "messages": [{"role": "user", "content": "写一首关于春天的诗"}],
    "stream": false
  }'
```

**预期响应**：
```json
{
  "id": "3c391458-3f31-4dae-a180-9d63fea406b2",
  "created": 1780406012,
  "model": "auto",
  "object": "chat.completion",
  "choices": [
    {
      "finish_reason": "stop",
      "index": 0,
      "message": {
        "content": "# 春之歌\n\n春风拂面柳丝长，\n桃李争妍映暖阳。...",
        "role": "assistant"
      }
    }
  ],
  "usage": {
    "completion_tokens": 131,
    "prompt_tokens": 48,
    "total_tokens": 179
  }
}
```

### 4.3 验证 Credential 隔离性

两个 Key 应该分别使用不同的腾讯 API Key，互不影响。

**验证方法A**：
1. 在腾讯 Token Hub 控制台查看 API 调用记录
2. 两个 Key 的请求应该显示不同的 API Key
3. 可以临时禁用其中一个 Key，验证另一个 Key 不受影响

**验证方法B**：
1. 在LiteLLM Request Log 界面查看请求日志；可以通过key、model、credential、Source ip等列进行区分


---

## 五、常见问题与解决方案

### 5.1 问题：Connection error

**错误信息**：
```json
{
  "error": {
    "message": "litellm.InternalServerError: InternalServerError: OpenAIException - Connection error.. Received Model Group=auto",
    "code": "500"
  }
}
```

**根因分析**：

1. **Feature Flag 未启用**
   - `litellm.enable_model_config_credential_overrides` 为 `False`
   - credential override 逻辑被跳过

2. **Credential 不在内存中**
   - proxy 重启后 `litellm.credential_list` 为空
   - `CredentialAccessor.get_credential_values()` 返回 `{}`
   - credential override 不生效

**解决方案**：

**方案 A：启用 Feature Flag**

在 `docker-compose.yml` 的 `litellm` 服务中添加：

```yaml
services:
  litellm:
    environment:
      LITELLM_ENABLE_MODEL_CONFIG_CREDENTIAL_OVERRIDES: "true"
```

然后重启容器：

```bash
docker-compose up -d
```

**方案 B：恢复 Credential 到内存**

重启后，通过 UI 更新一次 credential（任意修改一个字段并保存），触发内存同步。

或者通过 API 更新：

```bash
curl -k -s -X PATCH 'https://localhost:18443/credentials/tencent-cred-1' \
  -H 'Authorization: Bearer ***' \
  -H 'Content-Type: application/json' \
  -d '{
    "credential_name": "tencent-cred-1",
    "credential_values": {
      "api_base": "https://tokenhub.tencentmaas.com/plan/v3",
      "api_key": "sk-***"
    },
    "credential_info": {
      "custom_llm_provider": "OpenAI_Compatible"
    }
  }'
```

### 5.2 问题：UI 更新 Credential 不生效

**现象**：
- 在 UI 中更新 credential 的 api_key 或 api_base
- 更新成功，但请求仍然失败（Connection error）

**根因**：

这是 LiteLLM 的一个已知缺陷（已在本仓库修复）。

**缺陷代码**（`endpoints.py` 第 344-371 行）：

```python
# Sync in-memory credential_list (skip if not in memory - e.g., proxy restarted)
existing_in_memory: Optional[CredentialItem] = None
for cred in litellm.credential_list:
    if cred.credential_name == credential_name:
        existing_in_memory = cred
        break

if existing_in_memory is not None:  # ⚠️ 问题：如果为 None，跳过同步
    # ... 更新逻辑
    CredentialAccessor.upsert_credentials([updated_in_memory])
```

**问题说明**：
- 如果 proxy 重启过，`existing_in_memory` 为 `None`
- 代码直接跳过内存同步
- 数据库更新了，但内存仍为空

**修复方案**（已实施）：

在 `endpoints.py` 的 `update_credential` 函数中添加 `else` 分支：

```python
if existing_in_memory is not None:
    # ... 更新逻辑
    CredentialAccessor.upsert_credentials([updated_in_memory])
else:
    # Credential not in memory (e.g., proxy restarted) - restore from DB values
    CredentialAccessor.upsert_credentials([merged_credential])
```

**修复版本**：
- 镜像标签：`docker.tsaas.tdev/tschub/berriai/litellm:main-stable-260602-fixed`
- 修复文件：`litellm/proxy/credential_endpoints/endpoints.py`

### 5.3 问题：model_group_alias 冲突

**错误信息**：
```json
{
  "error": {
    "message": "litellm.BadRequestError: You passed in model=key1|||auto. There are no healthy deployments for this model.",
    "code": "400"
  }
}
```

**根因**：
- 数据库 `LiteLLM_Config` 表中存在 `router_settings`：`{"model_group_alias": {"auto": "key1|||auto"}}`
- 这是之前尝试方案1（Model Group Alias）时配置留下的
- 与方案2（Team-Level Model Config）冲突

**解决方案**：

```bash
# 删除冲突配置
docker exec litellm_db psql -U llmproxy -d litellm \
  -c "DELETE FROM \"LiteLLM_Config\" WHERE param_name = 'router_settings';"

# 重启 proxy
docker restart ai-litellm-ha-litellm-1
```

### 5.4 问题：Credential 持久化

**现象**：
- 每次 proxy 重启后，都需要手动更新 credential 才能恢复内存
- 不方便运维

**长期解决方案**：

**方案 A：在配置文件中配置 credential_list**

在 `proxy_server_config.yaml` 中添加：

```yaml
credential_list:
  - credential_name: tencent-cred-1
    credential_values:
      api_base: "https://tokenhub.tencentmaas.com/plan/v3"
      api_key: "sk-tp-XpYK2Voy5OzQabbNIgYFYteRoskfM9yOnfb1pMjCuIeZHtXE"
    credential_info:
      custom_llm_provider: "OpenAI_Compatible"
  - credential_name: tencent-cred-2
    credential_values:
      api_base: "https://tokenhub.tencentmaas.com/plan/v3"
      api_key: "sk-tp-pbUjJb2r2J4zMDUz5wEb9iMfpJJET3cB4NrkSupdMJerznss"
    credential_info:
      custom_llm_provider: "OpenAI_Compatible"
```

**优点**：
- proxy 启动时自动加载到内存
- 不需要手动操作

**缺点**：
- api_key 暴露在配置文件中
- 需要保护配置文件的安全性

**方案 B：启动时从数据库加载（架构级改进）**

在 `proxy_server.py` 的启动逻辑中，添加从数据库加载 credential 的代码：

```python
if prisma_client is not None:
    db_credentials = await prisma_client.db.litellm_credentialstable.find_many()
    for db_cred in db_credentials:
        decrypted_values = decrypt_credential_values(db_cred.credential_values)
        credential_item = CredentialItem(
            credential_name=db_cred.credential_name,
            credential_values=decrypted_values,
            credential_info=db_cred.credential_info,
        )
        CredentialAccessor.upsert_credentials([credential_item])
```

**优点**：
- 自动从数据库恢复，不需要配置文件
- 支持任何方式的数据库修改

**缺点**：
- 需要实现解密逻辑
- 增加启动复杂度

---

## 六、完整实施时间线

### 6.1 第一阶段：方案验证（已完成）

- [x] 创建 Team A 和 Team B
- [x] 配置 metadata.model_config
- [x] 创建 LLM Credentials
- [x] 创建 deployment（model_name = "auto"）
- [x] 启用 feature flag
- [x] 测试两个 Key 的请求

**结果**：✅ 验证成功

### 6.2 第二阶段：问题排查与修复（已完成）

- [x] 发现 Connection error 问题
- [x] 排查根因：feature flag 未启用 + credential 不在内存
- [x] 发现 UI 更新逻辑缺陷
- [x] 修复 `endpoints.py` 更新逻辑
- [x] 构建新镜像并升级
- [x] 验证修复效果

**结果**：✅ 修复成功

### 6.3 第三阶段：生产部署（待实施）

- [ ] 决定 Credential 持久化方案（配置文件 vs 数据库加载）
- [ ] 更新生产环境配置
- [ ] 灰度发布
- [ ] 监控告警配置
- [ ] 文档完善

---

## 七、配置清单

### 7.1 必须配置

| 配置项 | 位置 | 值 | 说明 |
|--------|------|-----|------|
| `LITELLM_ENABLE_MODEL_CONFIG_CREDENTIAL_OVERRIDES` | `docker-compose.yml` | `"true"` | 启用 credential override |
| `team.metadata.model_config` | Team 配置 | 见 3.1 节 | 指定 credential 引用 |
| `credential_name` | LLM Credential | `tencent-cred-1` | 唯一标识 |
| `credential_values.api_base` | LLM Credential | `https://tokenhub.tencentmaas.com/plan/v3` | 腾讯 Token Hub 端点 |
| `credential_values.api_key` | LLM Credential | 实际 Key | 腾讯 API Key |
| `credential_info.custom_llm_provider` | LLM Credential | `OpenAI_Compatible` | Provider 类型 |

### 7.2 可选配置

| 配置项 | 位置 | 说明 |
|--------|------|------|
| `credential_list` | `proxy_server_config.yaml` | 启动时加载 credential 到内存 |
| `model_config.{model_name}` | Team metadata | 模型级别配置（优先级高于 defaultconfig） |

---

## 八、最佳实践

### 8.1 安全性

1. **保护配置文件**
   - 如果采用方案 A（配置文件中配置 credential_list），确保：
     - 配置文件权限为 `600`（仅所有者可读写）
     - 不提交到版本控制系统
     - 使用密钥管理服务（如 HashiCorp Vault）存储 api_key

2. **定期轮换 Key**
   - 建议每 90 天轮换一次腾讯 API Key
   - 轮换流程：
     1. 在腾讯 Token Hub 创建新 Key
     2. 通过 UI 更新 credential（触发内存同步）
     3. 验证请求成功
     4. 禁用旧 Key

### 8.2 运维建议

1. **监控 credential 状态**
   - 定期检查 `/credentials` 端点，确认 credential 在内存中
   - 监控请求失败率，及时发现 credential 失效

2. **日志记录**
   - 启用 verbose 日志：`litellm_settings.set_verbose: true`
   - 关注以下日志：
     - `model_config references credential '...' but it was not found`
     - `Applied credential override`

3. **备份配置**
   - 定期备份 `proxy_server_config.yaml`
   - 备份数据库中的 Team 和 Credential 配置

### 8.3 扩展性

1. **多 Provider 支持**
   - 如果需要使用多个 Provider，在 `model_config` 中配置多个 provider：
   ```json
   {
     "model_config": {
       "defaultconfig": {
         "openai": {
           "litellm_credentials": "tencent-cred-1"
         },
         "anthropic": {
           "litellm_credentials": "anthropic-cred-1"
         }
       }
     }
   }
   ```

2. **模型级别配置**
   - 可以为特定模型配置不同的 credential：
   ```json
   {
     "model_config": {
       "gpt-4": {
         "openai": {
           "litellm_credentials": "gpt4-cred"
         }
       },
       "defaultconfig": {
         "openai": {
           "litellm_credentials": "default-cred"
         }
       }
     }
   }
   ```

---

## 九、技术细节

### 9.1 Credential Override 工作流程

```python
# 1. 请求到达 proxy
data = {"model": "auto", "messages": [...]}

# 2. 认证并识别 Team
user_api_key_dict = authenticate_request(api_key)
# user_api_key_dict.team_id = "team-a"

# 3. 读取 Team metadata
team_model_config = user_api_key_dict.team_metadata.get("model_config")
# {"defaultconfig": {"openai": {"litellm_credentials": "tencent-cred-1"}}}

# 4. 解析 credential_name
credential_name = "tencent-cred-1"

# 5. 从内存获取 credential_values
credential_values = CredentialAccessor.get_credential_values(credential_name)
# {"api_base": "https://...", "api_key": "sk-tp-..."}

# 6. 覆盖 data 中的 api_key 和 api_base
for key in ("api_base", "api_key", "api_version"):
    if key in credential_values and key not in data:
        data[key] = credential_values[key]

# 7. 继续处理请求（Router 使用覆盖后的 credential）
```

### 9.2 配置优先级

Credential 配置的优先级（从高到低）：

1. **客户端传递的 credential**（请求体中的 `api_key`、`api_base`）
2. **Project 模型级别配置**（`project_metadata.model_config.{model_name}`）
3. **Project 默认配置**（`project_metadata.model_config.defaultconfig`）
4. **Team 模型级别配置**（`team_metadata.model_config.{model_name}`）
5. **Team 默认配置**（`team_metadata.model_config.defaultconfig`）
6. **Deployment 默认配置**（deployment 中的 `api_key`、`api_base`）

**注意**：如果高优先级已配置，低优先级不会生效。

### 9.3 Provider 匹配逻辑

`_resolve_provider_from_deployment` 函数尝试从 deployment 的 `litellm_params` 中获取 `custom_llm_provider`。

如果用户-facing 的 model name 包含 provider 前缀（如 `openai/gpt-4`），则直接提取前缀。

否则，回退到 deployment 配置。

**示例**：
- 请求 `model: "openai/gpt-4"` → provider = `"openai"`
- 请求 `model: "auto"` → provider = deployment 的 `custom_llm_provider`

---

## 十、参考资源

### 10.1 相关文件

- `litellm/proxy/credential_endpoints/endpoints.py` - Credential CRUD 端点
- `litellm/litellm_core_utils/credential_accessor.py` - Credential 访问器
- `litellm/proxy/litellm_pre_call_utils.py` - Credential override 逻辑
- `litellm/proxy/proxy_server.py` - Proxy 启动逻辑

### 10.2 关键代码位置

| 功能 | 文件 | 行号 |
|------|------|------|
| Credential 创建 | `endpoints.py` | 48-113 |
| Credential 更新（修复后） | `endpoints.py` | 309-376 |
| Credential 删除 | `endpoints.py` | 229-260 |
| Credential 访问 | `credential_accessor.py` | 11-19 |
| Credential 内存同步 | `credential_accessor.py` | 22-35 |
| Credential override | `litellm_pre_call_utils.py` | 1913-1998 |
| Provider 解析 | `litellm_pre_call_utils.py` | 2001-2039 |

### 10.3 测试命令速查

```bash
# 检查 feature flag
docker exec deploy-ha-litellm-1 python3 -c "import litellm; print(litellm.enable_model_config_credential_overrides)"

# 检查内存中的 credential
curl -k -s 'https://localhost:18443/credentials' -H 'Authorization: Bearer ***'

# 测试 Team A Key
curl -k --location 'https://localhost:18443/v1/chat/completions' \
  --header 'Authorization: Bearer sk-JEMPMsYmLRsqvTHms0BasQ' \
  --header 'Content-Type: application/json' \
  --data '{"model": "auto", "messages": [{"role": "user", "content": "你好"}], "stream": false}'

# 测试 Team B Key
curl -k --location 'https://localhost:18443/v1/chat/completions' \
  --header 'Authorization: Bearer sk-jbQk7g_EMX9G8OmT-6twpw' \
  --header 'Content-Type: application/json' \
  --data '{"model": "auto", "messages": [{"role": "user", "content": "你好"}], "stream": false}'

# 更新 credential（触发内存同步）
curl -k -s -X PATCH 'https://localhost:18443/credentials/tencent-cred-1' \
  -H 'Authorization: Bearer ***' \
  -H 'Content-Type: application/json' \
  -d '{"credential_name": "tencent-cred-1", "credential_values": {"api_base": "https://tokenhub.tencentmaas.com/plan/v3", "api_key": "sk-..."}, "credential_info": {"custom_llm_provider": "OpenAI_Compatible"}}'
```

---

## 十一、版本历史

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-06-02 | 初始版本，完成方案验证和问题修复 |

---

## 十二、联系方式

如有问题，请联系：
- 项目仓库：`/home/xyzy/Workspace/Projects/CodeProjects/AIProjects/xyzy/litellm`
- 部署目录：`/home/xyzy/Workspace/Projects/CodeProjects/AIProjects/xyzy/ai-litellm-ha`
