---
title: Douyin 接口文档
tags:
  - Douyin
  - API
  - 接口文档
name: douyin-api
create_time: 2026-03-30
update_time: 2026-12-07
---


# Douyin 接口文档

## 基础信息

服务节点

- `http://64.23.251.145:8008`
- `http://43.139.128.125:8008`
- `http://120.25.195.76:8008`

接入建议

- 当前 Apifox `dytest` 环境使用 `http://43.139.128.125:8008`
- 直接调用时，`redirect` 和 `related_videos` 建议使用带尾斜杠路径，否则当前会先返回 `307`

请求方式

- 方法: `POST`
- 请求头: `Content-Type: application/json`
- 编码: `UTF-8`

通用返回

```
{
  "code": 200,
  "data": {}
}
```

返回说明

- `code=200`: 业务成功
- `code=400`: 业务失败
- HTTP `200` 不代表业务成功，仍需继续判断 `code`

## 示例链接与参数提取

示例链接

```
https://www.douyin.com/user/MS4wLjABAAAAkKgZdJgQynde96SMDKkZZiMmsmDbOP4XFdyEeE6OZSg?showTab=post&vid=7619319097394674922
```

提取结果

- `sec_id`: `MS4wLjABAAAAkKgZdJgQynde96SMDKkZZiMmsmDbOP4XFdyEeE6OZSg`
- `aweme_id`: `7619319097394674922`

提取规则

- 路径 `/user/<sec_id>` 中的 `<sec_id>` 用于用户维度接口
- 查询参数 `vid=<aweme_id>` 中的 `<aweme_id>` 用于作品维度接口

对应调用关系

- `sec_id` 用于 `/douyin/user/post/`、`/douyin/user/likes/`、`/douyin/user/collectinfo/`、`/douyin/user/info/`
- `aweme_id` 用于 `/douyin/video/`、`/douyin/related_videos/`

本轮实测摘要

测试时间: `2026-03-30`

| 接口 | 测试入参 | 结果 |
|---|---|---|
| `/douyin/redirect/` | 示例完整 URL | 成功，返回 `aweme_id=7619319097394674922` |
| `/douyin/video/` | `aweme_id=7619319097394674922` | 成功，返回图集详情和音频地址 |
| `/douyin/user/post/` | 示例 `sec_id` | 成功，返回 `18` 条作品 |
| `/douyin/video/` | `aweme_id=7617836772311188991` | 成功，返回 `6` 张图片和音频地址 |
| `/douyin/video/` | `aweme_id=7617346044875588843` | 成功，返回 `1` 张图片和音频地址 |
| `/douyin/related_videos/` | `aweme_id=7619319097394674922` | 成功，返回 `10` 条相关推荐 |
| `/douyin/user/likes/` | `sec_id=MS4wLjABAAAAbFG7-gvTj5DTWgptQuMVbx8IWdodTDfFsi2bYtVZq28` | 成功，返回 `17` 条喜欢内容，`has_more=true` |
| `/douyin/user/collectinfo/` | `sec_id=MS4wLjABAAAArp5vbnpmkhSXYDNCg85c05NSEWjJrb5kVGYV75Crc2g` | 成功，返回 `1` 个合集，合集 ID 为 `7300935034645514274` |
| `/douyin/user/collect/` | `mix_id=7300935034645514274` | 成功，返回 `15` 条合集内容，`has_more=true` |
| `/douyin/user/info/` | 示例 `sec_id` | `64`、`120` 成功，`43` 返回 `code=400` |

下载验证记录

- 测试用户主页: `https://www.douyin.com/user/MS4wLjABAAAAkKgZdJgQynde96SMDKkZZiMmsmDbOP4XFdyEeE6OZSg`
- `/douyin/redirect/`: 返回 `media_type=user`，`sec_uid=MS4wLjABAAAAkKgZdJgQynde96SMDKkZZiMmsmDbOP4XFdyEeE6OZSg`
- `/douyin/user/post/`: 返回 `18` 条作品，从列表中选取了 1 条图文和 1 条视频做下载验证
- 图文作品: `aweme_id=7619319097394674922`，已下载 `4` 张图片
- 视频作品: `aweme_id=7616719229191213546`，已下载 `mp4` 文件
- 下载结果见 [resource/README.md](D:/new/zzzip/DD-NN/resource/README.md)

## 链接归一化/Resolve Link

```
POST {{baseUrl}}/douyin/redirect/
```

用途: 提交完整原始链接并提取后续调用所需的作品或用户标识。该操作不创建资源，成功仍返回 HTTP `200`。

兼容性说明

- `POST /douyin/redirect/` 是现有上游服务的真实路径；尾斜杠不可省略，否则服务会先返回 `307`
- 使用 POST 是为了让较长的原始 URL 位于请求体中，避免查询串长度限制及常规访问日志暴露
- `aweme_id`、`sec_uid`、`media_type`、`link_type` 是上游 wire contract，客户端不得自行改成 camelCase 后发送或解析

请求体

| 字段 | 类型 | 必填 | 约束 | 说明 |
|---|---|---|---|---|
| `url` | string | 是 | URI，长度 `1..4096` | 待解析的完整原始链接；额外查询参数不会改变解析目标 |

返回

- `code`: 业务状态码，已知值为 `200`（成功）、`400`（无效、不可识别或解析失败）
- `data.aweme_id`: 作品 ID；用户链接场景可能为空字符串
- `data.sec_uid`: 用户标识；作品链接场景可能为空字符串
- `data.media_type`: 已观察值为 `media`、`user`
- `data.collection`: 合集标识；无合集时为空字符串
- `data.link_type`: 已观察值为 `douyin`
- 业务 `code=400` 时不得依赖 `data` 的存在或内容

[示例/Example]#
请求

```bash
curl --location --request POST "{{baseUrl}}/douyin/redirect/" \
--header "Content-Type: application/json" \
--data '{
  "url":"https://www.douyin.com/user/MS4wLjABAAAAkKgZdJgQynde96SMDKkZZiMmsmDbOP4XFdyEeE6OZSg?vid=7619319097394674922"
}'
```

响应

```json
{
  "code": 200,
  "data": {
    "media_type": "media",
    "aweme_id": "7619319097394674922",
    "sec_uid": "",
    "collection": "",
    "link_type": "douyin"
  }
}
```

失败响应

```json
{
  "code": 400
}
```

实测

- 有效链接返回 HTTP `200` 且业务 `code=200`
- 无效或不可识别链接常见表现为 HTTP `200`、业务 `code=400`；上游失败时的 `data` 结构不稳定

## 单作品详情/Get Video Detail

```
POST http://64.23.251.145:8008/douyin/video/
```

用途: 根据 `aweme_id` 获取作品详情，并从返回结果中提取视频、图集、音频资源地址。

请求体

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `aweme_id` | string | 是 | 作品 ID |

返回

- `data.aweme_detail.aweme_id`: 作品 ID
- `data.aweme_detail.media_type`: 媒体类型
- `data.aweme_detail.author.sec_uid`: 作者用户标识
- `data.aweme_detail.video`: 视频信息
- `data.aweme_detail.images`: 图集信息
- `data.aweme_detail.music.play_url`: 音频地址

资源提取

- 视频: `data.aweme_detail.video.bit_rate[].play_addr.url_list[]`
- 视频备选: `data.aweme_detail.video.play_addr.url_list[]`
- 图集: `data.aweme_detail.images[].url_list[]`
- 音频: `data.aweme_detail.music.play_url`

[示例/Example]#
请求

```bash
curl --location --request POST "http://64.23.251.145:8008/douyin/video/" \
--header "Content-Type: application/json" \
--data '{
  "aweme_id":"7619319097394674922"
}'
```

响应

```json
{
  "code": 200,
  "req": "{\"aweme_id\":\"7619319097394674922\"}",
  "data": {
    "aweme_detail": {
      "aweme_id": "7619319097394674922",
      "media_type": 2,
      "desc": "等你下课 放学后小卖部见～#放学等我 #春天 #滤镜",
      "author": {
        "nickname": "我真的会谢女士",
        "sec_uid": "MS4wLjABAAAAkKgZdJgQynde96SMDKkZZiMmsmDbOP4XFdyEeE6OZSg"
      },
      "images": [
        {
          "url_list": ["https://..."]
        }
      ],
      "music": {
        "play_url": "https://..."
      }
    }
  }
}
```

实测

- `aweme_id=7619319097394674922` 返回 `code=200`，`media_type=2`
- 当前示例作品为图集，返回 `4` 张图片和音频地址
- 同一用户下另外两条作品 `7617836772311188991`、`7617346044875588843` 也已验证通过
- 作品私密、删除、不可见时，常见表现为 `code=400`

## 用户作品分页/Get User Posts

```
POST http://64.23.251.145:8008/douyin/user/post/
```

用途: 按用户标识分页拉取作品列表。

请求体

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `sec_id` | string | 是 | 用户标识 |
| `max_cursor` | long | 否 | 翻页游标，首次传 `0` |
| `count` | int | 否 | 分页大小，建议传 `18` |

返回

- `data.max_cursor`: 下一页游标
- `data.has_more`: 是否还有下一页
- `data.aweme_list[].aweme_detail.aweme_id`: 作品 ID

翻页规则

1. 首次请求传 `max_cursor=0`
2. 后续请求传上次返回的 `data.max_cursor`
3. 当 `data.has_more=false` 时结束

[示例/Example]#
请求

```bash
curl --location --request POST "http://64.23.251.145:8008/douyin/user/post/" \
--header "Content-Type: application/json" \
--data '{
  "sec_id":"MS4wLjABAAAAkKgZdJgQynde96SMDKkZZiMmsmDbOP4XFdyEeE6OZSg",
  "max_cursor":0,
  "count":18
}'
```

响应

```json
{
  "code": 200,
  "data": {
    "max_cursor": 1748677148000,
    "has_more": true,
    "aweme_list": [
      {
        "aweme_detail": {
          "aweme_id": "7619319097394674922"
        }
      },
      {
        "aweme_detail": {
          "aweme_id": "7617836772311188991"
        }
      }
    ]
  }
}
```

实测

- 示例 `sec_id` 返回 `18` 条作品，`has_more=true`
- 文档中的可用作品示例均来自该接口的真实返回结果
- 实际对接时发送 `sec_id/max_cursor/count` 即可

## 用户喜欢列表/Get User Likes

```
POST http://64.23.251.145:8008/douyin/user/likes/
```

用途: 分页拉取用户喜欢内容。

请求体

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `sec_id` | string | 是 | 用户标识 |
| `max_cursor` | long | 否 | 翻页游标，首次传 `0` |
| `count` | int | 否 | 分页大小，建议传 `18` |

返回

- `data.aweme_list`: 喜欢列表
- `data.sec_uid`: 用户标识
- `data.status_code`: 下游状态码

[示例/Example]#
请求

```bash
curl --location --request POST "http://64.23.251.145:8008/douyin/user/likes/" \
--header "Content-Type: application/json" \
--data '{
  "sec_id":"MS4wLjABAAAAbFG7-gvTj5DTWgptQuMVbx8IWdodTDfFsi2bYtVZq28",
  "max_cursor":0,
  "count":18
}'
```

响应

```json
{
  "code": 200,
  "data": {
    "has_more": true,
    "max_cursor": 1773754249000,
    "sec_uid": "MS4wLjABAAAAbFG7-gvTj5DTWgptQuMVbx8IWdodTDfFsi2bYtVZq28",
    "status_code": 0,
    "aweme_list": [
      {
        "aweme_detail": {
          "aweme_id": "7484108131668823308"
        }
      }
    ]
  }
}
```

实测

- `2026-03-30` 使用 `sec_id=MS4wLjABAAAAbFG7-gvTj5DTWgptQuMVbx8IWdodTDfFsi2bYtVZq28` 实测通过，当时三个节点均返回 `code=200`
- `2026-11-04` 复测 `43` 节点返回 HTTP `500 Internal Server Error`，Apifox 接口状态已标记为 `exception`
- 该接口是否可用仍与节点状态、账号权限、内容可见性相关

## 相关推荐/Get Related Videos

```
POST http://64.23.251.145:8008/douyin/related_videos/
```

用途: 根据当前作品拉取相关推荐内容。

请求体

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `aweme_id` | string | 是 | 当前作品 ID |
| `filterGids` | string | 否 | 过滤参数，默认空字符串 |
| `max_cursor` | long | 否 | 翻页游标，首次可不传或传 `0` |
| `page_counts` | int | 否 | 分页大小，建议传 `18` |

返回

- `data.has_more`: 是否还有下一页
- `data.aweme_list[].aweme_detail.aweme_id`: 推荐作品 ID
- `data.aweme_list[].aweme_detail.author.sec_uid`: 推荐作品作者标识

[示例/Example]#
请求

```bash
curl --location --request POST "http://64.23.251.145:8008/douyin/related_videos/" \
--header "Content-Type: application/json" \
--data '{
  "aweme_id":"7619319097394674922",
  "filterGids":"",
  "
