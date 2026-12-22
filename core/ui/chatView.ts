/**
 * Chat View - Main TypeScript module
 * Generates the complete chat view HTML (layout + styles + webview script).
 */

import { styles } from './styles';
import { htmlLayout } from './layout';
import { harnessScript, harnessStyles } from './harnessView';
import { modelPickerScript, modelPickerStyles } from './modelPicker';

/**
 * Initialize and generate the complete HTML document
 */
export interface ChatViewOptions {
  /**
   * Per-render nonce for the inline `<script>` tags, and the value used in the page's
   * Content-Security-Policy. Supplied by the VS Code host, where the policy must travel with
   * the document. The browser build omits it: its policy comes from the extension manifest and
   * its scripts are extracted to files at build time.
   */
  nonce?: string;
  /** The origin the webview will serve local resources from (`webview.cspSource`). */
  cspSource?: string;
}

export function generateChatViewHTML(options: ChatViewOptions = {}): string {
  const styleTag = styles.getAllStyles();
  const layoutHTML = htmlLayout.getAllHTML();
  const nonceAttr = options.nonce ? ` nonce="${options.nonce}"` : '';

  // Scripts are locked to this render's nonce, so markup injected into the page later — by a
  // model reply or a file the agent read — cannot execute. `connect-src` is omitted entirely:
  // the page never makes requests of its own, the host does.
  const csp = options.nonce
    ? `<meta http-equiv="Content-Security-Policy" content="${[
        `default-src 'none'`,
        `img-src ${options.cspSource ?? ''} https: data:`.trim(),
        `style-src ${options.cspSource ?? ''} 'unsafe-inline'`.trim(),
        `font-src ${options.cspSource ?? ''}`.trim(),
        `script-src 'nonce-${options.nonce}'`
      ].join('; ')}">`
    : '';

  const html = layoutHTML.replace(
    '</head>',
    `${csp}${styleTag}<style>${harnessStyles}</style><style>${modelPickerStyles}</style></head>`
  ).replace(
    '</body>',
    `<script${nonceAttr}>${harnessScript}</script>`
    + `<script${nonceAttr}>${modelPickerScript}</script>`
    + `<script${nonceAttr}>${getInitializationScript()}</script></body>`
  );

  return html;
}

/**
 * The webview script. Everything runs inside the webview sandbox, so the classes
 * are defined inline (no module imports are available there).
 */
function getInitializationScript(): string {
  return `
    (function() {
      const vscode = acquireVsCodeApi();

      function escapeHtml(text) {
        return String(text == null ? '' : text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      }

      // ==================== Message rendering ====================
      class MessageRenderer {
        constructor(messagesDivId) {
          this.messagesDiv = document.getElementById(messagesDivId);
          this.currentAiBubble = null;   // bubble that tool results attach to
          this.streamingBubble = null;   // bubble being filled by streamToken
        }
        compileMarkdownToHtml(rawText) {
          if (!rawText) return '';
          let codeBlocks = [];
          let html = escapeHtml(rawText);

          html = html.replace(/\`\`\`(\\w*)\\n([\\s\\S]*?)\`\`\`/g, (match, lang, code) => {
            const language = (lang || '').trim() || 'plaintext';
            const uid = 'code_' + Math.random().toString(36).substring(2, 11);
            const codeHtml = '<div class="md-code-block"><div class="md-code-header"><span class="md-code-lang">'+language+'</span><button class="md-copy-btn" data-copy-target="'+uid+'">Copy</button></div><pre class="md-code-pre"><code id="'+uid+'">'+code.replace(/^\\n+|\\n+$/g, '')+'</code></pre></div>';
            codeBlocks.push(codeHtml);
            return '__CODE_BLOCK_' + (codeBlocks.length - 1) + '__';
          });

          html = html.replace(/\`([^\`\\n]+)\`/g, '<code class="inline-code">$1</code>');
          html = html.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
          html = html.replace(/(^|[^*])\\*([^*\\n]+)\\*(?!\\*)/g, '$1<em>$2</em>');
          html = html.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

          html = html.replace(/^######\\s+(.+)$/gm, '<h6>$1</h6>');
          html = html.replace(/^#####\\s+(.+)$/gm, '<h5>$1</h5>');
          html = html.replace(/^####\\s+(.+)$/gm, '<h4>$1</h4>');
          html = html.replace(/^###\\s+(.+)$/gm, '<h3>$1</h3>');
          html = html.replace(/^##\\s+(.+)$/gm, '<h2>$1</h2>');
          html = html.replace(/^#\\s+(.+)$/gm, '<h1>$1</h1>');

          html = html.replace(/^(?:- |\\* )(.+(?:\\n(?:- |\\* ).+)*)/gm, (match) => {
            const items = match.split('\\n').map(line => '<li>'+line.replace(/^(- |\\* )/, '')+'</li>').join('');
            return '<ul>'+items+'</ul>';
          });

          html = html.replace(/^(?:\\d+\\. )(.+(?:\\n\\d+\\. .+)*)/gm, (match) => {
            const items = match.split('\\n').map(line => '<li>'+line.replace(/^\\d+\\. /, '')+'</li>').join('');
            return '<ol>'+items+'</ol>';
          });

          html = html.replace(/(^|\\n)&gt;\\s?(.*)/g, '$1<blockquote>$2</blockquote>');

          // GitHub-style tables: a header row, a separator row of dashes (with optional colons
          // for alignment), then body rows. Cells are already HTML-escaped at this point.
          html = html.replace(/^[ \\t]*\\|.*\\|[ \\t]*\\n[ \\t]*\\|(?:[ \\t]*:?-+:?[ \\t]*\\|)+[ \\t]*(?:\\n[ \\t]*\\|.*\\|[ \\t]*)*/gm, (table) => {
            const rows = table.trim().split('\\n').map(r => r.trim());
            const cells = (row) => row.replace(/^\\|/, '').replace(/\\|$/, '').split('|').map(c => c.trim());
            const aligns = cells(rows[1]).map(c => /^:-+:$/.test(c) ? 'center' : /^-+:$/.test(c) ? 'right' : 'left');
            const cell = (tag, text, i) => '<' + tag + (aligns[i] && aligns[i] !== 'left' ? ' style="text-align:' + aligns[i] + '"' : '') + '>' + text + '</' + tag + '>';
            const head = '<thead><tr>' + cells(rows[0]).map((c, i) => cell('th', c, i)).join('') + '</tr></thead>';
            const body = rows.slice(2).map(r => '<tr>' + cells(r).map((c, i) => cell('td', c, i)).join('') + '</tr>').join('');
            return '<div class="md-table-wrap"><table class="md-table">' + head + (body ? '<tbody>' + body + '</tbody>' : '') + '</table></div>';
          });

          const blocks = html.split(/\\n\\s*\\n/).map(b => b.trim()).filter(Boolean);
          html = blocks.map(block => {
            if (/^<(h\\d|ul|ol|li|blockquote|div|pre|table)/.test(block) || /^__CODE_BLOCK_\\d+__$/.test(block)) return block;
            return '<p>'+block.replace(/\\n/g, '<br/>')+'</p>';
          }).join('');

          codeBlocks.forEach((blockHtml, index) => {
            html = html.replace('__CODE_BLOCK_' + index + '__', blockHtml);
          });

          return html;
        }
        scrollToBottom() { this.messagesDiv.scrollTop = this.messagesDiv.scrollHeight; }
        appendUserMessage(text, onResend) {
          const wrap = document.createElement('div');
          wrap.className = 'user-msg-wrap';
          const msgDiv = document.createElement('div');
          msgDiv.className = 'message user';
          msgDiv.textContent = text;
          const resendBtn = document.createElement('button');
          resendBtn.className = 'resend-btn';
          resendBtn.title = 'Resend';
          resendBtn.innerHTML = '↺';
          resendBtn.addEventListener('click', () => onResend && onResend(text));
          wrap.appendChild(msgDiv);
          wrap.appendChild(resendBtn);
          this.messagesDiv.appendChild(wrap);
          this.scrollToBottom();
        }
        appendAssistantBubble(html, extraClass) {
          const msgDiv = document.createElement('div');
          msgDiv.className = 'message ai' + (extraClass ? ' ' + extraClass : '');
          msgDiv.innerHTML = html || '';
          this.messagesDiv.appendChild(msgDiv);
          this.currentAiBubble = msgDiv;
          this.scrollToBottom();
          return msgDiv;
        }
        appendAssistantRendered(text) {
          return this.appendAssistantBubble(this.compileMarkdownToHtml(text || ''));
        }
        startStreamingBubble() {
          this.streamingBubble = this.appendAssistantBubble('');
          this.streamingBubble.dataset.rawContent = '';
        }
        appendStreamToken(token) {
          if (!this.streamingBubble) { this.startStreamingBubble(); }
          const raw = (this.streamingBubble.dataset.rawContent || '') + token;
          this.streamingBubble.dataset.rawContent = raw;
          this.streamingBubble.innerHTML = this.compileMarkdownToHtml(raw);
          this.scrollToBottom();
        }
        finishStreamingBubble(text) {
          const bubble = this.streamingBubble;
          this.streamingBubble = null;
          const html = this.compileMarkdownToHtml(text || '');
          if (bubble) {
            if (!html.trim()) {
              bubble.remove();
              if (this.currentAiBubble === bubble) this.currentAiBubble = null;
            } else {
              bubble.innerHTML = html;
              delete bubble.dataset.rawContent;
              this.currentAiBubble = bubble;
            }
          } else if (html.trim()) {
            this.appendAssistantBubble(html);
          }
          this.scrollToBottom();
        }
        showStatusBox(label) {
          let box = document.getElementById('agent-status-box');
          if (!box) {
            box = document.createElement('div');
            box.id = 'agent-status-box';
            box.className = 'agent-status-box';
            const header = document.createElement('div');
            header.className = 'agent-status-header';
            header.id = 'agent-status-header';
            const thinking = document.createElement('div');
            thinking.className = 'agent-status-thinking';
            thinking.id = 'agent-status-thinking';
            box.appendChild(header);
            box.appendChild(thinking);
          }
          // Keep the status box at the bottom of the conversation
          this.messagesDiv.appendChild(box);
          box.classList.remove('hidden');
          document.getElementById('agent-status-header').textContent = label || 'Working\\u2026';
          this.scrollToBottom();
          return box;
        }
        updateStatusThinking(text) {
          const el = document.getElementById('agent-status-thinking');
          if (el) {
            el.textContent += text;
            const box = document.getElementById('agent-status-box');
            if (box) box.scrollTop = box.scrollHeight;
            this.scrollToBottom();
          }
        }
        updateStatusLabel(label) {
          const el = document.getElementById('agent-status-header');
          if (el) el.textContent = label;
        }
        hideStatusBox() {
          const box = document.getElementById('agent-status-box');
          if (box) {
            box.classList.add('hidden');
            const thinking = document.getElementById('agent-status-thinking');
            if (thinking) thinking.textContent = '';
          }
        }
        clear() {
          this.messagesDiv.innerHTML = '';
          this.currentAiBubble = null;
          this.streamingBubble = null;
        }
      }

      // ==================== Agent run panel ====================
      // One card per agent run instead of a bubble per action: a header with the live status, one
      // row per tool call (what it did, whether it worked, how long it took, the output folded
      // away until clicked), the model's thinking folded into the step it belongs to, and notes
      // the user sent mid-run. A reopened chat rebuilds the same card from the saved history.
      function el(tag, cls, text) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
      }
      function seconds(ms) {
        const t = Math.max(0, ms) / 1000;
        if (t < 10) return t.toFixed(1) + 's';
        const s = Math.round(t);
        return s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's';
      }
      class AgentRunPanel {
        /** live: a run in progress (spinner, timings); otherwise a finished run being restored. */
        constructor(renderer, live) {
          this.mr = renderer;
          this.live = live;
          this.finished = false;
          this.count = 0;
          this.failed = 0;
          this.current = null;
          this.thinking = null;
          this.startedAt = Date.now();
          this.root = el('div', 'agent-run' + (live ? ' running' : ''));
          this.header = el('div', 'agent-run-header');
          this.header.tabIndex = 0;
          this.header.setAttribute('role', 'button');
          this.header.setAttribute('aria-expanded', 'true');
          this.header.title = 'Show or hide the steps';
          this.header.appendChild(el('span', 'agent-run-spinner'));
          this.header.appendChild(el('span', 'agent-run-title', 'Agent'));
          this.statusEl = this.header.appendChild(el('span', 'agent-run-status'));
          this.metaEl = this.header.appendChild(el('span', 'agent-run-meta'));
          this.header.appendChild(el('span', 'agent-run-caret', '▾'));
          this.header.addEventListener('click', () => this.toggle());
          this.header.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.toggle(); } });
          this.stepsEl = el('div', 'agent-run-steps');
          this.root.appendChild(this.header);
          this.root.appendChild(this.stepsEl);
          renderer.messagesDiv.appendChild(this.root);
          renderer.currentAiBubble = null;
          if (live) { this.tick = setInterval(() => this.renderMeta(), 1000); }
          this.renderMeta();
          renderer.scrollToBottom();
        }
        toggle() {
          const collapsed = this.root.classList.toggle('collapsed');
          this.header.setAttribute('aria-expanded', String(!collapsed));
        }
        renderMeta() {
          const parts = [this.count + (this.count === 1 ? ' step' : ' steps')];
          if (this.failed) parts.push(this.failed + ' failed');
          if (this.live) parts.push(seconds((this.endedAt || Date.now()) - this.startedAt));
          this.metaEl.textContent = parts.join(' · ');
        }
        setStatus(text) { this.statusEl.textContent = text || ''; }
        /** Keep the newest step in view while the run goes on, unless the user scrolled up to read. */
        follow() {
          const s = this.stepsEl;
          if (s.scrollHeight - s.scrollTop - s.clientHeight < 80) s.scrollTop = s.scrollHeight;
          this.mr.scrollToBottom();
        }
        newRow(cls) {
          const row = el('div', 'agent-step ' + cls);
          row.appendChild(el('span', 'agent-step-icon'));
          const body = row.appendChild(el('div', 'agent-step-body'));
          const line = body.appendChild(el('div', 'agent-step-line'));
          this.stepsEl.appendChild(row);
          return { row, body, line };
        }
        addStep(markdown) {
          this.closeThinking();
          if (this.current) this.settle(this.current, 'stopped');
          const { row, line } = this.newRow(this.live ? 'running' : 'done');
          const label = line.appendChild(el('span', 'agent-step-label'));
          label.innerHTML = this.mr.compileMarkdownToHtml(markdown || '');
          line.appendChild(el('span', 'agent-step-time'));
          row.dataset.started = String(Date.now());
          this.current = row;
          this.count++;
          this.renderMeta();
          this.follow();
          return row;
        }
        setWaiting(on) { if (this.current) this.current.classList.toggle('waiting', !!on); }
        settle(row, state) {
          row.classList.remove('running', 'waiting');
          row.classList.add(state);
          if (this.live && row.dataset.started) {
            row.querySelector('.agent-step-time').textContent = seconds(Date.now() - Number(row.dataset.started));
          }
          if (this.current === row) this.current = null;
        }
        addResult(command, output) {
          const text = String(output == null ? '' : output);
          const row = this.current || this.addStep('');
          const failed = /^(FAILED|BLOCKED|DECLINED)/.test(text);
          // The model asked for the step it had just run: it was answered with the earlier result.
          const repeated = !failed && text.indexOf('REPEATED:') === 0;
          this.settle(row, failed ? 'failed' : repeated ? 'repeated' : 'done');
          if (failed) { this.failed++; this.renderMeta(); }
          const details = row.querySelector('.agent-step-body').appendChild(el('details', 'agent-step-output'));
          // A file read starts with "[path · N lines]": that count is the file's. Otherwise count
          // lines, not line breaks (a trailing newline does not start another line).
          const header = /^\\[[^\\]\\n]+ · (\\d+) lines?\\]/.exec(text);
          const nl = String.fromCharCode(10);
          const lines = header ? Number(header[1]) : text ? text.split(nl).length - (text.endsWith(nl) ? 1 : 0) : 0;
          // The step line already says what ran; the fold says how much came back, and opens on
          // the exact command followed by its output.
          const summary = details.appendChild(el('summary'));
          summary.appendChild(el('span', 'agent-step-summary', failed ? 'Error' : repeated ? 'Not run again, earlier result' : 'Output'));
          summary.appendChild(el('span', 'agent-step-size', text ? lines + (lines === 1 ? ' line' : ' lines') : 'empty'));
          const pre = details.appendChild(el('pre'));
          if (command) pre.appendChild(el('div', 'agent-step-command', command));
          pre.appendChild(el('code', '', text || '(no output)'));
          this.follow();
        }
        thinkingToken(text) {
          if (!this.thinking) {
            const { row, body } = this.newRow('thinking' + (this.live ? ' running' : ''));
            const details = body.appendChild(el('details', 'agent-step-output'));
            const summary = details.appendChild(el('summary'));
            this.thinkingLabel = summary.appendChild(el('span', 'agent-step-label', 'Thinking…'));
            this.thinkingSize = summary.appendChild(el('span', 'agent-step-size'));
            this.thinkingText = details.appendChild(el('pre')).appendChild(el('code'));
            this.thinking = row;
            this.thinkingStarted = Date.now();
          }
          this.thinkingText.textContent += text || '';
          this.thinkingSize.textContent = this.thinkingText.textContent.length.toLocaleString() + ' chars';
          this.follow();
        }
        closeThinking() {
          if (!this.thinking) return;
          this.thinking.classList.remove('running');
          this.thinking.classList.add('done');
          this.thinkingLabel.textContent = this.live ? 'Thought for ' + seconds(Date.now() - this.thinkingStarted) : 'Thought';
          this.thinking = null;
        }
        addNote(text) {
          this.closeThinking();
          const { line } = this.newRow('note');
          line.appendChild(el('span', 'agent-step-label', text));
          this.follow();
        }
        /** The run is over: stop the clock, mark an unanswered step as stopped, drop an empty card. */
        finish() {
          if (this.finished) return;
          this.finished = true;
          this.closeThinking();
          if (this.current) this.settle(this.current, 'stopped');
          if (this.tick) clearInterval(this.tick);
          this.endedAt = Date.now();
          this.root.classList.remove('running');
          if (!this.stepsEl.children.length) { this.root.remove(); return; }
          const stopped = !!this.stepsEl.querySelector('.agent-step.stopped');
          this.root.classList.toggle('stopped', stopped);
          this.setStatus(this.live ? (stopped ? 'Stopped' : 'Finished') : '');
          this.renderMeta();
        }
        dispose() { if (this.tick) clearInterval(this.tick); this.finished = true; }
      }

      // ==================== Chat history ====================
      // The list of chats: pinned ones first in the order you set, the rest grouped by when they
      // were last active. Rename, pin, reorder pinned chats, download and delete from each row;
      // a search box filters by title and content. The host sends summaries, not whole chats.
      function timeAgo(ms) {
        if (!ms) return '';
        const s = Math.max(0, (Date.now() - ms) / 1000);
        if (s < 60) return 'just now';
        const m = Math.floor(s / 60);
        if (m < 60) return m + ' min ago';
        const h = Math.floor(m / 60);
        if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
        const d = Math.floor(h / 24);
        if (d === 1) return 'yesterday';
        if (d < 7) return d + ' days ago';
        if (d < 30) { const w = Math.floor(d / 7); return w + (w === 1 ? ' week ago' : ' weeks ago'); }
        if (d < 365) { const mo = Math.floor(d / 30); return mo + (mo === 1 ? ' month ago' : ' months ago'); }
        const y = Math.floor(d / 365);
        return y + (y === 1 ? ' year ago' : ' years ago');
      }
      function dayGroup(ms) {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const day = 86400000;
        if (ms >= start.getTime()) return 'Today';
        if (ms >= start.getTime() - day) return 'Yesterday';
        if (ms >= start.getTime() - 6 * day) return 'Previous 7 days';
        if (ms >= start.getTime() - 29 * day) return 'Previous 30 days';
        return 'Older';
      }
      const MODE_LABEL = { chat: 'Chat', agent: 'Agent', 'agent-auto': 'Auto-Edit', plan: 'Plan' };

      class SessionList {
        constructor(vscode, container, countEl) {
          this.vscode = vscode;
          this.container = container;
          this.countEl = countEl;
          this.sessions = [];
          this.filter = '';
          this.confirmId = null;
          this.confirmTimer = null;
        }
        setSessions(list) { this.sessions = Array.isArray(list) ? list : []; this.render(); }
        setFilter(q) { this.filter = String(q || '').trim().toLowerCase(); this.render(); }
        render() {
          if (this.container.querySelector('.session-rename')) return;   // do not throw away a rename in progress
          const q = this.filter;
          const shown = this.sessions.filter(s => !q || (s.search || '').indexOf(q) >= 0 || String(s.title || '').toLowerCase().indexOf(q) >= 0);
          this.countEl.textContent = this.sessions.length ? (q ? shown.length + ' of ' + this.sessions.length : this.sessions.length + (this.sessions.length === 1 ? ' chat' : ' chats')) : '';
          this.container.innerHTML = '';
          if (!shown.length) {
            this.container.appendChild(el('div', 'sessions-empty', q ? 'No chats match “' + this.filter + '”.' : 'No chats yet. Start one with + New Chat.'));
            return;
          }
          const pinned = shown.filter(s => s.pinned);
          const recent = shown.filter(s => !s.pinned).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          if (pinned.length) {
            this.container.appendChild(el('div', 'section-header', 'Pinned'));
            pinned.forEach((s, i) => this.container.appendChild(this.row(s, { first: i === 0, last: i === pinned.length - 1, canMove: !q })));
          }
          let group = '';
          recent.forEach(s => {
            const g = dayGroup(s.updatedAt || 0);
            if (g !== group) { group = g; this.container.appendChild(el('div', 'section-header', g)); }
            this.container.appendChild(this.row(s, null));
          });
        }
        action(label, title, onClick, extra) {
          const b = el('button', 'session-action' + (extra ? ' ' + extra : ''), label);
          b.title = title;
          b.setAttribute('aria-label', title);
          b.addEventListener('click', e => { e.stopPropagation(); onClick(b); });
          return b;
        }
        row(s, order) {
          const item = el('div', 'session-item' + (s.current ? ' current' : '') + (s.pinned ? ' pinned' : ''));
          item.setAttribute('role', 'listitem');
          const main = item.appendChild(el('div', 'session-main'));
          main.tabIndex = 0;
          main.title = 'Open this chat';
          const open = () => this.vscode.postMessage({ type: 'selectSession', sessionId: s.id });
          main.addEventListener('click', open);
          main.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
          const titleRow = main.appendChild(el('div', 'session-title-row'));
          if (s.pinned) titleRow.appendChild(el('span', 'session-pin', '📌'));
          const title = titleRow.appendChild(el('span', 'session-title', s.title || 'New chat'));
          title.addEventListener('dblclick', e => { e.stopPropagation(); this.rename(s, title); });
          if (s.preview && s.preview !== s.title) main.appendChild(el('div', 'session-preview', s.preview));
          const meta = main.appendChild(el('div', 'session-meta'));
          const parts = [MODE_LABEL[s.mode] || s.mode, s.messages + (s.messages === 1 ? ' message' : ' messages'), 'active ' + timeAgo(s.updatedAt)];
          if (s.current) parts.unshift('Open now');
          meta.textContent = parts.filter(Boolean).join(' · ');
          if (s.updatedAt) meta.title = 'Last active ' + new Date(s.updatedAt).toLocaleString() + (s.createdAt ? ' · started ' + new Date(s.createdAt).toLocaleString() : '');

          const actions = item.appendChild(el('div', 'session-actions'));
          if (order && order.canMove) {
            const up = actions.appendChild(this.action('▲', 'Move up', () => this.vscode.postMessage({ type: 'moveSession', sessionId: s.id, direction: 'up' })));
            const down = actions.appendChild(this.action('▼', 'Move down', () => this.vscode.postMessage({ type: 'moveSession', sessionId: s.id, direction: 'down' })));
            up.disabled = order.first;
            down.disabled = order.last;
          }
          actions.appendChild(this.action('✎', 'Rename', () => this.rename(s, title)));
          actions.appendChild(this.action('📌', s.pinned ? 'Unpin' : 'Pin to the top', () => this.vscode.postMessage({ type: 'pinSession', sessionId: s.id, pinned: !s.pinned }), s.pinned ? 'active' : ''));
          actions.appendChild(this.action('⬇', 'Download as Markdown', () => this.vscode.postMessage({ type: 'exportSession', sessionId: s.id })));
          actions.appendChild(this.action(this.confirmId === s.id ? 'Delete?' : '✕', this.confirmId === s.id ? 'Click again to delete this chat' : 'Delete', b => this.remove(s, b), 'danger' + (this.confirmId === s.id ? ' confirm' : '')));
          return item;
        }
        /** Delete asks once more on the same button, so a slip of the mouse cannot lose a chat. */
        remove(s, button) {
          if (this.confirmId === s.id) {
            this.confirmId = null;
            this.vscode.postMessage({ type: 'deleteSession', sessionId: s.id });
            return;
          }
          this.confirmId = s.id;
          button.textContent = 'Delete?';
          button.classList.add('confirm');
          button.title = 'Click again to delete this chat';
          clearTimeout(this.confirmTimer);
          this.confirmTimer = setTimeout(() => { this.confirmId = null; this.render(); }, 4000);
        }
        rename(s, titleEl) {
          const input = el('input', 'session-rename');
          input.value = s.title || '';
          input.maxLength = 120;
          input.setAttribute('aria-label', 'Chat title');
          titleEl.replaceWith(input);
          input.focus();
          input.select();
          let done = false;
          const finish = save => {
            if (done) return;
            done = true;
            const value = input.value.trim();
            input.replaceWith(titleEl);
            if (save && value && value !== s.title) {
              titleEl.textContent = value;
              this.vscode.postMessage({ type: 'renameSession', sessionId: s.id, title: value });
            } else {
              this.render();
            }
          };
          input.addEventListener('click', e => e.stopPropagation());
          input.addEventListener('keydown', e => {
            e.stopPropagation();
            if (e.key === 'Enter') finish(true);
            if (e.key === 'Escape') finish(false);
          });
          input.addEventListener('blur', () => finish(true));
        }
      }

      // ==================== Agent change review panel ====================
      class PendingOpsPanel {
        constructor(vscode) {
          this.vscode = vscode;
          this.panel = document.getElementById('pending-ops-panel');
          this.list = document.getElementById('pending-ops-list');
          this.toggle = document.getElementById('pending-ops-toggle');
          this.approveAll = document.getElementById('approve-all-ops');
          this.rejectAll = document.getElementById('reject-all-ops');
          this.expanded = true;
          this.setupListeners();
        }
        setupListeners() {
          this.toggle.addEventListener('click', () => {
            this.expanded = !this.expanded;
            this.toggle.textContent = (this.expanded ? '▼' : '▶') + ' Agent Changes';
            this.list.style.display = this.expanded ? 'flex' : 'none';
          });
          this.approveAll.addEventListener('click', () => this.vscode.postMessage({ type: 'approveAllOps' }));
          this.rejectAll.addEventListener('click', () => this.vscode.postMessage({ type: 'rejectAllOps' }));
        }
        makeItem(typeClass, typeLabel, path, opType, idx, hint) {
          const item = document.createElement('div');
          item.className = 'pending-op-item';
          item.innerHTML = '<div class="pending-op-item-header"><span class="pending-op-type '+typeClass+'" title="'+escapeHtml(hint)+'">'+typeLabel+'</span><span class="pending-op-path" title="'+escapeHtml(path)+'">'+escapeHtml(path)+'</span><button class="pending-op-btn" style="padding:2px 4px;font-size:8px;" title="Keep this change">✓</button><button class="pending-op-btn" style="padding:2px 4px;font-size:8px;" title="Revert this change">↶</button></div>';
          item.querySelector('button:nth-child(3)').addEventListener('click', () => this.vscode.postMessage({type:'approveOp', opType:opType, index:idx}));
          item.querySelector('button:nth-child(4)').addEventListener('click', () => this.vscode.postMessage({type:'rejectOp', opType:opType, index:idx}));
          return item;
        }
        render(edits, deletes) {
          this.list.innerHTML = '';
          edits.forEach((edit, idx) => {
            const created = !!edit.created;
            this.list.appendChild(this.makeItem('write', created ? 'A' : 'M', edit.relativePath, 'write', idx, created ? 'Created by agent' : 'Modified by agent'));
          });
          deletes.forEach((dPath, idx) => {
            this.list.appendChild(this.makeItem('delete', 'D', dPath, 'delete', idx, 'Deleted by agent'));
          });
          const count = edits.length + deletes.length;
          this.toggle.textContent = (this.expanded ? '▼' : '▶') + ' Agent Changes (' + count + ')';
          this.panel.classList.toggle('hidden', count === 0);
        }
      }

      // ==================== File attachments ====================
      class FileAttachment {
        constructor() {
          this.attachedFiles = new Map();
          this.input = document.getElementById('file-upload');
          this.btn = document.getElementById('attach-file-btn');
          this.container = document.getElementById('attached-files');
          this.setupListeners();
        }
        setupListeners() {
          this.btn.addEventListener('click', () => this.input.click());
          this.input.addEventListener('change', (e) => {
            Array.from(e.target.files || []).forEach(file => {
              if (!this.attachedFiles.has(file.name)) {
                this.attachedFiles.set(file.name, file);
                this.addFileDisplay(file.name);
              }
            });
            this.input.value = '';
          });
        }
        addFileDisplay(name) {
          const item = document.createElement('div');
          item.className = 'attached-file-item';
          item.innerHTML = '<span>📄 '+escapeHtml(name)+'</span><button class="attached-file-remove" type="button">✕</button>';
          item.querySelector('button').addEventListener('click', () => {
            this.attachedFiles.delete(name);
            this.refreshDisplay();
          });
          this.container.appendChild(item);
        }
        refreshDisplay() {
          this.container.innerHTML = '';
          this.attachedFiles.forEach(f => this.addFileDisplay(f.name));
        }
        async getFilesData() {
          return Promise.all(Array.from(this.attachedFiles.values()).map(file => new Promise(resolve => {
            const reader = new FileReader();
            reader.onerror = () => resolve({name:file.name, type:file.type, size:file.size, isImage:false, content:''});
            if (file.type.startsWith('image/')) {
              reader.onload = (e) => resolve({name:file.name, type:file.type, size:file.size, isImage:true, content:e.target.result});
              reader.readAsDataURL(file);
            } else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
              // Binary: handed over as a data URL so the host can extract the text with a PDF parser.
              reader.onload = (e) => resolve({name:file.name, type:file.type, size:file.size, isImage:false, isPdf:true, content:e.target.result});
              reader.readAsDataURL(file);
            } else {
              reader.onload = (e) => resolve({name:file.name, type:file.type, size:file.size, isImage:false, content:e.target.result});
              reader.readAsText(file);
            }
          })));
        }
        clear() { this.attachedFiles.clear(); this.container.innerHTML = ''; }
        hasFiles() { return this.attachedFiles.size > 0; }
        names() { return Array.from(this.attachedFiles.keys()); }
      }

      // ==================== Plugin manager ====================
      // One compact row per plugin, grouped in collapsible sections with "N · M on" counts. A
      // search box (name, id, description) and an All / On / Off / Yours filter narrow the list;
      // clicking a row shows its full description and arguments.
      class PluginManager {
        constructor(vscode) {
          this.vscode = vscode;
          this.list = document.getElementById('plugins-list');
          this.countEl = document.getElementById('plugins-enabled-count');
          this.plugins = {};
          this.notice = '';
          this.query = '';
          this.filter = 'all';
          this.collapsed = {};
          this.expanded = {};
          /** Set by the init script: switches to the harness screen with one preselected. */
          this.showHarness = () => {};
          const search = document.getElementById('plugins-search');
          if (search) search.addEventListener('input', () => { this.query = search.value.trim().toLowerCase(); this.draw(); });
          document.querySelectorAll('.plugins-filter button').forEach(b => b.addEventListener('click', () => {
            this.filter = b.dataset.filter || 'all';
            document.querySelectorAll('.plugins-filter button').forEach(x => x.classList.toggle('active', x === b));
            this.draw();
          }));
        }
        render(plugins, notice) {
          this.plugins = plugins || {};
          this.notice = notice || '';
          this.draw();
        }
        matches(p) {
          if (this.filter === 'on' && !p.enabled) return false;
          if (this.filter === 'off' && p.enabled) return false;
          if (this.filter === 'user' && p.source !== 'user') return false;
          if (!this.query) return true;
          return [p.name, p.id, p.description].some(v => String(v || '').toLowerCase().indexOf(this.query) >= 0);
        }
        draw() {
          this.list.innerHTML = '';
          if (this.notice) {
            // Why your own plugins are missing (no folder open, Restricted Mode), where you look for them.
            this.list.appendChild(el('div', 'plugins-notice', this.notice));
          }
          // Harnesses are registered as skills so the agent can call them, but they are authored
          // and reasoned about separately, so they get their own section.
          const allSkills = this.plugins.skills || [];
          const grouped = {
            tools: this.plugins.tools || [],
            resources: this.plugins.resources || [],
            harnesses: allSkills.filter(s => s.harness),
            skills: allSkills.filter(s => !s.harness)
          };
          const categories = [['tools', 'Tools'], ['resources', 'Resources'], ['harnesses', 'Workflow-harnesses'], ['skills', 'Skills']];
          let shownAny = false;
          categories.forEach(([cat, label]) => {
            const all = grouped[cat] || [];
            if (!all.length) return;
            const items = all.filter(p => this.matches(p));
            if (!items.length) return;
            shownAny = true;
            const narrowed = this.query || this.filter !== 'all';
            const collapsed = !narrowed && !!this.collapsed[cat];
            const head = el('button', 'plugins-section' + (collapsed ? ' collapsed' : ''));
            head.type = 'button';
            head.setAttribute('aria-expanded', String(!collapsed));
            head.appendChild(el('span', 'plugins-caret', '▾'));
            head.appendChild(el('span', 'plugins-section-label', label));
            const on = all.filter(p => p.enabled).length;
            head.appendChild(el('span', 'plugins-section-count', (narrowed ? items.length + ' of ' : '') + all.length + ' · ' + on + ' on'));
            head.addEventListener('click', () => { this.collapsed[cat] = !this.collapsed[cat]; this.draw(); });
            this.list.appendChild(head);
            if (collapsed) return;
            const group = el('div', 'plugins-group');
            items.forEach(p => group.appendChild(this.row(p)));
            this.list.appendChild(group);
          });
          if (!shownAny) {
            const any = Object.values(this.plugins).some(v => Array.isArray(v) && v.length);
            this.list.appendChild(el('div', 'sessions-empty', any ? 'No plugins match.' : 'No plugins registered yet.'));
          }
        }
        row(p) {
          const key = (p.harness ? 'h:' : '') + p.id;
          const open = !!this.expanded[key];
          const row = el('div', 'plugin-row' + (p.enabled ? '' : ' off') + (open ? ' open' : ''));
          const cb = row.appendChild(el('input'));
          cb.type = 'checkbox';
          cb.checked = !!p.enabled;
          cb.title = p.enabled ? 'Enabled: offered to the agent. Click to disable.' : 'Disabled. Click to enable.';
          cb.setAttribute('aria-label', (p.enabled ? 'Disable ' : 'Enable ') + (p.name || p.id));
          cb.addEventListener('change', () => this.vscode.postMessage({ type: 'togglePlugin', pluginId: p.id, enabled: cb.checked }));

          const body = row.appendChild(el('div', 'plugin-body'));
          body.tabIndex = 0;
          body.title = open ? 'Hide details' : 'Show details';
          const toggle = () => { this.expanded[key] = !open; this.draw(); };
          body.addEventListener('click', toggle);
          body.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
          const line = body.appendChild(el('div', 'plugin-line'));
          line.appendChild(el('span', 'plugin-name', p.name || p.id));
          if (p.source === 'user') line.appendChild(el('span', 'plugin-badge user', 'yours'));
          if (p.egress) line.appendChild(el('span', 'plugin-badge warn', 'sends data out'));
          line.appendChild(el('span', 'plugin-id', p.id));
          if (p.description) body.appendChild(el('div', 'plugin-desc', p.description));
          if (open) {
            const facts = body.appendChild(el('div', 'plugin-facts'));
            const list = [];
            list.push('v' + (p.version || '1.0.0'));
            list.push(p.source === 'user' ? 'from .continued/plugins/' : 'built-in');
            if (p.readOnly && !p.egress) list.push('read-only, never asks');
            if (p.egress) list.push('always asks before it runs');
            facts.textContent = list.join(' · ');
            const args = Array.isArray(p.args) ? p.args : [];
            if (args.length) {
              const argList = body.appendChild(el('div', 'plugin-args'));
              args.forEach(a => {
                const item = argList.appendChild(el('div', 'plugin-arg'));
                item.appendChild(el('code', '', a.name + (a.required ? '*' : '')));
                const text = [a.description, a.default ? 'default ' + a.default : ''].filter(Boolean).join(' · ');
                if (text) item.appendChild(el('span', '', ' ' + text));
              });
            }
          }

          const actions = row.appendChild(el('div', 'plugin-row-actions'));
          const btn = (label, title, onClick) => {
            const b = el('button', 'session-action', label);
            b.title = title;
            b.setAttribute('aria-label', title);
            b.addEventListener('click', e => { e.stopPropagation(); onClick(); });
            actions.appendChild(b);
          };
          if (p.harness) btn('↗', 'Open in the Harnesses screen', () => this.showHarness(p.id));
          else if (p.source === 'user') {
            btn('✎', 'Edit the plugin file', () => this.vscode.postMessage({ type: 'editPlugin', pluginId: p.id }));
            btn('✕', 'Delete the plugin file', () => this.vscode.postMessage({ type: 'deletePlugin', pluginId: p.id, pluginName: p.name }));
          }
          return row;
        }
        setCount(c) { this.countEl.textContent = String(c || '0'); }
      }

      // ==================== Global setup ====================
      const mr = new MessageRenderer('messages');
      const pops = new PendingOpsPanel(vscode);
      const fa = new FileAttachment();
      const pm = new PluginManager(vscode);
      let isWaiting = false;
      let isAgentRunning = false;
      /** The panel of the agent run in progress, if any. */
      let runPanel = null;
      function livePanel() {
        if (!runPanel || runPanel.finished) runPanel = new AgentRunPanel(mr, true);
        return runPanel;
      }
      function resetRunPanel() { if (runPanel) runPanel.dispose(); runPanel = null; }
      let currentPlan = '';

      const els = {
        historyScreen: document.getElementById('history-screen'),
        sessionsContainer: document.getElementById('sessions-list-container'),
        newChatBtn: document.getElementById('new-chat-btn'),
        pluginsScreen: document.getElementById('plugins-screen'),
        pluginsBackBtn: document.getElementById('plugins-back-btn'),
        reloadPluginsBtn: document.getElementById('reload-plugins-btn'),
        openPluginsFolderBtn: document.getElementById('open-plugins-folder-btn'),
        createToolBtn: document.getElementById('create-tool-btn'),
        createSkillBtn: document.getElementById('create-skill-btn'),
        createResourceBtn: document.getElementById('create-resource-btn'),
        createPluginModal: document.getElementById('create-plugin-modal'),
        pluginTypeInput: document.getElementById('plugin-type-input'),
        pluginNameInput: document.getElementById('plugin-name-input'),
        pluginDescriptionInput: document.getElementById('plugin-description-input'),
        pluginCodeInput: document.getElementById('plugin-code-input'),
        cancelPluginBtn: document.getElementById('cancel-plugin-btn'),
        createPluginSubmitBtn: document.getElementById('create-plugin-submit-btn'),
        chatContainer: document.getElementById('chat-container'),
        backBtn: document.getElementById('back-btn'),
        sendBtn: document.getElementById('send-btn'),
        promptInput: document.getElementById('prompt'),
        modelSelect: document.getElementById('model-select'),
        modeSelect: document.getElementById('mode-select'),
        clearBtn: document.getElementById('clear-btn'),
        settingsBtn: document.getElementById('settings-btn'),
        pluginsBtn: document.getElementById('plugins-btn'),
        harnessBtn: document.getElementById('harness-btn'),
        harnessScreen: document.getElementById('harness-screen'),
        planPanel: document.getElementById('plan-panel'),
        planContent: document.getElementById('plan-content'),
        executePlanBtn: document.getElementById('execute-plan-btn'),
        editPlanBtn: document.getElementById('edit-plan-btn'),
        cancelPlanBtn: document.getElementById('cancel-plan-btn'),
        approvalPanel: document.getElementById('approval-panel'),
        approvalMsg: document.getElementById('approval-msg'),
        approvalPreviewDetails: document.getElementById('approval-preview-details'),
        approvalPreview: document.getElementById('approval-preview'),
        allowBtn: document.getElementById('allow-btn'),
        denyBtn: document.getElementById('deny-btn'),
        deletePanel: document.getElementById('delete-panel'),
        deleteMsg: document.getElementById('delete-msg'),
        allowDelBtn: document.getElementById('allow-del-btn'),
        denyDelBtn: document.getElementById('deny-del-btn'),
        commandPanel: document.getElementById('command-panel'),
        commandMsg: document.getElementById('command-msg'),
        commandShellLabel: document.getElementById('command-shell-label'),
        commandTitle: document.getElementById('command-title'),
        commandDetail: document.getElementById('command-detail'),
        allowCmdBtn: document.getElementById('allow-cmd-btn'),
        denyCmdBtn: document.getElementById('deny-cmd-btn'),
        cancelAgentBtn: document.getElementById('cancel-agent-btn')
      };

      function hideApprovalPanels() {
        els.approvalPanel.style.display = 'none';
        els.deletePanel.style.display = 'none';
        els.commandPanel.style.display = 'none';
      }

      function setWorking(active, label, agent) {
        isWaiting = active;
        isAgentRunning = active && !!agent;
        // While an agent runs, Send stays usable: a message then becomes a note the agent reads at its next step.
        els.sendBtn.disabled = active && !agent;
        els.sendBtn.classList.toggle('working', active && !agent);
        els.sendBtn.textContent = active ? (agent ? 'Send note to agent' : (label || 'Working\\u2026')) : 'Send';
        if (els.cancelAgentBtn) els.cancelAgentBtn.classList.toggle('hidden', !active);
        if (active && agent) {
          mr.hideStatusBox();
          livePanel().setStatus(String(label || 'Working\\u2026').replace('⏳ ', ''));
        } else if (active) {
          mr.showStatusBox(label || 'Working\\u2026');
        } else {
          if (runPanel) runPanel.finish();
          mr.hideStatusBox();
          hideApprovalPanels();
        }
      }

      // Delegated so the markup carries no inline handler: inline handlers are forbidden by the
      // Content-Security-Policy on both surfaces, and add-on reviewers reject them.
      document.addEventListener('click', (event) => {
        const btn = event.target && event.target.closest ? event.target.closest('.md-copy-btn[data-copy-target]') : null;
        if (btn) { window.copyCodeSnippet(btn.getAttribute('data-copy-target')); }
      });

      window.copyCodeSnippet = function(id) {
        const el = document.getElementById(id);
        if (!el) return;
        navigator.clipboard.writeText(el.innerText).then(() => {
          const btn = el.closest('.md-code-block, .code-block-wrapper')?.querySelector('.md-copy-btn, .copy-btn');
          if (!btn) return;
          const orig = btn.textContent;
          btn.textContent = 'Copied!';
          setTimeout(() => btn.textContent = orig, 1500);
        }).catch(e => console.error('Copy failed', e));
      };

      function currentFileOrNull() {
        const text = document.getElementById('current-file-text')?.textContent || '';
        return text && text !== 'No file open' ? text : null;
      }

      // ==================== Event listeners ====================
      // The picker owns the searchable UI; els.modelSelect stays a hidden input carrying the id,
      // so everything below keeps reading .value and listening for 'change'.
      const modelPicker = window.ContinuedModelPicker.attach('model-picker');

      vscode.postMessage({ type: 'getModels' });
      els.modelSelect.addEventListener('change', () => vscode.postMessage({type:'saveModelPreference', model:els.modelSelect.value}));
      els.modeSelect.addEventListener('change', () => vscode.postMessage({type:'saveModePreference', mode:els.modeSelect.value}));

      if (els.cancelAgentBtn) {
        els.cancelAgentBtn.addEventListener('click', () => {
          vscode.postMessage({ type: 'cancelAgent' });
          setWorking(false);
          mr.appendAssistantRendered('⛔ Agent cancelled by user.');
        });
      }

      els.executePlanBtn.addEventListener('click', () => {
        if (!currentPlan) return;
        els.planPanel.classList.add('hidden');
        els.modeSelect.value = 'agent';
        vscode.postMessage({type:'saveModePreference', mode:'agent'});
        mr.appendUserMessage('▶ Execute plan', null);
        setWorking(true, '⏳ Agent starting…', true);
        vscode.postMessage({type:'executePlan', plan:currentPlan, model:els.modelSelect.value, currentFile: currentFileOrNull()});
        currentPlan = '';
      });
      els.editPlanBtn.addEventListener('click', () => {
        els.promptInput.value = 'Execute this plan:\\n\\n' + currentPlan;
        els.modeSelect.value = 'agent';
        vscode.postMessage({type:'saveModePreference', mode:'agent'});
        els.promptInput.focus();
        els.planPanel.classList.add('hidden');
      });
      els.cancelPlanBtn.addEventListener('click', () => {
        els.planPanel.classList.add('hidden');
        currentPlan = '';
      });

      els.newChatBtn.addEventListener('click', () => vscode.postMessage({type:'startNewChat'}));
      const sessionList = new SessionList(vscode, els.sessionsContainer, document.getElementById('sessions-count'));
      const sessionSearch = document.getElementById('sessions-search');
      if (sessionSearch) sessionSearch.addEventListener('input', () => sessionList.setFilter(sessionSearch.value));
      // "active 5 min ago" keeps counting while the list is on screen.
      setInterval(() => { if (!els.historyScreen.classList.contains('hidden')) sessionList.render(); }, 60000);
      els.settingsBtn.addEventListener('click', () => vscode.postMessage({type:'openSettings'}));
      els.pluginsBtn.addEventListener('click', () => {
        els.chatContainer.classList.add('hidden');
        els.pluginsScreen.classList.remove('hidden');
        vscode.postMessage({type:'getPlugins'});
      });
      els.pluginsBackBtn.addEventListener('click', () => {
        els.pluginsScreen.classList.add('hidden');
        els.chatContainer.classList.remove('hidden');
      });
      els.reloadPluginsBtn?.addEventListener('click', () => vscode.postMessage({type:'reloadPlugins'}));
      window.ContinuedHarness.init(vscode, {
        escapeHtml: escapeHtml,
        markdown: (text) => mr.compileMarkdownToHtml(text || ''),
        getModel: () => els.modelSelect.value,
        getMode: () => els.modeSelect.value,
        getModels: () => modelPicker.ids(),
        showChat: () => { els.harnessScreen.classList.add('hidden'); els.chatContainer.classList.remove('hidden'); }
      });
      pm.showHarness = (id) => {
        els.chatContainer.classList.add('hidden');
        els.pluginsScreen.classList.add('hidden');
        window.ContinuedHarness.open(id);
      };
      els.harnessBtn?.addEventListener('click', () => {
        els.chatContainer.classList.add('hidden');
        els.pluginsScreen.classList.add('hidden');
        window.ContinuedHarness.open();
      });
      els.openPluginsFolderBtn?.addEventListener('click', () => vscode.postMessage({type:'openPluginsFolder'}));

      function openCreateModal(type) {
        els.pluginTypeInput.value = type;
        els.pluginNameInput.value = '';
        els.pluginDescriptionInput.value = '';
        els.pluginCodeInput.value = '';
        els.createPluginModal.classList.remove('hidden');
        els.pluginNameInput.focus();
      }
      els.createToolBtn?.addEventListener('click', () => openCreateModal('tool'));
      els.createSkillBtn?.addEventListener('click', () => openCreateModal('skill'));
      els.createResourceBtn?.addEventListener('click', () => openCreateModal('resource'));
      els.cancelPluginBtn?.addEventListener('click', () => els.createPluginModal.classList.add('hidden'));
      els.createPluginModal?.addEventListener('click', (e) => {
        if (e.target === els.createPluginModal) els.createPluginModal.classList.add('hidden');
      });
      els.createPluginSubmitBtn?.addEventListener('click', () => {
        const pluginName = els.pluginNameInput.value.trim();
        if (!pluginName) { els.pluginNameInput.focus(); return; }
        vscode.postMessage({
          type: 'createPlugin',
          pluginType: els.pluginTypeInput.value,
          pluginName: pluginName,
          description: els.pluginDescriptionInput.value.trim(),
          code: els.pluginCodeInput.value
        });
        els.createPluginModal.classList.add('hidden');
      });

      els.backBtn.addEventListener('click', () => {
        els.chatContainer.classList.add('hidden');
        els.historyScreen.classList.remove('hidden');
        vscode.postMessage({type:'showHistoryList'});
      });
      els.clearBtn.addEventListener('click', () => {
        resetRunPanel();
        mr.clear();
        hideApprovalPanels();
        els.planPanel.classList.add('hidden');
        setWorking(false);
        vscode.postMessage({type:'clearHistory'});
      });

      function sendPrompt(txt, filesData) {
        const mode = els.modeSelect.value;
        const isAgent = mode === 'agent' || mode === 'agent-auto';
        setWorking(true, isAgent ? '⏳ Agent starting…' : (mode === 'plan' ? '📋 Planning…' : 'Working…'), isAgent);
        vscode.postMessage({type:'sendPrompt', value:txt, model:els.modelSelect.value, mode:mode, attachedFiles:filesData || [], currentFile: currentFileOrNull()});
      }
      function onResend(resendTxt) {
        if (isWaiting) return;
        mr.appendUserMessage(resendTxt, onResend);
        sendPrompt(resendTxt, []);
      }

      els.sendBtn.addEventListener('click', () => {
        if (isAgentRunning) {
          const note = els.promptInput.value.trim();
          if (!note) return;
          if (runPanel && !runPanel.finished) runPanel.addNote('📝 ' + note);
          else mr.appendUserMessage('📝 ' + note, onResend);
          vscode.postMessage({type:'steerAgent', value: note});
          els.promptInput.value = '';
          return;
        }
        if (isWaiting) return;
        const txt = els.promptInput.value.trim();
        if (!txt && !fa.hasFiles()) return;
        const shown = txt || '(attached files)';
        const label = fa.hasFiles() ? shown + '\\n📎 ' + fa.names().join(', ') : shown;
        mr.appendUserMessage(label, onResend);
        fa.getFilesData().then(filesData => {
          sendPrompt(txt, filesData);
          fa.clear();
          els.promptInput.value = '';
        });
      });
      els.promptInput.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); els.sendBtn.click(); }
      });

      els.allowBtn.addEventListener('click', () => { hideApprovalPanels(); vscode.postMessage({type:'respondToEdit', action:'Allow'}); });
      els.denyBtn.addEventListener('click', () => { hideApprovalPanels(); vscode.postMessage({type:'respondToEdit', action:'Deny'}); });
      els.allowDelBtn.addEventListener('click', () => { hideApprovalPanels(); vscode.postMessage({type:'respondToDelete', action:'Allow'}); });
      els.denyDelBtn.addEventListener('click', () => { hideApprovalPanels(); vscode.postMessage({type:'respondToDelete', action:'Deny'}); });
      els.allowCmdBtn.addEventListener('click', () => { hideApprovalPanels(); vscode.postMessage({type:'respondToCommand', action:'Allow'}); });
      els.denyCmdBtn.addEventListener('click', () => { hideApprovalPanels(); vscode.postMessage({type:'respondToCommand', action:'Deny'}); });

      // ==================== Messages from the extension ====================
      window.addEventListener('message', event => {
        const msg = event.data;
        switch (msg.type) {
          case 'loadSessionView':
            els.chatContainer.classList.remove('hidden');
            els.historyScreen.classList.add('hidden');
            resetRunPanel();
            mr.clear();
            setWorking(false);
            els.planPanel.classList.add('hidden');
            let restored = null;
            const endRestored = () => { if (restored) { restored.finish(); restored = null; } };
            (msg.history || []).forEach(m => {
              if (m.kind === 'action' || m.kind === 'tool') {
                if (!restored) restored = new AgentRunPanel(mr, false);
                if (m.kind === 'action') restored.addStep(m.content);
                else restored.addResult(m.command, m.output);
                return;
              }
              endRestored();
              if (m.role === 'user') { mr.appendUserMessage(m.content, onResend); return; }
              mr.appendAssistantRendered(m.content);
            });
            endRestored();
            break;
          case 'renderSessions':
            sessionList.setSessions(msg.sessions || []);
            break;
          case 'setModels': {
            const previous = els.modelSelect.value;
            modelPicker.setModels(msg.models || [], msg.savedModel || previous);
            if (msg.savedMode) els.modeSelect.value = msg.savedMode;
            break;
          }
          case 'setPlugins':
            pm.render(msg.plugins || {}, msg.notice || '');
            pm.setCount(msg.enabledCount || '0');
            break;
          case 'startStream':
            mr.startStreamingBubble();
            break;
          case 'thinkingToken':
            if (isAgentRunning) { livePanel().thinkingToken(msg.value || ''); break; }
            mr.showStatusBox('\\ud83e\\udde0 Thinking\\u2026');
            if (msg.value) mr.updateStatusThinking(msg.value);
            break;
          case 'thinkingDone':
            if (isAgentRunning && runPanel) { runPanel.closeThinking(); break; }
            mr.updateStatusLabel('\\ud83e\\udde0 Done thinking');
            break;
          case 'streamToken':
            mr.appendStreamToken(msg.value || '');
            break;
          case 'assistantResponse':
            mr.finishStreamingBubble(msg.content || '');
            if (!isAgentRunning) setWorking(false);
            break;
          case 'agentAction':
            livePanel().addStep(msg.content || '');
            break;
          case 'commandResult':
            livePanel().addResult(msg.command, msg.output);
            break;
          case 'agentWorking': {
            isAgentRunning = true;
            isWaiting = true;
            // Send stays usable during an agent run: what is typed goes to the agent as a note.
            // A harness run (step 0) takes no notes.
            const takesNotes = !!msg.step;
            els.sendBtn.disabled = !takesNotes;
            els.sendBtn.classList.toggle('working', !takesNotes);
            els.sendBtn.textContent = takesNotes ? 'Send note to agent' : 'Working\\u2026';
            if (els.cancelAgentBtn) els.cancelAgentBtn.classList.remove('hidden');
            mr.hideStatusBox();
            const label = String(msg.label || 'working\\u2026');
            const panel = livePanel();
            panel.setStatus((msg.step ? 'Step ' + msg.step + ' · ' : '') + label);
            panel.setWaiting(label.indexOf('approval') >= 0);
            break;
          }
          case 'agentDone':
            isAgentRunning = false;
            setWorking(false);
            break;
          case 'setCurrentFile': {
            const fileEl = document.getElementById('current-file-text');
            const indicator = document.getElementById('current-file-indicator');
            if (fileEl) fileEl.textContent = msg.filePath || 'No file open';
            if (indicator) indicator.title = msg.filePath || '';
            break;
          }
          case 'requestEditApproval':
            els.approvalMsg.textContent = 'Agent wants to write: ' + msg.filename + (msg.lines ? ' (' + msg.lines + ' lines)' : '');
            if (els.approvalPreview) {
              els.approvalPreview.textContent = msg.preview || '';
              els.approvalPreviewDetails.open = false;
              els.approvalPreviewDetails.style.display = msg.preview ? '' : 'none';
            }
            els.approvalPanel.style.display = 'flex';
            break;
          case 'showPlan':
            currentPlan = msg.plan || '';
            els.planContent.textContent = currentPlan;
            els.planPanel.classList.remove('hidden');
            break;
          case 'requestDeleteApproval':
            els.deleteMsg.textContent = 'Agent wants to delete: ' + msg.filename;
            els.deletePanel.style.display = 'flex';
            break;
          case 'requestCommandApproval': {
            const cmdTxt = String(msg.command || '').trim();
            els.commandMsg.textContent = cmdTxt || 'No command provided';
            if (msg.kind === 'read-outside') {
              // Not a command: a read of the document open in the editor, which lies outside the
              // workspace. The prompt says what will be read and where it will be sent.
              els.commandTitle.textContent = 'Read a file outside the workspace?';
            } else {
              els.commandTitle.textContent = '';
              els.commandTitle.appendChild(document.createTextNode('Run '));
              els.commandTitle.appendChild(els.commandShellLabel);
              els.commandTitle.appendChild(document.createTextNode(' command?'));
              els.commandShellLabel.textContent = msg.kind === 'plugin'
                ? 'plugin'
                : ((cmdTxt.startsWith('pwsh') || cmdTxt.startsWith('powershell')) ? 'pwsh' : 'bash');
            }
            els.commandDetail.textContent = String(msg.detail || '');
            els.commandDetail.classList.toggle('hidden', !msg.detail);
            els.commandPanel.style.display = 'flex';
            break;
          }
          case 'updatePendingOps':
            pops.render(msg.edits || [], msg.deletes || []);
            break;
          case 'harnessChatRecord':
            mr.appendUserMessage(msg.user || '', null);
            mr.appendAssistantRendered(msg.assistant || '');
            break;
          default:
            window.ContinuedHarness.onMessage(msg);
        }
      });
    })();
  `;
}
