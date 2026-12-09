# Demo 0.1 验证记录

日期：2026-12-07（Asia/Shanghai）。运行环境：用户的 `kali-DSH` 虚拟机。

## 类型与行为检查

- `../deepseek-harness/node_modules/.bin/tsc -p tsconfig.json`：通过。
- `node --test tests/*.test.ts`：8 项通过。
- `node --check public/app.js`：通过。
- DSH `--dump-config`：原有知识插件和 4 个新增 Service / 工具 / Web 组件均出现在组合配置中。

行为覆盖：No→采集补充→Yes、丰富被动 JSON 直接 Yes、无进展等待、导入解锁、证据去重、批次回滚、旧 revision 拒绝、无效计划引用拒绝、暂停、决策上限、SQLite 重开恢复、模块异常自动暂停、HTTP 认证 / 跨站请求拒绝 / 报告导出。

## 真实 DSH / DeepSeek 工具调用

通过已有模型凭据，使用 DSH `headless` profile 加载 tools overlay，要求模型实际创建 ready 场景并逐步推进。

- 任务 ID：`64124aca-22c9-476a-a15e-55f4053f307c`。
- 最终状态：`completed_demo` / `done` / revision 5。
- 资产：9；证据：27。
- 任务：4 个待核验评估任务 + 3 个 `pending_adapter` 模块接入任务。
- 持久化事件：`passive_ingested` → `gate_yes` → `plan_validated` → `capabilities_pending` → `demo_completed`。
- 模型原始日志留在 Kali `.local/model-smoke.log`。

## 浏览器实际操作

打开真实运行的控制台，完成创建单步任务、两次单步进入 No 分支、继续、暂停、再次继续至演示完成。

- 任务 ID：`91ea59d5-671a-4100-a9a1-353bc6fb4cf0`。
- 最终状态：`completed_demo`，revision 10（7 次模块决策 + 3 次用户控制）。
- 资产 9；证据 28（初始简化资产记录 1 条 + 完整回放 27 条）；任务 7。
- 页面展示了 No / Yes 判断、证据依据、待核验任务和待接入模块。
- 检查到的浏览器 error 日志为空。
- 已视觉核对网络拓扑与框架图的几何预览。

控制台与工具都使用同一个 Controller。界面自动回放由程序推进；上述 headless 实验则确实由 DeepSeek 调用工具推进。

## 当前限制

尚未接入同事脚本的真实接口、真实 IP / 域名映射、实际信息采集执行器、动态攻击路径推理及初始访问 / 权限提升 / 横向移动能力。现有演示输出均明确标记演示来源，不作为真实实验域的漏洞结论。
