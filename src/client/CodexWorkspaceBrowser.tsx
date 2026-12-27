import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Plus } from 'lucide-react'
import type { DragEvent, ReactNode, RefObject } from 'react'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { Button, Modal, writeClipboard, type MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
import { Menu } from './host-menu.tsx'
import {
  ZIconArchive,
  ZIconDelete,
  ZIconFolder,
  ZIconFolderOpen,
  ZIconListPen,
  ZIconMore,
  ZIconProjectAdd,
  ZIconRename,
} from './zcode-icons.tsx'
import { NS } from './locales.ts'
import { PinIcon, QuickArchiveIcon, SessionPinButton, SessionRow, SessionRowTitle, SessionState, SessionTime, pointerMenuRect, sessionMenuItems } from './session-tree.tsx'
import { sessionIsRunning, sessionRowUnread, sessionRunningFlags, visibleSelectedSessionId } from './session-host.ts'
import { legacyPendingInteraction, pendingInteractionForSession, useHostPendingInteractions, useHostSessionStatus, type UseSessionPendingInteraction, type UseSessionStatus } from './session-pending.ts'
import { insertPinnedWorkspace, prunePinnedWorkspaceIds, readHostPinnedWorkspaceIds, readPinnedWorkspaceIds, readWorkspaceGroupsCache, resolveWorkspacePreferencesHydration, savePinnedWorkspaceIds, saveWorkspaceGroupsCache, togglePinnedWorkspace, writeHostWorkspacePreferences } from './pinned-workspaces.ts'
import { assignWorkspaceToGroup, createWorkspaceGroup, deleteWorkspaceGroup, groupedWorkspaceIds, moveWorkspaceGroup, moveWorkspaceGroupMember, placeWorkspaceInGroup, pruneWorkspaceGroups, renameWorkspaceGroup, MAX_WORKSPACE_GROUP_TITLE_LENGTH, type WorkspaceGroup } from '../workspace-groups.ts'
import {
  readSessionIds,
  SESSION_UNREAD_STORAGE_KEY,
  completedBackgroundSessionIds,
  toggleSessionId,
  writeSessionIds,
} from './session-manager.ts'
import { formatCompactTime, formatHoverTime, hoverCardAnchor } from './hover-tip.ts'
import { useSharedNow } from './shared-now.ts'
import { HEADER_PROJECT_TIP_EVENT, HEADER_SESSION_MENU_EVENT, type HeaderAnchorDetail } from './conversation-header.ts'
import { HoverShell, useHoverDispatch, type HoverCardTip } from './hover-shell.tsx'
import { WorkspaceHoverCard } from './workspace-hover-card.tsx'
import { collapseProjectSessionWindow, expandedForCurrentSession, expandedForSessionMove, moveBefore, nextProjectSessionWindow, orderByIds, pinnedFirstSessionIds, pinnedHeaderDropIndicator, projectFolderPresentation, projectSessionWindow, readSessionDrag, readWorkspaceDrag, readWorkspaceGroupDrag, reorderDropBeforeId, resolvePinnedSectionDrop, sessionDropAction, sessionDropAfterRowId, ungroupedSessionIds, visibleSessionIds, workspaceGroupMoveTargets, writeSessionDrag, writeWorkspaceDrag, writeWorkspaceGroupDrag, type ProjectSessionWindowState } from './workspace-browser.ts'
import { browserStorage, readTreeExpansionState, WORKSPACE_EXPANSION_STORAGE_KEY, writeTreeExpansionState } from './tree-expansion.ts'
import { workspaceBaselinesReady } from './workspace-compat.ts'
import { userErrorText } from './user-error.ts'
import { businessRequestErrorKey } from './business-request-error.ts'
import { moveSessionActionId, parseMoveSessionActionId, sessionMoveTargets } from './session-move.ts'
import { sessionTitleLine } from './session-title-scroll.ts'
import { useShortcutLookup, type ShortcutCatalogSource } from './shortcut-catalog.ts'
import { useArchiveConfirm } from './archive-confirm.ts'
import { archiveWorkspaceSessions } from './workspace-archive.ts'
import { mountWorkspaceDropIndicator } from './workspace-drop-indicator.ts'
import { installTreeKeyboard } from './tree-keyboard.ts'
import type { WorkspaceShortcutSource } from './workspace-shortcuts.ts'
type BrowserInjected = {
  archiveSession: (sessionId: SessionId) => Promise<void>
  deleteSession: (sessionId: SessionId) => Promise<void>
  deleteWorkspace: (workspaceId: WorkspaceId) => Promise<void>
  forkSession: (sessionId: SessionId) => Promise<void>
  insertSessionBefore: (workspaceId: WorkspaceId, sessionId: SessionId, beforeSessionId?: SessionId) => Promise<unknown>
  insertWorkspaceBefore: (workspaceId: WorkspaceId, beforeWorkspaceId?: WorkspaceId) => Promise<unknown>
  moveSession: (sessionId: SessionId, targetWorkspaceId: WorkspaceId) => Promise<void>
  openPath: (path: string) => Promise<void>
  openSession: (sessionId: SessionId) => void
  /** 宿主命令目录（菜单键帽与 aria-keyshortcuts）；目录未就绪时按无提示渲染。 */
  shortcuts?: ShortcutCatalogSource
  /** 宿主会话置顶（`workspaces.pinSession` / `unpinSession`）；旧宿主不提供时整组缺席。 */
  pinSession?: (sessionId: SessionId) => Promise<void>
  unpinSession?: (sessionId: SessionId) => Promise<void>
  renameSession: (sessionId: SessionId, title: string) => Promise<void>
  renameWorkspace: (workspaceId: WorkspaceId, title: string) => Promise<unknown>
  startSession: (workspaceId?: WorkspaceId) => void
  useSessionPendingInteraction?: UseSessionPendingInteraction
  useSessionStatus?: UseSessionStatus
  canDeleteSession?: () => boolean
  panelActive?: boolean
  /** 影子桥接源（1.12.0）：Ctrl/Cmd+K、Ctrl/Cmd+O 落点，见 workspace-shortcuts.ts。 */
  workspaceShortcuts?: WorkspaceShortcutSource
  requestAddWorkspace?: () => void
  addWorkspaceShortcutAria?: string
}

type CodexWorkspaceBrowserProps = PropsRuntime<'sidebar.workspaces'> & PropsLocale<typeof NS> & BrowserInjected
type MenuState = { id: string; type: 'workspace' | 'session'; x?: number; y?: number } | undefined
type RenameTarget = { id: string; kind: 'workspace' | 'session'; title: string } | undefined
type DeleteTarget = { id: string; kind: 'workspace' | 'session'; title: string } | undefined
type ArchiveWorkspaceTarget = { id: string; title: string; sessionIds: string[] } | undefined
type SessionMoveTarget = { sessionId: string; sessionTitle: string; targetWorkspaceId: string; targetWorkspaceTitle: string; targetPath: string } | undefined
type WorkspaceDropTarget = { zone: 'pinned' | 'projects'; beforeId?: string } | { zone: 'group'; groupId: string; beforeId?: string; ontoGroup?: boolean; crossGroup?: boolean } | { zone: 'ungrouped'; beforeId?: string; ontoSection?: boolean; crossGroup?: boolean }
type WorkspaceGroupDropTarget = { beforeId?: string }
type SessionDropTarget = { workspaceId: string; beforeId?: string; hoveredId?: string; ontoProject?: boolean; crossWorkspace?: boolean }

// 折叠体属独立 collapse 档：ZCode 用 0.3s + CSS 关键字 ease-in-out（.42,0,.58,1）。2026-11-04 night9 更正：被 ZCode 重定义的是 Tailwind 变量 --ease-in-out(.4,0,.2,1)，不是关键字，两者并存且不等。
const DISCLOSURE_EXIT_MS = 300

function NewSessionIcon() {
  return <ZIconListPen aria-hidden="true" size={16} strokeWidth={1.5} />
}

function CreateGroupIcon() {
  return <ZIconProjectAdd size={16} />
}

function AddWorkspaceIcon() {
  return <Plus aria-hidden="true" size={16} strokeWidth={1.5} />
}

/** 使用独立节点生成稳定的拖拽预览，避免浏览器把目标高亮和操作按钮截入默认快照。 */
function setDragPreview(dataTransfer: DataTransfer, title: string, icon?: Element | null): void {
  const preview = document.createElement('div')
  preview.className = 'dcu-wb-drag-ghost'
  if (icon !== undefined && icon !== null) {
    const previewIcon = icon.cloneNode(true) as HTMLElement
    previewIcon.className = 'dcu-wb-drag-ghost-icon'
    previewIcon.setAttribute('aria-hidden', 'true')
    preview.appendChild(previewIcon)
  }
  const previewTitle = document.createElement('span')
  previewTitle.className = 'dcu-wb-drag-ghost-title'
  previewTitle.textContent = sessionTitleLine(title)
  preview.appendChild(previewTitle)
  document.body.appendChild(preview)
  void preview.offsetWidth
  dataTransfer.setDragImage(preview, 16, 15)
  window.requestAnimationFrame(() => { preview.remove() })
}

type DisclosureBodyProps = {
  className: string
  children: ReactNode
  open: boolean
  /** 折叠体在无障碍树里的角色。项目体 / 分组体传 `group`，让其中的 treeitem 归属成立。 */
  role?: 'group'
}

function animateDisclosure(body: HTMLElement, wasOpen: boolean, open: boolean): Animation | undefined {
  if (wasOpen === open || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
  const height = `${body.scrollHeight}px`
  const from = wasOpen ? { height, opacity: 1, transform: 'translateY(0)' } : { height: '0px', opacity: 0, transform: 'translateY(-2px)' }
  const to = open ? { height, opacity: 1, transform: 'translateY(0)' } : { height: '0px', opacity: 0, transform: 'translateY(-2px)' }
  return body.animate([from, to], { duration: DISCLOSURE_EXIT_MS, easing: 'cubic-bezier(.42,0,.58,1)', fill: 'none' })
}

/** 所有可折叠层级使用同一套原生高度动画，兼容宿主内核对 auto 高度过渡的差异。 */
function DisclosureBody({ className, children, open, role }: DisclosureBodyProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const previousOpen = useRef(open)
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (body === null) return
    body.inert = !open
    const animation = animateDisclosure(body, previousOpen.current, open)
    previousOpen.current = open
    return () => { animation?.cancel() }
  }, [open])
  return <div ref={bodyRef} className={className} data-open={open} aria-hidden={!open} role={role}>{children}</div>
}

/** 顶层分区使用已有结构，通过统一监听器复用与项目、分组一致的原生动画。 */
function useSectionDisclosureMotion(rootRef: RefObject<HTMLDivElement | null>) {
  const previousOpen = useRef(new WeakMap<HTMLElement, boolean>())
  useLayoutEffect(() => {
    const bodies = rootRef.current?.querySelectorAll<HTMLElement>('.dcu-wb-section-body') ?? []
    for (const body of bodies) {
      const open = body.dataset.open === 'true'
      const previous = previousOpen.current.get(body)
      previousOpen.current.set(body, open)
      body.inert = !open
      if (previous !== undefined) animateDisclosure(body, previous, open)
    }
  })
}

function sameWorkspaceDropTarget(left: WorkspaceDropTarget | undefined, right: WorkspaceDropTarget | undefined): boolean {
  if (left === undefined || right === undefined) return left === right
  if (left.zone !== right.zone) return false
  if (left.zone === 'group' && right.zone === 'group') return left.groupId === right.groupId && left.beforeId === right.beforeId && left.ontoGroup === right.ontoGroup && left.crossGroup === right.crossGroup
  if (left.zone === 'ungrouped' && right.zone === 'ungrouped') return left.beforeId === right.beforeId && left.ontoSection === right.ontoSection && left.crossGroup === right.crossGroup
  return 'beforeId' in left && 'beforeId' in right && left.beforeId === right.beforeId
}

function sameWorkspaceGroups(left: readonly WorkspaceGroup[], right: readonly WorkspaceGroup[]): boolean {
  return left.length === right.length && left.every((group, index) => group.id === right[index]?.id && group.title === right[index]?.title && sameIds(group.workspaceIds, right[index]?.workspaceIds ?? []))
}

function newWorkspaceGroupId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `group-${crypto.randomUUID()}`
  return `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function workspaceGroupMoveActionId(groupId?: string): string {
  return `moveWorkspaceToGroup:${groupId ?? ''}`
}

const stylesheet = `
.dcu-wb{--dcu-wb-inset:4px;display:flex;flex:1;min-height:0;flex-direction:column;padding:4px var(--dcu-wb-inset) 8px;color:var(--dcu-sidebar-primary)}
.dcu-wb *{box-sizing:border-box}
/* 2026-10-18（设计审计 P0-6）：滚动边界硬切内容，看起来像渲染 bug。
   事实：滚动条被隐藏（scrollbar-width:none）、无渐隐、无投影，内容在容器边缘被切掉，
   如「最近」分区标题只露出上半截。
   采用**方案 A（留白 + 页脚上投影）**而非 mask-image：mask 会创建合成层，
   与 KNOWN-ISSUES 里的合成层预算结论冲突（§27/§31 均已实测合成层开销），
   且 mask 在滚动容器上会强制每帧重绘。投影 + 留白零合成层成本。
   16 → 24px：留出让最后一行不被页脚投影压住的空间。 */
.dcu-wb-tree{flex:1;min-height:0;overflow-x:hidden;overflow-y:auto;padding-bottom:24px;scrollbar-gutter:auto;scrollbar-width:none;user-select:none;-webkit-user-select:none}
.dcu-wb-tree::-webkit-scrollbar{display:none}
.dcu-wb-section+.dcu-wb-section{margin-top:12px}
.dcu-wb-section-head{position:relative;display:flex;align-items:center;min-height:28px;padding:0;border-radius:var(--dsw-radius-lg)}.dcu-wb-section-head:hover .dcu-wb-actions{display:flex}.dcu-wb-section-label{position:relative;display:flex;align-items:center;gap:4px;flex:1;min-width:0;min-height:28px;border:0;padding:2px 4px 2px 12px;background:transparent;color:var(--dcu-sidebar-tertiary);font:500 14px/20px var(--dsw-font-family);letter-spacing:0;text-align:left;cursor:pointer}.dcu-wb-section-caret{display:grid;place-items:center;flex:none;width:12px;height:12px;color:currentColor;opacity:0;transform:rotate(0deg);transform-origin:50% 50%;transition:opacity var(--dcu-motion-move-duration) var(--dcu-motion-move-ease),transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)}.dcu-wb-section-head .dcu-wb-section-caret{position:absolute;left:0;top:6px}.dcu-wb-section-caret svg{display:block}.dcu-wb-section-head:hover .dcu-wb-section-caret,.dcu-wb-section-label:focus-visible .dcu-wb-section-caret{opacity:.78}.dcu-wb-section-label[aria-expanded=true] .dcu-wb-section-caret{transform:rotate(90deg)}.dcu-wb-section-body{display:block}.dcu-wb-section-body[data-open=false]{display:none}.dcu-wb-section-body>div{min-height:0}.dcu-wb-section-body[data-open=true]>div{animation:dcu-wb-section-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)}@keyframes dcu-wb-section-in{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.dcu-wb-section-caret{transition:none}.dcu-wb-section-body[data-open=true]>div{animation:none}}
.dcu-wb-project{position:relative;min-width:0}
.dcu-wb-collection-head .dcu-wb-more{opacity:0;pointer-events:none}
.dcu-wb-collection-head:hover .dcu-wb-more,.dcu-wb-collection-head:focus-within .dcu-wb-more,.dcu-wb-collection-head .dcu-wb-more[aria-expanded=true]{opacity:1;pointer-events:auto}
@media (pointer:coarse){.dcu-wb-collection-head .dcu-wb-more{opacity:1;pointer-events:auto}}
.dcu-wb-collection-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcu-wb-collection-actions{flex-shrink:0;width:20px}
.dcu-wb-collections{display:grid;min-width:0;gap:4px}.dcu-wb-collection,.dcu-wb-ungrouped{position:relative;min-width:0;overflow:visible}.dcu-wb-collection-head{display:flex;align-items:center;min-height:28px;padding:0 4px;border-radius:var(--dsw-radius-lg);transition:background var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}.dcu-wb-collection-head:hover,.dcu-wb-collection-head:focus-within,.dcu-wb-collection-head.dcu-wb-group-drop{background:var(--dcu-sidebar-hover)}.dcu-wb-collection-head.dcu-wb-group-drop{outline:1px solid var(--dsw-alias-state-business-primary)}.dcu-wb-collection-head[draggable=true],.dcu-wb-collection-head[draggable=true] .dcu-wb-collection-label{cursor:grab}.dcu-wb-collection-head[draggable=true]:active,.dcu-wb-collection-head[draggable=true]:active .dcu-wb-collection-label{cursor:grabbing}.dcu-wb-collection-label{display:flex;align-items:center;gap:var(--dcu-space-1);min-width:0;flex:1;border:0;padding:4px;background:transparent;color:var(--dcu-sidebar-primary);font:13px/20px var(--dsw-font-family);text-align:left;cursor:pointer}.dcu-wb-collection-label .dcu-wb-section-caret{position:static;order:-1;opacity:.78}.dcu-wb-collection-head[aria-expanded=true] .dcu-wb-collection-label .dcu-wb-section-caret{transform:rotate(90deg)}.dcu-wb-collection-count{margin-left:auto;display:inline-flex;align-items:center;justify-content:center;min-width:20px;border-radius:var(--dsw-radius-full);padding:2px 6px;background:color-mix(in oklab,var(--dsw-alias-markdown-tag,#e6e6e6) 50%,transparent);color:var(--dcu-sidebar-secondary);font-size:var(--dsw-font-size-sm);font-weight:500;line-height:1;font-variant-numeric:tabular-nums} /* night2 surface-9 M2：计数 = ZCode kbt 药丸（min-w-5/rounded-full/bg-tag/50/px-1.5(6px)/py-0.5(2px)/text-ui-sm/500/leading-none）；bg-tag/50 → --dsw-alias-markdown-tag 50% oklab 混透明；margin-left:auto 与 tabular-nums 是本仓已对齐项（A8/A9），保留。 */.dcu-wb-collection-body{position:relative;min-width:0;padding-left:12px}.dcu-wb-collection-body::before{content:"";position:absolute;left:31px;top:0;bottom:8px;width:1px;background:var(--dcu-sidebar-border)}.dcu-wb-group-member{position:relative}.dcu-wb-group-member.dcu-wb-drop::before,.dcu-wb-collection.dcu-wb-group-order-drop::before,.dcu-wb-ungrouped.dcu-wb-group-order-drop::before{content:"";position:absolute;z-index:2;left:7px;right:8px;top:-8px;height:8px;pointer-events:none;background:radial-gradient(circle at 4px 50%,transparent 1.75px,var(--dsw-alias-link) 2px 3.75px,transparent 4px),linear-gradient(var(--dsw-alias-link),var(--dsw-alias-link)) 10px 50%/calc(100% - 10px) 2px no-repeat}.dcu-wb-group-member.dcu-wb-drop-after::before{top:auto;bottom:-8px}.dcu-wb-collection-body .dcu-wb-project-head{padding-left:12px}
.dcu-wb-collection.dcu-wb-workspace-move-drop,.dcu-wb-ungrouped.dcu-wb-workspace-move-drop{border-radius:var(--dsw-radius-lg);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 9%,transparent);outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.dcu-wb-project-head,.dcu-wb-session{position:relative;display:flex;align-items:center;gap:6px;width:100%;min-width:0;border-radius:var(--dsw-radius-lg);padding:0 8px;color:var(--dcu-sidebar-primary);cursor:pointer;transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
.dcu-wb-collection-body::before{left:calc(4px + 4px + 6px)}
.dcu-wb-project-head{height:32px;background:transparent;font:inherit;text-align:left}.dcu-wb-project-caret{width:14px;height:14px;opacity:1;color:var(--dcu-sidebar-tertiary)}.dcu-wb-project-caret svg{width:14px;height:14px}.dcu-wb-project-head[aria-expanded=true] .dcu-wb-project-caret{transform:rotate(90deg)} /* night2 surface-12 M2：分组头展开箭头 = ZCode 侧栏组头 chevron size-3.5(14px) subtlest（js@2371150），展开 rotate-90（归档组头 js@2058850 同款）；复用 .dcu-wb-section-caret 基座（12px/opacity0）在此放大常显，过渡吃 move 档。 */
.dcu-wb-project-head:hover,.dcu-wb-project-head.dcu-wb-menu-open,.dcu-wb-session:hover,.dcu-wb-session.dcu-wb-menu-open{background:var(--dcu-sidebar-selected)}.dcu-wb-session.dcu-wb-selected{background:var(--dcu-sidebar-selected)}.dcu-wb-project.dcu-wb-session-drop>.dcu-wb-project-head{border-radius:var(--dsw-radius-lg);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 9%,transparent);outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}.dcu-wb-project.dcu-wb-session-move-drop{border-radius:var(--dsw-radius-lg);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 9%,transparent);outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}.dcu-wb-project.dcu-wb-session-move-drop>.dcu-wb-project-head{background:transparent;outline:0}.dcu-wb-project-body>.dcu-wb-session:first-child,.dcu-wb-project-body>.dcu-wb-nochat:first-child{margin-top:4px}.dcu-wb-session+.dcu-wb-session{margin-top:0}
.dcu-wb-project-head[draggable=true],.dcu-wb-session[draggable=true]{cursor:grab}
.dcu-wb-project-head[draggable=true]:active,.dcu-wb-session[draggable=true]:active{cursor:grabbing}
.dcu-wb-section,.dcu-wb-section:focus,.dcu-wb-section:focus-visible,.dcu-wb-project-head:focus,.dcu-wb-session:focus{outline:0}.dcu-wb-pinned-list{position:relative}.dcu-wb-pin-end,.dcu-wb-pin-start{position:absolute;left:0;right:0;height:8px;z-index:2;pointer-events:none}.dcu-wb-pin-end.dcu-wb-drop,.dcu-wb-pin-start.dcu-wb-drop{pointer-events:auto}.dcu-wb-pin-start{top:0}.dcu-wb-pin-end{bottom:-8px}.dcu-wb-project.dcu-wb-drop::before,.dcu-wb-session.dcu-wb-drop::before,.dcu-wb-pin-end.dcu-wb-drop::before,.dcu-wb-pin-start.dcu-wb-drop::before{content:"";position:absolute;z-index:2;left:7px;right:8px;top:-8px;height:8px;pointer-events:none;background:radial-gradient(circle at 4px 50%,transparent 1.75px,var(--dsw-alias-link) 2px 3.75px,transparent 4px),linear-gradient(var(--dsw-alias-link),var(--dsw-alias-link)) 10px 50%/calc(100% - 10px) 2px no-repeat}.dcu-wb-pin-start.dcu-wb-drop::before{top:0}.dcu-wb-pinned-list>.dcu-wb-project:first-child.dcu-wb-drop::before{top:-4px}.dcu-wb-project.dcu-wb-drop-after::before,.dcu-wb-session.dcu-wb-drop-after::before{top:auto;bottom:-8px}.dcu-wb-dragging{opacity:.28}.dcu-wb-drag-ghost{position:fixed;top:8px;left:-9999px;z-index:10040;display:flex;align-items:center;gap:8px;max-width:220px;height:30px;padding:0 var(--dcu-space-2);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-lg);background:var(--dcu-sidebar-hover);box-shadow:0 4px 12px rgba(0,0,0,.24);color:var(--dcu-sidebar-primary);font:14px/20px var(--dsw-font-family);white-space:nowrap;pointer-events:none}.dcu-wb-drag-ghost-icon{display:grid;place-items:center;flex:none;width:16px;height:16px;color:var(--dcu-sidebar-icon)}.dcu-wb-drag-ghost-icon svg{display:block;width:16px;height:16px}.dcu-wb-drag-ghost-title{min-width:0;overflow:hidden;text-overflow:ellipsis}
.dcu-wb-folder{display:grid;place-items:center;flex:none;width:16px;height:20px;color:var(--dcu-sidebar-icon)}.dcu-wb-folder.dcu-wb-folder-current{color:var(--dsw-alias-state-business-primary)}.dcu-wb-brand{display:block;width:16px;height:16px}
.dcu-wb-project-title,.dcu-wb-session-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--dsw-font-size-base);line-height:20px}
.dcu-wb-project-title{flex:1;font-weight:400;color:var(--dcu-sidebar-primary)}
/* 2026-10-18（设计审计 P0-4）：会话行左内距 30 → 40px，让两级树重新有缩进。
   背景：ZCode 侧栏是**平铺任务列表**（TaskListItem, pl-2.5），零缩进在它那里正确；
   但 DSH 的组织主轴是 workspace → session 两级树，把列表几何直接搬过来会让两级
   在视觉上变成同一级（实测两者文字起点都是 46px、同为 14px/400）。
   为什么是 40px 而不是审计原文的 42px：42 不在 4px 标度上，会额外触发
   design-system.assert 的间距棘轮（报「未登记的离刻度值」）；40 在标度内
   （SPACING_SCALE 含 40），只清一行基线即可，门禁改动量减半。
   实测缩进：项目文字 34px → 会话文字 44px（+10px 视觉缩进）。
   （2026-11-08 night16 勘误：旧注释的 46/56 是化石绝对值——只在 collection-body 12px
   生效的旧几何下自洽；活体实测级联为 34→44，相对缩进 +10 结论不变。）
   标题宽度 240px 夹具下 146 → 136px（中文等宽近似 10 字 → 10 字，未减少可见字数）。

   ⚠ 行首状态槽（图钉 / 转圈 / 未读点）是 absolute 定位，**不会**跟着 padding 走。
   只改 padding 会让「槽↔标题」间隙从 11px 涨到 21px（实测），视觉上像图钉漂在行中间。
   所以槽位偏移跟着内距一起 +10px，用局部变量下发；平铺行（flat/top，见下方规则）
   不参与树缩进，覆盖回原值 8/13px。 */
.dcu-wb-session{--dcu-wb-slot-left:18px;--dcu-wb-dot-left:23px;position:relative;min-width:0;min-height:32px;gap:0;overflow:hidden;padding-left:40px;padding-right:28px}
.dcu-wb-session-title{flex:1;margin-left:0}.dcu-wb-session-title-text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-session-time{position:absolute;right:8px;top:50%;transform:translateY(-50%);color:var(--dcu-sidebar-secondary);font-size:var(--dsw-font-size-sm);line-height:18px;font-weight:400;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none}.dcu-wb-session:has(.dcu-wb-session-time){padding-right:64px}.dcu-wb-session-copy{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center}.dcu-wb-session-sub{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-sm);line-height:16px}/* night16 G12 登记（2026-11-08）：flat/top 的 8px 行首变体在当前数据流下运行时不命中
   （最近区实吃下方 40px 那条），但渲染路径存在（session-tree.tsx flat=true 时挂类）、
   三条断言与布局检查在用——属「未触发」非「死代码」，保留不删。 */
.dcu-wb-session-flat,.dcu-wb-session-top{--dcu-wb-slot-left:8px;--dcu-wb-dot-left:13px;padding-left:8px}.dcu-wb-session-flat[data-pinned=true]:not(:has(.dcu-wb-pending)),.dcu-wb-session-top[data-pinned=true]:not(:has(.dcu-wb-pending)),.dcu-wb-session-flat:has(.dcu-wb-running,.dcu-wb-unread),.dcu-wb-session-top:has(.dcu-wb-running,.dcu-wb-unread){--dcu-wb-slot-left:18px;--dcu-wb-dot-left:23px;padding-left:40px}
.dcu-wb-actions{display:none;align-items:center;gap:8px;flex:none}
.dcu-wb-quick-actions{position:absolute;right:8px;top:50%;display:none;align-items:center;gap:2px;pointer-events:none;transform:translateY(-50%);background:var(--dcu-sidebar-hover);border-radius:var(--dsw-radius-md)}
.dcu-wb-project-head:hover .dcu-wb-actions,.dcu-wb-project-head:focus-within .dcu-wb-actions,.dcu-wb-project-head.dcu-wb-menu-open .dcu-wb-actions,.dcu-wb-session.dcu-wb-menu-open .dcu-wb-actions{display:flex}
.dcu-wb-session:hover .dcu-wb-quick-actions,.dcu-wb-session:focus-within .dcu-wb-quick-actions,.dcu-wb-session.dcu-wb-menu-open .dcu-wb-quick-actions{display:flex;pointer-events:auto}.dcu-wb-session:hover .dcu-wb-pending,.dcu-wb-session:focus-within .dcu-wb-pending,.dcu-wb-session.dcu-wb-menu-open .dcu-wb-pending,.dcu-wb-session:hover .dcu-wb-session-time,.dcu-wb-session:focus-within .dcu-wb-session-time,.dcu-wb-session.dcu-wb-menu-open .dcu-wb-session-time{visibility:hidden}.dcu-wb-session:has(.dcu-wb-pending) .dcu-wb-session-time{display:none}
/* 行首置顶按钮（对齐 ZCode TaskListItem：同一枚图钉兼作常显状态与悬停操作）。
   常显 = 已置顶且行首槽空闲；悬停/聚焦/菜单打开/归档确认时临时接管行首槽，
   此时未读点与运行中转圈让位（ZCode 同款 hidden 语义）。触屏（pointer:coarse）
   不参与接管：与 ZCode 相同——hover:none 只让右侧操作常驻，行首仍留给状态指示。 */
.dcu-wb-pin{position:absolute;left:var(--dcu-wb-slot-left);top:50%;display:none;place-items:center;width:16px;height:20px;margin-top:-10px;border:0;padding:0;background:transparent;color:var(--dcu-sidebar-tertiary);cursor:pointer}
.dcu-wb-pin svg{display:block;width:16px;height:16px}
.dcu-wb-pin:hover{color:var(--dcu-sidebar-primary)}
.dcu-wb-session[data-pinned=true]:not(:has(.dcu-wb-unread)):not(:has(.dcu-wb-running)):not(:has(.dcu-wb-pending)) .dcu-wb-pin{display:grid}
.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top):hover .dcu-wb-pin,.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top):focus-within .dcu-wb-pin,.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top).dcu-wb-menu-open .dcu-wb-pin{display:grid}
.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top):hover .dcu-wb-unread,.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top):focus-within .dcu-wb-unread,.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top).dcu-wb-menu-open .dcu-wb-unread,.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top):hover .dcu-wb-running,.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top):focus-within .dcu-wb-running,.dcu-wb-session:not(.dcu-wb-session-flat):not(.dcu-wb-session-top).dcu-wb-menu-open .dcu-wb-running{visibility:hidden}
/* 触屏（无悬停）——ZCode 同原则：触屏必须能看到操作（(hover:none) 时操作常驻）。
   快捷归档与 ⋯ 菜单常驻；时间左移让位；三者几何互不重叠（见 verify-session-coarse-actions.mjs）。
   待处理胶囊占位时除外：胶囊本身是行动号召，不让操作与它抢位。 */
/* 触屏（pointer:coarse）：操作常驻 + **目标尺寸补足** + **单一入口**。
   2026-10-14 前这里只解决「按钮是否常驻可见」，没解决「是否够大」：会话行 32px、
   行内 ⋯ / 归档按钮 20×20，而放宽规则只写给了集合头（那里也只到 36/28px）。
   20×20 低于 WCAG 2.2 AA 2.5.8 目标尺寸（最小值）的 24×24，也远低于触屏惯例的 44px。

   1.10.0 曾把两个按钮都放到 44×44，结果「时间 + 两个 44px 操作」要占 156px，
   240px 侧栏的内容宽只剩 84px、标题元素实测只有 54px——用可读性换目标尺寸，
   得不偿失（见 KNOWN-ISSUES §21.2）。
   1.11.0 改为**触屏只保留 ⋯ 一个 44×44 入口**（归档移到菜单里，多一次点击）。
   同一 240px 夹具实测：预留从 156px 降到 120px，标题元素从 54px 回到 90px。
   依据：触屏行列表的惯例是单一「更多」入口（iOS/Android list row），且把一键归档这种
   破坏性动作从易误触的常驻位挪进菜单，本身就更安全。 */
@media (pointer:coarse){
  .dcu-wb-session{min-height:44px}
  .dcu-wb-session .dcu-wb-more{width:44px;height:44px;border-radius:var(--dsw-radius-lg)}
  /* 快捷归档在触屏下退场：菜单里有同一动作（见 workspace-browser.ts 的 sessionMenuItems）。 */
  /* 触屏下快捷归档退场（菜单有同一动作）。 */
  .dcu-wb-session:not(:has(.dcu-wb-pending)):is(:hover,:focus-within) .dcu-wb-quick-actions{display:none}
  .dcu-wb-session:not(:has(.dcu-wb-pending)) .dcu-wb-actions{display:flex;position:absolute;right:8px;top:50%;transform:translateY(-50%)}
  .dcu-wb-session:not(:has(.dcu-wb-pending)) .dcu-wb-actions .dcu-wb-context-anchor{opacity:1;pointer-events:auto}
  .dcu-wb-session:not(:has(.dcu-wb-pending)) .dcu-wb-session-time{right:56px}
  .dcu-wb-session:not(:has(.dcu-wb-pending)){padding-right:56px}
  .dcu-wb-session:not(:has(.dcu-wb-pending)):has(.dcu-wb-session-time){padding-right:120px}
  .dcu-wb-collection-head,.dcu-wb-collection-label{min-height:44px}
  .dcu-wb-collection-actions{width:44px}
  .dcu-wb-collection-actions .dcu-wb-more{width:44px;height:44px;border-radius:var(--dsw-radius-lg)}
  } /* 6.6 a11y：⋯ 钮点击目标 20 → 24×24（WCAG 2.5.8 AA 下限）；触屏档 44×44 不变。 */
.dcu-wb-more{display:grid;place-items:center;width:24px;height:24px;border:0;border-radius:var(--dsw-radius-md);padding:0;background:transparent;color:var(--dcu-sidebar-tertiary);cursor:pointer}
.dcu-wb-more:hover{color:var(--dcu-sidebar-primary)}
.dcu-wb-context-anchor{opacity:0;pointer-events:none}
.dcu-wb-tip{position:fixed;z-index:10050;min-width:220px;max-width:280px;padding:var(--dcu-space-2) var(--dcu-space-3);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-xl);background:var(--dcu-tip-bg);box-shadow:var(--dcu-tip-shadow);color:var(--dcu-tip-primary);animation:dcu-tip-in var(--dcu-motion-enter-duration,150ms) ease}.dcu-wb-tip-workspace{width:316px;min-width:0;max-width:calc(100vw - 16px);padding:var(--dcu-space-2)}/* night2 surface-2 #2/#3：进出对齐 ZCode tooltip——150ms + 浏览器默认 ease；进 = fade + scale .95→1 + 起点横向 −8px（卡片锚在行右侧，同 data-[side=right]:slide-in-from-left-2），退 = 对称 150ms（data-closed:animate-out），退场期间卸载由 hover-shell 的 exit 定时器延迟 */@keyframes dcu-tip-in{from{opacity:0;transform:translateX(-8px) scale(.95)}to{opacity:1;transform:none}}.dcu-wb-tip[data-exit=true]{animation:dcu-tip-out var(--dcu-motion-exit-duration,150ms) ease forwards}@keyframes dcu-tip-out{to{opacity:0;transform:translateX(-8px) scale(.95)}}@media (prefers-reduced-motion:reduce){.dcu-wb-tip{animation:none}}.dcu-wb-tip-title{display:flex;align-items:center;gap:6px;min-width:0;min-height:20px;font-size:var(--dsw-font-size-base);line-height:20px;font-weight:500}.dcu-wb-tip-title-main{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-tip-pin{display:grid;place-items:center;flex:none;width:20px;height:20px;border:0;border-radius:var(--dsw-radius-sm);padding:0;background:transparent;color:var(--dcu-tip-tertiary);cursor:pointer}.dcu-wb-tip-pin:hover{background:var(--dcu-tip-hover,var(--dcu-sidebar-hover));color:var(--dcu-tip-primary)}.dcu-wb-tip-meta,.dcu-wb-tip-row{display:flex;align-items:center;gap:6px;min-width:0;margin-top:4px;color:var(--dcu-tip-secondary);font-size:var(--dsw-font-size-base);line-height:20px}.dcu-wb-tip-meta svg,.dcu-wb-tip-row svg{flex:none}.dcu-wb-tip-row>span:not(.dcu-wb-folder){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-tip-path{align-items:flex-start;margin-top:8px}.dcu-wb-tip-path-copy{min-width:0;overflow-wrap:anywhere;white-space:normal}.dcu-wb-tip-sep{height:1px;margin:8px 0 4px;background:var(--dcu-sidebar-border)}.dcu-wb-tip-edit{display:flex;align-items:center;gap:6px;width:100%;min-height:24px;border:0;padding:2px 0;background:transparent;color:var(--dcu-tip-primary);font:14px/20px var(--dsw-font-family);text-align:left;cursor:pointer}.dcu-wb-tip-edit svg{flex:none;color:var(--dcu-tip-secondary)}
.dcu-wb-session:has(.dcu-wb-pending){padding-right:112px}.dcu-wb-unread{position:absolute;left:var(--dcu-wb-dot-left);top:50%;width:6px;height:6px;margin:-3px 0 0;border-radius:50%;background:var(--dsw-alias-state-business-primary)}
.dcu-wb-pending{position:absolute;right:10px;top:50%;display:flex;align-items:center;max-width:88px;height:20px;margin:0;padding:0 8px;border-radius:var(--dsw-radius-full);transform:translateY(-50%);color:var(--dcu-state-success-text);background:var(--dcu-pending-pill-bg,transparent);font-size:var(--dsw-font-size-sm);font-weight:500;line-height:16px;white-space:nowrap} /* night2 surface-9 M1：胶囊 = ZCode 绿系药丸 h-5/rounded-full/px-2/12px/500，文字=--dcu-state-success-text（AA 档），底=--dcu-pending-pill-bg（success 14%/18% oklab 混透明，定义见 zcode-theme.ts 追加块）；absolute right:10px 是本仓既有定位架构，保持。 */.dcu-wb-pending-dot{flex:none;width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-success-primary)} /* 圆点已无真实渲染（session-tree M1 摘除），规则保留仅供 scripts/verify-a11y-and-overflow.mjs:265 夹具测量——该文件在落地铁律范围外，删除即门禁红。 */.dcu-wb-pending-label{min-width:0;overflow:hidden;text-overflow:ellipsis}
.dcu-wb-empty{padding:8px 12px;color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-base)} /* night2 surface-5 M4（12/8）+ night3 M3（14px/21px，layout 检查 :97 已同步 14/21） */
/* 三态外壳接管了排版与语义色（见 zcode-theme.ts 的 .dcu-state 段）。
   这里只保留侧栏需要的两件事：与上方内容的间距、以及「不再铺 12% 破坏性底色」——
   那层底色在 240px 窄栏里是一整块刺眼的红，且与契约第 4 条相抵触。 */
.dcu-wb-error{margin:4px 0;background:transparent}
.dcu-wb-rail{display:none}
.dcu-wb-rename-actions{display:flex;justify-content:flex-end;gap:8px}
.dcu-wb-delete-button.dcu-wb-delete-button{background:var(--dcu-state-error-fill);border-color:transparent;color:var(--dcu-state-error-foreground,#fff)!important;font-weight:500}.dcu-wb-delete-button.dcu-wb-delete-button:hover:not(:disabled){background:var(--dcu-state-error-fill-hover);border-color:transparent} /* night2 surface-12 M1：确认弹窗确认钮 = ZCode destructive 实心（confirmVariant:'destructive' 23/23，js@2057229/4881198/5014309/5015226）；配方同 archive-confirm.ts:42（error-fill 底 + error-foreground 白字，hover error-fill-hover），双写类名抬特异性压 DSH outline（.dcu-ctx-menu.dcu-ctx-menu 同先例）；最高优先级标记预算 1 处不增不减 */
.dcu-wb-delete-copy{margin:0;color:var(--dcu-sidebar-secondary);font-size:var(--dsw-font-size-caption);line-height:20px}
.dcu-wb-move-target{display:flex;min-width:0;align-items:center;gap:8px;margin-top:4px;color:var(--dcu-sidebar-primary);font:14px/20px var(--dsw-font-family)}.dcu-wb-move-target svg{flex:none;color:var(--dcu-sidebar-secondary)}.dcu-wb-move-target-copy{min-width:0}.dcu-wb-move-project,.dcu-wb-move-path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-move-path{color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-sm)}
.dcu-wb-rename-input{box-sizing:border-box;width:100%;height:36px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);padding:var(--dcu-space-2);outline:0;background:var(--dsw-alias-background-secondary);color:var(--dsw-alias-label-primary);font:14px/20px var(--dsw-font-family);caret-color:var(--dsw-alias-state-business-primary);transition:border-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),box-shadow var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
.dcu-wb-rename-input:hover{border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 32%,var(--dsw-alias-border-l2))}
.dcu-wb-rename-input:focus{border-color:var(--dsw-focus-ring-color,var(--dcu-focus));box-shadow:0 0 0 1px var(--dsw-focus-ring-color,var(--dcu-focus))}
`

/* 运行中指示器（2026-10-13 复刻 ZCode 原版，替代 1.2.1 的自绘弧）。
 *
 * 源 = 本地 ZCode 3.15.1，逐项对齐，不做再设计：
 *   · 图标：packages/ui/src/components/ui/spinner.tsx —— `LoaderIcon`（lucide-react 1.17.0，
 *     `default as Loader, default as LoaderIcon`，即 8 芒 loader 路径），本仓同名图标渲染一致；
 *   · 尺寸：同文件 `size-4` = 16px（viewBox 24，stroke-width 2）；
 *   · 动画：共享基元 `.dcu-spin`（主题层，1s linear infinite —— ZCode 的 --animate-spin 原文）；
 *   · 颜色：图标是 currentColor，色由使用处给——ZCode 侧栏两处用法均为
 *     `text-foreground-subtlest`（最弱前景）。本插件侧栏的同一档是 --dcu-sidebar-tertiary
 *     （ZCode 的 40% 中性灰在 #f0f0f0 上只有 2.32:1，本仓按侧栏底色重取为 AA 达标值，
 *      见 docs/KNOWN-ISSUES.md §3.1）。
 * reduced-motion 由 .dcu-spin 在主题层统一停静止帧（图标停在原角度、不消失）。 */
const runningStyles = `.dcu-wb-running{position:absolute;left:var(--dcu-wb-slot-left);top:50%;display:grid;place-items:center;flex:none;width:16px;height:20px;margin-top:-10px;border:0;background:transparent}.dcu-wb-running svg{display:block;width:14px;height:14px;color:var(--dcu-sidebar-tertiary)}`

const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-base);line-height:21px;font-weight:500;font-family:var(--dsw-font-family);letter-spacing:0;padding-left:0}.dcu-wb-section-caret{transition:opacity var(--dcu-wb-disclosure-duration) var(--dcu-wb-disclosure-ease),transform var(--dcu-wb-disclosure-duration) var(--dcu-wb-disclosure-ease)}.dcu-wb-section-head .dcu-wb-section-caret{position:static;left:auto;top:auto;opacity:.78}.dcu-wb-section-body,.dcu-wb-project-body,.dcu-wb-collection-body{display:block;min-height:0;height:auto;overflow:clip;opacity:1;transform:none;visibility:visible}.dcu-wb-section-body[data-open=false],.dcu-wb-project-body[data-open=false],.dcu-wb-collection-body[data-open=false]{display:block;height:0;opacity:0;transform:translateY(-2px);pointer-events:none}.dcu-wb-section-body[data-open=true]:has(.dcu-wb-drop),.dcu-wb-project-body[data-open=true]:has(.dcu-wb-drop),.dcu-wb-collection-body[data-open=true]:has(.dcu-wb-drop){overflow:visible}.dcu-wb-section-body[data-open=true]>div{animation:none}@media (prefers-reduced-motion:reduce){.dcu-wb-section-caret{transition:none}}.dcu-wb-project-title{font-size:var(--dsw-font-size-base);line-height:21px;font-weight:400;color:var(--dcu-sidebar-secondary)}.dcu-wb-session-title{font-size:var(--dsw-font-size-base);line-height:21px;font-weight:500;color:var(--dcu-sidebar-primary)}.dcu-wb-session.dcu-wb-selected .dcu-wb-session-title,.dcu-wb-session:hover .dcu-wb-session-title{color:var(--dcu-sidebar-primary)}.dcu-wb-empty{color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-base);line-height:21px}.dcu-wb-session.dcu-wb-selected .dcu-wb-session-time{color:var(--dcu-selected-secondary,var(--dcu-sidebar-secondary))}`

// 分组通过标题底带和字重区分层级；项目与会话保留原有胶囊位置和宽度。
// 空分组的下方另有 12px 组间距，用 14px/2px 内留白平衡两侧；空聊天缩小行高后补齐原高度。
const collectionLayoutStyles = `
.dcu-wb-tree{position:relative}
.dcu-wb-tree[data-drop-indicator=measured] .dcu-wb-drop::before,.dcu-wb-tree[data-drop-indicator=measured] .dcu-wb-group-order-drop::before{display:none}
.dcu-wb-drop-indicator{position:absolute;z-index:3;height:8px;pointer-events:none;color:var(--dsw-alias-state-business-primary)}
.dcu-wb-drop-indicator::before{content:"";position:absolute;left:6px;right:0;top:3px;height:2px;border-radius:var(--dsw-radius-full);background:currentColor}
.dcu-wb-drop-indicator::after{content:"";position:absolute;box-sizing:border-box;left:0;top:0;width:8px;height:8px;border:2px solid currentColor;border-radius:50%}
/* 2026-10-18（设计审计 P0-5）：组间留白 4 → 12px，让分组重新可读。
   实测缺陷：会话行节奏 34px（32 行高 + 2 margin），组间 32 + 4 + 0 = 36px，只差 2px，
   人眼读不出组边界。12px 后组间 44px / 组内 34px = 1.29 倍，分组在视网膜上成立。
   不加分隔线：240px 窄栏里一条横线会很吵，间距够用。
   ⚠ 选择器必须带 :has(> .dcu-wb-session) —— 去掉后规则会作用于**空项目**（本来就没有
   会话，等于给无内容的项目凭空加 12px），这是审计原文写错的地方。 */
.dcu-wb-project-body:has(>.dcu-wb-session)::after{content:"";display:block;height:12px;pointer-events:none}
.dcu-wb-section-body[data-open=true]:has(.dcu-wb-group-order-drop),.dcu-wb-section-body[data-open=true]:has(.dcu-wb-pin-end),.dcu-wb-section-body[data-open=true]:has(.dcu-wb-pin-start){overflow:visible}
.dcu-wb-collection-body{padding-left:0}
.dcu-wb-collection-body>.dcu-wb-group-member:first-child{padding-top:4px}
.dcu-wb-collection-body .dcu-wb-project-head{padding-left:8px}
.dcu-wb-collection-body>.dcu-wb-empty{padding:8px 34px 8px 34px} /* night7 R1：右内距 8→34px 补齐对称，ZCode 原类 px-8.5=34px 双侧 */
.dcu-wb-collection-body>.dcu-wb-empty,.dcu-wb-nochat{font-size:var(--dsw-font-size-base);line-height:21px;color:var(--dcu-sidebar-tertiary)} /* night3 surface-5 M3 已落：14px/21px（text-ui-base/21px，N1 活体 8/8 实测档）；M4 项目内 px-8.5=34px（活体探针双证）。layout 检查 :97 字面量已同步 */
.dcu-wb-nochat{padding:1px 8px 5px 40px}
/* P0-4：与会话文字同列（40px），保持「显示更多」贴着它展开的那一列。 */
.dcu-wb-session-more{display:flex;gap:4px;padding:2px 8px 2px 40px}
.dcu-wb-session-more button{height:28px;border:0;border-radius:var(--dsw-radius-lg);padding:0 8px;background:transparent;color:var(--dcu-sidebar-tertiary);font:13px/20px var(--dsw-font-family);cursor:pointer}
.dcu-wb-session-more button:hover{color:var(--dcu-sidebar-secondary)}
.dcu-wb-collection:has(+.dcu-wb-collection)>.dcu-wb-collection-body>.dcu-wb-empty,.dcu-wb-collection:has(+.dcu-wb-ungrouped)>.dcu-wb-collection-body>.dcu-wb-empty{padding-top:14px;padding-bottom:2px}
.dcu-wb-collection-body::before,.dcu-wb-group-member::after{display:none}
.dcu-wb-collections{gap:12px}
.dcu-wb-collections:has(>.dcu-wb-project){gap:0}
.dcu-wb-collection-head{min-height:32px}
.dcu-wb-collection-head:hover{background:var(--dcu-sidebar-hover)}
.dcu-wb-collection-head.dcu-wb-group-drop{background:var(--dcu-sidebar-hover)}
.dcu-wb-collection-head{background:color-mix(in srgb,var(--dcu-sidebar-hover) 55%,transparent)}
.dcu-wb-collection-label{gap:4px;min-height:32px;font-size:var(--dsw-font-size-base);font-weight:400}
.dcu-wb-collection-label .dcu-wb-section-caret{width:14px;height:14px;opacity:1;color:var(--dcu-sidebar-primary)}
.dcu-wb-collection-label .dcu-wb-section-caret svg{width:14px;height:14px}
.dcu-wb-collection-label .dcu-wb-section-caret svg path{stroke-width:2}
.dcu-wb-collection-count{flex:none;font-size:var(--dsw-font-size-sm);font-weight:500} /* night2 surface-9 M2：宽栏档字重随药丸升 500；原 padding-left:8px 是裸文字时代的右侧间隔 hack，药丸自带内距后保留会变成胶囊左内距（bg 内不对称），故移除——最窄间距场景（标题省略到底）依赖 margin-left:auto + 标题 ellipsis，与窄栏行为一致（ZCode 该处为 flex-1+gap-1=4px，本仓 0，已登记） */
.dcu-wb-ungrouped .dcu-wb-collection-label{color:var(--dcu-sidebar-secondary)}
.dcu-wb-collection-head:focus-within,.dcu-wb-collection-head:has(.dcu-wb-more[aria-expanded=true]){background:var(--dcu-sidebar-hover)}
.dcu-wb-workspace-move-drop>.dcu-wb-collection-head{background:transparent}
.dcu-wb-collection-label:focus-visible,.dcu-wb-project-head:focus-visible,.dcu-wb-session:focus-visible,.dcu-wb-section-label:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:-2px;border-radius:var(--dsw-radius-md)}
`

export const WORKSPACE_TREE_STYLE = stylesheet + runningStyles + typographyStyles + collectionLayoutStyles

function storage(): Storage | undefined {
  return browserStorage()
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

function optionalText(value: object, key: string): string | undefined {
  if (!(key in value)) return undefined
  const next = value[key as keyof typeof value]
  return typeof next === 'string' && next !== '' ? next : undefined
}

/** 插件自有的工作区树：复刻原生层级和拖拽行为，并在每个会话菜单中增加管理操作。 */
const noSubscription = () => () => {}
const noBindings = () => undefined
const emptyShortcutRows: readonly { id: string; aria?: string }[] = []
const noRows = () => emptyShortcutRows

export function CodexWorkspaceBrowser(props: CodexWorkspaceBrowserProps) {
  const snapshot = useSyncExternalStore(props.workspaceShortcuts?.subscribe ?? noSubscription, props.workspaceShortcuts?.getSnapshot ?? noBindings)
  const catalog = snapshot?.bindings?.hooks.shortcuts
  const bridgeShortcuts = useSyncExternalStore(catalog?.subscribe ?? noSubscription, catalog?.getSnapshot ?? noRows)
  // 官方入口可随插件启停变化；不可把恒定的空操作函数当作可用能力。
  const requestAddWorkspace = props.workspaceShortcuts ? snapshot?.bindings?.requestAddWorkspace : props.requestAddWorkspace
  const addWorkspaceShortcutAria = bridgeShortcuts.find(row => row.id === 'workspace.add')?.aria ?? props.addWorkspaceShortcutAria
  return <HoverShell><CodexWorkspaceTree {...props} requestAddWorkspace={requestAddWorkspace} addWorkspaceShortcutAria={addWorkspaceShortcutAria} /></HoverShell>
}

function CodexWorkspaceTree({ wide, useSessions, useSessionPendingInteraction, useSessionStatus, useWorkspaces, t, archiveSession, deleteSession, deleteWorkspace, forkSession, insertSessionBefore, insertWorkspaceBefore, moveSession, openPath, openSession, pinSession, unpinSession, renameSession, renameWorkspace, startSession, canDeleteSession, shortcuts, panelActive = false, requestAddWorkspace, addWorkspaceShortcutAria }: CodexWorkspaceBrowserProps) {
  const sessions = useSessions(state => state)
  const now = useSharedNow()
  const pendingInteractions = useHostPendingInteractions(useSessionPendingInteraction, useSessionStatus)
  const sessionStatus = useHostSessionStatus(useSessionStatus)
  const selectedId = visibleSelectedSessionId(sessions, panelActive)
  const workspaces = useWorkspaces(state => state)
  // 宿主命令目录：菜单键帽后缀与按钮 aria-keyshortcuts 的唯一来源（目录未就绪 = 无提示）。
  const shortcutOf = useShortcutLookup(shortcuts)
  const baselinesReady = workspaceBaselinesReady(workspaces, sessions)
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => readTreeExpansionState(storage(), WORKSPACE_EXPANSION_STORAGE_KEY))
  const [sessionWindows, setSessionWindows] = useState<Record<string, ProjectSessionWindowState>>({})
  const revealMoreSessions = (workspaceId: string) => {
    setSessionWindows(current => ({ ...current, [workspaceId]: nextProjectSessionWindow(current[workspaceId]) }))
  }
  const [pinnedWorkspaceIds, setPinnedWorkspaceIdsState] = useState(() => readPinnedWorkspaceIds(storage()))
  const initialWorkspaceGroups = useMemo(() => readWorkspaceGroupsCache(storage()), [])
  const [workspaceGroups, setWorkspaceGroupsState] = useState<WorkspaceGroup[]>(() => initialWorkspaceGroups.workspaceGroups)
  const pinnedWorkspaceIdsRef = useRef(pinnedWorkspaceIds)
  pinnedWorkspaceIdsRef.current = pinnedWorkspaceIds
  const workspaceGroupsRef = useRef(workspaceGroups)
  workspaceGroupsRef.current = workspaceGroups
  const workspaceGroupsPendingHostSyncRef = useRef(initialWorkspaceGroups.pendingHostSync)
  const pinnedHostSupportsWorkspaceGroupsRef = useRef(false)
  const pinnedHostHydratedRef = useRef(false)
  const pinnedHostDirtyRef = useRef(false)
  const pinnedHostSkipWriteRef = useRef<{ pinnedWorkspaceIds: string[]; workspaceGroups: WorkspaceGroup[] } | undefined>(undefined)
  const pinnedHostWriteRef = useRef<Promise<void>>(Promise.resolve())
  const [preferencesFailure, setPreferencesFailure] = useState<unknown>()
  const workspaceBaselineRef = useRef<{ ready: boolean; validIds: string[] }>({ ready: false, validIds: [] })
  workspaceBaselineRef.current = {
    ready: baselinesReady,
    validIds: workspaces.items.map(workspace => String(workspace.workspaceId)),
  }
  const queuePinnedHostWrite = (ids: readonly string[], groups: readonly WorkspaceGroup[]): void => {
    const snapshot = { pinnedWorkspaceIds: [...ids], workspaceGroups: groups.map(group => ({ ...group, workspaceIds: [...group.workspaceIds] })) }
    const pending = pinnedHostWriteRef.current.then(async () => {
      await writeHostWorkspacePreferences(snapshot.pinnedWorkspaceIds, snapshot.workspaceGroups)
      setPreferencesFailure(undefined)
      if (!pinnedHostSupportsWorkspaceGroupsRef.current) return
      if (!sameIds(pinnedWorkspaceIdsRef.current, snapshot.pinnedWorkspaceIds) || !sameWorkspaceGroups(workspaceGroupsRef.current, snapshot.workspaceGroups)) return
      workspaceGroupsPendingHostSyncRef.current = false
      saveWorkspaceGroupsCache(storage(), snapshot.workspaceGroups, false)
    })
    pinnedHostWriteRef.current = pending.catch(reason => { setPreferencesFailure(reason) })
  }
  const setPinnedWorkspaceIds = (update: string[] | ((current: string[]) => string[])): void => {
    pinnedHostDirtyRef.current = true
    const current = pinnedWorkspaceIdsRef.current
    const next = typeof update === 'function' ? update(current) : update
    pinnedWorkspaceIdsRef.current = next
    setPinnedWorkspaceIdsState(next)
  }
  const setWorkspaceGroups = (update: WorkspaceGroup[] | ((current: WorkspaceGroup[]) => WorkspaceGroup[])): void => {
    const current = workspaceGroupsRef.current
    const next = typeof update === 'function' ? update(current) : update
    // 校验失败不得标记为本地改动，否则会阻止尚未完成的 Host 初始化合并。
    pinnedHostDirtyRef.current = true
    workspaceGroupsPendingHostSyncRef.current = true
    workspaceGroupsRef.current = next
    setWorkspaceGroupsState(next)
  }
  const [unreadSessionIds, setUnreadSessionIds] = useState(() => readSessionIds(storage(), SESSION_UNREAD_STORAGE_KEY))
  const rowUnread = (id: string): boolean => sessionRowUnread(unreadSessionIds.includes(id), sessionStatus.get(id), selectedId === id)
  const rowRunning = (id: string, session?: { running?: boolean }): boolean => sessionIsRunning(session ?? sessions.byId[id as SessionId], sessionStatus.get(id))
  const previousSessionRunningRef = useRef<Record<string, boolean> | undefined>(undefined)
  const [menu, setMenu] = useState<MenuState>()
  const archiveConfirm = useArchiveConfirm(t)
  const [renameTarget, setRenameTarget] = useState<RenameTarget>()
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>()
  const [archiveWorkspaceTarget, setArchiveWorkspaceTarget] = useState<ArchiveWorkspaceTarget>()
  const [sessionMoveTarget, setSessionMoveTarget] = useState<SessionMoveTarget>()
  const { showTip: publishTip, hideTip, dismissTip, isShowing } = useHoverDispatch()
  const showTip = (tip: HoverCardTip, options?: { immediate?: boolean }): void => {
    if (menu !== undefined) return
    publishTip(tip, options)
  }
  const [renameDraft, setRenameDraft] = useState('')
  const [busy, setBusy] = useState<string>()
  const busyRef = useRef<string | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [workspaceDragId, setWorkspaceDragId] = useState<string>()
  const [workspaceDropTarget, setWorkspaceDropTargetState] = useState<WorkspaceDropTarget>()
  const [workspaceGroupDragId, setWorkspaceGroupDragId] = useState<string>()
  const [workspaceGroupDropTarget, setWorkspaceGroupDropTargetState] = useState<WorkspaceGroupDropTarget>()
  const setWorkspaceGroupDropTarget = (target: WorkspaceGroupDropTarget | undefined): void => {
    setWorkspaceGroupDropTargetState(current => {
      if (current === undefined || target === undefined) return current === target ? current : target
      return current.beforeId === target.beforeId ? current : target
    })
  }
  const workspaceDropTargetRef = useRef<WorkspaceDropTarget | undefined>(undefined)
  const setWorkspaceDropTarget = (target: WorkspaceDropTarget | undefined): void => {
    // dragover 与 drop 可能发生在 React 提交 state 之前；ref 保证松手时读取到最后一个蓝线落点。
    if (sameWorkspaceDropTarget(workspaceDropTargetRef.current, target)) return
    workspaceDropTargetRef.current = target
    setWorkspaceDropTargetState(target)
  }
  const [headerMenu, setHeaderMenu] = useState<{ id: string; getRect: () => DOMRect }>()
  const headerMenuRef = useRef<{ id: string; getRect: () => DOMRect } | undefined>(undefined)
  headerMenuRef.current = headerMenu
  // 记录“pointerdown 时顶栏菜单还开着”的时刻，供 onMenu 判断这次点击是否为再次点击关闭
  const headerMenuPointerAt = useRef(0)
  const [sessionDrag, setSessionDrag] = useState<{ sessionId: string; workspaceId: string }>()
  const [sessionDropTarget, setSessionDropTarget] = useState<SessionDropTarget>()
  const [createGroupOpen, setCreateGroupOpen] = useState(false)
  const [groupTitleDraft, setGroupTitleDraft] = useState('')
  const [deleteGroupId, setDeleteGroupId] = useState<string>()
  const [groupMenuId, setGroupMenuId] = useState<string>()
  const [renameGroupId, setRenameGroupId] = useState<string>()
  const [renameGroupDraft, setRenameGroupDraft] = useState('')
  const [renameGroupError, setRenameGroupError] = useState<string>()
  const groupActionTriggerRef = useRef<HTMLButtonElement | undefined>(undefined)
  const projectsSectionButtonRef = useRef<HTMLButtonElement>(null)
  const lastRevealedSessionIdRef = useRef<string | undefined>(undefined)
  const pendingRevealScrollRef = useRef(false)

  useEffect(() => { writeTreeExpansionState(storage(), WORKSPACE_EXPANSION_STORAGE_KEY, expanded) }, [expanded])

  useEffect(() => {
    savePinnedWorkspaceIds(storage(), pinnedWorkspaceIds)
    saveWorkspaceGroupsCache(storage(), workspaceGroups, workspaceGroupsPendingHostSyncRef.current)
    if (!pinnedHostHydratedRef.current) return
    const skippedHydration = pinnedHostSkipWriteRef.current
    pinnedHostSkipWriteRef.current = undefined
    if (skippedHydration !== undefined && sameIds(skippedHydration.pinnedWorkspaceIds, pinnedWorkspaceIds) && sameWorkspaceGroups(skippedHydration.workspaceGroups, workspaceGroups)) {
      return
    }
    queuePinnedHostWrite(pinnedWorkspaceIds, workspaceGroups)
  }, [pinnedWorkspaceIds, workspaceGroups])
  useEffect(() => {
    let alive = true
    const local = { pinnedWorkspaceIds: [...pinnedWorkspaceIdsRef.current], workspaceGroups: workspaceGroupsRef.current }
    void readHostPinnedWorkspaceIds().then(host => {
      if (!alive) return
      const dirty = pinnedHostDirtyRef.current
        ? { pinnedWorkspaceIds: pinnedWorkspaceIdsRef.current, workspaceGroups: workspaceGroupsRef.current }
        : undefined
      const hydration = resolveWorkspacePreferencesHydration(local, host, dirty, workspaceGroupsPendingHostSyncRef.current)
      const baseline = workspaceBaselineRef.current
      const ids = baseline.ready ? prunePinnedWorkspaceIds(hydration.pinnedWorkspaceIds, baseline.validIds) : hydration.pinnedWorkspaceIds
      const groups = baseline.ready ? pruneWorkspaceGroups(hydration.workspaceGroups, baseline.validIds) : hydration.workspaceGroups
      const writeHost = hydration.writeHost || !sameIds(ids, hydration.pinnedWorkspaceIds) || !sameWorkspaceGroups(groups, hydration.workspaceGroups)
      pinnedHostSupportsWorkspaceGroupsRef.current = host.workspaceGroupsSupported !== false
      workspaceGroupsPendingHostSyncRef.current = workspaceGroupsPendingHostSyncRef.current
        || (host.workspaceGroupsSupported === false && groups.length > 0)
        || (!host.exists && local.workspaceGroups.length > 0)
      pinnedHostHydratedRef.current = true
      if (!sameIds(pinnedWorkspaceIdsRef.current, ids) || !sameWorkspaceGroups(workspaceGroupsRef.current, groups)) {
        // 只跳过这一份 hydration 快照；若用户紧接着操作，新的状态仍必须写回 Host。
        pinnedHostSkipWriteRef.current = { pinnedWorkspaceIds: [...ids], workspaceGroups: groups }
        pinnedWorkspaceIdsRef.current = ids
        workspaceGroupsRef.current = groups
        setPinnedWorkspaceIdsState(ids)
        setWorkspaceGroupsState(groups)
      }
      savePinnedWorkspaceIds(storage(), ids)
      if (writeHost) queuePinnedHostWrite(ids, groups)
    }).catch(reason => {
      if (!alive) return
      setPreferencesFailure(reason)
      // 旧 Host 或临时不可用时保留当前 origin 的缓存；下次加载再尝试迁移。
      pinnedHostHydratedRef.current = true
    })
    return () => { alive = false }
  }, [])
  useEffect(() => { writeSessionIds(storage(), SESSION_UNREAD_STORAGE_KEY, unreadSessionIds) }, [unreadSessionIds])
  useEffect(() => {
    // Host 可能在 workspace.list 完成前先送来单条 frame；非空不代表完整，必须等双基线 ready。
    // 否则临时列表会把已保存的置顶过滤为空，再由持久化 effect 永久写回空数组。
    if (!baselinesReady) return
    const validIds = workspaces.items.map(workspace => String(workspace.workspaceId))
    const nextPinned = prunePinnedWorkspaceIds(pinnedWorkspaceIdsRef.current, validIds)
    const nextGroups = pruneWorkspaceGroups(workspaceGroupsRef.current, validIds)
    if (!sameIds(pinnedWorkspaceIdsRef.current, nextPinned)) {
      pinnedWorkspaceIdsRef.current = nextPinned
      setPinnedWorkspaceIdsState(nextPinned)
    }
    if (!sameWorkspaceGroups(workspaceGroupsRef.current, nextGroups)) {
      workspaceGroupsRef.current = nextGroups
      setWorkspaceGroupsState(nextGroups)
    }
  }, [baselinesReady, workspaces.items])
  useEffect(() => {
    if (selectedId !== undefined) setUnreadSessionIds(ids => ids.filter(id => id !== selectedId))
  }, [selectedId])
  useEffect(() => {
    const next = sessionRunningFlags(sessions.byId, sessionStatus)
    const previous = previousSessionRunningRef.current
    previousSessionRunningRef.current = next
    if (previous === undefined) return
    const completed = completedBackgroundSessionIds(previous, next, selectedId)
    if (completed.length > 0) setUnreadSessionIds(ids => [...completed, ...ids.filter(id => !completed.includes(id))])
  }, [selectedId, sessionStatus, sessions.byId])
  const groups = useMemo(() => {
    const archived = workspaces.archivedSessionIds
    // 置顶会话排在未置顶之前（宿主 API 语义），与快捷键（上/下一个会话）共用同一助手。
    const visible = (ids: readonly string[]) => pinnedFirstSessionIds(visibleSessionIds(ids, sessions.byId, archived), workspaces.pinnedSessionIds)
    const items = workspaces.items.map(workspace => ({ ...workspace, visibleIds: visible(workspace.sessionIds) }))
    return { items }
  }, [sessions.byId, sessions.ids, workspaces.archivedSessionIds, workspaces.items, workspaces.pinnedSessionIds])
  // 置顶是宿主的工作区账户级能力：旧宿主没有 pinSession / pinnedSessionIds 时整条呈现链缺席
  // （不渲染行首按钮、菜单无置顶项、排序不变），与插件其余能力探测同一策略。
  const pinCapable = pinSession !== undefined && unpinSession !== undefined
  const pinnedSet = useMemo(() => new Set<string>(workspaces.pinnedSessionIds ?? []), [workspaces.pinnedSessionIds])
  const togglePin = (sessionId: string): void => {
    if (pinSession === undefined || unpinSession === undefined) return
    void run('pin', () => (pinnedSet.has(sessionId) ? unpinSession(sessionId as SessionId) : pinSession(sessionId as SessionId)))
  }
  const sourceWorkspaceIdForSession = (sessionId: string): string | undefined => {
    if (sessionDrag?.sessionId === sessionId && sessionDrag.workspaceId !== '') return sessionDrag.workspaceId
    const source = groups.items.find(workspace => workspace.sessionIds.some(id => String(id) === sessionId))
    return source === undefined ? undefined : String(source.workspaceId)
  }

  // 记录“pointerdown 时顶栏菜单还开着”的时刻：菜单打开时点击三点按钮，宿主 Menu 会在
  // pointerdown 阶段先关闭菜单，随后 click 再派发事件；若不区分，click 会把菜单立即重开。
  useEffect(() => {
    const onPointerDown = (): void => {
      if (headerMenuRef.current !== undefined) headerMenuPointerAt.current = performance.now()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => { window.removeEventListener('pointerdown', onPointerDown, true) }
  }, [])

  useEffect(() => {
    const onProject = (event: Event): void => {
      const detail = (event as CustomEvent<HeaderAnchorDetail>).detail
      const current = selectedId
      const workspace = groups.items.find(item => current !== undefined && item.visibleIds.includes(String(current)))
      if (workspace === undefined || detail === undefined) return
      if (detail.toggle === true && isShowing('workspace', workspace.workspaceId)) {
        dismissTip()
        return
      }
      showTip({ kind: 'workspace', id: workspace.workspaceId, title: workspace.title, path: workspace.path, count: workspace.visibleIds.length, unreadCount: workspace.visibleIds.filter(id => rowUnread(String(id))).length, pinned: pinnedWorkspaceIds.includes(String(workspace.workspaceId)), left: detail.left, top: detail.top }, { immediate: true })
    }
    const onMenu = (event: Event): void => {
      const detail = (event as CustomEvent<HeaderAnchorDetail>).detail
      const current = selectedId
      if (current === undefined || detail === undefined) return
      dismissTip()
      // 500ms 内有一次“菜单开着时”的 pointerdown：这次点击是再次点击关闭，不再重开
      if (performance.now() - headerMenuPointerAt.current < 500) {
        headerMenuPointerAt.current = 0
        setHeaderMenu(undefined)
        return
      }
      setHeaderMenu({ id: current, getRect: detail.getRect })
    }
    window.addEventListener(HEADER_PROJECT_TIP_EVENT, onProject)
    window.addEventListener(HEADER_SESSION_MENU_EVENT, onMenu)
    return () => {
      window.removeEventListener(HEADER_PROJECT_TIP_EVENT, onProject)
      window.removeEventListener(HEADER_SESSION_MENU_EVENT, onMenu)
    }
  }, [groups.items, menu, pinnedWorkspaceIds, selectedId, unreadSessionIds])

  const projectPinned = (id: WorkspaceId | string): boolean => pinnedWorkspaceIds.includes(String(id))
  const pinnedGroups = orderByIds(groups.items, pinnedWorkspaceIds, workspace => String(workspace.workspaceId))
  const regularGroups = groups.items.filter(workspace => !projectPinned(workspace.workspaceId))
  const pinDragActive = workspaceDragId !== undefined
  const pinnedGroupIds = pinnedGroups.map(workspace => String(workspace.workspaceId))
  const regularGroupIds = regularGroups.map(workspace => String(workspace.workspaceId))
  const groupedIds = new Set(groupedWorkspaceIds(workspaceGroups))
  const workspaceGroupIds = workspaceGroups.map(group => group.id)
  const ungroupedGroups = regularGroups.filter(workspace => !groupedIds.has(String(workspace.workspaceId)))
  const ungroupedGroupIds = ungroupedGroups.map(workspace => String(workspace.workspaceId))
  const workspaceById = new Map(regularGroups.map(workspace => [String(workspace.workspaceId), workspace]))
  const pinnedHeaderDrop = workspaceDropTarget?.zone === 'pinned' && workspaceDropTarget.beforeId === pinnedGroupIds[0]
    ? pinnedHeaderDropIndicator(pinnedGroupIds)
    : undefined
  const assignedIds = workspaces.items.flatMap(workspace => workspace.sessionIds.map(id => String(id)))
  // 2026-10-17：这段「未分组会话全序」此前是裸计算，**每次渲染都重算**。
  // 它要遍历全部会话 + 一次 O(n log n) 排序 + 两次 Set 构造，成本随会话数线性增长：
  //   200 会话 0.038ms / 1000 0.073ms / 5000 0.371ms / 50000 5.029ms（实测）
  // 正常规模下确实可忽略，但这是「长上下文越用越慢」里**唯一能量化到插件头上**的一处，
  // 且 memo 化零风险（纯函数、只依赖这四个输入）。
  //
  // 依赖项说明：assignedIds 由 workspaces.items 派生，一并列出以保证刷新；
  // sessions.byId / sessions.ids 是宿主快照，变化时才需要重排。
  const recentIds = useMemo(
    () => pinnedFirstSessionIds(
      ungroupedSessionIds(
        sessions.ids ?? Object.keys(sessions.byId),
        sessions.byId,
        assignedIds,
        workspaces.archivedSessionIds,
      ).sort((left, right) => (sessions.byId[right as SessionId]?.updatedAt ?? 0) - (sessions.byId[left as SessionId]?.updatedAt ?? 0)),
      workspaces.pinnedSessionIds,
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- assignedIds 由 workspaces.items 派生
    [sessions.ids, sessions.byId, workspaces.items, workspaces.archivedSessionIds, workspaces.pinnedSessionIds],
  )
  const run = async (key: string, action: () => Promise<unknown>): Promise<void> => {
    if (busyRef.current !== undefined) return
    busyRef.current = key
    setBusy(key)
    setError(undefined)
    try { await action(); setMenu(undefined) } catch (reason) { setError(userErrorText(reason, t)) } finally { busyRef.current = undefined; setBusy(undefined) }
  }
  const beginRename = (kind: NonNullable<RenameTarget>['kind'], id: string, title: string): void => { setRenameTarget({ kind, id, title }); setRenameDraft(title); setMenu(undefined) }
  const submitRename = (): void => {
    if (renameTarget === undefined || renameDraft.trim() === '') return
    void run('rename', async () => {
      if (renameTarget.kind === 'workspace') await renameWorkspace(renameTarget.id as WorkspaceId, renameDraft.trim())
      else await renameSession(renameTarget.id as SessionId, renameDraft.trim())
      setRenameTarget(undefined)
    })
  }
  const submitDelete = (): void => {
    if (deleteTarget === undefined) return
    const target = deleteTarget
    const operation = target.kind === 'session' ? 'delete-session' : 'delete-workspace'
    void run(operation, async () => {
      if (target.kind === 'session') {
        await deleteSession(target.id as SessionId)
        setUnreadSessionIds(ids => ids.filter(id => id !== target.id))
      } else {
        await deleteWorkspace(target.id as WorkspaceId)
        setPinnedWorkspaceIds(ids => ids.filter(id => id !== target.id))
      }
      setDeleteTarget(undefined)
    })
  }
  const submitArchiveWorkspace = (): void => {
    if (archiveWorkspaceTarget === undefined) return
    const target = archiveWorkspaceTarget
    void run('archive-workspace', async () => {
      await archiveWorkspaceSessions(target.sessionIds, sessionId => archiveSession(sessionId as SessionId))
      setUnreadSessionIds(ids => ids.filter(id => !target.sessionIds.includes(id)))
      setArchiveWorkspaceTarget(undefined)
    })
  }
  const copy = (value: string | undefined): void => {
    if (value === undefined || value === '') return
    void run('copy', async () => { await writeClipboard(value) })
  }
  const openPathImmediately = (path: string): void => {
    // 系统窗口的首次创建可能需要片刻；先收起菜单，避免点击后看起来毫无响应。
    setMenu(undefined)
    setHeaderMenu(undefined)
    void run('open-path', () => openPath(path))
  }
  const toggleGroup = (key: string, defaultOpen = true): void => {
    setExpanded(current => ({ ...current, [key]: !(current[key] ?? defaultOpen) }))
  }
  const toggleProject = (expandKey: string, id: string): void => {
    const open = expanded[expandKey] ?? true
    if (open) setSessionWindows(current => ({ ...current, [id]: collapseProjectSessionWindow() }))
    toggleGroup(expandKey, true)
  }
  const submitCreateGroup = (): void => {
    if (groupTitleDraft.trim() === '') return
    try {
      setWorkspaceGroups(current => createWorkspaceGroup(current, { id: newWorkspaceGroupId(), title: groupTitleDraft }))
      setCreateGroupOpen(false)
      setGroupTitleDraft('')
    } catch (reason) {
      setError(userErrorText(reason, t))
    }
  }
  const closeRenameGroup = (): void => {
    setRenameGroupId(undefined)
    setRenameGroupDraft('')
    setRenameGroupError(undefined)
    const trigger = groupActionTriggerRef.current
    const focusTarget = trigger?.isConnected ? trigger : projectsSectionButtonRef.current
    groupActionTriggerRef.current = undefined
    focusTarget?.focus()
  }
  const submitRenameGroup = (): void => {
    if (renameGroupId === undefined || renameGroupDraft.trim() === '') return
    if (workspaceGroupsRef.current.find(group => group.id === renameGroupId)?.title === renameGroupDraft.trim()) { closeRenameGroup(); return }
    try {
      setWorkspaceGroups(current => renameWorkspaceGroup(current, renameGroupId, renameGroupDraft))
      closeRenameGroup()
    } catch (reason) {
      setRenameGroupError(userErrorText(reason, t))
    }
  }
  const sectionOpen = (id: 'pinned' | 'projects' | 'recent'): boolean => expanded[`section:${id}`] ?? true
  const toggleSection = (id: 'pinned' | 'projects' | 'recent'): void => {
    setExpanded(current => ({ ...current, [`section:${id}`]: !(current[`section:${id}`] ?? true) }))
  }
  const workspaceGroupIdFor = (workspaceId: string): string | undefined => workspaceGroups.find(group => group.workspaceIds.includes(workspaceId))?.id
  const moveWorkspaceToGroup = (workspaceId: string, groupId?: string): void => {
    setWorkspaceGroups(current => assignWorkspaceToGroup(current, workspaceId, groupId))
    if (pinnedWorkspaceIdsRef.current.includes(workspaceId)) {
      setPinnedWorkspaceIds(ids => ids.filter(id => id !== workspaceId))
    }
  }
  const projectMenu = (workspace: (typeof groups.items)[number]): MenuEntry[] => {
    const workspaceId = String(workspace.workspaceId)
    const moveTargets = workspaceGroupMoveTargets(workspaceGroups, workspaceId).map(target => ({
      id: workspaceGroupMoveActionId(target.groupId),
      label: target.title ?? t('workspace.removeFromGroup'),
      icon: <ZIconFolder size={16} />,
    }))
    return [
      { id: 'pin', label: t(projectPinned(workspace.workspaceId) ? 'workspace.unpin' : 'workspace.pin'), icon: <PinIcon /> },
      { id: 'rename', label: t('workspace.rename'), icon: <ZIconRename size={16} /> },
      { type: 'separator', id: 'project-main-separator' },
      { id: 'moveToGroup', label: t('workspace.moveToGroup'), icon: <ZIconFolder size={16} />, disabled: moveTargets.length === 0, submenu: moveTargets },
      { id: 'openPath', label: t('workspace.openPath'), icon: <ZIconFolderOpen size={16} /> },
      { type: 'separator', id: 'project-archive-separator' },
      { id: 'archiveWorkspace', label: t('workspace.archive'), icon: <ZIconArchive size={16} />, disabled: workspace.visibleIds.length === 0 },
      { type: 'separator', id: 'project-delete-separator' },
      { id: 'delete', label: t('workspace.delete'), icon: <ZIconDelete size={16} />, danger: true },
    ]
  }
  const handleProjectMenuAction = (workspace: (typeof groups.items)[number], id: string): void => {
    if (busy !== undefined) return
    const workspaceId = String(workspace.workspaceId)
    const targetGroup = workspaceGroups.find(group => id === workspaceGroupMoveActionId(group.id))
    if (targetGroup !== undefined || id === workspaceGroupMoveActionId()) {
      moveWorkspaceToGroup(workspaceId, targetGroup?.id)
      setMenu(undefined)
      return
    }
    if (id === 'rename') beginRename('workspace', workspace.workspaceId, workspace.title)
    if (id === 'pin') { setPinnedWorkspaceIds(ids => togglePinnedWorkspace(ids, workspace.workspaceId)); setMenu(undefined) }
    if (id === 'archiveWorkspace') { setArchiveWorkspaceTarget({ id: workspaceId, title: workspace.title, sessionIds: [...workspace.visibleIds] }); setError(undefined); setMenu(undefined) }
    if (id === 'openPath') openPathImmediately(workspace.path)
    if (id === 'delete') { setDeleteTarget({ id: workspace.workspaceId, kind: 'workspace', title: workspace.title }); setError(undefined); setMenu(undefined) }
  }
  const canDelete = canDeleteSession?.() === true
  const sessionMenu = (sessionId: string, path: string | undefined): MenuEntry[] => sessionMenuItems(t, {
    unread: rowUnread(sessionId),
    path,
    includePath: true,
    moveTargets: sessionMoveTargets(groups.items, sessionId).map(target => ({ ...target, id: moveSessionActionId(target.id) })),
    canDelete: canDelete,
    // 置顶项只在宿主提供 pin 能力时出现（旧宿主无此菜单行）。
    pinned: pinCapable ? pinnedSet.has(sessionId) : undefined,
    // 重命名/归档/继续的键帽后缀取自宿主命令目录（session.rename / session.archive / session.fork）。
    shortcutOf,
  })
  const requestSessionMove = (sessionId: string, targetWorkspaceId: string): void => {
    const targetWorkspace = groups.items.find(workspace => String(workspace.workspaceId) === targetWorkspaceId)
    const session = sessions.byId[sessionId as SessionId]
    if (targetWorkspace === undefined || session === undefined) {
      setError(t('sessions.moveNotFound'))
      return
    }
    setMenu(undefined)
    setHeaderMenu(undefined)
    setError(undefined)
    setSessionMoveTarget({
      sessionId,
      sessionTitle: session.displayTitle,
      targetWorkspaceId,
      targetWorkspaceTitle: targetWorkspace.title,
      targetPath: targetWorkspace.path,
    })
  }
  const runSessionMoveAction = (action: string, sessionId: string): boolean => {
    const targetWorkspaceId = parseMoveSessionActionId(action)
    if (targetWorkspaceId === undefined) return false
    requestSessionMove(sessionId, targetWorkspaceId)
    return true
  }
  const submitSessionMove = (): void => {
    const target = sessionMoveTarget
    if (target === undefined) return
    void run('session-move', async () => {
      const nextExpanded = expandedForSessionMove(expanded, {
        workspaceId: target.targetWorkspaceId,
        pinned: projectPinned(target.targetWorkspaceId),
        groupId: workspaceGroupIdFor(target.targetWorkspaceId),
        hasGroups: workspaceGroups.length > 0,
      })
      setExpanded(nextExpanded)
      writeTreeExpansionState(storage(), WORKSPACE_EXPANSION_STORAGE_KEY, nextExpanded)
      await moveSession(target.sessionId as SessionId, target.targetWorkspaceId as WorkspaceId)
      setSessionMoveTarget(undefined)
    })
  }
  const pinWorkspaceAt = (id: string, beforeId?: string): void => { setPinnedWorkspaceIds(ids => insertPinnedWorkspace(ids, id, beforeId)) }
  const renderGroup = (workspace: (typeof groups.items)[number], zone: 'pinned' | 'projects') => {
    const expandKey = zone === 'pinned' ? `pin:${workspace.workspaceId}` : String(workspace.workspaceId)
    const isExpanded = expanded[expandKey] ?? true
    const currentSessionId = selectedId
    const folder = projectFolderPresentation(isExpanded, workspace.visibleIds.some(id => id === currentSessionId))
    const shownIds = workspace.visibleIds
    const menuOpen = menu?.type === 'workspace' && menu.id === workspace.workspaceId
    const menuAt = menuOpen && menu.x !== undefined && menu.y !== undefined ? { x: menu.x, y: menu.y } : undefined
    const isPinnedHeaderDrop = zone === 'pinned' && pinnedHeaderDrop?.kind === 'workspace' && pinnedHeaderDrop.workspaceId === String(workspace.workspaceId)
    const workspaceId = String(workspace.workspaceId)
    const sessionWindow = projectSessionWindow(shownIds, sessionWindows[workspaceId] ?? { expanded: false, page: 1 }, currentSessionId !== undefined && shownIds.includes(currentSessionId) ? currentSessionId : undefined)
    const renderedIds = sessionWindow.ids
    const dropAfterSessionId = sessionDropTarget?.workspaceId === workspaceId && sessionDropTarget.ontoProject !== true
      ? sessionDropAfterRowId(sessionDropTarget, renderedIds)
      : undefined
    const zoneIds = zone === 'pinned' ? pinnedGroupIds : regularGroupIds
    const dropsBefore = workspaceDropTarget?.zone === zone && workspaceDropTarget.beforeId === workspaceId
    // 置顶末尾已有独立 pin-end 指示器；项目组再画一次会形成截图中的两条平行蓝线。
    const dropsAfterLast = zone === 'projects' && workspaceDropTarget?.zone === zone && workspaceDropTarget.beforeId === undefined && zoneIds[zoneIds.length - 1] === workspaceId
    const projectSessionDrop = sessionDropTarget?.workspaceId === workspaceId && sessionDropTarget.ontoProject === true
    const projectSessionMoveDrop = projectSessionDrop && sessionDropTarget.crossWorkspace === true
    const handleProjectDragOver = (event: DragEvent<HTMLDivElement>): void => {
      const draggedWorkspace = readWorkspaceDrag(event.dataTransfer, workspaceDragId)
      if (draggedWorkspace !== undefined) {
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = 'move'
        const rect = event.currentTarget.getBoundingClientRect()
        const beforeId = reorderDropBeforeId(zoneIds, draggedWorkspace, workspaceId, event.clientY > rect.top + rect.height / 2)
        setSessionDropTarget(undefined)
        setWorkspaceDropTarget(beforeId === null ? undefined : { zone, beforeId })
        return
      }
      const draggedSessionId = readSessionDrag(event.dataTransfer, sessionDrag?.sessionId)
      if (draggedSessionId === undefined) return
      event.preventDefault()
      event.stopPropagation()
      event.dataTransfer.dropEffect = 'move'
      const action = sessionDropAction(sourceWorkspaceIdForSession(draggedSessionId), workspaceId)
      setWorkspaceDropTarget(undefined)
      setSessionDropTarget({ workspaceId, beforeId: action === 'reorder' ? shownIds[0] : undefined, ontoProject: true, crossWorkspace: action === 'move' })
    }
    const handleProjectDrop = (event: DragEvent<HTMLDivElement>): void => {
      const draggedWorkspace = readWorkspaceDrag(event.dataTransfer, workspaceDragId)
      if (draggedWorkspace !== undefined) {
        event.preventDefault()
        event.stopPropagation()
        const rect = event.currentTarget.getBoundingClientRect()
        const beforeId = reorderDropBeforeId(zoneIds, draggedWorkspace, workspaceId, event.clientY > rect.top + rect.height / 2)
        setWorkspaceDragId(undefined)
        setWorkspaceDropTarget(undefined)
        if (beforeId === null) return
        if (zone === 'pinned') { pinWorkspaceAt(draggedWorkspace, beforeId); return }
        const hostIds = groups.items.map(item => String(item.workspaceId))
        if (moveBefore(hostIds, draggedWorkspace, beforeId).some((id, index) => id !== hostIds[index])) {
          void run('workspace-order', () => insertWorkspaceBefore(draggedWorkspace as WorkspaceId, beforeId as WorkspaceId | undefined))
        }
        return
      }
      const draggedSessionId = readSessionDrag(event.dataTransfer, sessionDrag?.sessionId)
      if (draggedSessionId === undefined) return
      event.preventDefault()
      event.stopPropagation()
      const action = sessionDropAction(sourceWorkspaceIdForSession(draggedSessionId), workspaceId)
      setSessionDrag(undefined)
      setSessionDropTarget(undefined)
      setWorkspaceDropTarget(undefined)
      if (action === 'move') {
        requestSessionMove(draggedSessionId, workspaceId)
        return
      }
      void run('session-order', () => insertSessionBefore(workspace.workspaceId, draggedSessionId as SessionId, shownIds[0] as SessionId | undefined))
    }
    return <div className={`dcu-wb-project${isPinnedHeaderDrop || dropsBefore ? ' dcu-wb-drop' : ''}${dropsAfterLast ? ' dcu-wb-drop dcu-wb-drop-after' : ''}${projectSessionDrop ? ' dcu-wb-session-drop' : ''}${projectSessionMoveDrop ? ' dcu-wb-session-move-drop' : ''}`} key={workspace.workspaceId} onDragOver={handleProjectDragOver} onDragLeave={(event) => { if (event.currentTarget.contains(event.relatedTarget as Node)) return; setWorkspaceDropTarget(undefined); setSessionDropTarget(undefined) }} onDrop={handleProjectDrop}>
      <div className={`dcu-wb-project-head${menuOpen ? ' dcu-wb-menu-open' : ''}${workspaceDragId === workspaceId ? ' dcu-wb-dragging' : ''}`} role="treeitem" aria-expanded={isExpanded} draggable onDragStart={(event) => { event.stopPropagation(); setSessionDrag(undefined); setSessionDropTarget(undefined); setWorkspaceGroupDragId(undefined); setWorkspaceGroupDropTarget(undefined); writeWorkspaceDrag(event.dataTransfer, workspaceId, workspace.title); setDragPreview(event.dataTransfer, workspace.title, event.currentTarget.querySelector('.dcu-wb-folder')); setWorkspaceDragId(workspaceId) }} onDragEnd={() => { setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); setWorkspaceGroupDropTarget(undefined) }} onClick={() => { toggleProject(expandKey, workspaceId) }} onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); dismissTip(); setMenu({ id: workspace.workspaceId, type: 'workspace', x: event.clientX, y: event.clientY }) }} onMouseEnter={(event) => { const box = hoverCardAnchor(event.currentTarget.getBoundingClientRect()); showTip({ kind: 'workspace', id: workspace.workspaceId, title: workspace.title, path: workspace.path, count: workspace.visibleIds.length, unreadCount: workspace.visibleIds.filter(id => rowUnread(String(id))).length, pinned: projectPinned(workspace.workspaceId), left: box.left, top: box.top }) }} onMouseLeave={hideTip} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleProject(expandKey, workspaceId) } }}>
        <span className={`dcu-wb-folder${folder.current ? ' dcu-wb-folder-current' : ''}`} onClick={(event) => { event.stopPropagation(); const box = hoverCardAnchor(event.currentTarget.getBoundingClientRect()); if (isShowing('workspace', workspace.workspaceId)) { dismissTip(); return } showTip({ kind: 'workspace', id: workspace.workspaceId, title: workspace.title, path: workspace.path, count: workspace.visibleIds.length, unreadCount: workspace.visibleIds.filter(id => rowUnread(String(id))).length, pinned: projectPinned(workspace.workspaceId), left: box.left, top: box.top }, { immediate: true }) }}>{folder.open ? folder.current ? <ZIconFolderOpen size={16} strokeWidth={1.5} /> : <ZIconFolderOpen size={16} strokeWidth={1.5} /> : <ZIconFolder size={16} strokeWidth={1.5} />}</span><span className="dcu-wb-project-title">{workspace.title}</span><span className="dcu-wb-actions">{menuAt !== undefined && <button type="button" className="dcu-wb-more" aria-label={t('workspace.actions', { name: workspace.title })} onClick={(event) => { event.stopPropagation(); dismissTip(); setMenu(current => current?.id === workspace.workspaceId && current?.type === 'workspace' ? undefined : { id: workspace.workspaceId, type: 'workspace' }) }}><ZIconMore size={16} /></button>}<Menu open={menuOpen} onClose={() => { setMenu(undefined) }} items={projectMenu(workspace)} onSelect={(id) => { handleProjectMenuAction(workspace, id) }} portal dense listClassName="dcu-ctx-menu" getAnchorRect={menuAt === undefined ? undefined : () => pointerMenuRect(menuAt.x, menuAt.y)} anchorPoint={menuAt === undefined ? undefined : { x: menuAt.x, y: menuAt.y }} anchor={menuAt === undefined ? <button type="button" className="dcu-wb-more" aria-label={t('workspace.actions', { name: workspace.title })} onClick={(event) => { event.stopPropagation(); dismissTip(); setMenu(current => current?.id === workspace.workspaceId && current?.type === 'workspace' ? undefined : { id: workspace.workspaceId, type: 'workspace' }) }}><ZIconMore size={16} /></button> : null} /></span><span className="dcu-wb-actions"><button type="button" className="dcu-wb-more" aria-label={t('workspace.newSession')} aria-keyshortcuts={shortcutOf('session.new')?.aria} onClick={(event) => { event.stopPropagation(); startSession(workspace.workspaceId) }}><NewSessionIcon /></button></span>
      </div>
      <DisclosureBody className="dcu-wb-project-body" open={isExpanded} role="group">
      {shownIds.length === 0 && <div className="dcu-wb-nochat">{t('workspace.noChat')}</div>}
      {renderedIds.map((id) => {
        const session = sessions.byId[id as SessionId]
        if (session === undefined) return null
        const pendingInteraction = pendingInteractionForSession(id, pendingInteractions, legacyPendingInteraction(session))
        const path = session.cwd ?? workspace.path
        const selected = selectedId === id
        const sessionMenuOpen = menu?.type === 'session' && menu.id === id
        const sessionMenuAt = sessionMenuOpen && menu.x !== undefined && menu.y !== undefined ? { x: menu.x, y: menu.y } : undefined
        const dropsBeforeSession = sessionDropTarget?.workspaceId === workspaceId && sessionDropTarget.ontoProject !== true && sessionDropTarget.beforeId === id
        const dropsAfterLastSession = dropAfterSessionId !== undefined && id === dropAfterSessionId
        return <div key={id} data-dcu-session={id} data-pinned={pinnedSet.has(id) ? 'true' : undefined} className={`dcu-wb-session${selected ? ' dcu-wb-selected' : ''}${sessionMenuOpen ? ' dcu-wb-menu-open' : ''}${dropsBeforeSession ? ' dcu-wb-drop' : ''}${dropsAfterLastSession ? ' dcu-wb-drop dcu-wb-drop-after' : ''}`} role="treeitem" aria-selected={selected} draggable onDragStart={(event) => { event.stopPropagation(); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); setWorkspaceGroupDragId(undefined); setWorkspaceGroupDropTarget(undefined); writeSessionDrag(event.dataTransfer, id, session.displayTitle); setDragPreview(event.dataTransfer, session.displayTitle); setSessionDrag({ sessionId: id, workspaceId }) }} onDragEnd={() => { setSessionDrag(undefined); setSessionDropTarget(undefined); setWorkspaceGroupDropTarget(undefined) }} onDragOver={(event) => { const drag = sessionDrag; if (drag === undefined || drag.workspaceId !== workspaceId) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; const rect = event.currentTarget.getBoundingClientRect(); const beforeId = reorderDropBeforeId(shownIds, drag.sessionId, id, event.clientY > rect.top + rect.height / 2); setSessionDropTarget(beforeId === null ? undefined : { workspaceId, beforeId, hoveredId: id }) }} onDragLeave={(event) => { if (event.currentTarget.contains(event.relatedTarget as Node)) return; setSessionDropTarget(undefined) }} onDrop={(event) => { const drag = sessionDrag; if (drag === undefined || drag.workspaceId !== workspaceId) return; event.preventDefault(); event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); setSessionDrag(undefined); setSessionDropTarget(undefined); const beforeId = reorderDropBeforeId(shownIds, drag.sessionId, id, event.clientY > rect.top + rect.height / 2); if (beforeId !== null) void run('session-order', () => insertSessionBefore(workspace.workspaceId, drag.sessionId as SessionId, beforeId as SessionId | undefined)) }} onClick={() => { setUnreadSessionIds(ids => ids.filter(item => item !== id)); openSession(id as SessionId) }} onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setUnreadSessionIds(ids => ids.filter(item => item !== id)); openSession(id as SessionId) } }} onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); dismissTip(); setMenu({ id, type: 'session', x: event.clientX, y: event.clientY }) }} onMouseEnter={(event) => { const box = hoverCardAnchor(event.currentTarget.getBoundingClientRect()); const branch = optionalText(session, 'branch'); showTip({ kind: 'session', id, title: session.displayTitle, project: workspace.title, path: path, branch, time: formatHoverTime(session.updatedAt, t, now), left: box.left, top: box.top }) }} onMouseLeave={hideTip}><SessionRowTitle title={session.displayTitle} /><SessionState pendingInteraction={pendingInteraction} unread={rowUnread(id)} running={rowRunning(id, session)} t={t} />{pinCapable && <SessionPinButton pinned={pinnedSet.has(id)} label={t(pinnedSet.has(id) ? 'sessions.unpin' : 'sessions.pin')} onToggle={() => { togglePin(id) }} />}<SessionTime time={formatCompactTime(session.updatedAt, t, now)} /><span className="dcu-wb-quick-actions"><button type="button" className="dcu-wb-more" aria-label={t('sessions.archive')} onMouseDown={(event) => { event.preventDefault(); event.stopPropagation() }} onClick={(event) => { event.stopPropagation(); archiveConfirm.request(id, session.displayTitle, () => { void run('archive', () => archiveSession(id as SessionId)) }) }}><QuickArchiveIcon /></button></span><span className="dcu-wb-actions">{sessionMenuAt !== undefined && <button type="button" className="dcu-wb-more dcu-wb-context-anchor" aria-label={t('sessions.actions', { name: session.displayTitle })} onClick={(event) => { event.stopPropagation(); setMenu(current => current?.id === id && current?.type === 'session' ? undefined : { id, type: 'session' }) }}><ZIconMore size={16} /></button>}<Menu open={sessionMenuOpen} onClose={() => { setMenu(undefined) }} items={sessionMenu(id, path)} onSelect={(action) => { if (busy !== undefined || runSessionMoveAction(action, id)) return; if (action === 'pin') togglePin(id); if (action === 'rename') beginRename('session', id, session.displayTitle); if (action === 'unread') { setUnreadSessionIds(ids => toggleSessionId(ids, id)); setMenu(undefined) }; if (action === 'archive') archiveConfirm.request(id, session.displayTitle, () => { void run('archive', () => archiveSession(id as SessionId)) }); if (action === 'delete') { setDeleteTarget({ id, kind: 'session', title: session.displayTitle }); setError(undefined); setMenu(undefined) }; if (action === 'fork') void run('fork', () => forkSession(id as SessionId)); if (action === 'openPath' && path !== undefined) openPathImmediately(path); if (action === 'copyPath') copy(path); if (action === 'copyTitle') copy(session.displayTitle); if (action === 'copyId') copy(id) }} portal dense listClassName="dcu-ctx-menu dcu-ctx-menu-task" getAnchorRect={sessionMenuAt === undefined ? undefined : () => pointerMenuRect(sessionMenuAt.x, sessionMenuAt.y)} anchorPoint={sessionMenuAt === undefined ? undefined : { x: sessionMenuAt.x, y: sessionMenuAt.y }} anchor={sessionMenuAt === undefined ? <button type="button" className="dcu-wb-more dcu-wb-context-anchor" aria-label={t('sessions.actions', { name: session.displayTitle })} onClick={(event) => { event.stopPropagation(); setMenu(current => current?.id === id && current?.type === 'session' ? undefined : { id, type: 'session' }) }}><ZIconMore size={16} /></button> : null} /></span></div>
      })}
      {/* 「显示更多」必须是 treeitem（2026-12-08，axe aria-required-children 活体实证）。
          它在 role=treeitem 的项目行之下的 group（.dcu-wb-project-body）里。ARIA 的 group
          只允许 treeitem/group 子级；原先无 role 的 button 经 presentation 包裹层穿透后
          成了 group 的直接子级，axe 报 critical「Element has children which are not
          allowed: button」（活体命中 3 处 = 3 个项目区）。
          CDP 对照实验：给该 button 加 role=treeitem 后，aria-required-children、
          aria-required-parent、aria-allowed-role 三条规则全部归零。
          aria-level 不手写 —— tree-keyboard.ts 的 assignLevels 统一给所有
          [role="treeitem"] 赋值，与同级会话行一致；它无 aria-expanded，
          左右方向键因此不会误触展开分支（只走「进入/回父项」路径）。 */}
      {sessionWindow.showMore && <div className="dcu-wb-session-more"><button type="button" role="treeitem" onClick={(event) => { event.stopPropagation(); revealMoreSessions(workspaceId) }}>{t('workspace.showMore')}</button></div>}
      </DisclosureBody>
    </div>
  }

  const renderWorkspaceCollection = (group: WorkspaceGroup) => {
    const groupId = group.id
    const expandKey = `workspace-group:${group.id}`
    const isExpanded = expanded[expandKey] ?? true
    const members = group.workspaceIds.flatMap(id => {
      const workspace = workspaceById.get(id)
      return workspace === undefined ? [] : [workspace]
    })
    const memberIds = members.map(workspace => String(workspace.workspaceId))
    const groupWorkspaceMoveDrop = workspaceDropTarget?.zone === 'group' && workspaceDropTarget.groupId === group.id && workspaceDropTarget.crossGroup === true
    const groupOrderDrop = workspaceGroupDropTarget?.beforeId === groupId
    return <div className={`dcu-wb-collection${groupOrderDrop ? ' dcu-wb-group-order-drop' : ''}${groupWorkspaceMoveDrop ? ' dcu-wb-workspace-move-drop' : ''}`} key={group.id} onDragOver={(event) => { const draggedGroupId = readWorkspaceGroupDrag(event.dataTransfer, workspaceGroupDragId); if (draggedGroupId !== undefined) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setWorkspaceDropTarget(undefined); const head = event.currentTarget.querySelector<HTMLElement>(':scope > .dcu-wb-collection-head'); const rect = head?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect(); const beforeId = reorderDropBeforeId(workspaceGroupIds, draggedGroupId, groupId, event.clientY > rect.top + rect.height / 2); setWorkspaceGroupDropTarget(beforeId === null ? undefined : { beforeId }); return } const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setWorkspaceGroupDropTarget(undefined); const sourceGroupId = workspaceGroupIdFor(dragged); if (sourceGroupId === groupId) { const lastId = memberIds[memberIds.length - 1]; const beforeId = lastId === undefined ? null : reorderDropBeforeId(memberIds, dragged, lastId, true); setWorkspaceDropTarget(beforeId === null ? undefined : { zone: 'group', groupId, beforeId }); return } setWorkspaceDropTarget({ zone: 'group', groupId, ontoGroup: true, crossGroup: true }) }} onDragLeave={(event) => { if (event.currentTarget.contains(event.relatedTarget as Node)) return; setWorkspaceDropTarget(undefined); setWorkspaceGroupDropTarget(undefined) }} onDrop={(event) => { const draggedGroupId = readWorkspaceGroupDrag(event.dataTransfer, workspaceGroupDragId); if (draggedGroupId !== undefined) { event.preventDefault(); event.stopPropagation(); const head = event.currentTarget.querySelector<HTMLElement>(':scope > .dcu-wb-collection-head'); const rect = head?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect(); const beforeId = reorderDropBeforeId(workspaceGroupIds, draggedGroupId, groupId, event.clientY > rect.top + rect.height / 2); setWorkspaceGroupDragId(undefined); setWorkspaceGroupDropTarget(undefined); if (beforeId !== null) setWorkspaceGroups(current => moveWorkspaceGroup(current, draggedGroupId, beforeId)); return } const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); setWorkspaceGroups(current => current.find(candidate => candidate.workspaceIds.includes(dragged))?.id === groupId ? moveWorkspaceGroupMember(current, dragged, groupId) : assignWorkspaceToGroup(current, dragged, groupId)) }}>
      <div className={`dcu-wb-collection-head${workspaceGroupDragId === groupId ? ' dcu-wb-dragging' : ''}`} role="treeitem" aria-expanded={isExpanded} onClick={() => { toggleGroup(expandKey, true) }} onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleGroup(expandKey, true) } }} draggable onDragStart={(event) => { event.stopPropagation(); setSessionDrag(undefined); setSessionDropTarget(undefined); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); setWorkspaceGroupDropTarget(undefined); writeWorkspaceGroupDrag(event.dataTransfer, groupId, group.title); setDragPreview(event.dataTransfer, group.title); setWorkspaceGroupDragId(groupId) }} onDragEnd={() => { setWorkspaceGroupDragId(undefined); setWorkspaceGroupDropTarget(undefined) }}>
        {/* 标签不再是按钮：head div 才是可展开的 treeitem，内部再放一个带 aria-expanded 的
            按钮等于一行两个 disclosure 控件（屏幕阅读器读两遍、状态可能不一致）。
            点击仍由 head 的 onClick 承接——span 上的点击会冒泡上去。 */}
        <span className="dcu-wb-collection-label">
          <span className="dcu-wb-section-caret" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M6.25 4.25 10.25 8 6.25 11.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          <span className="dcu-wb-collection-title">{group.title}</span><span className="dcu-wb-collection-count">{members.length}</span>
        </span>
        <span className="dcu-wb-collection-actions" onClick={event => { event.stopPropagation() }} onDragStart={event => { event.preventDefault(); event.stopPropagation() }}>
          <Menu open={groupMenuId === groupId} onClose={() => { setGroupMenuId(undefined) }} items={[
            { id: 'rename', label: t('workspace.renameGroup'), icon: <ZIconRename size={16} /> },
            { type: 'separator', id: 'group-delete-separator' },
            { id: 'delete', label: t('workspace.deleteGroupAction'), icon: <ZIconDelete size={16} />, danger: true },
          ]} onSelect={action => {
            setGroupMenuId(undefined)
            if (action === 'rename') { setRenameGroupId(groupId); setRenameGroupDraft(group.title); setRenameGroupError(undefined) }
            if (action === 'delete') setDeleteGroupId(groupId)
          }} portal dense listClassName="dcu-ctx-menu" anchor={<button type="button" className="dcu-wb-more" draggable={false} aria-haspopup="menu" aria-expanded={groupMenuId === groupId} aria-label={t('workspace.groupActions', { name: group.title })} title={t('workspace.groupActions', { name: group.title })} onClick={event => { groupActionTriggerRef.current = event.currentTarget; setGroupMenuId(current => current === groupId ? undefined : groupId) }}><ZIconMore size={16} /></button>} />
        </span>
      </div>
      <DisclosureBody className="dcu-wb-collection-body" open={isExpanded} role="group">{members.map((workspace) => {
        const workspaceId = String(workspace.workspaceId)
        const preciseTarget = workspaceDropTarget?.zone === 'group' && workspaceDropTarget.groupId === groupId && workspaceDropTarget.ontoGroup !== true && workspaceDropTarget.crossGroup !== true
        const orderDrop = preciseTarget && workspaceDropTarget.beforeId === workspaceId
        const orderDropAfter = preciseTarget && workspaceDropTarget.beforeId === undefined && memberIds[memberIds.length - 1] === workspaceId
        return <div key={workspaceId} data-dcu-group-member className={`dcu-wb-group-member${orderDrop ? ' dcu-wb-drop' : ''}${orderDropAfter ? ' dcu-wb-drop dcu-wb-drop-after' : ''}`} onDragOverCapture={(event) => { const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; const rect = event.currentTarget.getBoundingClientRect(); const beforeId = reorderDropBeforeId(memberIds, dragged, workspaceId, event.clientY > rect.top + rect.height / 2); setWorkspaceDropTarget(beforeId === null ? undefined : { zone: 'group', groupId, beforeId, crossGroup: workspaceGroupIdFor(dragged) !== groupId }) }} onDropCapture={(event) => { const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); const beforeId = reorderDropBeforeId(memberIds, dragged, workspaceId, event.clientY > rect.top + rect.height / 2); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); if (beforeId === null) return; setWorkspaceGroups(current => current.find(candidate => candidate.workspaceIds.includes(dragged))?.id === groupId ? moveWorkspaceGroupMember(current, dragged, groupId, beforeId) : placeWorkspaceInGroup(current, dragged, groupId, beforeId)) }}>{renderGroup(workspace, 'projects')}</div>
      })}{members.length === 0 && <div className="dcu-wb-empty">{t('workspace.empty')}</div>}</DisclosureBody>
    </div>
  }

  const renderUngroupedCollection = () => {
    const ungroupedExpandKey = 'workspace-group:ungrouped'
    const ungroupedExpanded = expanded[ungroupedExpandKey] ?? true
    const ungroupedWorkspaceMoveDrop = workspaceDropTarget?.zone === 'ungrouped' && workspaceDropTarget.crossGroup === true
    const groupOrderDrop = workspaceGroupDropTarget !== undefined && workspaceGroupDropTarget.beforeId === undefined
    return <div className={`dcu-wb-ungrouped${groupOrderDrop ? ' dcu-wb-group-order-drop' : ''}${ungroupedWorkspaceMoveDrop ? ' dcu-wb-workspace-move-drop' : ''}`} onDragOver={(event) => { const draggedGroupId = readWorkspaceGroupDrag(event.dataTransfer, workspaceGroupDragId); if (draggedGroupId !== undefined) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setWorkspaceDropTarget(undefined); const lastGroupId = workspaceGroupIds[workspaceGroupIds.length - 1]; const beforeId = lastGroupId === undefined ? null : reorderDropBeforeId(workspaceGroupIds, draggedGroupId, lastGroupId, true); setWorkspaceGroupDropTarget(beforeId === null ? undefined : { beforeId: undefined }); return } const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setWorkspaceGroupDropTarget(undefined); const sourceGroupId = workspaceGroupIdFor(dragged); if (sourceGroupId === undefined) { const lastId = ungroupedGroupIds[ungroupedGroupIds.length - 1]; const beforeId = lastId === undefined ? null : reorderDropBeforeId(ungroupedGroupIds, dragged, lastId, true); setWorkspaceDropTarget(beforeId === null ? undefined : { zone: 'ungrouped', beforeId }); return } setWorkspaceDropTarget({ zone: 'ungrouped', ontoSection: true, crossGroup: true }) }} onDragLeave={(event) => { if (event.currentTarget.contains(event.relatedTarget as Node)) return; setWorkspaceDropTarget(undefined); setWorkspaceGroupDropTarget(undefined) }} onDrop={(event) => { const draggedGroupId = readWorkspaceGroupDrag(event.dataTransfer, workspaceGroupDragId); if (draggedGroupId !== undefined) { event.preventDefault(); event.stopPropagation(); const lastGroupId = workspaceGroupIds[workspaceGroupIds.length - 1]; const beforeId = lastGroupId === undefined ? null : reorderDropBeforeId(workspaceGroupIds, draggedGroupId, lastGroupId, true); setWorkspaceGroupDragId(undefined); setWorkspaceGroupDropTarget(undefined); if (beforeId !== null) setWorkspaceGroups(current => moveWorkspaceGroup(current, draggedGroupId)); return } const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); setWorkspaceGroups(current => assignWorkspaceToGroup(current, dragged)); void run('workspace-order', () => insertWorkspaceBefore(dragged as WorkspaceId)) }}>
      <div className="dcu-wb-collection-head" role="treeitem" aria-expanded={ungroupedExpanded} onClick={() => { toggleGroup(ungroupedExpandKey, true) }} onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleGroup(ungroupedExpandKey, true) } }}>
        <span className="dcu-wb-collection-label">
          <span className="dcu-wb-section-caret" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M6.25 4.25 10.25 8 6.25 11.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          <span>{t('workspace.ungrouped')}</span><span className="dcu-wb-collection-count">{ungroupedGroups.length}</span>
        </span>
        <span className="dcu-wb-collection-actions" aria-hidden="true" />
      </div>
      <DisclosureBody className="dcu-wb-collection-body" open={ungroupedExpanded} role="group">{ungroupedGroups.map((workspace) => {
        const workspaceId = String(workspace.workspaceId)
        const preciseTarget = workspaceDropTarget?.zone === 'ungrouped' && workspaceDropTarget.ontoSection !== true && workspaceDropTarget.crossGroup !== true
        const orderDrop = preciseTarget && workspaceDropTarget.beforeId === workspaceId
        const orderDropAfter = preciseTarget && workspaceDropTarget.beforeId === undefined && ungroupedGroupIds[ungroupedGroupIds.length - 1] === workspaceId
        return <div key={workspaceId} data-dcu-ungrouped-member className={`dcu-wb-group-member dcu-wb-ungrouped-member${orderDrop ? ' dcu-wb-drop' : ''}${orderDropAfter ? ' dcu-wb-drop dcu-wb-drop-after' : ''}`} onDragOverCapture={(event) => { const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; const rect = event.currentTarget.getBoundingClientRect(); const beforeId = reorderDropBeforeId(ungroupedGroupIds, dragged, workspaceId, event.clientY > rect.top + rect.height / 2); setWorkspaceDropTarget(beforeId === null ? undefined : { zone: 'ungrouped', beforeId, crossGroup: workspaceGroupIdFor(dragged) !== undefined }) }} onDropCapture={(event) => { const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged === undefined) return; event.preventDefault(); event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); const beforeId = reorderDropBeforeId(ungroupedGroupIds, dragged, workspaceId, event.clientY > rect.top + rect.height / 2); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); if (beforeId === null) return; if (groupedIds.has(dragged)) setWorkspaceGroups(current => assignWorkspaceToGroup(current, dragged)); void run('workspace-order', () => insertWorkspaceBefore(dragged as WorkspaceId, beforeId as WorkspaceId | undefined)) }}>{renderGroup(workspace, 'projects')}</div>
      })}</DisclosureBody>
    </div>
  }

  const treeRef = useRef<HTMLDivElement>(null)
  useSectionDisclosureMotion(treeRef)
  // ARIA 树的键盘模型（roving tabindex + 方向键 + aria-level + 结构层归一）。
  // 只依赖容器本身：内容增删由控制器内部的 childList 观察器刷新（见 tree-keyboard.ts）。
  useEffect(() => {
    const tree = treeRef.current
    if (tree === null || !wide) return
    return installTreeKeyboard(tree)
  }, [wide])
  const sorting = workspaceDragId !== undefined || workspaceGroupDragId !== undefined || sessionDrag !== undefined
  useLayoutEffect(() => {
    if (!wide || !sorting || treeRef.current === null) return
    return mountWorkspaceDropIndicator(treeRef.current)
  }, [wide, sorting])
  useEffect(() => {
    // 仅在当前会话 id 变化时展开所属文件夹；尚未进入树（恢复归属滞后）时继续等待。
    const current = selectedId
    if (current === undefined || lastRevealedSessionIdRef.current === current) return
    const tree = {
      workspaces: workspaces.items.map(item => ({
        workspaceId: String(item.workspaceId),
        sessionIds: item.sessionIds.map(id => String(id)),
      })),
      pinnedWorkspaceIds,
      groups: workspaceGroups.map(group => ({ id: group.id, workspaceIds: group.workspaceIds })),
      recentIds,
    }
    const inTree = tree.workspaces.some(item => item.sessionIds.includes(current)) || tree.recentIds.includes(current)
    if (!inTree) return
    lastRevealedSessionIdRef.current = current
    pendingRevealScrollRef.current = true
    setExpanded(currentExpanded => expandedForCurrentSession(currentExpanded, current, tree))
  }, [pinnedWorkspaceIds, recentIds, selectedId, workspaceGroups, workspaces.items])
  useLayoutEffect(() => {
    if (!pendingRevealScrollRef.current) return
    pendingRevealScrollRef.current = false
    treeRef.current?.querySelector<HTMLElement>('.dcu-wb-session.dcu-wb-selected')?.scrollIntoView?.({ block: 'nearest' })
  }, [expanded])

  if (!wide) return <div className="dcu-wb dcu-wb-rail"><style>{stylesheet}</style></div>
  return <section className="dcu-wb" aria-label={t('workspace.label')}>
    <style>{stylesheet}{runningStyles}{typographyStyles}{collectionLayoutStyles}</style>
    {preferencesFailure !== undefined && <div className="dcu-state" role="status">{t('workspace.preferencesLocalOnly')}{businessRequestErrorKey(preferencesFailure) !== undefined && <> {userErrorText(preferencesFailure, t)}</>}</div>}
    {error !== undefined && <div className="dcu-wb-error" role="alert">{error}</div>}
    {/* 无障碍树契约（2026-10-14 立，2026-12-07 修正，见 src/client/tree-keyboard.ts）：
        · 分区层必须是 role="group"：它带 aria-label，而带可访问名称的 presentation 不生效，
          归属链会断在它这里（axe 的 aria-required-parent 29 个节点即此）。
          行为契约由 tests/tree-aria-parents.spec.ts 用 axe 直接验证。
        · 分区头是 treeitem、分区体是 group；aria-level 由控制器推导，分区壳有豁免。 */}
    <div ref={treeRef} className="dcu-wb-tree" role="tree">
      <section className="dcu-wb-section" role="group" aria-label={t("workspace.pinned")} onDragOver={(event) => { if (!pinDragActive) return; event.preventDefault(); event.dataTransfer.dropEffect = 'move'; if (pinnedGroups.length === 0 || event.target === event.currentTarget || (event.target instanceof Element && event.target.closest('.dcu-wb-section-head') !== null)) { const firstId = pinnedGroupIds[0]; const beforeId = firstId === undefined ? undefined : reorderDropBeforeId(pinnedGroupIds, workspaceDragId, firstId, false); setWorkspaceDropTarget(beforeId === null ? undefined : { zone: 'pinned', beforeId }) } }} onDrop={(event) => { event.preventDefault(); const draggedWorkspace = readWorkspaceDrag(event.dataTransfer, workspaceDragId); const target = workspaceDropTargetRef.current; setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); const drop = resolvePinnedSectionDrop(draggedWorkspace, target, pinnedGroups.length === 0); if (drop !== undefined) pinWorkspaceAt(drop.id, drop.beforeId) }} onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || event.currentTarget.contains(event.relatedTarget)) return; setWorkspaceDropTarget(undefined) }}>
        <div className="dcu-wb-section-head"><button type="button" role="treeitem" className="dcu-wb-section-label" aria-expanded={sectionOpen('pinned')} onClick={() => { toggleSection('pinned') }}>{t('workspace.pinned')}<span className="dcu-wb-section-caret" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M6.25 4.25 10.25 8 6.25 11.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span></button></div>
        <div className="dcu-wb-section-body" role="group" data-open={sectionOpen('pinned')}><div className="dcu-wb-pinned-list">{pinDragActive && pinnedGroups.length === 0 && <div className={`dcu-wb-pin-start${pinnedHeaderDrop?.kind === 'empty' ? ' dcu-wb-drop' : ''}`} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setWorkspaceDropTarget({ zone: 'pinned', beforeId: undefined }) }} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); const draggedWorkspace = readWorkspaceDrag(event.dataTransfer, workspaceDragId); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); if (draggedWorkspace !== undefined) pinWorkspaceAt(draggedWorkspace) }} />}{pinnedGroups.length === 0 && <div className="dcu-wb-empty" onDragOver={(event) => { if (!pinDragActive) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setWorkspaceDropTarget({ zone: 'pinned', beforeId: undefined }) }} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); const draggedWorkspace = readWorkspaceDrag(event.dataTransfer, workspaceDragId); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); if (draggedWorkspace !== undefined) pinWorkspaceAt(draggedWorkspace) }}><Plus aria-hidden="true" size={14} strokeWidth={1.5} />{t('workspace.pinnedEmpty')}</div>}{pinnedGroups.map(workspace => renderGroup(workspace, 'pinned'))}{pinDragActive && pinnedGroups.length > 0 && <div className={`dcu-wb-pin-end${workspaceDropTarget?.zone === 'pinned' && workspaceDropTarget.beforeId === undefined ? ' dcu-wb-drop' : ''}`} onDragOver={(event) => { if (!pinDragActive) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; const lastId = pinnedGroupIds[pinnedGroupIds.length - 1]; if (lastId === undefined || workspaceDragId === undefined) return; const beforeId = reorderDropBeforeId(pinnedGroupIds, workspaceDragId, lastId, true); setWorkspaceDropTarget(beforeId === null ? undefined : { zone: 'pinned', beforeId }) }} />}</div></div>
      </section>
      <section className="dcu-wb-section" role="group" aria-label={t("workspace.projects")} onDropCapture={(event) => { const dragged = readWorkspaceDrag(event.dataTransfer, workspaceDragId); if (dragged !== undefined && projectPinned(dragged)) setPinnedWorkspaceIds(ids => ids.filter(id => id !== dragged)) }}>
        <div className="dcu-wb-section-head"><button type="button" role="treeitem" className="dcu-wb-section-label" ref={projectsSectionButtonRef} aria-expanded={sectionOpen('projects')} onClick={() => { toggleSection('projects') }}>{t('workspace.projects')}<span className="dcu-wb-section-caret" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M6.25 4.25 10.25 8 6.25 11.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span></button><span className="dcu-wb-actions"><button type="button" className="dcu-wb-more" aria-label={t('workspace.createGroup')} title={t('workspace.createGroup')} onClick={(event) => { event.stopPropagation(); setGroupTitleDraft(''); setError(undefined); setCreateGroupOpen(true) }}><CreateGroupIcon /></button><button type="button" className="dcu-wb-more" aria-label={t('workspace.add')} title={t('workspace.add')} aria-keyshortcuts={addWorkspaceShortcutAria} disabled={requestAddWorkspace === undefined} onClick={(event) => { event.stopPropagation(); requestAddWorkspace?.() }}><AddWorkspaceIcon /></button></span></div>
        <div className="dcu-wb-section-body" role="group" data-open={sectionOpen('projects')}><div className="dcu-wb-collections">{workspaceGroups.map(renderWorkspaceCollection)}{workspaceGroups.length > 0 && renderUngroupedCollection()}{workspaceGroups.length === 0 && ungroupedGroups.map(workspace => renderGroup(workspace, 'projects'))}{workspaceGroups.length === 0 && ungroupedGroups.length === 0 && <div className="dcu-wb-empty">{t('workspace.empty')}</div>}</div></div>
      </section>
      <section className="dcu-wb-section" role="group" aria-label={t("workspace.recent")}>
        <div className="dcu-wb-section-head"><button type="button" role="treeitem" className="dcu-wb-section-label" aria-expanded={sectionOpen("recent")} onClick={() => { toggleSection('recent') }}>{t('workspace.recent')}<span className="dcu-wb-section-caret" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M6.25 4.25 10.25 8 6.25 11.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span></button></div>
        <div className="dcu-wb-section-body" role="group" data-open={sectionOpen('recent')}><div>
        {recentIds.length === 0 && <div className="dcu-wb-empty">{t('workspace.recentEmpty')}</div>}
        {recentIds.map(id => {
          const session = sessions.byId[id as SessionId]
          if (session === undefined) return null
          const title = session.displayTitle
          const unread = rowUnread(id)
          const pendingInteraction = pendingInteractionForSession(id, pendingInteractions, legacyPendingInteraction(session))
          return <SessionRow key={id} id={id} title={title} selected={selectedId === id} menuOpen={menu?.type === 'session' && menu.id === id} unread={unread} running={rowRunning(id, session)} pendingInteraction={pendingInteraction} time={formatCompactTime(session.updatedAt, t, now)} t={t} menuItems={sessionMenu(id, session.cwd)} draggable onDragStart={(event) => { event.stopPropagation(); setWorkspaceDragId(undefined); setWorkspaceDropTarget(undefined); setWorkspaceGroupDragId(undefined); setWorkspaceGroupDropTarget(undefined); writeSessionDrag(event.dataTransfer, id, title); setDragPreview(event.dataTransfer, title); setSessionDrag({ sessionId: id, workspaceId: '' }) }} onDragEnd={() => { setSessionDrag(undefined); setSessionDropTarget(undefined); setWorkspaceDropTarget(undefined); setWorkspaceGroupDropTarget(undefined) }} menuPoint={menu?.type === 'session' && menu.id === id && menu.x !== undefined && menu.y !== undefined ? { x: menu.x, y: menu.y } : undefined} onOpen={() => { setUnreadSessionIds(ids => ids.filter(item => item !== id)); openSession(id as SessionId) }} onMenuChange={(open) => { setMenu(open ? { id, type: 'session' } : undefined) }} onArchive={() => { void run('archive', () => archiveSession(id as SessionId)) }} onHover={(event) => { const box = hoverCardAnchor(event.currentTarget.getBoundingClientRect()); showTip({ kind: 'session', id, title, time: formatHoverTime(session.updatedAt, t, now), left: box.left, top: box.top }) }} onLeave={hideTip} onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); dismissTip(); setMenu({ id, type: 'session', x: event.clientX, y: event.clientY }) }} onSelectAction={(action) => {
            if (busy !== undefined || runSessionMoveAction(action, id)) return
            if (action === 'rename') beginRename('session', id, title)
            if (action === 'unread') { setUnreadSessionIds(ids => toggleSessionId(ids, id)); setMenu(undefined) }
            if (action === 'archive') void run('archive', () => archiveSession(id as SessionId))
            if (action === 'delete') { setDeleteTarget({ id, kind: 'session', title }); setError(undefined); setMenu(undefined) }
            if (action === 'fork') void run('fork', () => forkSession(id as SessionId))
            if (action === 'openPath' && session.cwd !== undefined) openPathImmediately(session.cwd)
            if (action === 'copyPath') copy(session.cwd)
            if (action === 'copyTitle') copy(title)
            if (action === 'copyId') copy(id)
          }} />
        })}
        </div></div>
      </section>
    </div>
    {headerMenu !== undefined && sessions.byId[headerMenu.id as SessionId] !== undefined && <Menu open onClose={() => { setHeaderMenu(undefined) }} items={sessionMenu(headerMenu.id, sessions.byId[headerMenu.id as SessionId]!.cwd ?? groups.items.find(item => item.visibleIds.includes(headerMenu.id))?.path)} onSelect={(action) => { const id = headerMenu.id; const session = sessions.byId[id as SessionId]; if (session === undefined || busy !== undefined || runSessionMoveAction(action, id)) return; const path = session.cwd ?? groups.items.find(item => item.visibleIds.includes(id))?.path; if (action === 'rename') beginRename('session', id, session.displayTitle); if (action === 'unread') { setUnreadSessionIds(ids => toggleSessionId(ids, id)) }; if (action === 'archive') void run('archive', () => archiveSession(id as SessionId)); if (action === 'delete') { setDeleteTarget({ id, kind: 'session', title: session.displayTitle }); setError(undefined) }; if (action === 'fork') void run('fork', () => forkSession(id as SessionId)); if (action === 'openPath' && path !== undefined) openPathImmediately(path); if (action === 'copyPath') copy(path); if (action === 'copyTitle') copy(session.displayTitle); if (action === 'copyId') copy(id); setHeaderMenu(undefined) }} portal dense listClassName="dcu-ctx-menu dcu-ctx-menu-task" side="bottom" align="start" getAnchorRect={() => headerMenu.getRect()} anchorPoint={(() => { const rect = headerMenu.getRect(); return { x: rect.left, y: rect.bottom } })()} anchor={<span />} />}
    {archiveConfirm.dialog}
    <WorkspaceHoverCard t={t} onEditWorkspace={(id, title) => { beginRename('workspace', id, title) }} onToggleWorkspacePin={(id) => { setPinnedWorkspaceIds(ids => togglePinnedWorkspace(ids, id)) }} />
    <Modal open={renameGroupId !== undefined} onClose={closeRenameGroup} closeLabel={t('sessions.close')} title={t('workspace.renameGroup')} footer={<div className="dcu-wb-rename-actions"><Button variant="outline" onClick={closeRenameGroup}>{t('sessions.cancel')}</Button><Button variant="primary" disabled={renameGroupDraft.trim() === ''} onClick={submitRenameGroup}>{t('sessions.save')}</Button></div>}>
      <label htmlFor="dcu-workspace-group-name">{t('workspace.groupName')}</label>
      <input id="dcu-workspace-group-name" className="dcu-wb-rename-input" aria-label={t('workspace.groupName')} maxLength={MAX_WORKSPACE_GROUP_TITLE_LENGTH} value={renameGroupDraft} autoFocus onFocus={event => { event.target.select() }} onChange={event => { setRenameGroupDraft(event.target.value); setRenameGroupError(undefined) }} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) { event.preventDefault(); submitRenameGroup() } }} />
      {renameGroupError !== undefined && <div className="dcu-wb-error" role="alert">{renameGroupError}</div>}
    </Modal>
    <Modal open={createGroupOpen} onClose={() => { setCreateGroupOpen(false); setGroupTitleDraft(''); setError(undefined) }} closeLabel={t('sessions.close')} title={t('workspace.createGroup')} description={t('workspace.createGroupDescription')} footer={<div className="dcu-wb-rename-actions"><Button variant="outline" onClick={() => { setCreateGroupOpen(false); setGroupTitleDraft(''); setError(undefined) }}>{t('sessions.cancel')}</Button><Button variant="primary" disabled={groupTitleDraft.trim() === ''} onClick={submitCreateGroup}>{t('sessions.save')}</Button></div>}><input className="dcu-wb-rename-input" aria-label={t('workspace.groupName')} value={groupTitleDraft} autoFocus onChange={event => { setGroupTitleDraft(event.target.value); setError(undefined) }} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) { event.preventDefault(); submitCreateGroup() } }} />{error !== undefined && <div className="dcu-wb-error" role="alert">{error}</div>}</Modal>
    <Modal open={deleteGroupId !== undefined} onClose={() => { setDeleteGroupId(undefined) }} closeLabel={t('sessions.close')} title={t('workspace.deleteGroup', { name: workspaceGroups.find(group => group.id === deleteGroupId)?.title ?? '' })} footer={<div className="dcu-wb-rename-actions"><Button variant="outline" onClick={() => { setDeleteGroupId(undefined) }}>{t('sessions.cancel')}</Button><Button variant="outline" className="dcu-wb-delete-button" onClick={() => { if (deleteGroupId !== undefined) setWorkspaceGroups(current => deleteWorkspaceGroup(current, deleteGroupId)); setDeleteGroupId(undefined) }}>{t('workspace.deleteGroupAction')}</Button></div>}><p className="dcu-wb-delete-copy">{t('workspace.deleteGroupDescription')}</p></Modal>
    <Modal open={renameTarget !== undefined} onClose={() => { setRenameTarget(undefined); setError(undefined) }} closeLabel={t('sessions.close')} title={renameTarget?.kind === 'workspace' ? t('workspace.rename') : t('sessions.rename')} description={t('sessions.renameDescription')} footer={<div className="dcu-wb-rename-actions"><Button variant="outline" onClick={() => { setRenameTarget(undefined) }}>{t('sessions.cancel')}</Button><Button variant="primary" disabled={busy !== undefined || renameDraft.trim() === ''} onClick={submitRename}>{t('sessions.save')}</Button></div>}><input className="dcu-wb-rename-input" aria-label={renameTarget?.kind === 'workspace' ? t('workspace.rename') : t('sessions.rename')} value={renameDraft} autoFocus onFocus={event => { event.target.select() }} onChange={event => { setRenameDraft(event.target.value); setError(undefined) }} onKeyDown={event => { if (event.key === 'Enter') submitRename() }} />{error !== undefined && <div className="dcu-wb-error" role="alert">{error}</div>}</Modal>
    <Modal open={archiveWorkspaceTarget !== undefined} onClose={() => { if (busy !== 'archive-workspace') { setArchiveWorkspaceTarget(undefined); setError(undefined) } }} closeLabel={t('sessions.close')} title={t('workspace.archiveTitle', { count: archiveWorkspaceTarget?.sessionIds.length ?? 0 })} description={archiveWorkspaceTarget === undefined ? undefined : t('workspace.archiveDescription', { name: archiveWorkspaceTarget.title })} footer={<div className="dcu-wb-rename-actions"><Button variant="outline" disabled={busy === 'archive-workspace'} onClick={() => { setArchiveWorkspaceTarget(undefined); setError(undefined) }}>{t('sessions.cancel')}</Button><Button variant="primary" disabled={busy === 'archive-workspace'} onClick={submitArchiveWorkspace}>{t('workspace.archiveConfirm')}</Button></div>}>{busy === 'archive-workspace' && <div className="dcu-state" role="status">{t('workspace.archivePending')}</div>}{error !== undefined && <div className="dcu-wb-error" role="alert">{error}</div>}</Modal>
    <Modal open={sessionMoveTarget !== undefined} onClose={() => { if (busy !== 'session-move') { setSessionMoveTarget(undefined); setError(undefined) } }} closeLabel={t('sessions.close')} title={t('sessions.moveConfirmTitle', { project: sessionMoveTarget?.targetWorkspaceTitle ?? '' })} description={sessionMoveTarget === undefined ? undefined : t('sessions.moveConfirmDescription', { name: sessionMoveTarget.sessionTitle })} footer={<div className="dcu-wb-rename-actions"><Button variant="outline" disabled={busy === 'session-move'} onClick={() => { setSessionMoveTarget(undefined); setError(undefined) }}>{t('sessions.cancel')}</Button><Button variant="primary" disabled={busy === 'session-move'} onClick={submitSessionMove}>{t('sessions.moveConfirmAction')}</Button></div>}><div className="dcu-wb-move-target"><ZIconFolder size={16} /><div className="dcu-wb-move-target-copy"><div className="dcu-wb-move-project">{sessionMoveTarget?.targetWorkspaceTitle}</div><div className="dcu-wb-move-path">{sessionMoveTarget?.targetPath}</div></div></div>{busy === 'session-move' && <div className="dcu-state" role="status">{t('sessions.movePending')}</div>}{error !== undefined && <div className="dcu-wb-error" role="alert">{error}</div>}</Modal>
    <Modal open={deleteTarget !== undefined} onClose={() => { if (busy !== 'delete-workspace' && busy !== 'delete-session') { setDeleteTarget(undefined); setError(undefined) } }} closeLabel={t('sessions.close')} title={deleteTarget?.kind === 'session' ? t('sessions.delete') : t('workspace.delete')} footer={<div className="dcu-wb-rename-actions"><Button variant="outline" disabled={busy === 'delete-workspace' || busy === 'delete-session'} onClick={() => { setDeleteTarget(undefined); setError(undefined) }}>{t('sessions.cancel')}</Button><Button variant="outline" className="dcu-wb-delete-button" disabled={busy === 'delete-workspace' || busy === 'delete-session'} onClick={submitDelete}>{deleteTarget?.kind === 'session' ? t('sessions.delete') : t('workspace.delete')}</Button></div>}><p className="dcu-wb-delete-copy">{deleteTarget === undefined ? '' : deleteTarget.kind === 'session' ? t('sessions.deleteDescription', { name: deleteTarget.title }) : t('workspace.deleteDescription', { name: deleteTarget.title })}</p>{busy === 'delete-workspace' && <div className="dcu-state" role="status">{t('workspace.deletePending')}</div>}{busy === 'delete-session' && <div className="dcu-state" role="status">{t('sessions.deletePending')}</div>}{error !== undefined && <div className="dcu-wb-error" role="alert">{error}</div>}</Modal>
  </section>
}
