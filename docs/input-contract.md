# 外部脚本观察记录协议 v1

2026-12-07：被动输入由同事脚本提供，实际接口尚未确定。首版将该接口抽象为记录数组，使用 JSON 文件演示。

```json
{
  "schemaVersion": 1,
  "metadata": { "mode": "demo" },
  "observations": [
    {
      "externalId": "script-event-001",
      "assetId": "dc",
      "label": "域控",
      "role": "domain_controller",
      "address": "192.0.2.10",
      "service": "LDAP",
      "source": "同事脚本接口",
      "provenance": "demo",
      "observedAt": "2026-12-07T00:00:00Z",
      "attributes": { "domain": "corp.demo.test", "objectType": "computer" }
    }
  ]
}
```

| 字段 | 要求 |
|---|---|
| externalId | 上游记录 ID，非空字符串，最多 300 字符 |
| assetId | 当前任务允许的资产 ID；由真实接口适配器完成映射 |
| label / role | 显示名称和角色；非空字符串 |
| address / service | 可选；缺失表示未知，不能由模型补写 |
| source | 上游脚本 / 接口来源标识，非空 |
| provenance | `demo`：合成样例；`imported`：外部声明，仍需核验 |
| observedAt | 上游观察时间，必须可解析 |
| attributes | 可选对象，最多 24 项；值为字符串、有限数值或布尔值 |

一次导入最多 500 条记录，请求体最多 500KB。整个批次先验证，再提交；任一记录无效时全部回滚。规范化记录内容的 SHA-256 用于去重，相同记录重复导入不新增证据；内容或观察时间改变会生成新证据。

输入统一交给 `ingest()`，随后更新资产和证据。当前对属性保留原始声明，不自动把用户、组或信任记录升级成已验证关系图谱。

HTTP：`POST /api/runs/{id}/import`，携带 `revision` 与 `observations`。界面导入时自动提供当前版本。调用需要本地 Cookie 或 Bearer token，服务只监听 loopback。

## 接口对接时待确定

- 同事脚本提供 HTTP 拉取、回调还是文件落地；认证与分页方式。
- 唯一事件 ID、增量游标、时间格式、数据更新和删除语义。
- 域 / 主机的稳定 ID；实际目标范围和网络平面信息。
- 原始数据的保存位置、脱敏策略与证据文件引用。
- 不同来源发生冲突时的优先级和复核方式。

首版轮询调度只回放本地文件，不调用外部脚本接口。
