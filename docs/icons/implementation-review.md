# Original icons — initial prototype review

> Historical snapshot of the first prototype on 2026-12-15. The platform
> emitters and generated icon tree described below have since moved out of
> design. Use the [current source and gallery guide](README.md) for development.


日期：2026-12-15。项目：Duskmoon / design。范围：原创图形源、生成器、Web/Flutter 适配及首批业务试点。

本记录作为本地工程交付的一部分保存；没有写入外部 Agent Note、创建 PR 或触发发布。

## 已落地

- 241 个 UI canonical、274 个 UI variants；8 个自有软件品牌的 mark/wordmark/lockup，共 24 个品牌定义、80 个品牌 variants。
- 47 个语义 role、184 个显式 legacy aliases；UI 24×24，品牌独立画布，逻辑方向由 role/调用上下文决定。
- 1,707 个确定性生成文件。无运行时网络拉取，跨框架消费各自包内的静态快照。
- Web 543 个受管理 adapter 文件；Flutter 271 个上游 Dart 文件及静态入口；四个业务应用完成记录范围内的候选迁移。
- hash `36080f99ec8abf385876892f6a2c874b495cfeeb290c4941df937d949b02629a`。所有下游记录本地未提交候选，不伪造上游 commit。

## 已发现并修复

| 问题 | 修复与验证 |
| --- | --- |
| TS 生成物省略 ESM 后缀，Bun 能工作而原生 Node 不一定能加载 | emitter 输出 `.js` specifier；真实 npm tarball 安装后用 Node 24 验证单图和完整 registry |
| 某些 renderer 缺少 schema 已允许的 dash 属性 | TS、Phoenix、Yew 白名单补齐 stroke-dasharray/dashoffset；共享契约保持一致 |
| registry 的对象原型键可能被误当成图标 | 使用 own-property 判断；constructor/toString 等未知名测试通过 |
| 新生成文件可能字节正确但未被纳入版本控制 | check 同时比较受管理文件集合、实际字节及 index membership；包含被 ignore 的新文件用例 |
| Phoenix 兼容测试混淆 canonical home 和未建 alias 的 mdi:home | 分别验证显式 ui:home 与 legacy provider 路径；没有为迎合测试扩张语义映射 |
| Phoenix fallback HEEx heredoc 缺失终止符 | 在真实 Elixir parser/编译检查中发现并补齐；最终框架门禁结果见交付验收报告 |
| 320px atlas 语境预览横向溢出 | 语境控件容器换行；320px/390px 真浏览器检查通过 |
| accent 文字在明亮主题上对比不足 | 使用语义 on-primary-container；四主题浏览器截图复核 |
| 多个小尺寸图形拥挤，solid key 有重合边 | 独立修改几何；274 variants 无画布越界，保留 22 项光学边距待人工审阅 |
| 新增 icons 包不在 Web release inventory | 加入 package cohort；inventory/snapshot 通过，未提交候选的 release gate 仍拒绝 |
| 新 Flutter 测试 SemanticsHandle 生命周期不符合当前 SDK 检查点 | 用 try/finally 明确释放；实际 workspace 新包 8 项 tests 全部通过 |
| 新 Flutter 包复制的通用 LICENSE 与上游待定资产政策缺少清楚边界 | 删除新加的重复 LICENSE，保留原仓库许可文件；新增 ASSET_POLICY.md 和 README 草案声明 |
| Phoenix formatter 默认会改写受 hash 管理的生成模块 | 只从 formatter 输入集合排除 exact generated/icons.ex；其字节由 sync/hash gate 校验，全部其他手写文件继续受原格式门禁约束 |

## 实际证据

- Design：377 tests / 4,390 assertions；输出集合与字节检查；严格 TypeScript；9 项 Chromium atlas 契约。
- 单图 tarball 消费构建：674 B，gzip 428 B；完整动态 registry：377,521 B，gzip 38,362 B。该测量不代表应用整包。
- Web：React 383、Elements 202、engine 6、sync 3、workspace 5；真实 Chromium SSR/hydration、可访问性、focus、RTL、半星几何与交互。
- Rust/Yew：真实 host compile、176 tests、wasm32 compile、formatter、clippy -D warnings 全通过；未执行 Yew 浏览器运行时测试。
- Flutter：官方 3.50.1 / Dart 3.14；实际 workspace 8 tests，含全部 354 SVG variants 编译、主题/透明度/语义/RTL、品牌比例及 golden；新包 analyzer clean。
- Phoenix：官方隔离 OTP 28.5.0.10 / Elixir 1.18.4；27 文件 parser、265 定义 Generated 模块真实编译、26 手写文件 formatter、5 native-policy tests 通过。完整 umbrella compile 达到 240 秒上限并记录 Vize NIF 要求 GLIBC 2.43、本机 2.41；新 adapter ExUnit 未执行。
- Business：Backplane 53 个唯一 ID/role 契约；Sigma 3 tests；Synapsis 2 SSR tests 与目标 TypeScript 检查。候选 link/restore/relink 已验证。
- Native 补充结果及精确命令以最终实现报告、Web migration 文档、Flutter audit 文档为准。

## 保留的边界

旧 provider、外部品牌、未迁移动态名称与其他业务页面仍在原有边界内。已迁移源码依赖新的本地候选接口，不能直接拿旧发布版本验收。发布需在真实上游提交后重新同步精确 commit/hash，并明确更新下游 cohort。

Flutter 兼容组件测试的现有 Clang native-hook 阻断、Web Terminal 现有 sqlite3 下载子进程 CA 阻断、Phoenix Vize NIF/glibc 环境门、业务 Phoenix/DuskmoonBundler 服务验收、Synapsis 托管重启/health、Android/Apple 真机与商店构建均未用其他检查替代。新 Flutter 包跟随 3.50 基线，Web Terminal 原 3.47 最低 SDK 尚未验收。所有视觉资产保留 draft；没有声明品牌正式采用或新增资产许可授权。

继续工作时，先处理这些明确的验收边界及真实业务名称，再扩展目录。不要导入第三方 SVG 路径，不要把名称近似当成动作语义，也不要直接删除尚有未知动态调用的旧 provider。
