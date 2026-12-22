/**
 * Centralized CSS styles for the chat view
 * Organized by component for maintainability
 */

export const styles = {
  // Global styles
  root: `
    :root {
      --border-radius-sm: 4px;
      --border-radius-md: 8px;
      --border-radius-lg: 12px;
      --transition-fast: 0.15s ease;
    }
  `,

  body: `
    body {
      padding: 12px;
      color: var(--vscode-foreground);
      font-family: var(--vscode-font-family);
      background-color: var(--vscode-sideBar-background);
      margin: 0;
      display: flex;
      flex-direction: column;
      height: 100vh;
      box-sizing: border-box;
    }
  `,

  // Utility classes
  utilities: `
    .hidden { display: none !important; }
    ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background: var(--vscode-scrollbarSlider-background);
      border-radius: 10px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: var(--vscode-scrollbarSlider-hoverBackground);
    }
  `,

  // History screen
  historyScreen: `
    #history-screen {
      display: flex;
      flex-direction: column;
      gap: 12px;
      height: 100%;
    }
    .new-chat-btn {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      padding: 10px 14px;
      font-weight: 600;
      border-radius: var(--border-radius-md);
      cursor: pointer;
      text-align: center;
      transition: filter var(--transition-fast), transform var(--transition-fast);
      font-size: 13px;
    }
    .new-chat-btn:hover {
      filter: brightness(1.15);
      transform: translateY(-1px);
    }
    .new-chat-btn:active {
      transform: translateY(0);
    }
    .section-header {
      font-size: 11px;
      font-weight: 700;
      margin-top: 8px;
      letter-spacing: 0.05em;
      color: var(--vscode-descriptionForeground);
      text-transform: uppercase;
    }
    .sessions-toolbar { display: flex; align-items: center; gap: 8px; }
    .sessions-search {
      flex: 1;
      min-width: 0;
      padding: 6px 9px;
      font-size: 12px;
      color: var(--vscode-input-foreground);
      background: var(--vscode-input-background);
      border: 1px solid var(--vscode-input-border, var(--vscode-panel-border));
      border-radius: var(--border-radius-md);
      outline: none;
    }
    .sessions-search:focus { border-color: var(--vscode-focusBorder); }
    .sessions-count { font-size: 11px; color: var(--vscode-descriptionForeground); white-space: nowrap; }
    #sessions-list-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      overflow-y: auto;
      flex-grow: 1;
    }
    #sessions-list-container .section-header { margin-top: 10px; }
    #sessions-list-container .section-header:first-child { margin-top: 2px; }
    .sessions-empty { padding: 18px 8px; text-align: center; font-size: 12px; color: var(--vscode-descriptionForeground); }
    .session-item {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 6px;
      background: var(--vscode-keybindingTable-rowsBackground, var(--vscode-textBlockQuote-background));
      padding: 9px 10px 9px 12px;
      border-radius: var(--border-radius-md);
      border: 1px solid var(--vscode-widget-border, transparent);
      transition: border-color var(--transition-fast), background var(--transition-fast);
    }
    .session-item:hover { border-color: var(--vscode-button-background); background: var(--vscode-list-hoverBackground); }
    .session-item.current { border-left: 3px solid var(--vscode-button-background); padding-left: 10px; }
    .session-main { flex: 1; min-width: 0; cursor: pointer; outline: none; }
    .session-main:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 3px; border-radius: 4px; }
    .session-title-row { display: flex; align-items: center; gap: 5px; min-width: 0; }
    .session-pin { font-size: 10px; flex: none; }
    .session-title {
      min-width: 0;
      font-size: 12.5px;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .session-rename {
      flex: 1;
      min-width: 0;
      font-size: 12.5px;
      font-weight: 600;
      padding: 1px 5px;
      color: var(--vscode-input-foreground);
      background: var(--vscode-input-background);
      border: 1px solid var(--vscode-focusBorder);
      border-radius: 4px;
      outline: none;
    }
    .session-preview {
      margin-top: 2px;
      font-size: 11.5px;
      color: var(--vscode-foreground);
      opacity: 0.75;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .session-meta { margin-top: 3px; font-size: 11px; color: var(--vscode-descriptionForeground); }
    /* Actions show on hover or keyboard focus, so the list stays calm; the open chat keeps them visible. */
    .session-actions { display: flex; align-items: center; gap: 1px; flex: none; opacity: 0; transition: opacity var(--transition-fast); }
    .session-item:hover .session-actions, .session-item:focus-within .session-actions, .session-item.current .session-actions, .session-actions:has(.confirm) { opacity: 1; }
    .session-action {
      background: transparent;
      border: none;
      color: var(--vscode-descriptionForeground);
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
      min-width: 22px;
      height: 22px;
      padding: 0 4px;
      border-radius: var(--border-radius-sm);
    }
    .session-action:hover:not(:disabled) { color: var(--vscode-foreground); background: var(--vscode-toolbar-hoverBackground, rgba(128,128,128,0.18)); }
    .session-action:disabled { opacity: 0.3; cursor: default; }
    .session-action.active { color: var(--vscode-foreground); }
    .session-action:not(.active)[title='Pin to the top'] { filter: grayscale(1); opacity: 0.7; }
    .session-action.danger:hover { color: var(--vscode-errorForeground, #f48771); }
    .session-action.danger.confirm {
      color: var(--vscode-button-foreground);
      background: var(--vscode-errorForeground, #f48771);
      font-size: 11px;
      font-weight: 600;
      padding: 0 7px;
    }
  `,

  // Chat container
  chatContainer: `
    #chat-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
    }
    #controls-row {
      display: flex;
      gap: 6px;
      margin-bottom: 12px;
      align-items: center;
      width: 100%;
      background: var(--vscode-editor-background);
      padding: 6px;
      border-radius: var(--border-radius-md);
      border: 1px solid var(--vscode-panel-border);
      box-sizing: border-box;
    }
    select, button.control-btn {
      background: var(--vscode-dropdown-background);
      color: var(--vscode-dropdown-foreground);
      border: 1px solid var(--vscode-dropdown-border);
      padding: 5px 8px;
      font-size: 12px;
      border-radius: var(--border-radius-sm);
      outline: none;
    }
    select {
      cursor: pointer;
    }
    .cmd-approval-detail {
      font-size: 11px;
      opacity: 0.8;
      margin: 4px 0 6px;
      line-height: 1.4;
    }
    button.control-btn:hover {
      background: var(--vscode-button-secondaryHoverBackground, var(--vscode-list-hoverBackground));
      cursor: pointer;
    }
  `,

  // Messages
  messages: `
    #messages {
      flex-grow: 1;
      overflow-y: auto;
      margin-bottom: 12px;
      padding: 4px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    /* The conversation scrolls; nothing in it shrinks. A card with overflow: hidden (the agent run
       panel) would otherwise be squashed to its border once the conversation outgrows the view. */
    #messages > * { flex-shrink: 0; }
    .message {
      padding: 10px 14px;
      border-radius: var(--border-radius-md);
      word-wrap: break-word;
      white-space: pre-wrap;
      font-size: 13px;
      line-height: 1.45;
      max-width: 90%;
    }
    .user-msg-wrap {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 3px;
      align-self: flex-end;
      max-width: 90%;
    }
    .user-msg-wrap .message.user {
      max-width: 100%;
      align-self: unset;
    }
    .resend-btn {
      background: transparent;
      border: none;
      color: var(--vscode-descriptionForeground);
      cursor: pointer;
      font-size: 13px;
      padding: 1px 4px;
      border-radius: 4px;
      opacity: 0.5;
      transition: opacity 0.15s ease;
      line-height: 1;
    }
    .resend-btn:hover { opacity: 1; color: var(--vscode-button-background); }
    .agent-status-box {
      align-self: stretch;
      margin: 4px 0 6px 0;
      border: 1px solid var(--vscode-panel-border);
      border-left: 3px solid var(--vscode-button-background);
      border-radius: 8px;
      background: var(--vscode-editor-background);
      font-size: 11px;
      overflow: hidden;
      animation: slideUp 0.18s cubic-bezier(.16,1,.3,1);
    }
    .agent-status-box.hidden { display: none !important; }
    .agent-status-header {
      padding: 5px 10px;
      font-weight: 600;
      font-size: 11px;
      color: var(--vscode-foreground);
      background: var(--vscode-sideBarSectionHeader-background, var(--vscode-editorWidget-background));
      border-bottom: 1px solid var(--vscode-panel-border);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .agent-status-thinking {
      padding: 6px 10px;
      white-space: pre-wrap;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      max-height: 80px;
      overflow-y: auto;
      min-height: 0;
    }
    .agent-status-thinking:empty { display: none; }
    .user {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      align-self: flex-end;
      border-bottom-right-radius: 2px;
    }
    .ai {
      background: var(--vscode-textBlockQuote-background);
      color: var(--vscode-foreground);
      align-self: flex-start;
      border-top-left-radius: 2px;
      white-space: normal;
    }
    .ai p { margin: 0 0 8px 0; }
    .ai p:last-child { margin-bottom: 0; }
    .ai h1, .ai h2, .ai h3, .ai h4, .ai h5, .ai h6 { margin: 10px 0 8px 0; line-height: 1.25; }
    .ai h1 { font-size: 17px; }
    .ai h2 { font-size: 16px; }
    .ai h3 { font-size: 14px; }
    .ai ul, .ai ol { margin: 6px 0 10px 20px; padding: 0; }
    .ai li { margin: 3px 0; }
    .ai blockquote {
      margin: 8px 0;
      padding: 6px 10px;
      border-left: 3px solid var(--vscode-textLink-foreground);
      background: var(--vscode-editor-background);
      border-radius: 4px;
    }
    .ai a { color: var(--vscode-textLink-foreground); text-decoration: none; }
    .ai a:hover { text-decoration: underline; }
    .ai code.inline-code {
      background: var(--vscode-textCodeBlock-background, rgba(120, 120, 120, 0.15));
      padding: 2px 5px;
      border-radius: 4px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
    }
  `,

  // Code blocks
  codeBlock: `
    .md-table-wrap { overflow-x: auto; margin: 8px 0; }
    .md-table { border-collapse: collapse; font-size: 12px; min-width: 60%; }
    .md-table th, .md-table td { border: 1px solid var(--vscode-panel-border, rgba(128,128,128,0.35)); padding: 4px 8px; text-align: left; vertical-align: top; }
    .md-table th { background: var(--vscode-editorWidget-background, rgba(128,128,128,0.12)); font-weight: 600; }
    .md-table tbody tr:nth-child(even) td { background: rgba(128,128,128,0.06); }
    .md-code-block {
      margin: 10px 0;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid var(--vscode-panel-border);
      background: var(--vscode-editor-background);
    }
    .md-code-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: var(--vscode-sideBarSectionHeader-background, var(--vscode-editorWidget-background));
      color: var(--vscode-descriptionForeground);
      padding: 6px 10px;
      font-size: 11px;
      font-family: var(--vscode-font-family);
    }
    .md-code-lang {
      text-transform: uppercase;
      font-weight: 600;
    }
    .md-copy-btn {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
      border: none;
      padding: 2px 8px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 11px;
    }
    .md-copy-btn:hover {
      filter: brightness(1.08);
    }
    .md-code-pre {
      margin: 0;
      padding: 10px;
      overflow-x: auto;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      line-height: 1.45;
      color: var(--vscode-editor-foreground);
    }
  `,

  // Tool inline display
  toolInline: `
    .tool-inline {
      margin-top: 10px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 8px;
      background: var(--vscode-editorWidget-background);
      overflow: hidden;
    }
    .tool-inline-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 6px 10px;
      font-size: 11px;
      border-bottom: 1px solid var(--vscode-panel-border);
      color: var(--vscode-descriptionForeground);
    }
    .tool-inline-title {
      font-weight: 600;
      color: var(--vscode-foreground);
    }
    .tool-inline-command {
      padding: 8px 10px;
      margin: 0;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      background: var(--vscode-textCodeBlock-background, var(--vscode-editor-background));
      overflow-x: auto;
    }
    .tool-inline-note {
      margin: 0;
      padding: 8px 10px;
      font-size: 12px;
    }
    .tool-inline details {
      padding: 0 10px 10px;
    }
    .tool-inline summary {
      cursor: pointer;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
    }
    .tool-inline-output {
      margin: 8px 0 0;
      padding: 8px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 6px;
      background: var(--vscode-textCodeBlock-background, var(--vscode-editor-background));
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      max-height: 200px;
      overflow: auto;
    }

    /* Agent run panel: one card per run, one row per step, outputs folded away. */
    .agent-run {
      align-self: stretch;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 8px;
      background: var(--vscode-editorWidget-background);
      font-size: 12px;
      overflow: hidden;
      animation: slideUp 0.18s cubic-bezier(.16,1,.3,1);
    }
    .agent-run-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      cursor: pointer;
      user-select: none;
      background: var(--vscode-sideBarSectionHeader-background, transparent);
      border-bottom: 1px solid var(--vscode-panel-border);
    }
    .agent-run-header:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
    .agent-run.collapsed .agent-run-header { border-bottom: none; }
    .agent-run.collapsed .agent-run-steps { display: none; }
    .agent-run-title { font-weight: 600; }
    .agent-run-status {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--vscode-descriptionForeground);
    }
    .agent-run-meta {
      white-space: nowrap;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      font-variant-numeric: tabular-nums;
    }
    .agent-run-caret { color: var(--vscode-descriptionForeground); transition: transform 0.15s ease; }
    .agent-run.collapsed .agent-run-caret { transform: rotate(-90deg); }
    .agent-run-spinner, .agent-step.running .agent-step-icon {
      box-sizing: border-box;
      border: 2px solid var(--vscode-progressBar-background, var(--vscode-button-background));
      border-right-color: transparent;
      border-radius: 50%;
      animation: agentSpin 0.8s linear infinite;
    }
    .agent-run-spinner { flex: none; width: 12px; height: 12px; }
    .agent-run:not(.running) .agent-run-spinner { border: none; animation: none; width: auto; height: auto; }
    .agent-run:not(.running) .agent-run-spinner::before { content: '✓'; color: var(--vscode-testing-iconPassed, #73c991); font-weight: 700; }
    .agent-run.stopped:not(.running) .agent-run-spinner::before { content: '■'; color: var(--vscode-descriptionForeground); font-size: 9px; }
    .agent-run-steps { max-height: 360px; overflow-y: auto; padding: 4px 0; }
    .agent-step { position: relative; display: flex; align-items: flex-start; gap: 8px; padding: 4px 10px; }
    /* The line joining the step icons, so the run reads as one sequence. */
    .agent-step::before {
      content: '';
      position: absolute;
      left: 16px;
      top: 21px;
      bottom: -5px;
      width: 1px;
      background: var(--vscode-panel-border);
    }
    .agent-step:last-child::before { display: none; }
    .agent-step-icon {
      flex: none;
      width: 13px;
      height: 13px;
      margin-top: 2px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      line-height: 1;
    }
    .agent-step.done .agent-step-icon::before { content: '✓'; color: var(--vscode-testing-iconPassed, #73c991); font-weight: 700; }
    .agent-step.failed .agent-step-icon::before { content: '✕'; color: var(--vscode-errorForeground, #f48771); font-weight: 700; }
    .agent-step.stopped .agent-step-icon::before { content: '■'; color: var(--vscode-descriptionForeground); font-size: 8px; }
    .agent-step.repeated .agent-step-icon::before { content: '↻'; color: var(--vscode-descriptionForeground); font-weight: 700; }
    .agent-step.repeated .agent-step-label { color: var(--vscode-descriptionForeground); }
    .agent-step.thinking.done .agent-step-icon::before { content: '✦'; color: var(--vscode-descriptionForeground); font-weight: 400; }
    .agent-step.note .agent-step-icon::before { content: '›'; color: var(--vscode-textLink-foreground); font-size: 14px; font-weight: 700; }
    .agent-step.waiting .agent-step-icon { border: none; animation: agentPulse 1.2s ease-in-out infinite; }
    .agent-step.waiting .agent-step-icon::before { content: '●'; color: var(--vscode-editorWarning-foreground, #cca700); }
    .agent-step.waiting .agent-step-time::after { content: 'waiting for your approval'; color: var(--vscode-editorWarning-foreground, #cca700); }
    .agent-step-body { flex: 1; min-width: 0; }
    .agent-step-line { display: flex; align-items: baseline; gap: 8px; }
    .agent-step-label { flex: 1; min-width: 0; overflow-wrap: anywhere; line-height: 1.4; }
    .agent-step-label p { display: inline; margin: 0; }
    .agent-step-label .inline-code { font-size: 11px; }
    .agent-step.failed > .agent-step-body > .agent-step-line .agent-step-label { color: var(--vscode-errorForeground, #f48771); }
    .agent-step.thinking .agent-step-label, .agent-step.note .agent-step-label { color: var(--vscode-descriptionForeground); }
    .agent-step.note .agent-step-label { font-style: italic; }
    .agent-step-time {
      white-space: nowrap;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      font-variant-numeric: tabular-nums;
    }
    .agent-step-output { margin-top: 2px; }
    .agent-step-output > summary {
      display: flex;
      align-items: baseline;
      gap: 8px;
      list-style: none;
      cursor: pointer;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
    }
    .agent-step-output > summary::-webkit-details-marker { display: none; }
    .agent-step-output > summary::before { content: '▸'; flex: none; }
    .agent-step-output[open] > summary::before { content: '▾'; }
    .agent-step-output > summary:hover { color: var(--vscode-foreground); }
    .agent-step-summary { flex: none; }
    .agent-step-size { white-space: nowrap; flex: none; opacity: 0.8; }
    .agent-step-size::before { content: '· '; }
    .agent-step-command {
      margin-bottom: 6px;
      padding-bottom: 6px;
      border-bottom: 1px dashed var(--vscode-panel-border);
      color: var(--vscode-descriptionForeground);
    }
    .agent-step-command::before { content: '$ '; opacity: 0.7; }
    .agent-step.thinking .agent-step-output > summary .agent-step-label { flex: none; }
    .agent-step-output pre {
      margin: 4px 0 2px;
      padding: 8px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 6px;
      background: var(--vscode-textCodeBlock-background, var(--vscode-editor-background));
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 260px;
      overflow: auto;
    }
    @keyframes agentSpin { to { transform: rotate(360deg); } }
    @keyframes agentPulse { 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) {
      .agent-run-spinner, .agent-step.running .agent-step-icon, .agent-step.waiting .agent-step-icon { animation: none; }
    }
  `,

  // Approval panels
  approvalPanel: `
    #approval-panel, #delete-panel, #command-panel, #save-discard-panel {
      display: none;
      flex-direction: column;
      background: var(--vscode-editorWidget-background);
      border: 1px solid var(--vscode-editorWidget-border);
      padding: 12px;
      margin-bottom: 12px;
      border-radius: var(--border-radius-lg);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      animation: slideUp 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes slideUp {
      from { transform: translateY(8px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    .panel-header {
      font-size: 12px;
      margin-bottom: 10px;
      font-weight: 600;
      line-height: 1.3;
    }
    .approval-header { color: var(--vscode-editorWarning-foreground); }
    .delete-header { color: var(--vscode-errorForeground); }
    .save-discard-header { color: var(--vscode-editorInfo-foreground); }
    .plan-header { color: var(--vscode-textLink-foreground); }
    .approval-preview-details {
      margin-bottom: 10px;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
    }
    .approval-preview-details summary { cursor: pointer; }
    .approval-preview {
      margin: 6px 0 0 0;
      padding: 8px;
      max-height: 160px;
      overflow: auto;
      background: var(--vscode-textCodeBlock-background);
      border-radius: var(--border-radius-sm);
      font-family: var(--vscode-editor-font-family);
      font-size: 11px;
      white-space: pre;
      color: var(--vscode-editor-foreground);
    }
    .message.ai.agent-action {
      opacity: 0.9;
      font-size: 12px;
    }
    .tool-inline.tool-failed {
      border-left: 3px solid var(--vscode-errorForeground, #f48771);
    }
    .tool-inline.tool-failed .tool-inline-title {
      color: var(--vscode-errorForeground, #f48771);
    }
    .plugin-desc {
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      line-height: 1.35;
      word-break: break-word;
    }
    .plugin-meta {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
    }
    .plugin-badge {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 1px 5px;
      border-radius: 999px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }
    .plugin-id {
      font-family: var(--vscode-editor-font-family);
      font-size: 10px;
      color: var(--vscode-descriptionForeground);
    }
  `,

  // Plan panel
  planPanel: `
    #plan-panel {
      background: var(--vscode-editor-background);
      border: 1px solid var(--vscode-textLink-foreground);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    #plan-panel.hidden { display: none; }
    .plan-content {
      background: var(--vscode-textBlockQuote-background);
      border-left: 3px solid var(--vscode-textLink-foreground);
      padding: 10px 12px;
      border-radius: 4px;
      max-height: 250px;
      overflow-y: auto;
      white-space: pre-wrap;
      word-break: break-word;
      font-size: 12px;
      line-height: 1.5;
      color: var(--vscode-foreground);
    }
  `,

  // Button rows
  buttonRow: `
    .button-row {
      display: flex;
      gap: 8px;
    }
    .button-row button {
      flex: 1;
      padding: 6px 10px;
      border: none;
      cursor: pointer;
      font-weight: 600;
      font-size: 12px;
      border-radius: var(--border-radius-sm);
      transition: filter var(--transition-fast);
    }
    .button-row button:hover { filter: brightness(1.1); }
    .btn-primary {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .btn-secondary {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
    .btn-danger {
      background: var(--vscode-errorForeground);
      color: #fff;
    }
  `,

  // Command panel
  commandPanel: `
    #command-panel {
      border-color: var(--vscode-textBlockQuote-border, var(--vscode-panel-border));
      background: var(--vscode-editorWidget-background);
      gap: 8px;
    }
    .cmd-approval-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;
      font-weight: 600;
    }
    .cmd-approval-icon {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: var(--vscode-terminal-ansiBlue, var(--vscode-button-background));
      display: inline-block;
      position: relative;
    }
    .cmd-approval-icon::after {
      content: '';
      position: absolute;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #fff;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
    }
    .cmd-approval-shell {
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
      border-radius: 10px;
      padding: 1px 7px;
    }
    .cmd-approval-preview {
      border: 1px solid var(--vscode-panel-border);
      background: var(--vscode-textCodeBlock-background, var(--vscode-editor-background));
      border-radius: 8px;
      padding: 10px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .cmd-approval-actions {
      display: flex;
      gap: 8px;
    }
    .cmd-approval-actions button {
      border: none;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .cmd-allow-btn {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .cmd-deny-btn {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
  `,

  // Input area
  inputArea: `
    #input-area {
      display: flex;
      flex-direction: column;
      background: var(--vscode-input-background);
      border: 1px solid var(--vscode-input-border);
      border-radius: var(--border-radius-lg);
      padding: 8px;
      transition: border-color var(--transition-fast);
    }
    #input-area:focus-within {
      border-color: var(--vscode-focusBorder);
    }    .input-actions-row {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    #send-btn {
      flex: 1;
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      padding: 7px 12px;
      border-radius: var(--border-radius-sm);
      font-weight: 600;
      font-size: 12px;
      cursor: pointer;
      transition: filter var(--transition-fast);
      position: relative;
      overflow: hidden;
    }
    #send-btn:hover:not(:disabled) { filter: brightness(1.12); }
    #send-btn:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }
    #send-btn.working {
      background: var(--vscode-button-background);
      animation: pulse-btn 1.4s ease-in-out infinite;
    }
    @keyframes pulse-btn {
      0%, 100% { filter: brightness(1); }
      50%       { filter: brightness(1.3); }
    }
    .cancel-agent-btn {
      background: var(--vscode-errorForeground);
      color: #fff;
      border: none;
      padding: 7px 10px;
      border-radius: var(--border-radius-sm);
      font-weight: 600;
      font-size: 11px;
      cursor: pointer;
      transition: filter var(--transition-fast);
      white-space: nowrap;
    }
    .cancel-agent-btn:hover { filter: brightness(1.12); }
    .cancel-agent-btn.hidden { display: none !important; }
  `,

  // Input area (rest)
  inputAreaRest: `
    .current-file-indicator {
      background: var(--vscode-sideBarSectionHeader-background, rgba(255, 255, 255, 0.05));
      border-left: 3px solid var(--vscode-textLink-foreground);
      padding: 6px 8px;
      border-radius: 4px;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 6px;
    }
    #current-file-text {
      font-family: monospace;
      font-size: 11px;
      color: var(--vscode-foreground);
    }
    .input-row {
      display: flex;
      gap: 6px;
      margin-bottom: 6px;
    }
    textarea#prompt {
      flex: 1;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      border: 1px solid var(--vscode-input-border);
      border-radius: var(--border-radius-sm);
      padding: 6px 8px;
      font-family: var(--vscode-font-family);
      font-size: 12px;
      outline: none;
      resize: none;
    }
    textarea#prompt:focus {
      border-color: var(--vscode-focusBorder);
    }
    .attach-file-btn {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
      border: none;
      padding: 6px 10px;
      border-radius: var(--border-radius-sm);
      cursor: pointer;
      font-size: 16px;
      transition: filter var(--transition-fast);
    }
    .attach-file-btn:hover {
      filter: brightness(1.1);
    }
  `,

  // Attached files
  attachedFiles: `
    .attached-files-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 6px;
    }
    .attached-file-item {
      background: var(--vscode-editor-background);
      border: 1px solid var(--vscode-panel-border);
      border-radius: var(--border-radius-sm);
      padding: 6px 8px;
      display: flex;
      gap: 6px;
      align-items: center;
      font-size: 11px;
    }
    .attached-file-icon {
      font-size: 12px;
      flex-shrink: 0;
    }
    .attached-file-name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: monospace;
    }
    .attached-file-remove {
      cursor: pointer;
      background: none;
      border: none;
      color: inherit;
      padding: 0;
      font-size: 14px;
      opacity: 0.7;
      transition: opacity 0.2s;
    }
    .attached-file-remove:hover {
      opacity: 1;
    }
  `,

  // Pending operations panel
  pendingOps: `
    .pending-ops-panel {
      background: var(--vscode-editor-background);
      border: 1px solid var(--vscode-panel-border);
      border-radius: var(--border-radius-md);
      margin-bottom: 12px;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      max-height: 60vh;
      overflow-y: auto;
    }
    .pending-ops-panel.hidden {
      display: none;
    }
    .pending-ops-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: var(--vscode-sideBarSectionHeader-background, var(--vscode-editorWidget-background));
      padding: 6px 10px;
      gap: 6px;
      border-bottom: 1px solid var(--vscode-panel-border);
    }
    .pending-ops-toggle {
      background: none;
      border: none;
      color: var(--vscode-foreground);
      font-weight: 600;
      font-size: 11px;
      cursor: pointer;
      padding: 2px 4px;
      flex: 1;
      text-align: left;
      transition: color 0.15s;
      white-space: nowrap;
    }
    .pending-ops-toggle:hover {
      color: var(--vscode-textLink-foreground);
    }
    .pending-ops-controls {
      display: flex;
      gap: 4px;
      flex-shrink: 0;
    }
    .btn-primary-sm {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      border-radius: 2px;
      padding: 3px 8px;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      transition: filter 0.15s;
      white-space: nowrap;
    }
    .btn-primary-sm:hover {
      filter: brightness(1.1);
    }
    .btn-danger-sm {
      background: var(--vscode-errorForeground);
      color: #ffffff;
      border: none;
      border-radius: 2px;
      padding: 3px 8px;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      transition: filter 0.15s;
      white-space: nowrap;
    }
    .btn-danger-sm:hover {
      filter: brightness(1.1);
    }
    .pending-ops-list {
      display: flex;
      flex-direction: column;
      padding: 4px;
      gap: 3px;
      flex-grow: 1;
      overflow-y: auto;
    }
    .pending-op-item {
      background: var(--vscode-textBlockQuote-background);
      border: 1px solid var(--vscode-panel-border);
      border-radius: 3px;
      padding: 4px 6px;
      display: flex;
      flex-direction: row;
      gap: 4px;
      align-items: center;
    }
    .pending-op-item-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      flex: 1;
      min-width: 0;
    }
    .pending-op-type {
      display: inline-block;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
      padding: 2px 4px;
      border-radius: 2px;
      font-size: 9px;
      font-weight: 600;
      text-transform: uppercase;
      flex-shrink: 0;
    }
    .pending-op-type.write {
      background: var(--vscode-debugConsole-infoForeground);
      color: #ffffff;
    }
    .pending-op-type.delete {
      background: var(--vscode-errorForeground);
      color: #ffffff;
    }
    .pending-op-path {
      font-family: monospace;
      font-size: 10px;
      color: var(--vscode-foreground);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
    }
  `,

  // Plugins screen
  pluginsScreen: `
    #plugins-screen {
      display: flex;
      flex-direction: column;
      height: 100%;
      gap: 8px;
    }
    .plugins-topbar { display: flex; align-items: center; gap: 6px; }
    .plugins-heading { font-weight: 700; font-size: 13px; }
    .plugins-summary { flex: 1; font-size: 11px; color: var(--vscode-descriptionForeground); }
    .plugins-toolbar { display: flex; align-items: center; gap: 6px; }
    .plugins-filter {
      display: inline-flex;
      flex: none;
      border: 1px solid var(--vscode-input-border, var(--vscode-panel-border));
      border-radius: var(--border-radius-md);
      overflow: hidden;
    }
    .plugins-filter button {
      border: none;
      background: transparent;
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
      padding: 5px 7px;
      cursor: pointer;
    }
    .plugins-filter button + button { border-left: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); }
    .plugins-filter button:hover { color: var(--vscode-foreground); }
    .plugins-filter button.active { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    .plugins-create { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .plugins-create .plugins-hint { font-size: 11px; color: var(--vscode-descriptionForeground); cursor: help; border-bottom: 1px dotted var(--vscode-descriptionForeground); }
    .plugins-notice {
      font-size: 11px;
      line-height: 1.4;
      padding: 6px 8px;
      border-left: 3px solid var(--vscode-editorWarning-foreground);
      background: var(--vscode-inputValidation-warningBackground, transparent);
      border-radius: 4px;
    }
    .plugins-list { display: flex; flex-direction: column; gap: 2px; flex-grow: 1; overflow-y: auto; }
    /* Sections and groups keep their height and the list scrolls; without this a short sidebar squashes them to lines. */
    .plugins-list > * { flex: none; }
    .plugins-section {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      margin-top: 8px;
      padding: 4px 2px;
      border: none;
      background: transparent;
      cursor: pointer;
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      text-align: left;
    }
    .plugins-section:first-child { margin-top: 0; }
    .plugins-section:hover { color: var(--vscode-foreground); }
    .plugins-caret { transition: transform var(--transition-fast); }
    .plugins-section.collapsed .plugins-caret { transform: rotate(-90deg); }
    .plugins-section-label { flex: 1; }
    .plugins-section-count { font-weight: 400; letter-spacing: 0; text-transform: none; }
    .plugins-group {
      display: flex;
      flex-direction: column;
      border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border));
      border-radius: var(--border-radius-md);
      overflow: hidden;
      background: var(--vscode-keybindingTable-rowsBackground, var(--vscode-textBlockQuote-background));
    }
    .plugin-row { display: flex; align-items: flex-start; gap: 8px; padding: 6px 8px; }
    .plugin-row + .plugin-row { border-top: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
    .plugin-row:hover { background: var(--vscode-list-hoverBackground); }
    .plugin-row input[type="checkbox"] { width: 14px; height: 14px; margin: 2px 0 0; cursor: pointer; flex: none; }
    .plugin-row.off .plugin-name { color: var(--vscode-descriptionForeground); }
    .plugin-body { flex: 1; min-width: 0; cursor: pointer; outline: none; }
    .plugin-body:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; border-radius: 3px; }
    .plugin-line { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
    .plugin-row .plugin-name { font-weight: 600; font-size: 12px; white-space: nowrap; }
    .plugin-row .plugin-id {
      flex: 1;
      min-width: 0;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 10.5px;
      color: var(--vscode-descriptionForeground);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: right;
    }
    .plugin-row .plugin-badge { flex: none; font-size: 9.5px; padding: 0 5px; border-radius: 8px; line-height: 15px; }
    .plugin-row .plugin-badge.user { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    .plugin-row .plugin-badge.warn { border: 1px solid var(--vscode-editorWarning-foreground, #cca700); color: var(--vscode-editorWarning-foreground, #cca700); }
    .plugin-row .plugin-desc {
      margin-top: 1px;
      font-size: 11px;
      line-height: 1.35;
      color: var(--vscode-descriptionForeground);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .plugin-row.open .plugin-desc { white-space: normal; overflow: visible; }
    .plugin-facts { margin-top: 4px; font-size: 10.5px; color: var(--vscode-descriptionForeground); }
    .plugin-args { margin-top: 4px; display: flex; flex-direction: column; gap: 2px; font-size: 11px; }
    .plugin-arg code { font-size: 10.5px; }
    .plugin-arg span { color: var(--vscode-descriptionForeground); }
    .plugin-row-actions { display: flex; gap: 1px; flex: none; opacity: 0; transition: opacity var(--transition-fast); }
    .plugin-row:hover .plugin-row-actions, .plugin-row:focus-within .plugin-row-actions { opacity: 1; }
    .plugin-action-btn {
      border: 1px solid var(--vscode-button-border, transparent);
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
      border-radius: var(--border-radius-sm);
      padding: 4px 8px;
      font-size: 11px;
      cursor: pointer;
      font-weight: 600;
      transition: filter var(--transition-fast);
    }
    .plugin-action-btn:hover {
      filter: brightness(1.1);
    }
    .plugin-name {
      font-weight: 600;
      font-size: 12px;
      color: var(--vscode-foreground);
    }
    .plugin-type {
      font-size: 10px;
      color: var(--vscode-descriptionForeground);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
  `,

  // Create plugin modal
  createPluginModal: `
    #create-plugin-modal {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }
    #create-plugin-modal.hidden {
      display: none;
    }
    .modal-content {
      background: var(--vscode-editor-background);
      border: 1px solid var(--vscode-panel-border);
      border-radius: var(--border-radius-lg);
      padding: 20px;
      max-width: 500px;
      width: 90%;
      max-height: 80vh;
      overflow-y: auto;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    }
    .modal-title {
      font-size: 16px;
      font-weight: 700;
      margin-bottom: 16px;
      color: var(--vscode-foreground);
    }
    .modal-input-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 16px;
    }
    .modal-input-group label {
      font-size: 11px;
      font-weight: 600;
      color: var(--vscode-descriptionForeground);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .modal-input-group input,
    .modal-input-group select,
    .modal-input-group textarea {
      background: var(--vscode-input-background);
      color: var(--vscode-editor-foreground);
      border: 1px solid var(--vscode-input-border);
      border-radius: var(--border-radius-sm);
      padding: 8px;
      font-family: var(--vscode-font-family);
      font-size: 12px;
    }
    .modal-input-group input:focus,
    .modal-input-group select:focus,
    .modal-input-group textarea:focus {
      border-color: var(--vscode-focusBorder);
      outline: none;
    }
    .modal-input-group textarea {
      min-height: 100px;
      resize: vertical;
    }
    .modal-buttons {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
    }
    .modal-buttons button {
      border: none;
      padding: 8px 16px;
      border-radius: var(--border-radius-sm);
      font-weight: 600;
      cursor: pointer;
      font-size: 12px;
      transition: filter var(--transition-fast);
    }
    .modal-buttons button:hover {
      filter: brightness(1.1);
    }
    .modal-btn-primary {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .modal-btn-secondary {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
  `,

  /**
   * Combine all styles into a single string
   */
  getAllStyles(): string {
    return `
      <style>
        ${this.root}
        ${this.body}
        ${this.utilities}
        ${this.historyScreen}
        ${this.chatContainer}
        ${this.messages}
        ${this.codeBlock}
        ${this.toolInline}
        ${this.approvalPanel}
        ${this.planPanel}
        ${this.buttonRow}
        ${this.commandPanel}
        ${this.inputArea}
        ${this.inputAreaRest}
        ${this.attachedFiles}
        ${this.pendingOps}
        ${this.pluginsScreen}
        ${this.createPluginModal}
      </style>
    `;
  }
};
