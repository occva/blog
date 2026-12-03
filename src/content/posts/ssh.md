---
title: SSH 公钥登录与安全配置
tags:
  - SSH
  - Linux
  - 服务器安全
name: ssh
create_time: 2026-12-03
---

# SSH 公钥登录与安全配置

## 配置公钥登录
```
mkdir -p ~/.ssh \
  && echo 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIIHyw+K7JvRC/xNDnoxxp5/0fU+0wP8eq/A0G2VruXAf lhg@liuhonggangdeMacBook-Air.local' >> ~/.ssh/authorized_keys \
  && chmod 700 ~/.ssh \
  && chmod 600 ~/.ssh/authorized_keys
```
## 优化 SSH 配置
```
cat << 'EOF' | sudo tee /etc/ssh/sshd_config.d/99-custom.conf > /dev/null
# 注意修改 SSH 端口
Port 22
# 登录宽限时间
# 超过 1 分钟不输入密码/密钥自动断开
LoginGraceTime 1m
# 禁止 root 用户直接登录
PermitRootLogin yes
# 严格模式，检查主目录权限
StrictModes yes
# 开启 SSH 公钥登录方式
PubkeyAuthentication yes
# 禁止传统密码登录方式
PasswordAuthentication no
# 禁止空密码登录
PermitEmptyPasswords no
# 禁用键盘交互式认证（防止通过 PAM 绕过密码限制）
KbdInteractiveAuthentication no
# Debian 默认需要 yes，否则可能会影响部分会话功能。
UsePAM yes
# 关闭 X11 转发
X11Forwarding no
# 保持 SSH 会话连接
# 服务器每 60 秒发一次心跳包
ClientAliveInterval 60
# 如果客户端 5 次没回应才断开
ClientAliveCountMax 5
# 禁止 DNS 反向解析
UseDNS no
EOF

```

## 验证并重启 SSH

保持当前终端会话，新开一个 SSH 连接，确认正常，否则回到保持的 SSH 会话中检查配置。
```
# 检查配置并重启 SSH 服务
sudo sshd -t
sudo systemctl restart ssh

```
