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
| Model Mappings | 保持默认（无需添加映射） | — |
| Mode | 保持默认 | — |
| Existing Credentials | 保持 `None` | 由 Team 运行时注入，不在 Deployment 层绑定 Credential |
| Upstream API Base | `https://api.example.com` | 任意填写，占位值即可，运行时由 Team Credential 覆盖 |
| API Key | `sk-placeholder` | 任意填写，占位值即可，运行时由 Team Credential 覆盖 |

5. 其余字段（Team-BYOK Model、Model Access Group 等）保持默认
6. 点击 **Add Model** 保存

**验证**：切换回 **All Models** Tab，列表的 **Model Information** 列中出现 `deepseek-v4-flash`。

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
| Team Alias | `team-a` | 创建 Key 时选择的标识 |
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

### 4.1 发起请求测试

使用步骤 4 创建的 Key 进行测试。该请求与**前置验证 curl 的请求体完全一致**，只需替换以下两项：

- **Base URL**：`https://api.deepseek.com` → `https://<host>:18443/v1`（完整 Endpoint 随 Base URL 自动变化）
- **Authorization Key**：供应商原始 Key `sk-***` → LiteLLM 虚拟 Key `<Team A Key>`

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

### 4.2 验证 Credential 隔离性

- Team A 的 Key 和 Team B 的 Key 应分别使用不同的供应商 API Key
- 可在 LiteLLM Dashboard 的 **Request Log** 页面查看请求日志，通过 `credential` 列确认实际调用的 Credential

---

## 五、配置清单速查

| 配置项 | 配置位置 | 值/示例 | 是否必填 |
|--------|---------|---------|:--------:|
| Credential Name | Dashboard → Models + Endpoints → LLM Credentials | `deepseek-cred-1` | **是** |
| API Base | Credential 表单 | `https://api.deepseek.com` | **是** |
| API Key | Credential 表单 | `sk-xxxxxxxx` | **是** |
| Provider | Credential 表单 | `OpenAI-Compatible Endpoints` | **是** |
| Deployment Model Name | Dashboard → Models + Endpoints → Add Model | `deepseek-v4-flash` | **是** |
| Team Alias | Dashboard → Teams → Create Team | `team-a` | **是** |
| Team Models | Team 表单 | 选择 `deepseek-v4-flash` | **是** |
| Team Metadata | Team 表单 → Additional Settings | 见步骤 3 的 JSON | **是** |
| Key Team | Dashboard → Virtual Keys | 选择目标 Team | **是** |
