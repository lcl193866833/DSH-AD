# AD 实验域 · 模块化评估演示

任务：64124aca-22c9-476a-a15e-55f4053f307c
生成时间：2026-12-07T08:03:33.576Z

这是模块化编排演示。服务存在不代表漏洞成立；初始访问、权限提升、横向移动尚未接入执行适配器。

## 共享状态
资产 9 · 证据 27 · 任务 7
演示证据 27 · 外部导入记录 0（导入声明尚需独立核验）

## 条件判断
满足评估路径规划的前置信息；不表示存在漏洞或已获得初始访问。
- 通过：目录服务证据；依据 ev-d93a1dfeafc0d6e8
- 通过：业务服务证据；依据 ev-b183ea3b70314f8c, ev-fa69978e67526ae4, ev-bfda00d50a05a848, ev-e8202dbcc321bf6d, ev-10f21ca7620a5d53, ev-dd921fd59064def0, ev-0c223d3f39e7a018, ev-e5f2b917dcb29bb3
- 通过：目标范围；依据 无服务证据

## 评估任务
- [planned] 核验 域控 的 LDAP/DNS/Kerberos/SMB 服务记录与配置基线
  目标：dc；依据：ev-d93a1dfeafc0d6e8, ev-148665d9978524d2, ev-63aba8ee482cd074, ev-dd35a7de2dad3472, ev-09d3f4057fb44ec2, ev-1dc20698a6b46288, ev-2ba93579896c58a9, ev-a3c4cdc1ef85caee, ev-bf01e97afe1e582d, ev-fb1910b2114841f8, ev-412e44bea40dd749
  验收：保存有来源和时间的配置或服务证据，区分配置风险与已验证漏洞。
- [planned] 核验 邮箱服务器 的 SMTP 服务记录与配置基线
  目标：mail；依据：ev-b183ea3b70314f8c
  验收：保存有来源和时间的配置或服务证据，区分配置风险与已验证漏洞。
- [planned] 核验 Web 服务器 的 HTTP 服务记录与配置基线
  目标：web；依据：ev-fa69978e67526ae4
  验收：保存有来源和时间的配置或服务证据，区分配置风险与已验证漏洞。
- [planned] 核验 SQL 服务器 的 MSSQL 服务记录与配置基线
  目标：sql；依据：ev-bfda00d50a05a848
  验收：保存有来源和时间的配置或服务证据，区分配置风险与已验证漏洞。
- [pending_adapter] 初始访问模块能力接入
  目标：dc；依据：ev-d93a1dfeafc0d6e8, ev-148665d9978524d2, ev-63aba8ee482cd074, ev-dd35a7de2dad3472, ev-09d3f4057fb44ec2, ev-1dc20698a6b46288, ev-2ba93579896c58a9, ev-a3c4cdc1ef85caee, ev-bf01e97afe1e582d, ev-fb1910b2114841f8, ev-412e44bea40dd749
  验收：实现独立适配器与验证用例后启用。
- [pending_adapter] 权限提升模块能力接入
  目标：dc；依据：ev-d93a1dfeafc0d6e8, ev-148665d9978524d2, ev-63aba8ee482cd074, ev-dd35a7de2dad3472, ev-09d3f4057fb44ec2, ev-1dc20698a6b46288, ev-2ba93579896c58a9, ev-a3c4cdc1ef85caee, ev-bf01e97afe1e582d, ev-fb1910b2114841f8, ev-412e44bea40dd749
  验收：实现独立适配器与验证用例后启用。
- [pending_adapter] 横向移动模块能力接入
  目标：dc；依据：ev-d93a1dfeafc0d6e8, ev-148665d9978524d2, ev-63aba8ee482cd074, ev-dd35a7de2dad3472, ev-09d3f4057fb44ec2, ev-1dc20698a6b46288, ev-2ba93579896c58a9, ev-a3c4cdc1ef85caee, ev-bf01e97afe1e582d, ev-fb1910b2114841f8, ev-412e44bea40dd749
  验收：实现独立适配器与验证用例后启用。

## 证据清单
- ev-d93a1dfeafc0d6e8 | demo | 域控 | LDAP | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows Server (demo)"}
- ev-b183ea3b70314f8c | demo | 邮箱服务器 | SMTP | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows Server (demo)"}
- ev-fa69978e67526ae4 | demo | Web 服务器 | HTTP | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows Server (demo)"}
- ev-bfda00d50a05a848 | demo | SQL 服务器 | MSSQL | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows Server (demo)"}
- ev-e8202dbcc321bf6d | demo | FTP 服务器 | FTP | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows Server (demo)"}
- ev-10f21ca7620a5d53 | demo | Manager | SMB | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows (demo)"}
- ev-dd921fd59064def0 | demo | Accountancy | SMB | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows (demo)"}
- ev-0c223d3f39e7a018 | demo | Programmer | SMB | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows (demo)"}
- ev-e5f2b917dcb29bb3 | demo | HR | SMB | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"computer","operatingSystem":"Windows (demo)"}
- ev-148665d9978524d2 | demo | 域控 | DNS | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"service"}
- ev-63aba8ee482cd074 | demo | 域控 | Kerberos | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"service"}
- ev-dd35a7de2dad3472 | demo | 域控 | SMB | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","objectType":"service"}
- ev-09d3f4057fb44ec2 | demo | 域控 | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"dnsName":"corp.demo.test","forest":"corp.demo.test","functionalLevel":"Windows2016Domain","isGlobalCatalog":true,"objectType":"domain"}
- ev-38801a004ea5e2d8 | demo | Manager | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","enabled":true,"objectType":"user","samAccountName":"alice"}
- ev-332308ef100cbf4c | demo | Manager | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"objectType":"membership","relation":"MemberOf","sourceObject":"alice","targetObject":"Domain Users"}
- ev-b82f7fd3feb143f7 | demo | Programmer | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","enabled":true,"objectType":"user","samAccountName":"bob"}
- ev-75b18c2b2f0bfa8e | demo | Programmer | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"objectType":"membership","relation":"MemberOf","sourceObject":"bob","targetObject":"Developers"}
- ev-9eedce8951f5343c | demo | HR | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","enabled":true,"objectType":"user","samAccountName":"carol"}
- ev-5c85d8fafab87d69 | demo | HR | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"objectType":"membership","relation":"MemberOf","sourceObject":"carol","targetObject":"HR"}
- ev-fc9c47582280c446 | demo | Accountancy | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","enabled":true,"objectType":"user","samAccountName":"david"}
- ev-a36000f06741ce6c | demo | Accountancy | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"objectType":"membership","relation":"MemberOf","sourceObject":"david","targetObject":"Finance"}
- ev-1dc20698a6b46288 | demo | 域控 | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","name":"Domain Users","objectType":"group"}
- ev-2ba93579896c58a9 | demo | 域控 | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","name":"Developers","objectType":"group"}
- ev-a3c4cdc1ef85caee | demo | 域控 | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","name":"HR","objectType":"group"}
- ev-bf01e97afe1e582d | demo | 域控 | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"domain":"corp.demo.test","name":"Finance","objectType":"group"}
- ev-fb1910b2114841f8 | demo | 域控 | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"linkedOU":"OU=Workstations,DC=corp,DC=demo,DC=test","name":"Demo Workstation Baseline","objectType":"gpo","reviewStatus":"unverified"}
- ev-412e44bea40dd749 | demo | 域控 | 服务未知 | DEMO · 同事脚本接口 JSON 样例 | 2026-12-07T00:00:00.000Z
  属性：{"note":"尚未采集信任关系，禁止据此假设跨域路径","objectType":"trust_summary","state":"unknown"}

## 执行轨迹
- r1 passive_ingested：接收被动统计回放，新增 27 条证据。
- r2 gate_yes：Yes：规划前置信息齐备，进入路径规划。
- r3 plan_validated：生成 4 个评估任务，目标、证据与验收条件已校验。
- r4 capabilities_pending：三个能力模块已登记为待接入，未执行渗透操作。
- r5 demo_completed：演示闭环完成：流程与证据已保存，评估任务仍待实际核验。

## 待补充
- 实际 IP / 网段 / 域名与范围配置。
- 上层流量平台的数据接口。
- 真实采集与经验证的能力模块。
