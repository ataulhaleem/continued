/**
 * The webview scripts are JavaScript written inside TypeScript template strings, where an
 * escape that is one backslash short (a '\n' instead of '\\n') turns into a raw line break and
 * breaks the whole page at load time, with no type error. Parse every inline script of the page
 * the hosts generate, so that kind of slip fails here instead of in the extension.
 */

import * as assert from 'assert';
import * as vm from 'vm';
import { generateChatViewHTML } from '../../core/ui/chatView';

suite('webview scripts', () => {
    test('every inline script of the chat page (chat, harness view, model picker) is valid JavaScript', () => {
        const html = generateChatViewHTML({ nonce: 'test', cspSource: 'vscode-resource:' });
        const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim());
        assert.ok(scripts.length >= 2, `expected the page's scripts, found ${scripts.length}`);
        scripts.forEach((code, i) => {
            assert.doesNotThrow(() => new vm.Script(code, { filename: `inline-script-${i}.js` }), `inline script ${i} does not parse`);
        });
        assert.ok(scripts.some(s => s.includes('harnessSaveOutput')), 'the harness view with its download buttons is on the page');
    });
});
