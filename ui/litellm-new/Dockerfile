# ============================================
# LiteLLM New UI — 独立管理界面镜像
# 技术栈: Angular 17 + NG-ZORRO 构建产物
# 构建频率: 高 (新 UI 迭代时)
# ============================================

ARG NGINX_IMAGE=docker.tsaas.tdev/tschub/nginx:1.30.1_20260522_2

FROM ${NGINX_IMAGE}

# 复制构建后的静态资源到 Nginx 默认目录
COPY dist/litellm-new/browser /usr/share/nginx/html

# 自定义 nginx 配置以支持 Angular 前端路由 (History API)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
