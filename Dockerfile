# ============================================
# LiteLLM Main Image — 基于预构建基础镜像
# 构建频率: 中 (源码变更时)
# ============================================

ARG LITELLM_BASE_IMAGE=docker.tsaas.tdev/tschub/berriai/litellm-base:main-stable-260809
ARG LITELLM_BASE_BUILDER_IMAGE=docker.tsaas.tdev/tschub/berriai/litellm-base-builder:main-stable-260809

# ==================== Builder Stage ====================
FROM $LITELLM_BASE_BUILDER_IMAGE AS builder

COPY . .

# Build Legacy Admin UI (npm install 已在 base 中完成，只需 build)
RUN cd ui/litellm-dashboard && \
    chmod +x ./build_ui.sh && \
    npm run build && \
    rm -rf ../../litellm/proxy/_experimental/out/* && \
    cp -r ./out/* ../../litellm/proxy/_experimental/out/ && \
    rm -rf ./out && \
    cd ../..

# Install project and workspace packages (fast — deps already in base .venv)
RUN uv sync --frozen --no-default-groups --no-editable \
    --extra proxy \
    --extra proxy-runtime \
    --extra extra_proxy \
    --extra semantic-router \
    --python python3

RUN prisma generate --schema=./schema.prisma

RUN sed -i 's/\r$//' docker/entrypoint.sh && chmod +x docker/entrypoint.sh && \
    sed -i 's/\r$//' docker/prod_entrypoint.sh && chmod +x docker/prod_entrypoint.sh

# ==================== Runtime Stage ====================
FROM $LITELLM_BASE_IMAGE AS runtime

COPY --from=builder /app /app
COPY --from=builder /root/.cache/prisma /root/.cache/prisma
COPY --from=builder /root/.cache/prisma-python /root/.cache/prisma-python

RUN find /app/.venv -type f -path "*/tornado/test/*" -delete && \
    find /app/.venv -type d -path "*/tornado/test" -delete

EXPOSE 4000/tcp

ENTRYPOINT ["docker/prod_entrypoint.sh"]
CMD ["--port", "4000"]
