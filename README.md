# DSH AD Lab · 模块化 Demo 0.1

这是运行于 Kali 的 DSH 插件项目。中央调度器、JSON 证据接入、条件函数、评估任务规划、共享状态和演示界面已实现；初始访问、权限提升、横向移动保留为独立待接入模块。

当前运行时：`/home/kali/Desktop/DSH-DEV/dsh-ad`。Windows 工作副本：`E:\x1cT34m\DSH_Plugin_Dev\dsh-ad`。

## 演示流程

1. 从启动日志给出的带 token 地址进入控制台。
2. 选择“线索不足 → 主动补充 → 生成计划”，点击“运行演示”。
3. 观察：被动 JSON 线索 → 条件 No → 主动结果回放 → 同步共享状态 → 条件 Yes → 生成评估任务 → 登记待接入模块 → 导出报告。
4. “创建单步任务”支持逐个模块讲解。“暂停 / 继续”控制自动推进。
5. 切换“线索齐备”可以演示跳过主动采集；“采集无进展”可以演示等待外部证据，避免无意义循环。
6. 界面中的“导入外部证据 JSON”可接收记录数组或包含 `observations` 的 JSON 对象；使用完整样例文件可解除无进展场景的等待。
7. 任务历史、证据、状态、报告均保存在 `.local/state.sqlite`。重启后未完成任务暂停，点击继续即可恢复。

“演示已完成”只表示编排闭环完成。已规划的评估任务仍然是待核验状态，三个渗透能力模块仍然是 `pending_adapter`。

## 启动与连接

在 Kali 中：

```bash
cd /home/kali/Desktop/DSH-DEV/dsh-ad
bash scripts/start-demo.sh
```

插件通过 DSH `web` profile 和本地 patch 启动。DSH 聊天界面监听 Kali 的 `127.0.0.1:3100`；演示控制台监听 `127.0.0.1:3110`。已有 3080 实例继续使用原有配置。

在 Windows 中建立转发：

```powershell
ssh -N -L 127.0.0.1:3110:127.0.0.1:3110 -L 127.0.0.1:3100:127.0.0.1:3100 kds
```

启动日志：`dsh-ad/.local/runtime.log`。演示 token：`.local/web-token`。URL 入口会设置 HttpOnly Cookie，并重定向到不含 token 的页面。token 和数据库不进入源码。

Windows 中运行 `./dsh-ad/scripts/connect-demo.ps1 -Open` 可获取当前入口并在浏览器中打开；如果本机尚无转发，该脚本会打印应保持运行的 SSH 命令。

模型凭据优先使用 `DEEPSEEK_API_KEY`。启动脚本也支持读取 `DSH_AD_API_KEY_FILE` 指定的现有密钥文件；此 Kali 环境默认沿用 `/tmp/.dshkey`，不把密钥写进项目。

同一状态目录只允许一个 DSH 进程持有，以避免两个调度器同时恢复和推进任务。

## 在 DSH 中调用

同一个 DSH 进程注册了四个模型可调用的工具，调用结果与演示界面共享同一个控制器和数据库：

| 工具 | 用途 |
|---|---|
| `ad_demo_create` | 创建 sparse / ready / no-progress 场景 |
| `ad_demo_step` | 提供任务 ID 和最新 revision，推进一个模块 |
| `ad_demo_status` | 返回摘要；`detail=true` 返回完整证据 |
| `ad_demo_report` | 返回当前任务的 Markdown 报告 |

可在 DSH 聊天中输入：

> 使用 ad_demo_create 创建 sparse 场景，逐步调用 ad_demo_step 到 completed_demo。每步使用最新 revision。最后汇报资产、证据、评估任务和待接入模块；明确区分演示与真实发现。

这里复用你已验证的 AD 知识插件；新增 `ad:demo-controller` 段只说明工具调用规则。首版的条件函数与评估计划采用确定性逻辑，DeepSeek 通过工具推进任务；尚未实现模型动态生成攻击路径。

## JSON 输入与同事接口

文件：[fixtures/domain-observations.json](fixtures/domain-observations.json)。包含 27 条合成记录：9 类资产、目录服务、域信息、用户、组、成员关系、GPO 和未知信任状态。

所有地址、域名、账号、成员关系与配置均为演示假设。用户拓扑未标注 IP、网段或域名；样例使用 `corp.demo.test` 和文档地址 `192.0.2.0/24`。`trust_summary.state=unknown` 明确保留未知信息。

接入协议见 [docs/input-contract.md](docs/input-contract.md)。同事脚本的 HTTP/文件读取逻辑应实现 `CollectorAdapter`，返回标准观察记录；共享状态、条件判断和计划模块不依赖具体接口。

首版目标范围使用资产 ID：`dc`, `mail`, `web`, `sql`, `ftp`, `manager`, `accountancy`, `programmer`, `hr`。后续需要补充真实地址范围和目录标识映射。

## 项目结构

```text
src/domain.ts                公共数据类型与模块目录
src/state/                   SQLite 持久化与进程所有权
src/adapters/replay.ts        同事脚本 JSON 样例适配器
src/modules/evidence.ts      证据校验、去重和资产投影
src/modules/condition.ts     可替换条件函数
src/modules/planner.ts       带证据和验收条件的评估计划
src/modules/report.ts        报告导出
src/orchestrator/            中央调度器、步骤上限、暂停与恢复
src/plugins/                 独立 Cordis Service / 工具 / 界面插件
src/web/                     本地控制台 HTTP 接口
public/                      演示界面及原始图预览
fixtures/                    可修改的 JSON 输入
docs/sources/                两份原始 drawio 文件
tests/                       状态、流程、输入和 HTTP 行为验证
```

设计依据、图中模块映射及 PentestGPT 源码参考见 [docs/design.md](docs/design.md)。

## 检查

```bash
bash scripts/link-runtime.sh
../deepseek-harness/node_modules/.bin/tsc -p tsconfig.json
node --test tests/*.test.ts
```

依赖直接链接到已有 DSH checkout 的构建产物；不安装另一个 DSH 版本。首次移到不同机器时，先构建对应 DSH checkout，再运行 `link-runtime.sh`。通过 `DSH_SOURCE` 可以指定 checkout 路径。

本地更新后的文件可用 `scp` 同步至 Kali。不要用包含 `.local` 的整目录覆盖既有运行状态。

## AD 自动化渗透插件（第一版）

中央调度 + 四个角色（侦察 / 凭据窃取 / 权限提升 / 横向移动），共享同一份状态；
输入是被动信息收集 JSON，输出是逐步可执行、可校验、可审计的攻击计划。

- 设计说明：[docs/pentest-design.md](docs/pentest-design.md)
- 代码：`src/pentest/`（领域逻辑）、`src/plugins/pentest-service.ts` + `src/plugins/pentest.ts`（DSH 集成）
- 加载：`pnpm dsh --profile headless --patch .local/cordis.pentest.json`
- 本地跑通：`AD_LAB_PASSWORD='***' node scripts/pentest-demo.ts fixtures/lab-domain-info.json`
- 测试：`node --test tests/pentest.test.ts`

默认 `dry_run=true`，只生成命令不执行；状态里的密码在计划与报告中自动遮蔽。

## 面板（左侧栏入口）

面板是 DSH 的一个插件包，装好后左侧栏出现「AD 渗透」图标，点进去是整页面板。
它和对话里的 `ad_attack_*` 工具**共用同一个 `adPentest` 服务**，不是第二份状态。

```bash
cd ~/Desktop/DSH-DEV/dsh-ad
pnpm dsh plugin --profile web add ./panel     # 首次安装
cd ../deepseek-harness && pnpm dsh web        # 普通启动即可
```

不需要 `--patch`：`panel/cordis.patch.yml` 作为一个 bundle 层同时插入三行：

| 行 | 作用 |
|---|---|
| `ad-pentest-service` | `dsh-ad-pentest/service` → 领域服务（store + executor） |
| `ad-pentest-tools` | `dsh-ad-pentest/tools` → 六个 `ad_attack_*` 工具 |
| `ad-pentest-panel` | `dsh-ad-pentest` → `/api/ad-pentest` 路由 + 左侧栏入口 |

面板区域：域画像、攻击计划（状态徽章 / 耗时 / 已遮蔽命令）、执行按钮、
dry-run 开关、发现（observed / derived / hypothesis 分页）、执行日志、报告导出、
导入表单。

设计要点：

- 路由、executor、store 都在 DSH 进程内，面板与对话共享同一 revision；
- 认证复用宿主：未登录返回 401，页面走同源 Cookie，不需要额外 token；
- 默认 dry-run；切到 LIVE 只改标志，仍需手动点「执行下一步」；
- 口令只存在于进程内存，面板与报告展示为 `***`；
- 报告：`GET /api/ad-pentest/report`（Markdown）。

## 信息收集来源（三种）

`ad_attack_import` 与 `POST /api/ad-pentest/import` 都支持 `source`：

| source | 参数 | 说明 |
|---|---|---|
| `json` | `path` | 旧的实验室导出格式（`lab-domain-info.json`） |
| `sharphound` | `path` | SharpHound 采集包，zip 或已解压目录；格式与 BloodHound 一致 |
| `bloodhound` | `bhUrl` + `bhUser` + `bhPassword` | 直接调 BloodHound CE API 拉取画像 |

SharpHound / BloodHound 的原始对象保存在 `state.bundle`，`GET /api/ad-pentest/state?detail=1` 可以看到，方便后续衔接图分析或原样回传。

采集包解析在 `src/pentest/collectors/`：

- `sharphound.ts`：读 zip（自动解压到临时目录）或目录，按 `users/groups/computers/domains/ous/gpos/containers/sessions/trusts` 分文件解析；
- `bloodhound.ts`：`POST /api/v2/login` 拿 `session_token`，再按类型拉 `/api/v2/<kind>`，转成 SharpHound 的 `{ ObjectIdentifier, Properties }` 形状；
- `normalize.ts`：统一归一化成 `DomainProfile`（时间戳兼容 Unix 秒 / 毫秒 / ISO）。

## 运行环境探测

启动时自动探测一次，结果在 `service.environment`：

```
[ad-pentest] env: 平台：kali 2026.1（Kali 2026.1）
  可用工具（18/22）：nxc, nmap, masscan, ldapsearch, rpcclient, smbclient,
  impacket-*, bloodhound-python, certipy, responder, hashcat, john, hydra, evil-winrm
  缺失：ntlmrelayx, kerbrute, enum4linux-ng, adidnsdump
```

接口：

- 工具：`ad_attack_env`（`refresh=true` 重新扫描）
- HTTP：`GET /api/ad-pentest/env?refresh=1`

每个工具带 `purpose`、`usage`（常用参数模板）、`path`、`version`。规划器与提示词据此判断“这条命令在这台机器上能不能跑”，缺失的工具会明确列出，而不是执行到一半 `ENOENT`。
