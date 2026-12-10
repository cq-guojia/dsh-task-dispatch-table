# dsh-plugin-core 会话弹窗（`adv/session`）槽位契约

- 类型：🌐 **外部事实** —— 记的是**核心包**（`dsh-plugin-core`）对外暴露的行为，不是本项目的设计
- 适用版本：槽位表与渲染行为基线 `dsh-plugin-core@0.35.0`；§三「变更文件审阅出口」按 `0.35.8`；**§一/§九 的 `openSessionView` 入参按 `0.47.0`（2026-12-10 契约重做）**（核心升级后按 §八 复核）
- 用途：记录该外部依赖在本项目里实际用到的行为与边界（宿主升级后据此复核）。
- 版本真源：包名与版本见上「适用版本」；每条结论的 `文件:行号` 就在正文各节。
- 复核日期：2026-12-10（`openSessionView` 按 0.47.0 源码重核）；2026-11-09（§三 按 0.35.8 重核）
- 状态：✅ 已核实（源码级，2026-11-06 / 2026-11-09 / 2026-12-10）
- 来源：`node_modules/dsh-plugin-core/dist/adv/session/` 下

> `index.d.ts` / `SessionViewModal.d.ts` / `SessionViewModal.js` / `open-session-view.d.ts` /
> `open-review.js` / `changes.js` / `mirror/ChangedFilesCard.js` / `docs/help/session.md` /
> `session-css.generated.js`，以及 `dist/ui/infra/overlay-css.generated.js`

- 配套：[`archive-session-view.md`](../features/archive-session-view.md)（本仓用法）·

> [`session-view-ui-map.md`](session-view-ui-map.md)（官方 UI 元素对照，镜像已移交核心）

---

## 〇、一句话

核心提供一整个「只读会话弹窗」：`openSessionView`（数据链）+ `SessionViewModal`（渲染）。
0.35.0 起额外开了 5 个注入槽位，调用方**只往槽里塞自己的业务内容**，不再自绘会话。

## 一、导出面（`dsh-plugin-core/adv/session`）

| 导出 | 类型 | 用途 |
|---|---|---|
| `openSessionView(request: OpenSessionViewRequest)`（**0.47.0 起**；旧版为四个位置参数） | 函数 | 物化 binding → 建 chat target；不可解析返回 `null`。对象入参 `uiSession` 必填，见 §九 |
| `SessionViewModal(props)` | 组件 | 只读会话弹窗（核心 Modal + 官方 1:1 镜像） |
| `SessionViewTarget` | 类型 | `target` / `loadOlder()` / `session` / `inbox` / `loadImage?` / `dispose()` |
| `DEFAULT_RETAIN_SOURCE` | 常量 | `'dsh-plugin-core'` |
| `ALIGNED_HOST_VERSION` / `ChangedFileDiff` / `openSessionReview` | — | 官方对齐版本、变更文件审阅 |

`openSessionView` 的 `retainSource` 写进宿主 `retainedBy`（弹窗关闭必须 `dispose()`）；本仓传自己的插件名，
排障时能在 `retainedBy` 里分清是谁没释放。

## 二、槽位表（0.35.0 新增，`SessionViewModalProps`）

| 槽位 | 渲染位置 | 与既有标题的关系 | 备注 |
|---|---|---|---|
| `title?: ReactNode` | 标题**行**（第一级） | 替换标题文字；下方 `sessionId` 副标题行与归档徽标**不受影响** | 缺省 = `heading`，再缺省 =「会话预览」 |
| `heading?: string` | 同上 | **已 deprecated**（0.34 旧名，只收字符串） | 两者都给时以 `title` 为准 |
| `header?: ReactNode` | **整块左侧标题区**（标题行 + `sessionId` 行 + 归档徽标） | 传了则 `title` / `heading` 失效；归档徽标改挂右侧动作区最前 | 右侧「继续对话」与 ✕ 不受影响 |
| `headerActions?: ReactNode` | 头部右侧 | 排在核心「继续对话」**之后**、✕ **之前** | 归档徽标（自定义标题时）还会再排它前面 |
| `bodyHeader?: ReactNode` | 会话内容**最顶端** | — | 在滚动容器内、所有节点与「加载更早」之前，**随会话一起滚** |
| `bodyFooter?: ReactNode` | 会话内容**最底端** | — | 在最后一条内容与运行中行之后，**随会话一起滚**（不是贴底固定条） |

实现位置（`SessionViewModal.js`）：`bodyHeader` 包一层 `div.dshpc-sv-body-header`（`margin-bottom:var(--dshpc-space-3)`）；
`bodyFooter` 包一层 `div.dshpc-sv-body-footer`（`min-width:0`）。两行都在 `ChatViewFrame` 的 column 内，
即**在官方 scroll 容器里**，左右留白与会话正文同一条基线（调用方不需要自己补左右 padding）。

`bodyFooter` 的挂载点还有一条细节：最后一轮存在 `turn-tail` 时，它被放进该 tail 的 `tailSlot`（在核心自己的
交付网格之后、尾部动作行之前）；否则追加在全部内容之后。两种位置都保证「最后一条内容之后」。

## 三、其余关键入参

| 入参 | 行为 |
|---|---|
| `sessionId` / `view` / `onClose` | 必传 |
| `forkSession(sessionId, atSeq?)` | 归档会话的「继续对话」→ 确认框 → fork 出子会话 |
| `openHostSession(sessionId)` | **决定按钮是否出现**（`showContinue = openHostSession !== undefined`）；未归档时点击 = 关弹窗 + 跳官方会话页；归档时走 fork 确认框 |
| `onContinue(message)` | 缺省不渲染底部暂存输入框（预览不受影响） |
| `onOpenFile(path, sessionId, options?)` | 工具卡 / md 行内 mention / 交付卡的唯一出口；**缺省 = 链接降级纯文本**。`sessionId` 由核心自动透传 |
| `onOpenReview(locator)` | 变更文件卡点击出口；缺省 = 整卡不可点 |
| `t?: Translate` | **核心自己的字典**。本仓 `t` 的键与核心不同，**不透传**（否则核心文案会变成原始 key） |

### 变更文件审阅出口（`0.35.8` 源码核实）

**核心提供全部零件，但不自动生效；必须由消费方传 `onOpenReview` 并给 `mount`。**

| 层 | 事实 | 证据 |
|---|---|---|
| 契约 | `onOpenReview?: (locator: ChangedFileReviewLocator) => void`；注释明写「缺省 = 变更卡整张不可点」 | `SessionViewModal.d.ts:45-47`、`docs/help/session.md:73` |
| 缺省分支 | `onOpenReview === undefined` ⇒ header 与每行渲染 `<div>` 而非 `<button>`，无 `onClick` | `mirror/ChangedFilesCard.js:101-108,115-122` |
| 落点 | `openSessionReview({ mount, locator })` 一行接上；diff 内容、面板、宽度、滚动、Esc、关闭钮全归核心 | `open-review.js:12-30`、`docs/help/session.md:41,108` |
| 数据 | 卡按 `GET api/changes.summary?sessionId&seq` 拉**工作区整体** git 增删汇总，不按本任务产出过滤 | `changes.js`、`mirror/ChangedFilesCard.js:45-70` |

官方点击走宿主 `ctx.sidebarRight.openResource`，本包无该槽（`mirror/ChangedFilesCard.js:11-13`）；核心不知道消费方
页面里预览 dock 挂哪个 DOM 容器，`mount` 只能由调用方给 ⇒ 这是依赖注入设计，**不是核心缺能力**。核心 explorer
的 `OpenFilePreviewOptions` 仅 `mount` 必填，其余（`translate` / `workspaces` / `officeToPdf` 等）都可省
（`open.d.ts:20-76`）。

本仓接线：`src/client/index.ts` 用 `canPreview` 判据注入 `onOpenReview`，落点与页面级 `openFilePreview` 同为
`#dsh-tdt-root`；`src/client/session-view.ts` 只把回调透传给 `SessionViewModal`，组件不硬编码挂载点。
预览面未就位时不传 ⇒ 核心按缺省把整卡降级为不可点。

## 四、外壳与样式归属

- 外壳 = 核心 `Modal`（`size: 'lg'`，`min(1120px,100vw-32px)` × `calc(100%-80px)`）。
- 遮罩 `div.dshpc-overlay`：`position:fixed; inset:0 var(--dshpc-page-inset-right,0px) 0 0`
  ⇒ **自动让位页面级分栏**（`PanelDock` 发布的 `--dshpc-page-inset-right`），调用方不需要再写 overlay 偏移。
- 会话中间部分 = 核心 `mirror/` 官方 1:1 复刻（官方类优先，缺失回退 `dshpc-sv-*`）。
  ⇒ 调用方**不要再维护一套 `dsh-tdt-sv-*` 会话类**；样式只剩自己槽位里的内容。

## 五、已知限制（核心当前契约没有的）

1. **没有遮罩 / 尺寸入参**：`--dshpc-page-inset-right` 之外（例如页面左侧的编辑抽屉）不会给弹窗让位。
2. **没有「用户气泡附件卡让位」钩子**：自绘实现里那种「顶部面板已展示的文件，气泡附件卡不再重复画」的做法，
   核心未暴露 exclude 参数 ⇒ 同一文件可能在顶部面板与气泡里各出现一次（信息重复，不是错误）。
3. **`bodyHeader` / `bodyFooter` 无自带滚动**：它们在会话滚动容器内，内容过长会跟着整条会话一起变长。

## 六、本仓怎么用（`src/client/session-view.ts`）

| 槽位 | 本仓塞什么 |
|---|---|
| `title` | 「会话预览 · ␣任务名（可点开查看档）␣ · ␣计划时刻」 |
| `bodyHeader` | 顶部「接收 / 随附」文件区（`TaskFileContextPanel`） |
| `bodyFooter` | 「任务产出」区（**全量** `task_instances.outputs`，带标题 + 发丝线与上方网格分来源，**不做跨源去重**）+ 过程文件桶（`ProcessFiles`） |

交付文件两块各自全量（用户 2026-11-09 决策）：上方核心网格来自会话快照 `deliverables.presented`，下方来自
回执落库的 `outputs`，两个真源都在就同时显示，靠标题区隔。不做跨源路径比对 —— 核心网格只在最后一轮有
turn-tail 时才渲染（`SessionViewModal.js:261`），比对会误判「已画过」而把产出整块藏掉。

## 七、核心并不消费的旧接口（本仓已删）

- `/api/present.host`（桌面可用性）：只服务自绘交付卡的「桌面不可用」空态；核心弹窗不读它。
- `remote.workspaceFiles` 探测：文件链接只看 `onOpenFile` 是否就位；文件面本身走核心 `connectFs` / `getFsFace`。

## 八、复核命令（核心升级后）

```bash
npm view dsh-plugin-core dist-tags
npm pack dsh-plugin-core@<版本> -C /tmp/ 2>/dev/null || (cd /tmp && npm pack dsh-plugin-core@<版本>)
# 看槽位是否变：直接读 dist/adv/session/SessionViewModal.d.ts 的 SessionViewModalProps
grep -n "bodyHeader\|bodyFooter\|headerActions\|title?:" dist/adv/session/SessionViewModal.d.ts
# 看外壳让位规则是否变
grep -n "page-inset-right" dist/ui/infra/overlay-css.generated.js
```

不一致时以**源码现状**为准并回写本文件（含适用版本变更）。

## 九、`openSessionView` 0.47.0 契约重做（适用版本 `dsh-plugin-core@0.47.0`，2026-12-10 源码核实）

**结论**：核心把 `openSessionView` 从位置参数改成**单个对象入参**，并把 `uiSession` 从可选升为**必填**：
`openSessionView({ sessions, uiConversation, sessionId, uiSession, retainSource?, questionPanels? })`。
旧签名 `openSessionView(sessions, uiConversation, id, retainSource?)`（4 参）在 0.47.0 编译不过。

| 事实 | 证据（0.47.0 包） |
|---|---|
| 旧签名把 `uiSession` 放在第 5 个位置、可选且不传静默不画卡 ⇒ 消费方普遍漏传，即「会话预览提示没画出来」的根因 | `dist/adv/session/open-session-view.d.ts:4-9` 注释 |
| `uiSession` 是宿主恒在服务（ui-session `super(ctx,'uiSession')`），官方 ui-approval / ui-user-questions 也把它列为必需 inject | 同上；`docs/dependencies/dsh-host.md:431,441,455` |
| 审批 / 题卡活体数据**只从 `uiSession.sessionStatus` 读**；`questionPanels` 可选，给题卡收起后的召回口 | `open-session-view.d.ts:11-25`、`docs/api/session.md:33,55` |
| 宿主服务名 = `uiSession`，提供方包 = `@deepseek-ai/dsh-client-ui-session` | `docs/api/session.doc.ts:7`、`docs/guides/integration.md:124` |
| 能力三态 `ready` / `absent` / `invalid` 显式表达；后者进 `view.diagnostics`，**不再静默不画卡** | `open-session-view.d.ts:60-64`、`docs/api/session.md:33` |

**本仓处置**（2026-12-10）：`src/client/session-view.ts` 的包装函数加第 4 参 `uiSession` 并改调对象入参；
`src/client/index.ts` 的 `ctx.inject` 加 `"uiSession"`；`package.json` 的 `dsh.client.inject` 加
`@deepseek-ai/dsh-client-ui-session`。三处齐全，缺任一则预览入口不渲染。

## 更新日志

- 2026-12-10：升级核心至 0.47.0；新增 §九（`openSessionView` 对象入参 + `uiSession` 必填），更正 §一导出面与头部版本（旧结论标注为基线版本，不再当现行签名）
- 2026-11-08 23:05:00：按 koc-code-docwriter 槽位规范从 design/ 迁入 dependencies/（仅移动，正文未改）
