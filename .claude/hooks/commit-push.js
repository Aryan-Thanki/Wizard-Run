// Claude Code "Stop" hook: when Claude finishes a turn, commits whatever changed in this repo and pushes it.
// The commit message is what Claude wrote in .commit-message.txt. If that is missing, Claude is asked for it once, and after that the message lists the files.
// Turned on in .claude/settings.local.json. It never force-pushes, and stops if a change looks like a secret.
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const root = path.resolve(__dirname, '..', '..');

const SECRET_FILE = /(^|\/)(\.env(\..+)?|local\.properties|keystore\.properties|google-services\.json|credentials\.json|id_(rsa|ed25519|ecdsa)|[^/]+\.(jks|keystore|pem|p12|pfx|key))$/i;
const SECRET_TEXT = /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\bgh[pousr]_\w{36}|\bgithub_pat_\w{22}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{35}|\bsk-[\w-]{32}|(?:password|passwd|secret|api_?key|token)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i;

function run(args, env = {}) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 60000, maxBuffer: 1 << 28, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', ...env } });
  return { ok: r.status === 0, out: r.stdout || '', err: (r.stderr || String(r.error || '')).trim() };
}
function git(args, env) {
  const r = run(args, env);
  if (!r.ok) throw new Error(`git ${args[0]} failed: ${r.err.split('\n').slice(-3).join(' ')}`);
  return r.out;
}
const say = text => console.log(JSON.stringify({ systemMessage: text }));

// Stages everything in a copy of the index, so a refused change leaves the real one as it was.
function review() {
  const copy = path.join(os.tmpdir(), `commit-push-${process.pid}.index`), index = path.resolve(root, git(['rev-parse', '--git-path', 'index']).trim());
  try {
    if (fs.existsSync(index)) fs.copyFileSync(index, copy);
    const env = { GIT_INDEX_FILE: copy };
    git(['add', '-A'], env);
    const parts = git(['diff', '--cached', '--name-status', '--no-renames', '-z'], env).split('\0'), files = [];
    for (let i = 0; i + 1 < parts.length; i += 2) files.push({ kind: parts[i], name: parts[i + 1] });
    const risky = files.filter(f => f.kind !== 'D' && (SECRET_FILE.test(f.name)
      || git(['diff', '--cached', '--no-color', '--no-ext-diff', '-U0', '--', `:(literal)${f.name}`], env).split('\n').some(l => l.startsWith('+') && SECRET_TEXT.test(l))));
    return { files, risky: risky.map(f => f.name) };
  } finally { fs.rmSync(copy, { force: true }); }
}

// What Claude says was changed. Empty if there is nothing usable.
const NOTE = path.join(root, '.commit-message.txt');
function note() {
  try { const t = fs.readFileSync(NOTE, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim(); return SECRET_TEXT.test(t) ? '' : t; } catch (e) { return ''; }
}
// True when Claude is already carrying on because of this hook, so it is never asked twice.
function asked() {
  if (process.stdin.isTTY) return true;
  try { return !!JSON.parse(fs.readFileSync(0, 'utf8')).stop_hook_active; } catch (e) { return true; }
}
const ASK = 'Uncommitted changes are about to be committed and pushed. Write .commit-message.txt in the top folder of the repository: one plain line of at most 72 characters saying what was changed for someone using the project, not which files, for example "Fix cracked tiles falling before they are stepped on". Look at git diff if you did not make the changes yourself. Do not commit. Then finish with one short sentence.';

function message(files) {
  const verbs = { A: 'Add', D: 'Remove' }, kinds = new Set(files.map(f => f.kind)), verb = kinds.size === 1 && verbs[files[0].kind] || 'Update';
  const names = files.map(f => path.posix.basename(f.name)), list = names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more files` : names.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return `${verb} ${list}\n\n${files.map(f => `- ${verbs[f.kind] || 'Update'} ${f.name}`).join('\n')}\n`;
}

function main() {
  const branch = run(['symbolic-ref', '--short', '-q', 'HEAD']).out.trim();
  if (!branch) return; // Not on a branch, for example in the middle of a rebase.
  if (['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD'].some(f => fs.existsSync(path.resolve(root, git(['rev-parse', '--git-path', f]).trim())))) return;

  const again = asked();
  let subject = '';
  if (git(['status', '--porcelain']).trim()) {
    const { files, risky } = review();
    if (risky.length) return say(`Nothing was committed or pushed: possible secret in ${risky.join(', ')}. Remove it, or add the file to .gitignore.`);
    if (files.length) {
      const told = note();
      if (!told && !again) return console.log(JSON.stringify({ decision: 'block', reason: ASK }));
      const text = told ? `${told}\n` : message(files);
      git(['add', '-A']);
      git(['commit', '-q', '-m', text]);
      fs.rmSync(NOTE, { force: true });
      subject = text.split('\n')[0];
    }
  }
  // Also picks up commits that an earlier push could not send.
  const ahead = run(['rev-list', '--count', `origin/${branch}..HEAD`]);
  if (ahead.ok && ahead.out.trim() === '0') return;
  const push = run(['push', '-q', '-u', 'origin', `HEAD:refs/heads/${branch}`]);
  if (!push.ok) return say(`Committed on ${branch}, but the push failed. It will be tried again after the next turn. ${push.err.split('\n').slice(0, 3).join(' ')}`);
  say(`Pushed to ${branch}: ${subject || 'earlier commits'}`);
}
try { main(); } catch (e) { say(`Auto-commit stopped: ${e.message}`); }
