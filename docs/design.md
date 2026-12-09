# 设计依据与模块映射

## 用户设计输入

- Kali 桌面 `环境网络拓扑图.drawio` → 留存为 `sources/network.drawio`。
- Kali 桌面 `Agent框架.drawio` → 留存为 `sources/agent.drawio`。
- 已完成且经用户验证的 AD 知识注入插件继续通过 overlay 加载。
- 被动信息来源是同事提供的脚本接口；首版使用本地 JSON 样例。
- 参考项目确定为 **PentestGPT**。

两份图都已解析原始 mxCell、连线、标签与坐标。原图中的 MGMT / DATA、NDR、沙箱、综合服务器（FOG / KSC）、AD 设备角色、Attack、PA-820、路由、防火墙、Holy 均保留在预览中。Holy 的具体职责尚未解释，不将其推断为某种已有能力。图中没有实际 IP、域名或网段。

## 框架图到实现

| 图中模块 / 连线 | 实现 |
|---|---|
| 被动信息收集 → 中央调度节点 | `ReplayAdapter.collect(passive)` → `Controller.step()` |
| 依据被动信息判断初始条件 | `evaluateCondition()`，公开判断依据和证据 ID |
| No → 主动信息收集 | `condition` → `active`，返回统一记录 |
| Yes → 路径规划等模块 | `condition` → `planning` → `capabilities` |
| 调用渗透工具集 | 以能力接口位置保留；初始访问等为 `pending_adapter` |
| 调度器 / 采集 → 全局共享状态 | 同一 SQLite snapshot 中的资产、证据、任务、轨迹 |

补充实现约定：主动信息补充后再次评估条件，构成可演示闭环；若仍不满足则进入 `waiting_evidence`。这条重评估与无进展终止规则是本次实现补全的流程语义，可后续替换。

图中的“满足初始渗透条件”尚无正式业务定义，因此首版将其具体实现为“满足评估路径规划的前置信息”：存在域控 LDAP 记录、至少一个业务服务记录、所有目标在当前角色清单内。这个定义不证明可利用性，也不允许初始访问等模块自动执行。

首版路径规划是由证据驱动的评估任务模板，每个任务都有 `targetId`、`basisIds`、`dependsOn`、`doneWhen`。未生成或执行真实攻击链。

## PentestGPT 源码参考

本地参考：`/home/kali/Desktop/DSH-DEV/refs/PentestGPT`。

检出版本：`e8b1bb77d1ac00329675cec3b060aba971ec1ac8`。

阅读文件：

- `pentestgpt_agent/src/pentestgpt_agent/loop.py`：确定性的一次一任务循环、决策预算、执行反馈和失败恢复。
- `pentestgpt_agent/src/pentestgpt_agent/plan.py`：`base_revision`、证据引用、目标范围、依赖与任务验收校验。

本 Demo 采用“模型选择工具，程序校验并推进状态”的分工；使用一次提交一个模块、乐观版本校验、稳定任务 ID、证据引用、步骤上限、无进展暂停和恢复策略。当前没有实现 PentestGPT 的完整 TaskLease / TraceStore 协议，也没有移植其执行器源码。

DSH 检出版本：`841f76d3c51966375ebed9b25512ebce4ac02079`。公开工具通过当前 checkout 的 `defineTool()` 注册，状态和调度分别作为 Cordis Service 提供；原有 DSH 核心文件未修改。

## 运行时组成

1. `adState`：SQLite 状态与单进程所有权。
2. `adController`：回放适配器、条件、规划、任务流转和自动推进。
3. `ad-demo-tools`：4 个模型可见工具和轻量操作说明 Prompt Section。
4. `ad-demo-web`：调用相同 Controller 的本地控制台。
5. 现有 `ad-knowledge`：用户已完成的专业知识注入。

模型可见工具结果由 DSH 原生工具执行管线记录，数据库保留业务状态。控制台按钮运行的是确定性回放；DSH 聊天调用工具时才有模型参与，两者在同一 DSH 进程中共享结果。

## 后续接入顺序

1. 确认同事脚本接口，将 `ReplayAdapter` 替换或组合为真实被动输入适配器。
2. 补齐真实目标范围、资产身份、域对象与关系语义。
3. 将初始条件替换为用户确认的业务规则，并加入该规则的测试用例。
4. 接入实际信息采集、证据核验与图谱查询。
5. 逐个实现初始访问 / 权限提升 / 横向移动能力模块及各自的验收条件。
