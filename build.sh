#!/bin/bash
# LiteLLM Docker 构建脚本
# 使用方法：修改 IMAGE_NAME 后运行 ./build.sh

set -e

# ==================== 配置区域 ====================
# 只需修改这一行即可重新构建不同标签的镜像
IMAGE_NAME="docker.tsaas.tdev/tschub/berriai/litellm:main-stable-260603-credential-name-v3"

# 可选配置
DOCKERFILE="./Dockerfile"
BUILD_CONTEXT="."
NO_CACHE=false  # 设置为 true 可以禁用缓存重新构建

# ==================== 构建函数 ====================
build_image() {
    echo "========================================="
    echo "LiteLLM Docker 镜像构建"
    echo "========================================="
    echo "镜像名称: ${IMAGE_NAME}"
    echo "Dockerfile: ${DOCKERFILE}"
    echo "构建上下文: ${BUILD_CONTEXT}"
    echo "使用缓存: $([ ${NO_CACHE} = false ] && echo '是' || echo '否')"
    echo "========================================="
    echo ""
    
    # 检查 Dockerfile 是否存在
    if [ ! -f "${DOCKERFILE}" ]; then
        echo "❌ 错误: Dockerfile 不存在于 ${DOCKERFILE}"
        exit 1
    fi
    
    # 构建命令
    BUILD_CMD="docker build"
    
    # 添加标签
    BUILD_CMD="${BUILD_CMD} -t ${IMAGE_NAME}"
    
    # 是否禁用缓存
    if [ "${NO_CACHE}" = true ]; then
        BUILD_CMD="${BUILD_CMD} --no-cache"
    fi
    
    # 添加 Dockerfile 路径和构建上下文
    BUILD_CMD="${BUILD_CMD} -f ${DOCKERFILE} ${BUILD_CONTEXT}"
    
    echo "🚀 开始构建..."
    echo "执行命令: ${BUILD_CMD}"
    echo ""
    
    # 记录开始时间
    START_TIME=$(date +%s)
    
    # 执行构建
    eval ${BUILD_CMD}
    
    # 记录结束时间
    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))
    
    echo ""
    echo "========================================="
    echo "✅ 构建成功完成!"
    echo "========================================="
    echo "镜像: ${IMAGE_NAME}"
    echo "耗时: ${DURATION} 秒 ($(echo "scale=2; ${DURATION}/60" | bc) 分钟)"
    echo "========================================="
    echo ""
    
    # 显示镜像信息
    echo "📦 镜像信息:"
    docker images | grep -E "REPOSITORY|${IMAGE_NAME%%:*}"
    echo ""
    
    # 显示使用提示
    echo "💡 使用提示:"
    echo "  启动服务: docker run -p 4000:4000 ${IMAGE_NAME}"
    echo "  查看日志: docker logs <container_id>"
    echo "  停止服务: docker stop <container_id>"
    echo ""
}

# ==================== 清理函数 ====================
cleanup_old_images() {
    echo "========================================="
    echo "清理旧镜像"
    echo "========================================="
    
    # 获取当前镜像名称（不含标签）
    IMAGE_BASE="${IMAGE_NAME%%:*}"
    
    echo "查找旧镜像: ${IMAGE_BASE}"
    echo ""
    
    # 列出所有相关镜像
    OLD_IMAGES=$(docker images --format "{{.Repository}}:{{.Tag}} {{.ID}} {{.CreatedAt}}" | grep "${IMAGE_BASE}" | grep -v "${IMAGE_NAME}")
    
    if [ -z "${OLD_IMAGES}" ]; then
        echo "✅ 没有需要清理的旧镜像"
    else
        echo "发现以下旧镜像:"
        echo "${OLD_IMAGES}"
        echo ""
        
        # 询问是否清理
        read -p "是否删除这些旧镜像? (y/N): " -n 1 -r
        echo ""
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            echo "清理中..."
            docker images --format "{{.ID}}" | grep "${IMAGE_BASE}" | grep -v "$(docker images --format "{{.ID}}" "${IMAGE_NAME}" 2>/dev/null)" | xargs -r docker rmi -f 2>/dev/null || true
            echo "✅ 清理完成"
        else
            echo "跳过清理"
        fi
    fi
    echo ""
}

# ==================== 主流程 ====================
main() {
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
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
                echo "选项:"
                echo "  --no-cache    禁用缓存，强制重新构建所有层（仅依赖变更时使用，约10分钟）"
                echo "  --cleanup     清理旧镜像"
                echo "  --help, -h    显示帮助信息"
                echo ""
                echo "缓存策略:"
                echo "  - 仅修改源码（前端/后端）：使用缓存，约4秒（推荐）"
                echo "  - 修改依赖（pyproject.toml/uv.lock）：使用 --no-cache，约10分钟"
                echo "  - Dockerfile已优化缓存层，无需拆分镜像"
                echo ""
                echo "配置:"
                echo "  编辑脚本中的 IMAGE_NAME 变量来指定镜像名称"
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
    
    # 执行构建
    build_image
}

# 执行主函数
main "$@"
