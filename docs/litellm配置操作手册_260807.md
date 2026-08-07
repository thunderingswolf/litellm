# LiteLLM 代理网关配置操作手册

| 项 | 内容 |
|----|------|
| 文档日期 | 2026-08-07 |
| 适用版本 | LiteLLM 开源版（含二次开发） |

---

## 一、前置条件检查

开始配置前，请确认以下环境已就绪：

- [ ] 可通过浏览器访问 LiteLLM Dashboard（默认 `https://<host>:18443/ui`）
- [ ] 拥有 Master Key（管理员密钥），用于登录 Dashboard

### 1.1 前置验证：确认供应商 Key 可用（必须）

在正式开始配置前，请先使用以下 curl 命令验证供应商提供的 Key 可以直接访问大模型，且接口为 OpenAI 兼容模式（请替换 `sk-***` 为实际 Key）。以下以 **DeepSeek 官方 API 接口** 为例：

```bash
curl -k https://api.deepseek.com/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-***" \
  -d '{
    "model": "deepseek-v4-flash",
    "messages": [{"role": "user", "content": "你好"}],
    "stream": false
  }'
```

**预期结果**：返回正常的 chat completion JSON 响应。

> ⚠️ **重要**：如果此步骤失败，说明 Key 无效或网络不通，后续 LiteLLM 配置无意义，请先联系供应商解决。

**curl 参数与后续 Dashboard 配置的对应关系**：

| curl 参数 | 对应 Dashboard 配置位置 | 说明 |
|-----------|------------------------|------|
| `https://api.deepseek.com` | Credential 表单 → **API Base** | 域名部分 |
| `Authorization: Bearer sk-***` | Credential 表单 → **API Key** | `Bearer` 后的 Key 值 |
| `"model": "deepseek-v4-flash"` | Deployment 表单 → **LiteLLM Model Name(s)** | 客户端请求时使用的模型名 |
| `messages`、`stream` 等 | 无需配置，请求体透传 | 客户端原样携带，LiteLLM 不做修改 |

---

## 二、配置顺序总览（务必按此顺序执行）

**严格按以下 1→2→3→4 的顺序操作，颠倒会导致配置失败。**

| 顺序 | 操作 | 原因 |
|:----:|------|------|
| 1 | **创建 Credential** | Team 的 metadata 需要引用 Credential 名称，必须先存在才能引用 |
| 2 | **创建 Deployment** | Team 的 Models 字段需要选择已存在的 Deployment |
| 3 | **创建 Team + 配置 metadata** | Key 必须关联到已存在的 Team |
| 4 | **创建 Key** | 用户最终凭 Key 访问，必须最后创建 |

---

## 三、分步操作指南

### 步骤 1：创建 Credential（供应商 API Key）

**操作对象**：LiteLLM Dashboard

**目标**：将供应商（如 DeepSeek）的真实 API Key 录入系统，供后续 Team 引用。

1. 浏览器打开 Dashboard，使用 Master Key 登录
2. 左侧导航栏点击 **Models + Endpoints**
3. 在页面上方 Tab 栏中点击 **LLM Credentials**
4. 点击 **Add Credential**
5. 按以下字段填写：

| 字段 | 填写内容 | 说明 |
|------|---------|------|
| Credential Name | `deepseek-cred-1` | 唯一名称，后续 Team metadata 将引用此名称 |
| Provider | `OpenAI-Compatible Endpoints` | 协议类型 |
| API Base | `https://api.deepseek.com` | 对应前置验证 curl 中的域名，末尾不要带 `/`；不同厂商base_url不同，以官网为准 |
| API Key | `sk-xxxxxxxx` | 对应前置验证 curl 中 `Authorization: Bearer` 后的 Key 值 |

6. 点击 **Add Credential** 保存

**验证**：页面列表中出现新创建的 Credential。

> ⚠️ 如需配置多个 Team 使用不同 Key，重复上述步骤创建多个 Credential（如 `deepseek-cred-2`）。

---

### 步骤 2：创建 Deployment（模型路由）

**操作对象**：LiteLLM Dashboard

**目标**：定义对外提供的模型名称和协议类型。Deployment 本身不绑定真实 Key，Key 由 Team 在运行时动态注入。

1. 左侧导航栏点击 **Models + Endpoints**
2. 页面上方 Tab 栏点击 **Add Model**
3. 确认子 Tab 处于 **Add Model**（非 Add Auto Router）
4. 按以下字段填写：

| 字段 | 填写内容 | 说明 |
|------|---------|------|
| Provider | `OpenAI-Compatible Endpoints` | 供应商协议类型 |
| LiteLLM Model Name(s) | 选择Custom Model Name，然后输入 `deepseek-v4-flash` | 对应前置验证 curl 中的 `model` 字段，客户端请求时使用的模型名 |
| Existing Credentials | 保持 `None` | 由 Team 运行时注入，不在 Deployment 层绑定 Credential |
| Upstream API Base | 任意填写 URL | 此处会被 Team Credential 覆盖，可填占位值 |
| API Key | 任意填写 | 此处会被 Team Credential 覆盖，可填占位值 |

5. **Model Mappings** 保持默认（无需添加映射）
6. 其余字段（Mode、Team-BYOK Model、Model Access Group 等）保持默认
7. 点击 **Add Model** 保存

**验证**：切换回 **All Models** Tab，列表中出现 `Model Name: deepseek-v4-flash`，`Provider: openai`。

> ⚠️ 不需要在 Deployment 中配置真实的 API Base 和 API Key，这些值将在运行时由 Team 的 Credential 动态覆盖。

---

### 步骤 3：创建 Team 并配置 metadata

**操作对象**：LiteLLM Dashboard

**目标**：创建 Team，并在 metadata 中指定该 Team 使用哪个 Credential，实现不同 Team 调用不同供应商 Key。

1. 左侧导航栏点击 **Teams**
2. 点击右上角 **+ Create Team**
3. 填写基础信息：

| 字段 | 填写内容 | 说明 |
|------|---------|------|
| Team Name | `Team A` | 显示名称 |
| Models | 选择 `deepseek-v4-flash` | 该 Team 允许访问的模型，精确选择，不建议使用 `*` |

4. 展开 **Additional Settings** → **Metadata**，输入以下 JSON：

```json
{
  "model_config": {
    "defaultconfig": {
      "openai": {
        "litellm_credentials": "deepseek-cred-1"
      }
    }
  }
}
```

> - `defaultconfig`：默认配置，适用于所有模型
> - `openai`：provider 标识（DeepSeek 使用 OpenAI 兼容协议）
> - `litellm_credentials`：引用步骤 1 创建的 Credential 名称，必须完全一致

5. 点击 **Create Team** 保存

**验证**：Teams 列表中出现新创建的 Team，点击可查看详情。

> ⚠️ 如需创建多个 Team（如 Team B），重复上述步骤，仅将 `litellm_credentials` 改为 `deepseek-cred-2`。

---

### 步骤 4：创建 Key（用户访问密钥）

**操作对象**：LiteLLM Dashboard

**目标**：为用户生成虚拟 Key，Key 关联到 Team，用户凭此 Key 访问时将自动使用 Team 指定的 Credential。

1. 左侧导航栏点击 **Virtual Keys**
2. 点击右上角 **+ Create New Key**
3. 按以下字段填写：

| 字段 | 填写内容 | 说明 |
|------|---------|------|
| Team | 选择 `team-a` | **关键步骤**：必须关联到正确的 Team（选择 Team Alias，非显示名称） |
| Key Name | `Team A Key` | 标识用途的名称 |
| Models | 可不填 | 默认 `All Proxy Models`，继承 Team 可访问的 Models 范围 |

4. 点击 **Create Key**
5. **立即复制弹出的 Key 值**（如 `sk-xxxxxx`）

> ⚠️ **Key 只在创建时显示一次**，关闭弹窗后无法再次查看完整 Key，务必立即保存。

**验证**：Keys 列表中出现新创建的 Key，Team 列显示为 `team-a`。

---

## 四、验证测试

### 4.1 检查 Credential 是否在内存中

```bash
curl -k -s 'https://<host>:18443/credentials' \
  -H 'Authorization: Bearer <Master Key>' | python3 -m json.tool
```

**预期输出**：返回 `credentials` 数组，包含已创建的 Credential 名称和脱敏后的 API Key。

> 若 `credentials` 为空数组，说明 proxy 重启后内存被清空，请在 UI 中编辑并保存一次 Credential（任意字段），触发内存同步。

### 4.2 发起请求测试

使用步骤 4 创建的 Key 进行测试：

```bash
curl -k --location 'https://<host>:18443/v1/chat/completions' \
  --header 'Authorization: Bearer <Team A Key>' \
  --header 'Content-Type: application/json' \
  --data '{
    "model": "deepseek-v4-flash",
    "messages": [{"role": "user", "content": "你好"}],
    "stream": false
  }'
```

**预期结果**：返回正常的 chat completion 响应（与前置验证中的直连响应结构一致），包含 `choices` 和 `usage` 字段。

### 4.3 验证 Credential 隔离性

- Team A 的 Key 和 Team B 的 Key 应分别使用不同的供应商 API Key
- 可在 LiteLLM Dashboard 的 **Request Log** 页面查看请求日志，通过 `credential` 列确认实际调用的 Credential

---

## 五、常见问题

### 5.1 Connection error（连接错误）

**现象**：请求返回 `500 InternalServerError: Connection error`

**排查步骤**：

1. **检查 Credential 是否在内存中**
   ```bash
   curl -k -s 'https://<host>:18443/credentials' -H 'Authorization: Bearer <Master Key>'
   ```
   若返回空数组，在 UI 中编辑任意 Credential 并保存，触发内存同步。

### 5.2 请求返回 "There are no healthy deployments for this model"

**现象**：请求返回 `400 BadRequestError`，提示模型无健康部署

**原因**：数据库中残留了旧的 `router_settings` 配置（如 `model_group_alias`），与当前方案冲突。

**解决**：

```bash
# 进入数据库容器删除冲突配置
docker exec <db_container> psql -U llmproxy -d litellm \
  -c "DELETE FROM \"LiteLLM_Config\" WHERE param_name = 'router_settings';"

# 重启 LiteLLM 容器
docker restart deploy-ha-litellm-1
```

### 5.3 Credential 更新后不生效

**现象**：在 UI 中修改了 Credential 的 API Key，但请求仍使用旧 Key

**原因**：proxy 重启后内存中的 Credential 列表为空，更新逻辑未能正确同步。

**解决**：

- 临时方案：在 UI 中编辑并保存一次 Credential（任意字段），触发内存同步
- 长期方案：在 `proxy_server_config.yaml` 中配置 `credential_list`，启动时自动加载到内存（详见 5.4）

### 5.4 Credential 持久化（推荐长期方案）

**问题**：每次 proxy 重启后，内存中的 Credential 会丢失，需手动触发同步。

**解决**：在 `proxy_server_config.yaml` 中配置 `credential_list`：

```yaml
credential_list:
  - credential_name: deepseek-cred-1
    credential_values:
      api_base: "https://api.deepseek.com"
      api_key: "sk-xxxxxxxx"
    credential_info:
      custom_llm_provider: "OpenAI_Compatible"
```

**优点**：proxy 启动时自动加载到内存，无需手动操作。

> ⚠️ 注意保护配置文件安全，避免 api_key 泄露。

---

## 六、配置清单速查

| 配置项 | 配置位置 | 值/示例 | 是否必填 |
|--------|---------|---------|:--------:|
| Credential Name | Dashboard → Models + Endpoints → LLM Credentials | `deepseek-cred-1` | **是** |
| API Base | Credential 表单 | `https://api.deepseek.com` | **是** |
| API Key | Credential 表单 | `sk-xxxxxxxx` | **是** |
| Provider | Credential 表单 | `OpenAI-Compatible Endpoints` | **是** |
| Deployment Model Name | Dashboard → Models + Endpoints → All Models | `deepseek-v4-flash` | **是** |
| Team Models | Team 表单 | 选择 `deepseek-v4-flash` | **是** |
| Team Metadata | Team 表单 → Additional Settings | 见步骤 3 的 JSON | **是** |
| Key Team | Dashboard → Virtual Keys | 选择目标 Team | **是** |
