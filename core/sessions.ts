/**
 * Chat sessions: the list shown on the history screen and the operations on it (rename, pin,
 * reorder pinned chats, export as Markdown), shared by the VS Code extension and the browser
 * extension. Both store sessions as an array, newest first; these helpers are pure, so the
 * hosts only load, call and save.
 */

import { decodeAction, decodeToolResult, formatActionDescription } from './agentActions';

/** A note the user sent while an agent run was in progress (both hosts store it with this prefix). */
export const STEER_PREFIX = '[USER NOTE during the run]';

export interface StoredSession {
    id: string;
    title: string;
    history: Array<{ role: string; content: string }>;
    mode: string;
    /** Milliseconds since the epoch. Older sessions lack these; their id carries the creation time. */
    createdAt?: number;
    updatedAt?: number;
    pinned?: boolean;
}

/** What the history screen needs for one chat: no message bodies beyond a short preview. */
export interface SessionSummary {
    id: string;
    title: string;
    mode: string;
    createdAt: number;
    updatedAt: number;
    pinned: boolean;
    /** Your messages plus the assistant's replies; tool steps are not counted. */
    messages: number;
    /** The start of the first message, to tell similar titles apart. */
    preview: string;
    /** The text searched by the filter box: title and every message, lower-cased and shortened. */
    search: string;
    current: boolean;
}

export const MAX_TITLE_LENGTH = 120;

/** Creation time: stored, or read from a "session_<ms>" id, or 0 when neither is there. */
export function sessionCreatedAt(s: StoredSession): number {
    if (typeof s.createdAt === 'number' && s.createdAt > 0) { return s.createdAt; }
    const fromId = Number(/(\d{12,})/.exec(s.id)?.[1] ?? 0);
    return Number.isFinite(fromId) ? fromId : 0;
}

export function sessionUpdatedAt(s: StoredSession): number {
    return typeof s.updatedAt === 'number' && s.updatedAt > 0 ? s.updatedAt : sessionCreatedAt(s);
}

/** A title from the first message: the whole first line when it is short, otherwise shortened on a word. */
export function titleFromText(text: string): string {
    const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (!clean) { return 'New chat'; }
    if (clean.length <= 60) { return clean; }
    const cut = clean.slice(0, 57);
    const space = cut.lastIndexOf(' ');
    return `${(space > 30 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function isConversationText(m: { role: string; content: string }): boolean {
    if (m.role === 'user') { return true; }
    if (m.role !== 'assistant') { return false; }
    return !decodeAction(m.content) && !decodeToolResult(m.content);
}

export function summarizeSessions(sessions: StoredSession[], currentId: string | null): SessionSummary[] {
    return sessions.map(s => {
        const firstUser = s.history.find(m => m.role === 'user' && !m.content.startsWith(STEER_PREFIX))?.content ?? '';
        const text = s.history.filter(isConversationText).map(m => m.content).join(' ');
        return {
            id: s.id,
            title: s.title || 'New chat',
            mode: s.mode || 'chat',
            createdAt: sessionCreatedAt(s),
            updatedAt: sessionUpdatedAt(s),
            pinned: !!s.pinned,
            messages: s.history.filter(isConversationText).length,
            preview: firstUser.replace(/\s+/g, ' ').trim().slice(0, 140),
            search: `${s.title} ${text}`.toLowerCase().slice(0, 4000),
            current: s.id === currentId
        };
    });
}

/** Rename; an empty title leaves the session as it was. */
export function renameSession<T extends StoredSession>(sessions: T[], id: string, title: string): T[] {
    const clean = String(title ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH);
    if (!clean) { return sessions; }
    return sessions.map(s => (s.id === id ? { ...s, title: clean } : s));
}

/** Pin or unpin. A newly pinned chat goes to the end of the pinned group, keeping the order you set. */
export function pinSession<T extends StoredSession>(sessions: T[], id: string, pinned: boolean): T[] {
    const target = sessions.find(s => s.id === id);
    if (!target || !!target.pinned === pinned) { return sessions; }
    const rest = sessions.filter(s => s.id !== id);
    const updated = { ...target, pinned };
    if (!pinned) { return sessions.map(s => (s.id === id ? updated : s)); }
    const lastPinned = rest.map(s => !!s.pinned).lastIndexOf(true);
    rest.splice(lastPinned + 1, 0, updated);
    return rest;
}

/** Move a pinned chat one place up or down among the pinned chats. Unpinned chats keep recency order. */
export function moveSession<T extends StoredSession>(sessions: T[], id: string, direction: 'up' | 'down'): T[] {
    const pinnedIdx = sessions.map((s, i) => (s.pinned ? i : -1)).filter(i => i >= 0);
    const at = pinnedIdx.findIndex(i => sessions[i].id === id);
    const to = direction === 'up' ? at - 1 : at + 1;
    if (at < 0 || to < 0 || to >= pinnedIdx.length) { return sessions; }
    const next = [...sessions];
    [next[pinnedIdx[at]], next[pinnedIdx[to]]] = [next[pinnedIdx[to]], next[pinnedIdx[at]]];
    return next;
}

/** Bring a session up to date after a save: creation and last-activity times. */
export function touchSession<T extends StoredSession>(s: T, now = Date.now()): T {
    return { ...s, createdAt: sessionCreatedAt(s) || now, updatedAt: now };
}

/** A file name for a downloaded chat: the title in plain characters plus the date. */
export function sessionFileName(s: StoredSession): string {
    const base = (s.title || 'chat').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'chat';
    const date = new Date(sessionUpdatedAt(s) || Date.now()).toISOString().slice(0, 10);
    return `${base}-${date}.md`;
}

/** The whole chat as Markdown: messages in full, each agent step with its output folded away. */
export function sessionMarkdown(s: StoredSession, generator = 'Enclave'): string {
    const when = (ms: number) => (ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : 'unknown');
    const fence = (text: string) => {
        const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map(t => t.length));
        const f = '`'.repeat(longest + 1);
        return `${f}\n${text}\n${f}`;
    };
    const out: string[] = [
        `# ${s.title || 'Chat'}`,
        '',
        `_Exported from ${generator} · mode: ${s.mode || 'chat'} · started ${when(sessionCreatedAt(s))} · last active ${when(sessionUpdatedAt(s))}_`,
        ''
    ];
    let pendingStep = '';
    for (const m of s.history) {
        if (m.role === 'system') { continue; }
        const action = m.role === 'assistant' ? decodeAction(m.content) : null;
        if (action) {
            if (action.type === 'final-answer') { out.push('## Enclave', '', action.message || '', ''); continue; }
            pendingStep = formatActionDescription(action);
            continue;
        }
        const result = m.role === 'assistant' ? decodeToolResult(m.content) : null;
        if (result) {
            const label = pendingStep || `\`${result.command}\``;
            pendingStep = '';
            out.push(`<details><summary>${label}</summary>`, '', fence(result.output || '(no output)'), '', '</details>', '');
            continue;
        }
        if (pendingStep) { out.push(`- ${pendingStep}`, ''); pendingStep = ''; }
        if (m.role === 'user') {
            const note = m.content.startsWith(STEER_PREFIX);
            out.push(note ? '## You (note during the run)' : '## You', '', note ? m.content.slice(STEER_PREFIX.length).trim() : m.content, '');
        } else {
            out.push('## Enclave', '', m.content, '');
        }
    }
    if (pendingStep) { out.push(`- ${pendingStep}`, ''); }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
