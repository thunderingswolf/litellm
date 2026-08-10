#!/bin/bash
# LiteLLM Docker 构建脚本
# 支持: 基础镜像 / 主镜像 / 新 UI 镜像 的独立或批量构建
#
# 用法:
#   ./build.sh              # 构建主镜像 (litellm)
#   ./build.sh --base       # 构建预构建基础镜像 (litellm-base)
#   ./build.sh --newui      # 构建新 UI 镜像 (litellm-newui)
#   ./build.sh --all        # 构建所有镜像
#   ./build.sh --no-cache   # 禁用缓存构建主镜像
#   ./build.sh --cleanup    # 清理旧镜像

set -e

# ==================== 配置区域 ====================
# 修改版本标签即可重新构建不同版本
# 基础镜像版本（固定为260809，非必要不重新构建基础镜像）
BASE_IMAGE_TAG="main-stable-260809"
# 主镜像和新UI镜像版本
# 测试版本按 260810-1、-2、-3 累计，每次构建前手动递增
IMAGE_TAG="main-stable-260810-1"

IMAGE_BASE="docker.tsaas.tdev/tschub/berriai/litellm-base:${BASE_IMAGE_TAG}"
IMAGE_BASE_BUILDER="docker.tsaas.tdev/tschub/berriai/litellm-base-builder:${BASE_IMAGE_TAG}"
IMAGE_MAIN="docker.tsaas.tdev/tschub/berriai/litellm:${IMAGE_TAG}"
IMAGE_NEWUI="docker.tsaas.tdev/tschub/berriai/litellm-newui:${IMAGE_TAG}"

# 可选配置
BUILD_CONTEXT="."
NO_CACHE=false

# ==================== 构建函数 ====================
build_base_image() {
    echo "========================================="
    echo "LiteLLM Base 镜像构建"
    echo "========================================="
    echo "镜像名称: ${IMAGE_BASE}"
    echo "Dockerfile: ./docker/Dockerfile.base"
    echo "构建上下文: ${BUILD_CONTEXT}"
    echo "使用缓存: $([ ${NO_CACHE} = false ] && echo '是' || echo '否')"
    echo "========================================="
    echo ""

    if [ ! -f "./docker/Dockerfile.base" ]; then
        echo "❌ 错误: ./docker/Dockerfile.base 不存在"
        exit 1
    fi

    BUILD_CMD="docker build"
    if [ "${NO_CACHE}" = true ]; then
        BUILD_CMD="${BUILD_CMD} --no-cache"
    fi

    echo "🚀 开始构建基础镜像 (runtime)..."
    START_TIME=$(date +%s)
    eval ${BUILD_CMD} --target runtime -t ${IMAGE_BASE} -f ./docker/Dockerfile.base ${BUILD_CONTEXT}

    echo ""
    echo "🚀 开始构建基础镜像 (builder)..."
    eval ${BUILD_CMD} --target builder-export -t ${IMAGE_BASE_BUILDER} -f ./docker/Dockerfile.base ${BUILD_CONTEXT}
    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    echo ""
    echo "========================================="
    echo "✅ Base 镜像构建成功!"
    echo "Runtime: ${IMAGE_BASE}"
    echo "Builder: ${IMAGE_BASE_BUILDER}"
    echo "耗时: ${DURATION} 秒"
    echo "========================================="
    echo ""
}

build_main_image() {
    echo "========================================="
    echo "LiteLLM Main 镜像构建"
    echo "========================================="
    echo "镜像名称: ${IMAGE_MAIN}"
    echo "基础镜像: ${IMAGE_BASE}"
    echo "Dockerfile: ./Dockerfile"
    echo "构建上下文: ${BUILD_CONTEXT}"
    echo "使用缓存: $([ ${NO_CACHE} = false ] && echo '是' || echo '否')"
    echo "========================================="
    echo ""

    if [ ! -f "./Dockerfile" ]; then
        echo "❌ 错误: ./Dockerfile 不存在"
        exit 1
    fi

    # 检查基础镜像是否本地存在（提醒而非强制）
    if ! docker images --format "{{.Repository}}:{{.Tag}}" | grep -q "^${IMAGE_BASE}$"; then
        echo "⚠️  警告: 基础镜像 ${IMAGE_BASE} 未在本地找到"
        echo "    如果远程仓库可访问，Docker 会自动拉取；否则请先执行: ./build.sh --base"
        echo ""
    fi

    BUILD_CMD="docker build"
    if [ "${NO_CACHE}" = true ]; then
        BUILD_CMD="${BUILD_CMD} --no-cache"
    fi
    BUILD_CMD="${BUILD_CMD} --build-arg LITELLM_BASE_IMAGE=${IMAGE_BASE} --build-arg LITELLM_BASE_BUILDER_IMAGE=${IMAGE_BASE_BUILDER} -t ${IMAGE_MAIN} -f ./Dockerfile ${BUILD_CONTEXT}"

    echo "🚀 开始构建主镜像..."
    echo "执行命令: ${BUILD_CMD}"
    echo ""

    START_TIME=$(date +%s)
    eval ${BUILD_CMD}
    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    echo ""
    echo "========================================="
    echo "✅ Main 镜像构建成功!"
    echo "镜像: ${IMAGE_MAIN}"
    echo "耗时: ${DURATION} 秒"
    echo "========================================="
    echo ""
}

build_newui_image() {
    echo "========================================="
    echo "LiteLLM New UI 镜像构建"
    echo "========================================="
    echo "镜像名称: ${IMAGE_NEWUI}"
    echo "Dockerfile: ./ui/litellm-new/Dockerfile"
    echo "构建上下文: ./ui/litellm-new"
    echo "使用缓存: $([ ${NO_CACHE} = false ] && echo '是' || echo '否')"
    echo "========================================="
    echo ""

    if [ ! -f "./ui/litellm-new/Dockerfile" ]; then
        echo "❌ 错误: ./ui/litellm-new/Dockerfile 不存在"
        exit 1
    fi

    echo "🚀 使用本地 Node 环境构建 Angular 应用..."
    cd ./ui/litellm-new
    if ! command -v node &> /dev/null; then
        echo "❌ 错误: 本地未找到 node 命令"
        exit 1
    fi
    echo "Node 版本: $(node --version)"
    npx ng build --configuration production
    cd ../..

    BUILD_CMD="docker build"
    if [ "${NO_CACHE}" = true ]; then
        BUILD_CMD="${BUILD_CMD} --no-cache"
    fi
    BUILD_CMD="${BUILD_CMD} -t ${IMAGE_NEWUI} -f ./ui/litellm-new/Dockerfile ./ui/litellm-new"

    echo ""
    echo "🚀 开始构建新 UI Docker 镜像..."
    echo "执行命令: ${BUILD_CMD}"
    echo ""

    START_TIME=$(date +%s)
    eval ${BUILD_CMD}
    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    echo ""
    echo "========================================="
    echo "✅ New UI 镜像构建成功!"
    echo "镜像: ${IMAGE_NEWUI}"
    echo "耗时: ${DURATION} 秒"
    echo "========================================="
    echo ""
}

# ==================== 清理函数 ====================
cleanup_old_images() {
    echo "========================================="
    echo "清理旧镜像"
    echo "========================================="

    for IMAGE_BASE_NAME in "docker.tsaas.tdev/tschub/berriai/litellm-base" "docker.tsaas.tdev/tschub/berriai/litellm-base-builder" "docker.tsaas.tdev/tschub/berriai/litellm" "docker.tsaas.tdev/tschub/berriai/litellm-newui"; do
        echo ""
        echo "查找: ${IMAGE_BASE_NAME}"
        OLD_IMAGES=$(docker images --format "{{.Repository}}:{{.Tag}} {{.ID}} {{.CreatedAt}}" | grep "${IMAGE_BASE_NAME}" | grep -v "${IMAGE_TAG}")

        if [ -z "${OLD_IMAGES}" ]; then
            echo "  ✅ 没有旧镜像"
        else
            echo "  发现旧镜像:"
            echo "  ${OLD_IMAGES}"
        fi
    done

    echo ""
    read -p "是否删除所有非当前版本的旧镜像? (y/N): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        for IMAGE_BASE_NAME in "docker.tsaas.tdev/tschub/berriai/litellm-base" "docker.tsaas.tdev/tschub/berriai/litellm-base-builder" "docker.tsaas.tdev/tschub/berriai/litellm" "docker.tsaas.tdev/tschub/berriai/litellm-newui"; do
            docker images --format "{{.ID}}" | while read id; do
                repo=$(docker inspect --format='{{.RepoTags}}' "$id" 2>/dev/null | tr '[]' ' ' | xargs)
                if echo "$repo" | grep -q "${IMAGE_BASE_NAME}"; then
                    if ! echo "$repo" | grep -q "${IMAGE_TAG}"; then
                        echo "  删除: $id ($repo)"
                        docker rmi -f "$id" 2>/dev/null || true
                    fi
                fi
            done
        done
        echo "✅ 清理完成"
    else
        echo "跳过清理"
    fi
}

# ==================== 主流程 ====================
main() {
    BUILD_BASE=false
    BUILD_MAIN=false
    BUILD_NEWUI=false

    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            --base)
                BUILD_BASE=true
                shift
                ;;
            --newui)
                BUILD_NEWUI=true
                shift
                ;;
            --all)
                BUILD_BASE=true
                BUILD_MAIN=true
                BUILD_NEWUI=true
                shift
                ;;
            --no-cache)
                NO_CACHE=true
                shift
                ;;
            --cleanup)
                cleanup_old_images
                exit 0
                ;;
            --help|-h)
                echo "用法: $0 [选项]"
                echo ""
                echo "构建目标（不指定则默认构建主镜像）:"
                echo "  --base       构建预构建基础镜像 (litellm-base)"
                echo "  --newui      构建新 UI 镜像 (litellm-newui)"
                echo "  --all        构建所有镜像 (base → main → newui)"
                echo ""
                echo "通用选项:"
                echo "  --no-cache   禁用缓存，强制重新构建"
                echo "  --cleanup    清理旧镜像"
                echo "  --help, -h   显示帮助信息"
                echo ""
                echo "典型工作流:"
                echo "  1. 依赖升级后:  ./build.sh --base          # 重建基础镜像 (~10min)"
                echo "  2. 日常开发:    ./build.sh                 # 重建主镜像 (~1-2min)"
                echo "  3. UI 迭代:     ./build.sh --newui         # 仅重建新 UI 镜像 (~秒级)"
                echo "  4. 全新发布:    ./build.sh --all           # 全量重建"
                echo ""
                echo "配置:"
                echo "  编辑脚本中的 IMAGE_TAG 变量来统一指定镜像版本"
                echo ""
                exit 0
                ;;
            *)
                echo "❌ 未知选项: $1"
                echo "使用 --help 查看帮助信息"
                exit 1
                ;;
        esac
    done

    # 默认行为：如果没有指定任何构建目标，构建主镜像
    if [ "$BUILD_BASE" = false ] && [ "$BUILD_NEWUI" = false ]; then
        BUILD_MAIN=true
    fi

    # 执行构建
    if [ "$BUILD_BASE" = true ]; then
        build_base_image
    fi

    if [ "$BUILD_MAIN" = true ]; then
        build_main_image
    fi

    if [ "$BUILD_NEWUI" = true ]; then
        build_newui_image
    fi

    echo ""
    echo "========================================="
    echo "📦 镜像构建完成清单"
    echo "========================================="
    docker images | grep -E "REPOSITORY|tschub/berriai/litellm" | grep "${IMAGE_TAG}" || true
    echo ""
    echo "========================================="
    echo ""
    echo "🧹 清理 dangling 镜像..."
    docker image prune -f || true
    echo ""
    echo "========================================="
    echo ""
    echo "💡 部署提示:"
    echo "  cd deploy-ha/ && docker-compose up -d"
    echo ""
}

# 执行主函数
main "$@"
