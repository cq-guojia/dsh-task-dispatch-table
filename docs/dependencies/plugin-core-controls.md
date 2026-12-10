# 核心控件 `Picker` / `DateTimePicker` / `FieldHint` / `notify`（源码级事实）

- 用途：记录该外部依赖在本项目里实际用到的行为与边界（宿主升级后据此复核）。
- 版本真源：包名与版本见上「适用版本」；每条结论的 `文件:行号` 就在正文各节。
- 复核日期：2026-11-08（迁移当日未重新核实，结论沿用各节标注的版本）；2026-11-15 复核 `WorkspacePicker`（0.35.30）

- 类型：外部事实（`dsh-plugin-core` 的 UI 基础控件）
- 适用版本：`dsh-plugin-core@0.35.30`（`dist/ui/inputs/Picker.js`、`DateTimePicker.js`、`ModelPicker.js`、`WorkspacePicker.js`、`InputGroup.js`、`picker-css.generated.js`、`dist/ui/display/FieldHint.js`、`Card.js`、`StripCard.js`、`dist/ui/feedback/Toast.js`；均为 `dist/ui/index.d.ts` 的导出面）
- 状态：已核实（2026-11-06，读实现源码，非试错）
- 来源：`node_modules/dsh-plugin-core/dist/ui/…`
- 配套：[`plugin-core-dock.md`](plugin-core-dock.md)、[`plugin-core-session.md`](plugin-core-session.md)、[UI 开发手册（写插件界面时照这个做）](../development/ui-style-guide.md) §二「唯一实现表」

## 一、导出面（`dsh-plugin-core/ui`）

| 符号 | 形态 | 本仓用途 |
|---|---|---|
| `Picker` | React 组件 | 所有下拉（`SelectField` 与 `TaskPicker` 都是它的薄包装） |
| `PickerGroup` / `PickerOption` | 类型 | 分组 / 扁平选项 |
| `DateTimePicker` | React 组件 | 任务表单「日期 + 时刻」组合、筛选时间范围 |
| `DateTimeOutput` | 类型 | `string \| [string, string] \| null` |
| `FieldHint` | React 组件 | 所有「?」说明钮（`HelpButton` 薄包装） |
| `notify` | 函数 | 一次性提示（推荐） |
| `showToast` | 函数 | 一次性提示（可带 `onDismiss`） |
| `LoadingToast` / `showLoading` | 组件 / 函数 | 进行中提示 |
| `Segmented` | React 组件 | 分段控件（用户口语里的「滑块」） |
| `ModelPicker` | React 组件 | 选模型（`grouped` / `flat` / `cascade` 三形态）；自带目录、尺寸与类名轴见 [模型目录两段式接线](plugin-core-model-catalog.md) |
| `WorkspacePicker` | React 组件 | 选工作区（数据自动来自宿主工作区快照；本仓 2026-11-15 起 4 处全部改用它，见 §八） |
| `InputGroup` | React 组件 | 「名字 + 输入框」同格组合（`label` 灰底标题格；任务名称 / 编号用） |
| `Card` / `StripCard` | React 组件 | 卡片外框：框式（Surface 底 + 边框 + 圆角 12） / 浅底条带式（左缘 4px 通高方角条） |
| `CardAccent` / `CardBarOptions` / `CardSharedProps` | 类型 | 外框色调档 / 色条几何 / 共用 props |

**核心没有的东西**（不要找、也不要自造等价物后再声称是核心）：

- **没有 `Slider` / range 滑块控件** —— 需要「滑动块」用 `Segmented`。
- **没有纯时分（time-only）选择器** —— `DateTimePicker` 的 `minute` 精度**必须带日期**（没选日期就不产出值）。

## 二、`Picker` 硬契约（会踩到的点）

| 点 | 事实 |
|---|---|
| 纯零件 | 选项由调用方传入；组件不取数（跨 host↔client 的数据通道是插件私有的） |
| 受控 | 给了 `value` 即受控；`value` 不在选项里时触发器回退到 `placeholder`（不是显示旧值） |
| `className` | 加在**根** `.dshpc-picker`（`inline-block` 的 div，`max-width:100%`），不是触发器；父容器要 `> *{min-width:0}` 才允许收缩 |
| 宽度 | `width` 给了就忽略 `minWidth/maxWidth`；触发器固定此宽，超长省略 + hover 跑马灯（**始终启用**，本仓旧 `marquee` 参数已删） |
| 对齐 | 只有 `align:'left' \| 'center'`；**没有 `align:'end'`**（菜单从触发器左缘展开，靠近视口边缘由核心自动 flip 方向） |
| 空态 | 空列表由核心自己出文案；本仓做法是 `options=[] + disabled + placeholder=业务空态文案` |
| 校验红框 | **没有 `error` 档**；本仓用根 className `.dsh-tdt-picker--error` + 一条皮肤规则打到 `.dshpc-picker__trigger` |
| `hint` | 给了就在触发器**同一行**后挂核心 `FieldHint`（问号 + 气泡），调用方不用手拼 |
| `degraded` | 候选可能不完整时如实标记（不要塞假数据） |

## 三、`DateTimePicker` 硬契约

| 点 | 事实 |
|---|---|
| mode | `single`（单值） / `range`（起止两值） |
| precision | `day` / `hour` / `minute` / `second`；**minute 必须带日期** |
| 值格式 | `string`（`YYYY-MM-DDTHH:mm:ss.SSS`） / `[from, to]` / `null`；`null` = 未选 |
| range 提交 | **两端齐全才产出值**；只有一端时核心不提交 |
| 宽度 | 核心按 `precision` 写死触发器宽度（`minute` ≈ 153px），选中前后不变；本仓不要传 `width` |
| presets | `{ label, expr }`，`expr` 走核心 date-math（`now/d`、`now-1d/d`、`now/w`、`now/M` 等）；`null` = 清空 |
| `hint` | 同 `Picker`，可在触发器后挂 `FieldHint` |

**纯时分的替代方案**：本仓把「时刻」与「日期」合并成**一个 `DateTimePicker`**（`task-editor.tsx` 的 `MomentField` 只做 `date + time ⇄ ISO` 换算）。核心若将来补 `TimePicker`，再拆开。

## 四、`FieldHint`（问号提示）

适用版本：`dsh-plugin-core@0.35.1`（2026-11-06 实测更正）

`text`（气泡文字 / aria-label，`\n` 真换行）、`side`（`top` / `bottom` / `right`）、`align`（`center` / `end`）、`maxWidth`、`className`、`style`。渲染为可 focus 的 `span`（`role="note"`）+ **注入的 Tooltip renderer**；挂进可点行时要自己吞点击冒泡（本仓 `HelpButton` 的 `insideClickable` 分支）。

⚠️ **更正旧结论**：「FieldHint 自己渲染官方 Tooltip」是错的。核心**不做降级兜底**（`FieldHint.js:28-31`）：

| 事实 | 说明 |
|---|---|
| 必须注入 | 插件启动时调 `setTooltipRenderer(fn)`；未注入 ⇒ **只出问号图标、没有气泡**（`FieldHint.js:30`） |
| 宿主内恒需 | 宿主里官方包恒在，所以这是**产品形态**问题，不是「可选优化」。用户 2026-11-06 报「问号有反应但没提示」即此因 |
| 注入写法 | `setTooltipRenderer(props => h(Tooltip, { label: props.label, side: props.side ?? 'top', portal: true, ...(props.align ? {align} : {}), ...(props.maxWidth ? {maxWidth} : {}), }, props.children))`；本仓在 `index.ts` 的 `apply()` 里做一次 |
| `TooltipRenderProps` | `label` / `side` / `align` / `maxWidth` / `children`；`children` 必须是能挂 ref 的真实 DOM 元素（函数组件挂不上） |
| `portal: true` | 右侧栏 / 滚动容器会裁剪绝对定位气泡 ⇒ 必须让官方 Tooltip 挂到 body |
| 同源 | 核心 `Segmented` 的分段提示也走同一个 renderer（`Segmented.js:65`）⇒ 注入一次，全站问号 / 选块提示一起生效 |

## 五、`notify` / `showToast`

| 点 | 事实 |
|---|---|
| Toaster | 核心**懒创建并复用同一个宿主级 Toaster**（跨插件共享，无需调用方挂载） |
| `notify` 选项 | `variant: info \| success \| error \| warning`、`description`、`durationMs`（默认 2600）、`position`、`actions: { text, variant?, onClick }[]` |
| `notify` **没有** `onDismiss` | 需要「关闭时回写状态」用 `showToast`（它有 `onDismiss`），或把状态清理放在 action 的 `onClick` 里 |
| 关闭钮 | 核心不启用 Sonner 的 `closeButton` ⇒ 常驻提示要自己给一个 `actions` 关闭项；`durationMs: Infinity` 慎用（无法程序化 dismiss） |
| 常驻态 | 核心提示**不支持常驻后由状态撤除**（本仓 JSON 非法这类持续态改为「进入非法时弹一次长停留提示」） |
| 外观 | info 为中性灰卡、success 绿、error 红、warning 橙；都带图标，位置默认屏幕底部居中（**不再浮在业务底栏上方**） |

## 六、`ModelPicker` 硬契约

| 点 | 事实 |
|---|---|
| variant | `grouped`（默认）：**一个下拉**，供应商做组头、模型列在下面，不与别物联动；`cascade`：**两个下拉**，先选供应商、模型跟着筛 |
| 值口径 | `onChange` 一律发最终模型值 `${provider}/${id}`；`''` = 默认模型（没选），调用方自己处理 |
| cascade 换供应商 | 先发 `''`（旧模型不属于新供应商）；内部 `pickedProvider` 保留用户所选供应商 |
| 数据来源 | **不传 `groups` 就读宿主真实模型目录**（`connectHost` 的 `modelsPath`）⇒ 本仓为了复用自有 `HostLlmModelInfo` 数据而**显式传 `groups`** |
| searchable | **默认开**（关掉要显式 `searchable:false`） |
| `translate` | 类型是 `dsh-plugin-core/utils` 的 `Translate`；本仓 `t` 键集更大、类型不兼容 ⇒ `import { t as coreT } from 'dsh-plugin-core/utils'` |
| 宽度 | 核心不提供定宽档；按使用点给根 `className`（本仓编辑器 `.dsh-tdt-ed-model{width:140px}`）。**注意最小宽度**：`cascade` 是两个触发器并排，父容器需给 `min-width:0` 与网格分栏 |
| **`size` 漏传（核心 bug，0.35.1）** | `cascade` 只给**模型**下拉传 `size`（`ModelPicker.js:95`），**供应商**下拉没传（`ModelPicker.js:73-83`）⇒ 两个框差一档。本仓设置页已传 `size:'lg'`，但供应商框仍是默认小号。**已登记给核心（何心）；本仓不做 CSS 补丁**，核心补上后自动一致 |

本仓两处用法：编辑器提示词区 = `grouped`（`task-editor.tsx`，`modelGroupsOf` 把自有模型列表转 `PickerGroup[]`）；设置页默认模型 = `cascade`（`settings-config-block.tsx`，`''` 时清空 `defaultProvider` / `defaultModel` 两段）。

## 七、`Card` / `StripCard` 硬契约

| 点 | 事实 |
|---|---|
| 两种外观 | `Card` = 「框式」：`Surface` 底 + 1px 边框 + 圆角 12，色条默认左侧 6px **短条**（高度随内容）；`StripCard` = 「浅底式」：同色系浅底 + 1px 不可见占位边框 + **方角** + 左缘 4px **通高**方角条（贴左缘） |
| 共用 props | `accent`（`business/success/warning/danger/neutral/...` 档位，或任意 CSS 色）、`bar`（`{side,size,inset,gap,length}`）、`expanded`、`onToggle`、`action`、`children`、`panel`、`className`、`style`、`translate` |
| `children` 落点 | 落在 `__main`（在 `__head` 内、`flex:1;min-width:0` 的块容器）⇒ 多个子节点**自然上下堆叠**；本仓把展开区作为 children 兄弟节点，不走 `panel`（`panel` 自带 `border-top`，会与既有分隔线重复） |
| 隐藏色条 | `Card` 的色条宽 = `var(--card-bar-size)` ⇒ `bar:{size:0,inset:0,gap:0}` 即不可见；`style:{padding:0}` 覆盖 `--bordered` 的 14px 内距 |
| `StripCard` 的 `bar.side` | 固定贴左，忽略此项 |
| 色调 | 本仓执行记录：ok→success、bad→danger、warn→warning、busy / planned→business、其余→neutral（`toneAccentOf`）；设置页两块用 `neutral` |

## 八、`WorkspacePicker`（核心提供；本仓 2026-11-15 起采用）

**适用版本：`dsh-plugin-core@0.35.31`**（0.35.30 才有 `valueKey`；0.35.31 补 `ariaLabel` / `error` / `emptyLabel`。
0.35.28 及以前值只能取 `workspaceId` ⇒ 当时无法采用）。

| 点 | 事实 |
|---|---|
| 数据 | **自动来自宿主工作区快照**（`dist/ui/infra/host-data.js` 的 `workspaceList`，`connectHost` 喂），调用方不传候选 |
| 值口径 | `valueKey?: 'id' \| 'path' \| 'title'`，**默认 `id`**；`value` / `onChange` 第一参随之 |
| 选项生成 | 导出 `workspaceOptionsOf(items, key)`：缺该字段或与前项撞值的行**置灰保留**（不静默丢、不混用两种口径） |
| `onChange` | 第一参 = 所选值；第二参 = 对应工作区对象（`HostWorkspaceItem`，可取 `title` / `sessionIds` / `updatedAt`） |
| `allowDefault` | 默认提供「所有工作区」（只在单选出现），选中发 `''`；编辑器这类必须选一个的场景传 `false` |
| `searchable` | **默认关**（要就显式 `true`） |
| `icon` | 不传 = 核心自带的文件夹图标；传 `null` = 不显示 |
| `className` | 落在 `Picker` 根节点 ⇒ 本仓校验描红仍用 `.dsh-tdt-picker--error` |
| `ariaLabel` / `error` / `emptyLabel` | **0.35.31 起齐了**：`ariaLabel` 透传给 Picker；`error` 描红走核心 `.dshpc-picker--error`（`border-color: var(--dshpc-danger)`，与 Input / Textarea 同口径）；`emptyLabel` 是宿主一个工作区都没有时的触发器文案，且此时**控件自动 `disabled`**（消费方拿不到候选数组，判不了空） |
| `hint` / `clearable` / `placement` / `max` / `mode` | `hint` 问号提示、`clearable` 允许不选、`placement` 上/下、多选与上限；本仓目前只用到单选 |

**本仓落地**：编辑器工作区字段（`task-editor.tsx`）+ 任务列表 / 执行记录 / 任务日程三处筛选，共 4 处全部改用它，
一律 `valueKey: 'path'`（与任务定义存储口径一致，见 [`dsh-workspace-identity.md`](dsh-workspace-identity.md) §三）。

**边界（不变）**：

- 老任务存 `title` / `id` 的归一仍由本仓 `workspaceValueOf(workspaces, …)` 负责 —— 核心快照没有 aliases，
  `workspaces` 仍来自 `GET /options`（仅是**显示名映射 + 老值归一**的来源，不再是下拉候选来源）。
- 工作区的**会话锚点**（选工作区文件时用哪个会话）仍走 `/options` 的 `workspaceAnchors`，与下拉值无关 ⇒ 换组件不影响它。

**未采用原因（历史，已被 0.35.30 解决）**：0.35.1 时它把值写死成 `workspaceId`，而本仓 2026-11-09 起改存 `workspace.path`；
且编辑器还依赖 `path` / `anchorSessionId`。0.35.30 补了 `valueKey` / `workspaceOptionsOf` / `onChange` 第二参后，这两条都不再成立。

## 九、`InputGroup` / `PrefixedInput`（两种「名字 + 输入框」形态的区别）

| 点 | `InputGroup`（核心推荐） | `PrefixedInput`（本仓曾用） |
|---|---|---|
| 外观 | `label` 与输入框**同格**、灰底标题格，整组一体 | 前缀是**灰字**（非灰底）+ 右侧 1px 分隔线 |
| 用户口径 | 2026-11-06「前面一个名字，后面一个输入框」= 这个 | 不是这个 |
| 额外能力 | `actions`（后置按钮组）、`undoable`（撤销）、`onSubmit`（Enter） | 无 |
| 宽度 | 根 `inline-flex` ⇒ 撑满整行要自己 `style.width` | 同 |
| 校验 | `error` 描红整组（核心负责） | `error` 描红框 |

本仓 `task-editor.tsx` 的 `PrefixedInput` 包装已改底为 `InputGroup`（任务名称 / 编号两处）。

## 十、`Segmented` / `Table` / 确认框（适用版本 0.35.1）

### `Segmented`

| 点 | 事实 |
|---|---|
| `bordered` | **默认 `false`**（无外描边）；`true` 只是最外多一圈 1px，总高与无框版逐像素一致 |
| `tone` | **唯一的配色入口**：内置色名（`business` / `success` / …）由核心定底 / 字（明暗两主题各自成立），或传 `{ bg, fg }` |
| `variant` | **已删**（2026-10-26）；旧调用写 `variant:'inset'` 没有效果 |
| 本仓口径 | 全部滑轨 `bordered:false` + `tone:'business'`（用户 2026-11-06 点名） |

### `Table`

| 点 | 事实 |
|---|---|
| 数据模型 | `columns`（`key` / `title` / `width`(px 数字或 CSS 串) / `align` / `divider` / `padding` / `headerTone` / `children` 分组表头）+ `rows`（`{ key, cells }`，`cells` 是**列 key → 单元格**映射，按**叶子列**取值） |
| 单元格对象 | `{ content, colSpan, rowSpan, align }`；某列 key 缺省（`undefined`）= 该格不渲染（给上一行 `rowSpan` 让位）；要空格请显式 `null` |
| **没有内建展开行** | 展开内容用**一条附加行** + 单格 `{ colSpan: 列数 }` 承载（本仓执行记录 `colSpan: 8`） |
| 展开态标记 | 用 `selectedKeys`（核心皮肤给高亮 + 左侧竖条），**不要**自己给行写背景色 |
| 外观 | `density`: `'compact'` / `'default'` / `'comfortable'`；`striped`；`borders`: `'y'`（默认）/ `'all'` / `'x'` / `'none'` |
| 交互 | `onRowClick(row, index)` 才可点（行获得指针 / Enter / 空格）；`ariaLabel` 必给 |
| `translate` | 类型是核心 `Translate`，本仓 `t` 键集更大 ⇒ **不传**（走核心内置中英字典） |
| 本仓用法 | 执行记录（`task-list.tsx`）、设置 → 日志（`db-table.tsx`）；**不许再写 `h('table')` / 斑马纹类 / 自绘表头** |

### 确认框

| 组件 | 用法 | 本仓落点 |
|---|---|---|
| `confirmModal` | **命令式**，自带惰性 mount / 遮罩 / 焦点管理，返回 `Promise<boolean>`；选项 `title` / `message` / `tone` / `confirmText` / `cancelText` | 删除任务 / 立即执行 / 删除版本，`confirmModal({...})` 一行搞定，**不许再自绘 overlay** |
| `alertModal` | 命令式单按钮警告，`Promise<void>`（关闭即确认） | 需要「只看一下」的场景 |
| 受控 `Modal` + 核心 `Checkbox` | 需要**勾选 / 自定义内容 / 自定义按钮文案**时才用；`closeOnMask` 可控 | 本仓 `ConfirmDialog`（完全权限保存、未保存冲突两选）；外壳归核心，本仓只排版正文与 footer |

⚠️ **已登记缺口（待核心支持，何心）**：`Card` / `StripCard` 的左侧色条**不支持 hover / Tooltip**（色条是纯装饰元素，没有事件面）⇒ 本仓执行记录里「色条悬停显示状态说明」已撤掉。核心补上事件 / `tooltip` 口子后，再把该提示接回。

## 十一、复核命令（升级核心后照跑）

```bash
node -p "require('./node_modules/dsh-plugin-core/package.json').version"
grep -n "interface PickerProps" -A 40 node_modules/dsh-plugin-core/dist/ui/inputs/Picker.d.ts
grep -n "interface DateTimePickerProps" -A 30 node_modules/dsh-plugin-core/dist/ui/inputs/DateTimePicker.d.ts
grep -n "NotifyOptions" -A 20 node_modules/dsh-plugin-core/dist/ui/feedback/Toast.d.ts
grep -n "interface ModelPickerProps" -A 35 node_modules/dsh-plugin-core/dist/ui/inputs/ModelPicker.d.ts
grep -n "interface WorkspacePickerProps" -A 30 node_modules/dsh-plugin-core/dist/ui/inputs/WorkspacePicker.d.ts
grep -n "interface InputGroupProps" -A 35 node_modules/dsh-plugin-core/dist/ui/inputs/InputGroup.d.ts
grep -n "interface CardSharedProps" -A 30 node_modules/dsh-plugin-core/dist/ui/display/Card.d.ts
grep -n "setTooltipRenderer\|TooltipRenderProps" -A 10 node_modules/dsh-plugin-core/dist/ui/infra/tooltip.d.ts
grep -n "interface TableSharedProps\|interface TableColumn\|interface TableRow" -A 20 node_modules/dsh-plugin-core/dist/ui/display/table-shared.d.ts
grep -n "confirmModal\|alertModal" -A 10 node_modules/dsh-plugin-core/dist/ui/feedback/modal-host.d.ts
grep -n "bordered\|tone" -A 3 node_modules/dsh-plugin-core/dist/ui/inputs/Segmented.d.ts
```

## 十二、编辑分栏改接时核实的核心事实（适用版本 `dsh-plugin-core@0.35.3`）

2026-11-07 读 `dist/ui/actions/Button.d.ts` / `Button.js`、`dist/ui/inputs/Picker.d.ts` /
`picker-logic.d.ts` / `Segmented.d.ts`、`src/ui/actions/button.css` / `src/ui/inputs/segmented.css`
与 `docs/help/ui.md` 核实（读实现源码，非运行时试错）。

| 结论 | 证据 |
|---|---|
| `Button` 有 18 档 `variant`；`secondary` = 中性灰实心（`--btn-bg:var(--dshpc-hover)`）、**无描边**；`outline` 带描边；`ghost` 常态透明 | `src/ui/actions/button.css:49-56` |
| `size` 三档 `sm`/`md`/`lg` = 24/28/32px，默认 `lg`；`block:true` = `display:flex;width:100%` | `dist/ui/actions/Button.d.ts:5-10,41-42`、`button.css:24-28` |
| `Button` **不透传外部 ref**（`attrs.ref = btnRef` 覆盖 `rest.ref`）⇒ 要 DOM 锚点就把 ref 挂外层容器 | `dist/ui/actions/Button.js:170` |
| `IconButton` 只有 `plain`/`outline`/`danger` 三档，`label` 必填且默认写成原生 `title`，无 `block` | `Button.d.ts:62-87`、`Button.js:222-223` |
| `Picker` 支持 `groups?: PickerGroup[]`（`{value,label,options}`）；`searchable` 默认 false；`width`/`minWidth`/`maxWidth` 可用；`keywords` 只参与搜索 | `dist/ui/inputs/Picker.d.ts:7-10,42-47`、`picker-logic.d.ts:2-16` |
| **空分组不会自动隐藏**：每组恒渲染一个 div，只有搜索过滤会丢掉零命中组 ⇒ 调用方自己过滤空组 | `dist/ui/inputs/Picker.js:217-219`、`picker-logic.js:20-25` |
| `PickerOption.label` 只能是 string；没有 `renderOption` / 行插槽，`icon` 是唯一可插的 ReactNode | `picker-logic.d.ts:4-8`、`Picker.js:238-244` |
| `Segmented` 的 `bordered` 默认 false（无描边），整条灰底来自 `--dshpc-seg-track` | `dist/ui/inputs/Segmented.d.ts:62-63`、`src/ui/inputs/segmented.css:14` |

### 已核实的缺口：核心没有「行条目 / 可选项行」组件

`dist/ui/index.d.ts:1-45` 的导出面与 `src/ui/` 全表均无 `ListRow` / `OptionRow` /
`SelectableRow` / `FileRow` 一类控件。现有近似件都不满足「整行常态带底色 + hover 提亮 +
整行可点 + 右侧可放多个操作按钮」：

| 件 | 差在哪 |
|---|---|
| `Button variant:'secondary' block` | 能给出整块灰底 + hover 提亮，但它是**单个 `<button>`**，无 actions 槽，内嵌 `IconButton` 会形成 button 嵌 button |
| `.dshpc-filechip--block`（纯 CSS，无组件 / props / 导出） | 平时 `background:transparent`、**只有 hover 才出浅底**，语义也是单个按钮（`button.css:112-128`） |
| `Chip` | 只做胶囊标签，无右侧操作槽（`docs/help/ui.md:401,403`） |
| `Card` / `StripCard` | 根节点没有 `onClick`，只有 `action?: ReactNode` 右上操作区 |

⇒ **此结论在 `0.35.4` 已被推翻**：核心新增 `ListRow`，本仓已改接（见 §十三）。

## 十三、核心 0.35.4 的新能力（适用版本 `dsh-plugin-core@0.35.4`）

2026-11-07 读 `dist/ui/display/Card.d.ts` / `Card.js`、`dist/ui/display/ListRow.d.ts` / `ListRow.js`、
`dist/ui/actions/Button.d.ts` / `Button.js`、`src/ui/display/{card,list-row}.css`、
`src/ui/actions/button.css`、`docs/help/ui.md` 核实。导出面相对 0.35.3 **只新增一行**：
`export { ListRow, type ListRowProps } from './display/ListRow.js'`（`dist/ui/index.d.ts:18`）。

| 结论 | 证据 |
|---|---|
| `Card` / `StripCard` 加 `hoverable?: boolean`（默认 false）与 `filled?: boolean`（默认 true），共用 `CardSharedProps`；实现用严格 `=== true` / `=== false` | `dist/ui/display/Card.d.ts:19-41,55,68`、`Card.js:43-44` |
| `hoverable:true` → 类 `dshpc-card--hoverable`，`cursor:pointer` + `:hover` 把 `--surface-bg` 换成 `--dshpc-card-hover`（亮 `rgba(37,99,235,.07)` / 暗 `rgba(96,165,250,.13)`）；`filled:false` → `--no-fill` 透明底 | `src/ui/display/card.css:87-90`、`src/design/tokens.css:57,321` |
| `ListRow` props：`children` / `actions` / `onClick` / `selected` / `bordered` / `hoverable` / `className` / `style`；**无 `size`、无 `dense`**，只做 md 一档（`min-height:var(--dshpc-control-h-md)` = 28px） | `dist/ui/display/ListRow.d.ts:2-18`、`src/ui/display/list-row.css:15` |
| 常态底 `--dshpc-surface-sunken`、hover 提亮 `--dshpc-active`；`hoverable` 默认 = 有 `onClick`，可显式覆盖 | `ListRow.js:28-30,39`、`src/ui/display/list-row.css:33-40` |
| `actions` 槽外层 `stopPropagation()`；行本身是 `div[role=button] + tabIndex:0 + Enter/Space`（**不是 `<button>`**，为了内嵌按钮合法） | `ListRow.js:43-67` |
| `dense?: boolean`（`ButtonProps` / `IconButtonProps`，默认 false）= 紧凑图标档：`--btn-pad:6px`、图标 `font-size:1.25em`（sm 15px / md·lg 16.25px），**按钮高度不变**；为描边细的文件类型 / 语言图标而加 | `dist/ui/actions/Button.d.ts:43-44,69-70`、`src/ui/actions/button.css:48-51,113-115`、`docs/help/ui.md:46,48` |
| `dense` **不是** `FileTypeIcon` 的参数，`adv/explorer` 全目录零命中；核心 FileTypeIcon 只是官方 adapter 转发（`ui/official`），props 为 `path/kind/size/className`；FileBrowser 内固定 `size:18` | `dist/ui/official.d.ts:1-30`、`dist/adv/explorer/FileBrowser.js:426` |
| 核心 `Button` 仍不透传外部 ref（见 §十二） | `dist/ui/actions/Button.js:170` |

**本仓落地**：任务配置卡 / 执行记录卡改 `hoverable:true`（删自写 `:hover`）；附件行 / 前置任务条目改
`ListRow`；所有由核心 Button / IconButton 承载的文件图标传 `dense:true`；`ListRow` 内的图标是 children
里的裸 `FileTypeIcon`（无按钮可挂 dense）⇒ 直接给 `size:18`，行高由 ListRow 的 md 档保证不变。

## 十四、`IconButton` 移除与图标钮并入 `Button`（适用版本 `dsh-plugin-core@0.47.0`，2026-12-10 源码核实）

> §十二 / §十三 里「核心 `IconButton` 三档 `plain`/`outline`/`danger`」「`IconButtonProps.dense`」均为 0.35.x 基线结论，**0.36.0 起已失效**，仅作历史记录。

| 事实 | 证据（0.47.0 包） |
|---|---|
| `dsh-plugin-core/ui/button` 只导出 `Button` / `ButtonProps` / `ButtonVariant` / `ButtonSize`；`IconButton` 与 `IconButtonProps` 已移除 | `dist/ui/actions/Button.d.ts:1-70`、`dist/ui/index.d.ts:27` |
| 不传 `children` 的 `Button` 自动变正方形纯图标钮（边长 = 同档高度），此时 `label` 必填作无障碍名 | `dist/ui/actions/Button.d.ts:60-62`、`docs/api/ui.md:70` |
| 官方迁移写法：`<IconButton icon label />` → `<Button variant="ghost" icon label />`（旧 `plain` 档对应 `ghost`） | `docs/api/ui.md:70`（「0.36.0 起 `IconButton` 已移除」） |
| 皮肤类同步改：图标钮 `.dshpc-iconbtn` → `.dshpc-btn.dshpc-btn--icon-only`；`danger` 档 → `.dshpc-btn--danger` | 0.47.0 `dist/client.js`（核心按钮 CSS 注入串） |

**本仓处置**（2026-12-10）：`src/client/ui/index.ts` 保留 `IconButton` 薄壳（旧 `plain`/未传档映射为 `ghost`，其余原样转交核心 `Button`），业务调用点与 smoke 断言不用逐处改写；皮肤仍全归核心，本仓不复制样式。`scripts/smoke.mjs` 两条断言改查新类名。

## 更新日志

- 2026-12-10：升级核心至 0.47.0，新增 §十四（`IconButton` 移除 / 图标钮并入 Button），标注 §十二 / §十三 旧结论为 0.35.x 基线
- 2026-11-08 23:05:00：按 koc-code-docwriter 槽位规范从 design/ 迁入 dependencies/（仅移动，正文未改）
- 2026-11-15：核心 0.35.30 补 `valueKey` / `workspaceOptionsOf` / `onChange` 第二参，§八「未采用原因」失效 ⇒ 本仓 4 处工作区下拉改接核心 `WorkspacePicker`（`valueKey: 'path'`），§一 与 §八 同步改写
