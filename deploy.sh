#!/usr/bin/env bash
# GameContent Copilot · Vercel 部署脚本
# 用法：
#   方案 A（交互登录）：  bash deploy.sh
#   方案 B（非交互）：    VERCEL_TOKEN=xxxx bash deploy.sh   # token 从 Vercel Dashboard → Settings → Tokens 生成
set -e

echo "🎮 GameContent Copilot — Vercel 部署脚本"
echo "----------------------------------------"

# 1. Node 检查
if ! command -v node &> /dev/null; then
  echo "❌ 未检测到 Node.js，请先安装 Node 18+"
  exit 1
fi
echo "✅ Node: $(node -v)"

# 2. Vercel CLI
if ! command -v vercel &> /dev/null; then
  echo "📦 未安装 Vercel CLI，正在全局安装..."
  npm i -g vercel
fi
echo "✅ Vercel CLI: $(vercel --version 2>/dev/null || echo installed)"

# 3. 从 .env.local 读取真实 key（仅判断是否配置，绝不打印明文）
ENV_FILE=".env.local"
PROVIDER="qwen"
if [ -f "$ENV_FILE" ]; then
  DASHSCOPE_KEY=$(grep '^DASHSCOPE_API_KEY=' "$ENV_FILE" | head -1 | cut -d= -f2-)
  P=$(grep '^LLM_PROVIDER=' "$ENV_FILE" | head -1 | cut -d= -f2-)
  [ -n "$P" ] && PROVIDER="$P"
fi
if [ -n "$DASHSCOPE_KEY" ]; then
  echo "✅ 检测到 DASHSCOPE_API_KEY（本地已配置，将自动写入 Vercel 环境变量）"
else
  echo "⚠️ 未检测到 DASHSCOPE_API_KEY，部署后需手动在 Vercel Dashboard 添加"
fi

# 4. 部署
if [ -n "$VERCEL_TOKEN" ]; then
  echo ""
  echo "🔑 使用 VERCEL_TOKEN 非交互部署..."
  vercel deploy --prod --yes --token="$VERCEL_TOKEN"
  if [ -n "$DASHSCOPE_KEY" ]; then
    echo "⚙️ 写入环境变量..."
    printf '%s' "$PROVIDER"      | vercel env add LLM_PROVIDER production --token="$VERCEL_TOKEN" >/dev/null 2>&1 || true
    printf '%s' "$DASHSCOPE_KEY" | vercel env add DASHSCOPE_API_KEY production --token="$VERCEL_TOKEN" >/dev/null 2>&1 || true
    echo "🔁 重新部署以应用环境变量..."
    vercel deploy --prod --yes --token="$VERCEL_TOKEN"
  fi
else
  echo ""
  echo "🔐 请在浏览器中登录 Vercel（用你的 GitHub 账号）..."
  vercel login
  vercel --prod --yes
  if [ -n "$DASHSCOPE_KEY" ]; then
    echo "⚙️ 写入环境变量..."
    printf '%s' "$PROVIDER"      | vercel env add LLM_PROVIDER production >/dev/null 2>&1 || true
    printf '%s' "$DASHSCOPE_KEY" | vercel env add DASHSCOPE_API_KEY production >/dev/null 2>&1 || true
    echo "🔁 重新部署以应用环境变量..."
    vercel deploy --prod --yes
  else
    echo "⚠️ 部署后请在 Vercel Dashboard → Settings → Environment Variables 添加："
    echo "   LLM_PROVIDER=$PROVIDER"
    echo "   DASHSCOPE_API_KEY=<你的真实key>"
    echo "   然后 Redeploy 一次使其生效。"
  fi
fi

echo ""
echo "✅ 完成！上方输出的 URL 即公网访问地址。"
