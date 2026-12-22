/**
 * Your own plugins in the CLI: tools, resources and scripted skills from .continued/plugins/,
 * the same files the editor loads, so a harness that uses one runs from the terminal too.
 *
 * Loading a plugin runs its JavaScript with your permissions (files, network, shell), so the
 * CLI asks first, file by file, as the editor does. A "yes" is remembered in
 * ~/.enclave/trusted-plugins.json until the file changes; --yes or --trust-plugins loads without
 * asking; with no terminal to ask on, nothing is loaded and the reason is reported. Plugins are
 * loaded only when a harness needs one the CLI does not have, so ordinary runs never prompt.
 *
 * The contract is the editor's: a tool gets execute(args, context) with
 * context.getWorkspaceFolder() and file helpers, a resource fetch(), a skill execute(context, input).
 * A plugin tool that is not read-only still asks before each run, like any other.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as crypto from 'crypto';
import { execFile } from 'child_process';
import { CliResource, CliTool, inside, resources, tools, walk } from './tools';

export interface CliSkill { id: string; description: string; execute(input: string): Promise<string>; }

/** Scripted skills from plugin files (harness skills are looked up separately). */
export const userSkills: CliSkill[] = [];

export type PluginTrust = 'ask' | 'all' | 'none';

export interface PluginFile { name: string; file: string; hash: string; }

export interface PluginLoadReport {
    loaded: Array<{ file: string; ids: string[] }>;
    skipped: Array<{ file: string; reason: string }>;
}

const TRUST_STORE = path.join(os.homedir(), '.enclave', 'trusted-plugins.json');

export function pluginDir(root: string): string { return path.join(root, '.continued', 'plugins'); }

export function listPluginFiles(root: string): PluginFile[] {
    const dir = pluginDir(root);
    let names: string[] = [];
    try { names = fs.readdirSync(dir); } catch { return []; }
    return names
        .filter(n => /\.(c?js)$/.test(n))
        .sort()
        .map(name => {
            const file = path.join(dir, name);
            return { name, file, hash: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') };
        });
}

function readTrust(): Record<string, boolean> {
    try { return JSON.parse(fs.readFileSync(TRUST_STORE, 'utf8')) as Record<string, boolean>; } catch { return {}; }
}

function rememberTrust(key: string): void {
    try {
        const store = readTrust();
        store[key] = true;
        fs.mkdirSync(path.dirname(TRUST_STORE), { recursive: true });
        fs.writeFileSync(TRUST_STORE, JSON.stringify(store, null, 2));
    } catch { /* not remembered: asked again next time */ }
}

const text = (value: unknown): string => typeof value === 'string' ? value : value === undefined || value === null ? 'Done.' : JSON.stringify(value, null, 2);

/** The context a plugin gets: what the editor offers, bound to the workspace directory. */
export function pluginContext(root: string, activeFile?: string) {
    return {
        getWorkspaceFolder: () => root,
        readFile: async (p: string) => fs.readFileSync(inside(root, p), 'utf8'),
        getActiveEditorPath: async () => (activeFile ? path.resolve(root, activeFile) : ''),
        getActiveEditorContent: async () => (activeFile ? fs.readFileSync(inside(root, activeFile), 'utf8') : ''),
        searchFiles: async (pattern: string) => walk(root, pattern).map(p => path.join(root, p)),
        getGitDiff: () => new Promise<string>(resolve => execFile('git', ['diff'], { cwd: root, maxBuffer: 4 * 1024 * 1024 }, (err, out) => resolve(err ? '' : out)))
    };
}

/**
 * Load the plugin files (asking as `trust` says) and add what they export to the CLI's tools,
 * resources and skills. Built-in ids are never replaced.
 */
export async function loadUserPlugins(
    root: string,
    trust: PluginTrust,
    ask: (question: string) => Promise<string>,
    activeFile?: string
): Promise<PluginLoadReport> {
    const report: PluginLoadReport = { loaded: [], skipped: [] };
    const files = listPluginFiles(root);
    if (!files.length) { return report; }
    const remembered = readTrust();
    let all = trust === 'all';
    for (const f of files) {
        const key = `${root}::${f.name}::${f.hash}`;
        if (!all && !remembered[key]) {
            if (trust === 'none' || !process.stdin.isTTY) {
                report.skipped.push({ file: f.name, reason: process.stdin.isTTY ? 'not approved (--no-approvals)' : 'not approved: no terminal to ask on (pass --trust-plugins)' });
                continue;
            }
            const answer = (await ask(`\n  ▶ Load plugin ${f.name} from .continued/plugins/?\n    It runs its JavaScript with your permissions: files, network and shell. Only load plugins you trust.\n  Load? [y]es / [N]o / [a]ll: `)).toLowerCase();
            if (/^a/.test(answer)) { all = true; }
            else if (!/^y/.test(answer)) { report.skipped.push({ file: f.name, reason: 'not approved' }); continue; }
            rememberTrust(key);
        }
        try {
            delete require.cache[require.resolve(f.file)];
            const mod = require(f.file) as { tool?: Record<string, any>; resource?: Record<string, any>; skill?: Record<string, any> };
            const ids: string[] = [];
            const context = pluginContext(root, activeFile);
            if (mod.tool?.id && typeof mod.tool.execute === 'function' && !tools.some(t => t.id === mod.tool!.id)) {
                const t = mod.tool;
                const tool: CliTool = {
                    id: String(t.id),
                    readOnly: !!t.readOnly && !t.egress,
                    description: String(t.description ?? ''),
                    user: true,
                    async execute(_root, args) { return text(await t.execute(args, context)); }
                };
                tools.push(tool);
                ids.push(tool.id);
            }
            if (mod.resource?.id && typeof mod.resource.fetch === 'function' && !resources.some(r => r.id === mod.resource!.id)) {
                const r = mod.resource;
                resources.push({ id: String(r.id), description: String(r.description ?? ''), user: true, async fetch() { return text(await r.fetch()); } } as CliResource);
                ids.push(String(r.id));
            }
            if (mod.skill?.id && typeof mod.skill.execute === 'function' && !userSkills.some(s => s.id === mod.skill!.id)) {
                const s = mod.skill;
                userSkills.push({ id: String(s.id), description: String(s.description ?? ''), async execute(input) { return text(await s.execute(context, input)); } });
                ids.push(String(s.id));
            }
            if (ids.length) { report.loaded.push({ file: f.name, ids }); }
            else { report.skipped.push({ file: f.name, reason: 'exports no module.exports.tool, .resource or .skill with a new id' }); }
        } catch (e) {
            report.skipped.push({ file: f.name, reason: (e as Error).message.split('\n')[0] });
        }
    }
    return report;
}
