# LiteLLM K8s 部署手册

## 概述

本文档描述如何在 Kubernetes 集群中部署 LiteLLM 高可用网关服务。

部署包含以下组件：

| 组件 | 类型 | 用途 |
|------|------|------|
| HAProxy | Deployment + NodePort | 负载均衡、SSL 终结、透明代理 |
| LiteLLM | Deployment + ClusterIP | LLM 网关核心服务 |
| PostgreSQL | StatefulSet + ClusterIP | 数据持久化 |
| Prometheus | Deployment + ClusterIP | 指标采集 |

## 部署架构

```
客户端
   |
   | HTTPS :30443 / Stats :30404
   v
[HAProxy NodePort Service]
   |
   |----> [LiteLLM Service:4000] ---> [DB Service:5432]
   |
   |----> 透明代理后端 (DeepSeek/Qwen/GLM/Kimi/腾讯云等)
```

所有服务部署在 `aigw-namespace` 命名空间中，通过 `kubernetes.io/hostname=node06` 节点标签调度到指定节点。

## 前置条件

- Kubernetes 集群已就绪
- kubectl 已配置并可正常访问集群
- 节点上已准备数据目录和 SSL 证书

## 节点准备

### 1. 确认目标节点

所有 Pod 通过内置标签 `kubernetes.io/hostname` 固定调度到 `node06` 节点。部署前请确认该节点存在：

```bash
kubectl get nodes -l kubernetes.io/hostname=node06
```

### 2. 创建宿主机数据目录

在目标节点上执行：

```bash
sudo mkdir -p /mnt/aigw_data/postgres/data
sudo mkdir -p /mnt/aigw_data/prometheus/data
sudo mkdir -p /mnt/aigw_data/haproxy/certs
```

设置目录权限：

```bash
sudo chmod 755 /mnt/aigw_data/postgres/data
sudo chmod 755 /mnt/aigw_data/prometheus/data
sudo chmod 755 /mnt/aigw_data/haproxy/certs
```

### 3. 拷贝 SSL 证书

将证书文件拷贝到目标节点：

```bash
sudo cp aigw.internal.tdev.crt  /mnt/aigw_data/haproxy/certs/
sudo cp aigw.internal.tdev.key  /mnt/aigw_data/haproxy/certs/
sudo cp aigw.internal.tdev.pem  /mnt/aigw_data/haproxy/certs/
```

证书文件来源：

- 开发/测试：使用 `deploy-ha/haproxy/certs/` 下的现有证书
- 生产环境：替换为正式签发的 SSL 证书

## 部署步骤

### 1. 部署全部资源

```bash
cd deploy-ha

# 如 aigw-namespace 不存在，先创建命名空间
kubectl apply -f k8s/k8s-namespace.yaml

# 部署全部资源
kubectl apply -f k8s/k8s-litellm.yaml
```

`k8s-litellm.yaml` 会依次创建：

- ConfigMap: `haproxy-config`、`litellm-config`、`prometheus-config`
- Secret: `litellm-env`、`db-credentials`
- Service: `haproxy`（NodePort）、`litellm`、`db`、`prometheus`
- Deployment: `haproxy`、`litellm`、`prometheus`
- StatefulSet: `db`

### 2. 查看部署状态

```bash
# 查看命名空间内所有资源
kubectl get all -n aigw-namespace

# 查看 Pod 状态
kubectl get pods -n aigw-namespace -o wide

# 查看 Pod 启动日志
kubectl logs -n aigw-namespace -l app=litellm --tail=50
kubectl logs -n aigw-namespace -l app=haproxy --tail=20
```

### 3. 等待服务就绪

LiteLLM 首次启动需要执行数据库迁移，约需 15-30 秒：

```bash
kubectl wait -n aigw-namespace deployment/litellm --for condition=Available=True --timeout=120s
```

## 服务访问

### 外部访问地址

| 服务 | 协议 | 地址 |
|------|------|------|
| LiteLLM API | HTTPS | `https://<node06-IP>:30443` |
| HAProxy Stats | HTTP | `http://<node06-IP>:30404/stats` |

将 `<node06-IP>` 替换为实际打了 `kubernetes.io/hostname=node06` 标签的节点 IP。

### 验证 API 可用性

```bash
curl -k https://<node06-IP>:30443/health/liveliness
```

预期返回：`{..., "status": "ok"}`

### 验证透明代理

```bash
# DeepSeek
curl -k https://<node06-IP>:30443/deepseek/v1/models

# 通义千问
curl -k https://<node06-IP>:30443/qwen/v1/models
```

## 与 docker-compose 部署切换

本方案设计为**交替运行**模式，同一时刻只运行一种部署方式。

### 从 docker-compose 切换到 K8s

```bash
# 1. 停止 docker-compose 服务
cd deploy-ha
docker-compose down

# 2. 确保数据目录已准备好（见"节点准备"章节）

# 3. 创建命名空间（如已存在可跳过）
kubectl apply -f k8s/k8s-namespace.yaml

# 4. 部署全部资源
kubectl apply -f k8s/k8s-litellm.yaml
```

### 从 K8s 切换到 docker-compose

```bash
# 1. 删除 K8s 资源
kubectl delete -f deploy-ha/k8s/k8s-litellm.yaml

# 2. 启动 docker-compose
cd deploy-ha
docker-compose up -d
```

### 数据目录对应关系

| 数据 | docker-compose 路径 | K8s hostPath 路径 |
|------|---------------------|-------------------|
| PostgreSQL 数据 | `./postgres/data` | `/mnt/aigw_data/postgres/data` |
| Prometheus 数据 | `./prometheus/data` | `/mnt/aigw_data/prometheus/data` |
| HAProxy 证书 | `./haproxy/certs` | `/mnt/aigw_data/haproxy/certs` |

如需在两种部署方式间共享同一套数据，需确保上述路径指向相同的物理存储。

## 资源清单说明

### ConfigMap

| 名称 | 来源文件 | 用途 |
|------|----------|------|
| `haproxy-config` | `k8s/haproxy/haproxy.cfg` | HAProxy 配置（后端地址已适配 K8s DNS） |
| `litellm-config` | `k8s/proxy_server_config.yaml` | LiteLLM 代理配置 |
| `prometheus-config` | `k8s/prometheus.yml` | Prometheus 采集配置 |

### Secret

| 名称 | 用途 |
|------|------|
| `litellm-env` | LLM 提供商 API Keys |
| `db-credentials` | PostgreSQL 数据库凭据 |

### 端口映射

| 服务 | 容器端口 | Service 类型 | 外部端口 |
|------|----------|-------------|----------|
| HAProxy HTTPS | 18443 | NodePort | **30443** |
| HAProxy Stats | 8404 | NodePort | **30404** |
| LiteLLM | 4000 | ClusterIP | 仅内部访问 |
| PostgreSQL | 5432 | ClusterIP | 仅内部访问 |
| Prometheus | 9090 | ClusterIP | 仅内部访问 |

## 故障排查

### Pod 一直 Pending

```bash
kubectl describe pod -n aigw-namespace <pod-name>
```

常见原因：

- 节点未打 `kubernetes.io/hostname=node06` 标签
- 节点资源（CPU/内存）不足
- hostPath 目录不存在或权限不足

### LiteLLM 无法连接数据库

```bash
kubectl logs -n aigw-namespace -l app=litellm
```

检查数据库 Pod 是否就绪：

```bash
kubectl get pods -n aigw-namespace -l app=db
```

### HAProxy 证书错误

检查证书文件是否正确挂载：

```bash
kubectl exec -n aigw-namespace deployment/haproxy -- ls -la /usr/local/etc/haproxy/certs/
```

### 清理全部资源

```bash
kubectl delete -f deploy-ha/k8s/k8s-litellm.yaml
kubectl delete -f deploy-ha/k8s/k8s-namespace.yaml
```
