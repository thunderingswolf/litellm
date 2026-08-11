# LiteLLM 离线升级指南：260604 → 260811

## 一、升级概述

本次升级通过 `docker save / load` 方式离线传输镜像，将 LiteLLM 从 `main-stable-260604` 升级至 `main-stable-260811`。

**主要变更：**
- 主服务镜像升级至 `main-stable-260811`
- 新增 Angular 新 UI 服务（`litellm-newui`）
- 启用审计日志与请求详情记录
- 支持自签名证书环境（`SSL_VERIFY=False`）
- HAProxy 增加新 UI 路由（`/ui-new`）

---

## 二、传输文件清单

| 文件名 | 大小 | 说明 |
|--------|------|------|
| `litellm-main-stable-260811.tar.gz` | ~574 MB | 主服务镜像（压缩后） |
| `litellm-newui-main-stable-260811.tar.gz` | ~61 MB | 新 UI 镜像（压缩后） |

**无需重新传输的镜像（版本未变）：**

| 镜像 | 说明 |
|------|------|
| `docker.tsaas.tdev/tschub/haproxy:3.3.10` | 负载均衡器 |
| `docker.tsaas.tdev/tschub/postgres:16` | 数据库 |
| `docker.tsaas.tdev/tschub/prom/prometheus:v3.11.3` | 监控 |

---

## 三、源端导出镜像（联网环境）

在能访问镜像仓库的联网机器上执行以下命令：

```bash
# 拉取镜像（如本地不存在）
docker pull docker.tsaas.tdev/tschub/berriai/litellm:main-stable-260811
docker pull docker.tsaas.tdev/tschub/berriai/litellm-newui:main-stable-260811

# 单独导出主服务镜像
docker save docker.tsaas.tdev/tschub/berriai/litellm:main-stable-260811 \
  | gzip > litellm-main-stable-260811.tar.gz

# 单独导出新 UI 镜像
docker save docker.tsaas.tdev/tschub/berriai/litellm-newui:main-stable-260811 \
  | gzip > litellm-newui-main-stable-260811.tar.gz

# 校验文件
ls -lh litellm-*.tar.gz
```

**导出后传输到目标环境**，可使用 `scp`、`rsync` 或移动存储介质。

---

## 四、升级前准备

### 4.1 备份当前数据（必须）

```bash
cd deploy-ha/

# 停止服务
docker-compose down

# 备份 PostgreSQL 数据目录
cp -r postgres/data postgres/data.backup.260604.$(date +%Y%m%d)

# 备份当前配置文件
cp docker-compose.yml docker-compose.yml.backup.260604
cp haproxy/haproxy.cfg haproxy/haproxy.cfg.backup.260604
cp proxy_server_config.yaml proxy_server_config.yaml.backup.260604
```

### 4.2 确认磁盘空间

确保目标环境可用磁盘空间 **>= 5 GB**（解压后镜像约 2.3 GB + 数据备份）。

---

## 五、目标环境升级步骤

### 步骤 1：导入新镜像

将传输文件拷贝到目标环境后执行：

```bash
# 导入主服务镜像
gunzip -c litellm-main-stable-260811.tar.gz | docker load

# 导入新 UI 镜像
gunzip -c litellm-newui-main-stable-260811.tar.gz | docker load

# 验证导入成功
docker images | grep "main-stable-260811"
```

### 步骤 2：更新配置文件

#### 2.1 docker-compose.yml

替换为当前版本，核心变更点：

- `litellm` 服务镜像改为 `main-stable-260811`
- `litellm` 环境变量增加 `SSL_VERIFY: "False"`
- **新增** `litellm-newui` 服务
- `haproxy` 增加 `litellm-newui` 依赖和 `extra_hosts`

#### 2.2 haproxy/haproxy.cfg

在 `frontend https_front` 中增加新 UI 路由：

```haproxy
    # ACL：新 UI 路径
    acl is_ui_new path_beg /ui-new

    # 新 UI 路由
    use_backend litellm_newui if is_ui_new
```

在文件末尾增加新 UI 后端：

```haproxy
# 新 UI 后端
backend litellm_newui
    http-request set-path %[path,regsub(^/ui-new/,/)]
    server newui1 litellm-newui.internal:80 check inter 10s fall 3 rise 2
```

#### 2.3 proxy_server_config.yaml

在 `litellm_settings` 下增加：

```yaml
  store_audit_logs: True
```

在 `general_settings` 下增加：

```yaml
  store_prompts_in_spend_logs: true
```

### 步骤 3：启动服务

```bash
cd deploy-ha/
docker-compose up -d
```

### 步骤 4：观察启动日志

```bash
# 查看主服务启动状态（首次启动会执行 Prisma 迁移，约 15~30 秒）
docker-compose logs -f litellm

# 确认新 UI 启动正常
docker-compose logs -f litellm-newui

# 确认 HAProxy 健康检查通过
docker-compose logs -f haproxy
```

---

## 六、服务验证

### 5.1 容器状态检查

```bash
docker-compose ps
```

期望所有服务状态为 `Up (healthy)` 或 `Up`。

### 5.2 健康检查端点

```bash
# 主服务健康检查
curl -k https://<目标IP>:18443/health/liveliness

# 期望返回：{"healthy":true}
```

### 5.3 新 UI 访问验证

浏览器访问：`https://<目标IP>:18443/ui-new`

应能正常加载 Angular 新 UI 登录页面。

### 5.4 原 API 访问验证

```bash
# 测试模型列表接口（需携带 master_key）
curl -k https://<目标IP>:18443/v1/models \
  -H "Authorization: Bearer talent@798"
```

---

## 七、回滚方案

若升级后出现问题，按以下步骤回滚至 260604 版本：

```bash
cd deploy-ha/

# 1. 停止当前服务
docker-compose down

# 2. 恢复配置文件
cp docker-compose.yml.backup.260604 docker-compose.yml
cp haproxy/haproxy.cfg.backup.260604 haproxy/haproxy.cfg
cp proxy_server_config.yaml.backup.260604 proxy_server_config.yaml

# 3. 恢复数据库数据（如迁移后数据不兼容）
rm -rf postgres/data
cp -r postgres/data.backup.260604.XXXX postgres/data

# 4. 使用旧镜像启动
docker-compose up -d
```

---

## 八、常见问题

### Q1：导入镜像时提示 "Error processing tar file: unexpected EOF"

**原因：** 传输过程中文件损坏或未完整拷贝。  
**解决：** 重新校验源文件 MD5，重新传输。

### Q2：litellm 容器启动后自动退出

**原因：** Prisma 数据库迁移失败或配置文件中存在新版本的必填字段缺失。  
**解决：** 检查 `docker-compose logs litellm` 错误输出，确认 `proxy_server_config.yaml` 已按步骤 2.3 更新。

### Q3：访问 `/ui-new` 返回 404

**原因：** `haproxy.cfg` 未正确配置新 UI 路由，或 `extra_hosts` 中缺少 `litellm-newui.internal`。  
**解决：** 核对 `haproxy.cfg` 和 `docker-compose.yml` 配置，重启 HAProxy 容器。

### Q4：审计日志表未创建

**原因：** `store_audit_logs: True` 已配置，但数据库迁移未执行或环境变量未生效。  
**解决：** 确认 `proxy_server_config.yaml` 已挂载到容器内，重启 litellm 服务触发迁移。

---

## 九、变更对照表

| 配置项 | 260604 | 260811 | 影响 |
|--------|--------|--------|------|
| litellm 镜像 | `main-stable-260604` | `main-stable-260811` | 必须更新 |
| litellm-newui 服务 | 无 | 新增 | 必须新增 |
| SSL_VERIFY | 无 | `False` | 建议配置 |
| store_audit_logs | 无 | `True` | 可选功能 |
| store_prompts_in_spend_logs | 无 | `true` | 可选功能 |
| HAProxy 新 UI 路由 | 无 | `/ui-new` | 必须配置 |
| postgres 镜像 | `postgres:16` | `postgres:16` | 无变化 |
| haproxy 镜像 | `3.3.10` | `3.3.10` | 无变化 |
| prometheus 镜像 | `v3.11.3` | `v3.11.3` | 无变化 |
