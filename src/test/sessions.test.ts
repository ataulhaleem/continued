/**
 * Chat sessions: summaries for the history screen, rename, pin, reorder, export.
 */

import * as assert from 'assert';
import { encodeAction, encodeToolResult } from '../../core/agentActions';
import {
    STEER_PREFIX, StoredSession, moveSession, pinSession, renameSession, sessionCreatedAt, sessionFileName, sessionMarkdown,
    summarizeSessions, titleFromText, touchSession
} from '../../core/sessions';

const T0 = Date.UTC(2026, 11, 1, 9, 30);
const chat = (id: string, extra: Partial<StoredSession> = {}): StoredSession => ({
    id, title: id, mode: 'agent', history: [
        { role: 'user', content: `Question for ${id}` },
        { role: 'assistant', content: encodeAction({ type: 'read-file', path: 'a.ts' }) },
        { role: 'assistant', content: encodeToolResult('read-file a.ts', 'const a = 1;') },
        { role: 'assistant', content: 'Answer.' }
    ], ...extra
});

suite('sessions — summaries', () => {
    test('counts your messages and replies (not tool steps), previews the first message, marks the open chat', () => {
        const [s] = summarizeSessions([chat('session_' + T0, { title: 'Parser bug' })], 'session_' + T0);
        assert.deepStrictEqual([s.messages, s.preview, s.current, s.pinned, s.mode], [2, 'Question for session_' + T0, true, false, 'agent']);
        assert.ok(s.search.includes('parser bug') && s.search.includes('answer.'), 'search covers title and messages');
    });

    test('older chats without timestamps take the creation time from their id', () => {
        const [s] = summarizeSessions([chat('session_' + T0)], null);
        assert.deepStrictEqual([s.createdAt, s.updatedAt], [T0, T0]);
        assert.strictEqual(sessionCreatedAt({ id: 'x', title: '', history: [], mode: 'chat' }), 0);
    });

    test('a note sent during a run is not the preview', () => {
        const [s] = summarizeSessions([{ id: 'a', title: 'a', mode: 'agent', history: [{ role: 'user', content: `${STEER_PREFIX} faster please` }, { role: 'user', content: 'Real question' }] }], null);
        assert.strictEqual(s.preview, 'Real question');
    });

    test('saving records creation once and activity every time', () => {
        const first = touchSession<StoredSession>({ id: 'chat', title: 'c', history: [], mode: 'chat' }, T0);
        const later = touchSession(first, T0 + 5000);
        assert.deepStrictEqual([first.createdAt, first.updatedAt, later.createdAt, later.updatedAt], [T0, T0, T0, T0 + 5000]);
    });

    test('titles keep a short first message whole and shorten a long one on a word', () => {
        assert.strictEqual(titleFromText('  Fix the   parser tests '), 'Fix the parser tests');
        const long = titleFromText('Please look at the harness engine and explain why parallel lanes sometimes finish out of order');
        assert.ok(long.endsWith('…') && long.length <= 58 && !/\s…$/.test(long), long);
        assert.strictEqual(titleFromText(''), 'New chat');
    });
});

suite('sessions — rename, pin, move', () => {
    const list = () => [chat('a'), chat('b', { pinned: true }), chat('c'), chat('d', { pinned: true })];

    test('rename trims and caps; an empty name changes nothing', () => {
        assert.strictEqual(renameSession(list(), 'a', '  New   name ')[0].title, 'New name');
        assert.strictEqual(renameSession(list(), 'a', '   ')[0].title, 'a');
        assert.strictEqual(renameSession(list(), 'a', 'x'.repeat(500))[0].title.length, 120);
    });

    test('pinning puts a chat at the end of the pinned group; unpinning leaves the order', () => {
        assert.deepStrictEqual(pinSession(list(), 'c', true).filter(s => s.pinned).map(s => s.id), ['b', 'd', 'c']);
        assert.deepStrictEqual(pinSession(list(), 'b', false).map(s => [s.id, !!s.pinned]), [['a', false], ['b', false], ['c', false], ['d', true]]);
    });

    test('move up and down swaps neighbouring pinned chats and stops at the ends', () => {
        assert.deepStrictEqual(moveSession(list(), 'd', 'up').filter(s => s.pinned).map(s => s.id), ['d', 'b']);
        assert.deepStrictEqual(moveSession(list(), 'b', 'down').filter(s => s.pinned).map(s => s.id), ['d', 'b']);
        assert.deepStrictEqual(moveSession(list(), 'b', 'up').map(s => s.id), ['a', 'b', 'c', 'd'], 'already first');
        assert.deepStrictEqual(moveSession(list(), 'a', 'up').map(s => s.id), ['a', 'b', 'c', 'd'], 'unpinned chats are not reordered');
    });
});

suite('sessions — download', () => {
    test('Markdown with every message, agent steps folded with their output, and a safe file name', () => {
        const s = chat('session_' + T0, { title: 'Parser: why does it fail?', updatedAt: T0 });
        s.history.push({ role: 'user', content: `${STEER_PREFIX} also check the lexer` });
        s.history.push({ role: 'assistant', content: encodeToolResult('npm test', 'output with ``` fences') });
        const md = sessionMarkdown(s);
        assert.ok(md.startsWith('# Parser: why does it fail?\n'), md);
        assert.ok(md.includes('## You\n\nQuestion for'), md);
        assert.ok(md.includes('<details><summary>🔍 **Reading** `a.ts`</summary>'), md);
        assert.ok(md.includes('const a = 1;'), md);
        assert.ok(md.includes('## Enclave\n\nAnswer.'), md);
        assert.ok(md.includes('## You (note during the run)\n\nalso check the lexer'), md);
        assert.ok(md.includes('````\noutput with ``` fences\n````'), 'a longer fence wraps output that contains backticks');
        assert.strictEqual(sessionFileName(s), 'parser-why-does-it-fail-2026-12-01.md');
    });
});
