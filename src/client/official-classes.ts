// 复用官方真实 CSS-module 类名（弹窗外观对齐官方，方案 ①）。
//
// 事实（宿主 0.3.0-rc.1 解包核实，结论见 docs/dependencies/dsh-capabilities.md）：
// 官方 CSS module 由宿主 renderer 消费模块 meta().stylesheets 后注入 document.head，形如
//   <style data-plugin="@deepseek-ai/dsh-client-ui-chat"
//          data-path="src/client/chat/ChatView.module.css">
//     .EvIC1a_frame{...} .EvIC1a_root{...} .EvIC1a_scroll{...} ...
// 0.2.x 旧形态 data-plugin-css="@deepseek-ai/<pkg>/<Module>.module.css" 仍兼容。
// 类名 = <构建哈希>_<语义名>（语义名是 camelCase，来自源码里的 *_module_css_default 映射表）。
//
// 为什么要「运行时发现」而不是把类名写死：哈希每次构建都可能变，写死就会在某次宿主升级后
// 集体失效；运行时解析则**自动跟随**。语义名若被改名，取不到 ⇒ 回退到本插件自绘样式（不崩、
// 不空白），并在控制台告警一次。
//
// 已知官方模块与语义名（源码 *_module_css_default 实测清单）：
//   ChatView(12): frame root scroll column flowItem hint older callRow openError modalAction toBottom toBottomSlot
//   AssistantMarkdown(4): root body actions stopped
//   MessageItem(32): bubble userRow userStack contextRow fileCard ... turnErrorRow retryRow ...
//   GenericCommandCard(8): root row title summary body chevron leading separator
//   （另有 ContextBody / StatsPills / TurnNavigator / accessibility 等，按需取用）
//   ui-tool 包（工具卡，2026-09 对齐官方 GenericToolCard 时接入）：
//   ToolRow(30): root row leading title chevron sep summary summarySuffix diffStat fileLink
//   errorSummary stoppedSummary bodyWrap inspectButton detailsBodyWrap bodyScroll ioCard
//   ioSection ioLabel ioDivider ioText codeBody terminalBody diffBody readBody imageBody
//   searchBody webBody searchRecovery imageLabel imageMeta visuallyHidden
//   ui-sidebar-documentpreview 包（官方文件预览体，2026-09 U11 文本渲染对齐时接入）：
//   CodeBody(2): renderer code（CodeBlock + lineNumbers 的官方外壳）
//   ui-deliverables 包（交付文件行 + 交付文件卡，2026-09 U11 产出物入口接入）：
//   PresentRow(4): summary paths output inspect
//   Deliverables(16): root hostStatus presented file cardPreview fileIcon fileBody details
//   fileName description previewHint secondaryText toggle actions success-fade

/** 官方注入 style 标签的包前缀（0.3.0 新形态按包名匹配，旧形态按此前缀匹配完整 id）。 */
const CSS_PKG_PREFIXES = [
  '@deepseek-ai/dsh-client-ui-chat/',
  '@deepseek-ai/dsh-client-ui-tool/',
  '@deepseek-ai/dsh-client-ui-deliverables/',
  '@deepseek-ai/dsh-client-ui-sidebar-documentpreview/',
]

/** 语义名 → 真实（带哈希）类名。 */
export type OfficialClassMap = Map<string, string>

let discovered: Map<string, OfficialClassMap> | null = null
let discoveredTagCount = 0

/**
 * 解析一段官方 CSS module 文本，抽出 {语义名 → 真实类名}。
 * 纯函数、无 DOM 依赖（冒烟可直接对夹具断言）。
 * @param css - style 标签的 textContent。
 * @returns 语义名到真实类名的映射；解析不出哈希前缀时为空表。
 */
export function parseOfficialCss(css: string): OfficialClassMap {
  const out: OfficialClassMap = new Map()
  const tokens: string[] = []
  const tokenRe = /\.([A-Za-z0-9_-]+)/g
  let m: RegExpExecArray | null = tokenRe.exec(css)
  while (m !== null) { tokens.push(m[1]); m = tokenRe.exec(css) }
  // 类名形如 <hash>_<semantic>，而 **hash 本身可能以 `_` 开头**（实测：GenericCommandCard 的
  // `._5OnbHa_root`），所以必须按「最后一个下划线」切分，不能按第一个——按第一个会把
  // `_5OnbHa_root` 的第一个下划线当分隔位置（下标 0）而整类跳过，导致该模块解析成空表。
  // 官方语义名是 camelCase、不含下划线（源码 *_module_css_default 实测），故末位切分安全。
  const counts = new Map<string, number>()
  for (const token of tokens) {
    const at = token.lastIndexOf('_')
    if (at <= 0 || at === token.length - 1) continue
    const prefix = token.slice(0, at)
    counts.set(prefix, (counts.get(prefix) ?? 0) + 1)
  }
  let prefix = ''
  let best = 0
  counts.forEach((count, key) => { if (count > best) { best = count; prefix = key } })
  if (prefix === '') return out
  for (const token of tokens) {
    if (!token.startsWith(`${prefix}_`)) continue
    const semantic = token.slice(prefix.length + 1)
    // 语义名是 camelCase，不含下划线；跳过复合类名（如 foo_bar_baz 的剩余部分）
    if (semantic === '' || semantic.includes('_')) continue
    if (!out.has(semantic)) out.set(semantic, token)
  }
  return out
}

/**
 * 扫描 document 里官方包注入的 style 标签，按模块缓存解析结果。
 * 0.3.0 起标签形如 `data-plugin="@deepseek-ai/<pkg>"` + `data-path="src/.../<Module>.module.css"`
 * （renderer 消费 meta().stylesheets 后注入）；旧版是 data-plugin-css="…/<Module>.module.css"。
 * 官方模块分属多个包、可能分批注入，按标签数变化重扫。
 * 无 document（SSR / 冒烟）时返回空表。
 */
export function discoverOfficialClasses(): Map<string, OfficialClassMap> {
  const tags = typeof document !== 'undefined'
    ? document.querySelectorAll('style[data-plugin][data-path], style[data-plugin-css]')
    : null
  const count = tags?.length ?? 0
  if (discovered !== null && count === discoveredTagCount) return discovered
  const result = new Map<string, OfficialClassMap>()
  if (tags !== null) {
    for (let i = 0; i < tags.length; i++) {
      const tag = tags[i] as HTMLElement
      const path = tag.getAttribute('data-path')
      const oldId = tag.getAttribute('data-plugin-css')
      let module: string | null = null
      if (path !== null) {
        const plugin = tag.getAttribute('data-plugin') ?? ''
        const pkg = CSS_PKG_PREFIXES.find(candidate => plugin.includes(candidate.slice(0, -1)))
        if (pkg !== undefined) {
          // data-path 是样式表路径，模块名取 basename 去 .module.css。
          const base = path.slice(path.lastIndexOf('/') + 1)
          module = base.replace(/\.module\.css$/, '')
        }
      } else if (oldId !== null) {
        const prefix = CSS_PKG_PREFIXES.find(candidate => oldId.startsWith(candidate))
        if (prefix !== undefined) module = oldId.slice(prefix.length).replace(/\.module\.css$/, '')
      }
      if (module === null) continue
      const parsed = parseOfficialCss(tag.textContent ?? '')
      // 解析成空表 = 解析器没认出该模块的类名格式（曾在 GenericCommandCard 上踩过：
      // 哈希以 `_` 开头被首下划线切分跳过）⇒ 显式告警，别再静默退回自绘。
      if (parsed.size === 0 && (tag.textContent ?? '').includes('.')) {
        console.warn(`[task-dispatch:official-classes] 官方模块 ${module} 类名解析为空（格式可能变了）`)
      }
      result.set(module, parsed)
    }
  }
  // 只在真的发现到模块时才缓存：本插件 client 可能先于官方包加载，
  // 此时扫到空表若缓存住，后面官方样式注入了也取不到。
  if (result.size > 0) {
    discovered = result
    discoveredTagCount = count
  }
  return result
}

/** 已发现的官方模块数（0 = 官方样式未注入，调用方应走自绘兜底）。 */
export function officialModuleCount(): number {
  return discoverOfficialClasses().size
}

/**
 * 取一个官方类名；取不到返回 null（调用方回退自绘样式）。
 * @param module - 模块名（如 `ChatView`）。
 * @param semantic - 语义名（如 `frame`）。
 */
export function officialClass(module: string, semantic: string): string | null {
  return discoverOfficialClasses().get(module)?.get(semantic) ?? null
}

/**
 * 取多个官方类名并拼成 className；取不到的项自动跳过。
 * @param pairs - [模块名, 语义名] 列表。
 */
export function officialClasses(...pairs: Array<[string, string]>): string {
  const out: string[] = []
  for (const [module, semantic] of pairs) {
    const found = officialClass(module, semantic)
    if (found !== null) out.push(found)
  }
  return out.join(' ')
}

/** className 拼接：官方类优先，缺失时回退自绘类（两者只取其一，避免样式打架）。 */
export function ocOr(module: string, semantic: string, fallback: string): string {
  return officialClass(module, semantic) ?? fallback
}

/** 拼接非空类名片段。 */
export function cx(...parts: Array<string | null | undefined>): string {
  return parts.filter((part): part is string => typeof part === 'string' && part !== '').join(' ')
}
