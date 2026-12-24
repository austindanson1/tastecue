// Optional local CLI checks. No threads, prompts, model turns or user installs.
import { spawn, execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdirSync, mkdtempSync, cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const out = resolve(process.env.TASTECUE_OUT || 'build');
mkdirSync(out, { recursive: true });
const home = mkdtempSync(join(out, 'skills-check-'));
const cwd = join(home, 'project');
const env = {
  PATH: process.env.PATH,
  HOME: home,
  TMPDIR: process.env.TMPDIR,
  LANG: 'en_US.UTF-8',
  CODEX_HOME: join(home, '.codex'),
};
const options = { cwd, env, timeout: 18000 };
try {
  mkdirSync(cwd);
  mkdirSync(env.CODEX_HOME);
  for (const base of ['.agents']) {
    const folder = join(home, base, 'skills', 'tastecue');
    cpSync('skills/tastecue', folder, { recursive: true });
    writeFileSync(join(folder, '.gitignore'), '*\n');
    writeFileSync(join(folder, '.tastecue-live-v1'), 'Tastecue 1\n');
  }
  const cli = (name, args) => execFileSync(name, args, { ...options, encoding: 'utf8' }).trim();

  const codex = cli('codex', ['--version']);
  const child = spawn('codex', ['app-server', '--listen', 'stdio://'], {
    ...options,
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const lines = createInterface({ input: child.stdout });
  const closed = once(child, 'close');
  function send(message) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  }
  let seen = false;
  try {
    send({
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'tastecue_check', version: '1.0.0' } },
    });
    for await (const line of lines) {
      const data = JSON.parse(line);
      if (data.error) throw Error('CLI discovery unavailable: ' + data.error.code);
      if (data.id === 1) {
        send({ method: 'initialized' });
        send({ id: 2, method: 'skills/list', params: { cwds: [cwd], forceReload: true } });
      }
      if (data.id === 2) {
        const hits = data.result.data
          .flatMap((row) => row.skills)
          .filter((s) => s.name === 'tastecue');
        assert.equal(hits.length, 1);
        const found = hits[0];
        assert.ok(
          found.path.startsWith(home + '/') &&
            found.path.endsWith('/.agents/skills/tastecue/SKILL.md'),
        );
        assert.equal(found.enabled, true);
        const description = readFileSync('skills/tastecue/SKILL.md', 'utf8').match(
          /^description: (.+)$/m,
        )[1];
        assert.equal(found.description, description);
        seen = true;
        console.log(
          '✓ ' + codex + ' · skills/list found tastecue enabled in the isolated personal directory',
        );
        break;
      }
    }
  } finally {
    child.stdin.end();
    lines.close();
    await closed;
  }
  assert.ok(seen, 'Skill discovery did not complete');
} finally {
  rmSync(home, { recursive: true, force: true });
}
