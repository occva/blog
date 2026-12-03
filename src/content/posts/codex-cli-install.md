---
title: Codex CLI 安装与配置
tags:
  - Codex
  - Node.js
  - 开发工具
name: codex-cli-install
create_time: 2026-12-03
---

# Codex CLI 安装与配置

## 使用 nvm

```
apt update
apt install -y curl

curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

nvm --version
nvm install --lts
nvm use --lts
nvm alias default lts/*

grep -qxF 'export NVM_DIR="$HOME/.nvm"' ~/.bashrc || echo 'export NVM_DIR="$HOME/.nvm"' >> ~/.bashrc
grep -qxF '[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"' ~/.bashrc || echo '[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"' >> ~/.bashrc
grep -qxF '[ -s "$NVM_DIR/bash_completion" ] && . "$NVM_DIR/bash_completion"' ~/.bashrc || echo '[ -s "$NVM_DIR/bash_completion" ] && . "$NVM_DIR/bash_completion"' >> ~/.bashrc

grep -qxF 'export NVM_DIR="$HOME/.nvm"' ~/.profile || echo 'export NVM_DIR="$HOME/.nvm"' >> ~/.profile
grep -qxF '[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"' ~/.profile || echo '[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"' >> ~/.profile

source ~/.bashrc

node -v
npm -v
```

## 安装 Codex CLI

```
curl -fsSL https://chatgpt.com/codex/install.sh | sh
codex --version
```



## 集成 API 服务

### 构建配置目录


```
mkdir -p ~/.codex
cd ~/.codex
```

### 编写 config.toml 配置

```
cat > config.toml << 'EOF'
model_provider = "cpa"
model = "gpt-6.1-sol"
model_reasoning_effort = "high"
disable_response_storage = true
approval_policy = "on-request"
sandbox_mode = "danger-full-access"
model_supports_reasoning_summaries = true

[model_providers.cpa]
name = "cap"
base_url = "https://api.030166.xyz/v1"
wire_api = "responses"
requires_openai_auth = true

EOF
```

### 编写 auth.json 认证配置

```
cat > auth.json << 'EOF'
{
  "OPENAI_API_KEY": "sk-b9JtXkH4ly9bLDGkq"
}
EOF
```



### 启动 Codex

```
echo 'export PATH="$HOME/.codex:$PATH"' >> ~/.bashrc
source ~/.bashrc
codex

```
