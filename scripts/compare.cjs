'use strict';
// Bundled in the Tests folder of a project export. Preview is entirely local.
// Only --run starts Codex. No packages, tokens or private database access.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');
const { createInterface } = require('node:readline');
const { randomBytes, randomInt, createHash } = require('node:crypto');
const { once } = require('node:events');
const { parseArgs } = require('node:util');
const { join, resolve } = path;
const sha = (s) => createHash('sha256').update(s).digest('hex');
const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const key = () => randomBytes(10).toString('hex');
const own = (dir) => fs.mkdirSync(dir, { mode: 0o700 });
const write = (file, body) => fs.writeFileSync(file, body, { flag: 'wx', mode: 0o600 });
const read = (f, limit = 8_000_000) => {
  const st = fs.lstatSync(f);
  check(st.isFile() && st.size <= limit, 'Choose a regular file of the expected size.');
  return fs.readFileSync(f);
};
const briefLimit = 3000;
const header =
  'Use only the current disposable local project. Make a single first attempt without questions, variants, outside research, account access, delegation, publishing, project bookkeeping or edits outside this folder. Follow the exact output constraints in the brief.';
const request = {
  photo:
    'Generate one image with the built-in image tool. Inspect it. Keep that first result without edits or another generation.',
  copy: 'Return only the requested writing in the final answer. Do not create files or use image generation.',
};
const maps = {
  'danger-full-access': 'dangerFullAccess',
  'workspace-write': 'workspaceWrite',
  'read-only': 'readOnly',
};
function settings(env) {
  const version = execFileSync(env.bin, ['--version'], {
    env: env.vars,
    encoding: 'utf8',
    timeout: 12000,
  }).trim();
  check(/^codex-cli [0-9.]+/.test(version), 'Check the installed Codex CLI.');
  return version;
}
function htmlReport(template, report) {
  const marker = '__TASTECUE_TRIAL_DATA__';
  check(template.split(marker).length === 2, 'Use the report template from this kit.');
  const data = JSON.stringify(report).replace(
    /[<>&\u2028\u2029]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  );
  // A callback avoids interpreting user text as replacement syntax.
  return template.replace(marker, () => data);
}

class Client {
  constructor(cfg) {
    this.process = spawn(cfg.bin, ['app-server', '--listen', 'stdio://'], {
      cwd: cfg.cwd,
      env: cfg.vars,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    this.exit = once(this.process, 'close');
    this.exit.catch(() => {});
    this.calls = new Map();
    this.index = 0;
    this.process.on('error', () => this.stop('Codex could not start.'));
    this.process.stdin.on('error', () => this.stop('Codex stopped accepting requests.'));
    this.process.on('close', () => this.stop('Codex closed before finishing.'));
    this.lines = createInterface({ input: this.process.stdout });
    this.lines.on('line', (line) => {
      let m;
      try {
        m = JSON.parse(line);
      } catch {
        return;
      }
      if (m.method && Object.hasOwn(m, 'id')) {
        this.send({
          id: m.id,
          error: { code: -32601, message: 'Interactive approvals are unavailable in this test.' },
        });
        return;
      }
      if (m.method) {
        this.notify?.(m.method, m.params);
        return;
      }
      const call = this.calls.get(m.id);
      if (!call) return;
      this.calls.delete(m.id);
      if (m.error)
        call.fail(
          Error('Codex rejected ' + call.method + '. Check the account, model and CLI version.'),
        );
      else call.ok(m.result);
    });
  }
  send(msg) {
    if (this.process.stdin.writable)
      this.process.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
  }
  call(method, params = {}) {
    return new Promise((accept, reject) => {
      const id = ++this.index;
      const timer = setTimeout(() => {
        this.calls.delete(id);
        reject(Error('No reply to ' + method + '.'));
      }, 65000);
      this.calls.set(id, {
        method,
        ok: (r) => {
          clearTimeout(timer);
          accept(r);
        },
        fail: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.send({ id, method, params });
    });
  }
  stop(msg) {
    for (const c of this.calls.values()) c.fail(Error(msg));
    this.calls.clear();
    this.abort?.(Error(msg));
  }
  async close() {
    this.process.stdin.end();
    const alarm = setTimeout(() => this.process.kill('SIGTERM'), 10000);
    try {
      await this.exit;
    } finally {
      clearTimeout(alarm);
      this.lines.close();
    }
  }
}
// Capture only the helper's returned match lists. Scan each object once even
// when an example includes escaped quotes, braces or the word "matches".
function lookupResults(out) {
  const found = [];
  const start = /\{\s*"matches"\s*:\s*\[/g;
  let hit;
  while ((hit = start.exec(out))) {
    let depth = 1,
      quoted = false;
    for (let i = start.lastIndex; i < out.length; i++) {
      const c = out[i];
      if (quoted && c === '\\') {
        i++;
        continue;
      }
      if (c === '"') quoted = !quoted;
      if (quoted) continue;
      if (c === '{') depth++;
      if (c === '}' && --depth === 0) {
        start.lastIndex = i + 1;
        try {
          const { matches } = JSON.parse(out.slice(hit.index, i + 1));
          if (
            Array.isArray(matches) &&
            matches.every(
              (x) => x && typeof x.title === 'string' && (!x.image || typeof x.image === 'string'),
            )
          )
            found.push(matches);
        } catch {
          /* A truncated response cannot establish coverage. */
        }
        break;
      }
    }
  }
  return found;
}
// A failed pair cannot enter a blind report. Keep enough information to identify the
// retained first draft even after its disposable working directory is gone.
function firstOutput(draft) {
  return {
    id: draft.id,
    sha256: sha(draft.text ?? Buffer.from(draft.image.split(',')[1], 'base64')),
  };
}
function incompleteRecord(brief, drafts, failedSetup, observations) {
  return {
    version: 1,
    status: 'incomplete',
    taskSha256: sha(brief),
    completed: drafts.map((draft) => ({
      ...firstOutput(draft),
      setup: draft.setup,
      evidence: draft.evidence,
    })),
    interrupted: { setup: failedSetup, ...observations },
  };
}
async function launch(env, setup, kind, brief, targets, notes, artifactDir) {
  delete notes.interrupted;
  const { cwd } = env,
    client = new Client(env);
  let thread, turn, timer;
  const outputs = [],
    seen = new Set(),
    before = new Set(),
    queries = [];
  let answer = '',
    looked = false,
    rerouted = false,
    started = false,
    directRead = false;
  let imageProblem = '';
  try {
    await client.call('initialize', {
      clientInfo: { name: 'tastecue_local_test', version: '0.6.1' },
      capabilities: { experimentalApi: true },
    });
    client.send({ method: 'initialized' });
    const { account } = await client.call('account/read', { refreshToken: false });
    check(account, 'Sign in to your local Codex client before running a comparison.');
    const { config } = await client.call('config/read', { cwd, includeLayers: false });
    // Respect the configured policy. No option in this runner grants extra access.
    const sandbox = config.sandbox_mode ?? null,
      approvalPolicy = config.approval_policy ?? null;
    const model = config.model || null,
      effort = config.model_reasoning_effort || null;
    check(
      (sandbox === null || Object.hasOwn(maps, sandbox)) &&
        (approvalPolicy === null || typeof approvalPolicy === 'string'),
      'Use a client with a supported sandbox and approval policy.',
    );
    for (const [v, expected] of [
      [sandbox, process.env.TASTECUE_EXPECT_SANDBOX],
      [approvalPolicy, process.env.TASTECUE_EXPECT_APPROVAL],
      [model, process.env.TASTECUE_EXPECT_MODEL],
      [effort, process.env.TASTECUE_EXPECT_EFFORT],
    ])
      check(
        !expected || v === expected,
        'The configured runtime differs from the requested preflight.',
      );
    const listed = await client.call('skills/list', { cwds: [cwd], forceReload: true });
    const enabled = listed.data.flatMap((r) => r.skills).filter((x) => x.enabled);
    const found = enabled.filter((s) => s.name === 'tastecue');
    check(
      setup === 'plain'
        ? !found.length
        : found.length === 1 &&
            path.resolve(found[0].path) === join(cwd, '.agents/skills/tastecue/SKILL.md'),
      'Expected a clean baseline and one local skill in the gallery project. Check personal installs and CLI discovery.',
    );
    if (kind === 'photo') {
      const caps = await client.call('modelProvider/capabilities/read', {});
      check(
        caps.imageGeneration === true,
        'The selected Codex client does not report image generation.',
      );
    }
    const fresh = await client.call('thread/start', {
      cwd,
      ...(sandbox ? { sandbox } : {}),
      ...(approvalPolicy ? { approvalPolicy } : {}),
      ...(model ? { model } : {}),
      ...(effort ? { config: { model_reasoning_effort: effort } } : {}),
      ephemeral: true,
      allowProviderModelFallback: false,
      developerInstructions: header + ' ' + request[kind],
    });
    thread = fresh.thread.id;
    const effective = Object.keys(maps).find((k) => maps[k] === fresh.sandbox?.type);
    check(
      fresh.thread.turns.length === 0 &&
        !fresh.thread.parentThreadId &&
        !fresh.thread.forkedFromId &&
        fresh.thread.ephemeral &&
        fresh.thread.cwd === cwd &&
        fresh.cwd === cwd &&
        effective &&
        (!sandbox || effective === sandbox) &&
        typeof fresh.approvalPolicy === 'string' &&
        (!approvalPolicy || fresh.approvalPolicy === approvalPolicy) &&
        (!model || fresh.model === model) &&
        (!effort || fresh.reasoningEffort === effort),
      'Fresh Codex settings did not match preflight. No prompt sent to this session.',
    );
    const verified = {
      model: fresh.model,
      effort: fresh.reasoningEffort || 'default',
      sandbox: effective,
      approvalPolicy: fresh.approvalPolicy,
    };
    if (notes.runtime)
      check(
        JSON.stringify(verified) === JSON.stringify(notes.runtime),
        'Model or settings changed between sessions.',
      );
    notes.runtime = verified;
    console.log(
      'Verified a fresh project before dispatch.',
      verified.model,
      verified.effort,
      verified.sandbox,
      verified.approvalPolicy,
    );
    let finish;
    const done = new Promise((ok, fail) => {
      finish = ok;
      client.abort = fail;
    });
    done.catch(() => {});
    const fragments = new Map();
    client.notify = (event, t) => {
      if (t?.threadId !== thread) return;
      if (event === 'turn/completed') {
        finish(t.turn);
        return;
      }
      if (event === 'model/rerouted') {
        rerouted = true;
        return;
      }
      if (event === 'item/commandExecution/outputDelta') {
        const prior = fragments.get(t.itemId) || '';
        if (prior.length < 100000) fragments.set(t.itemId, (prior + t.delta).slice(0, 100000));
        return;
      }
      if (event === 'item/started' && t.item?.type === 'imageGeneration') {
        started = true;
        return;
      }
      if (event !== 'item/completed') return;
      const i = t.item;
      if (i.type === 'agentMessage' && i.phase !== 'commentary') answer = i.text || '';
      if (i.type === 'commandExecution') {
        const cmd = i.command || '',
          out = (i.aggregatedOutput || fragments.get(i.id) || '').slice(0, 100000);
        fragments.delete(i.id);
        if ((cmd.includes('SKILL.md') && cmd.includes('tastecue')) || out.includes('# Tastecue'))
          looked = true;
        if (cmd.includes('references/library.json')) directRead = true;
        // Read only the helper's JSON fields, never command strings or model explanations into the report.
        if (cmd.includes('lookup.cjs')) queries.push(...lookupResults(out));
      }
      if (i.type === 'imageView') {
        const index = targets.findIndex(
          (x) => x.asset && join(cwd, '.agents/skills/tastecue/references', x.asset) === i.path,
        );
        if (index >= 0) {
          seen.add(index + 1);
          if (!started) before.add(index + 1);
        }
      }
      if (i.type === 'imageGeneration') {
        outputs.push(i.status);
        if (outputs.length > 1) return;
        try {
          if (i.status !== 'completed' || i.failure) {
            imageProblem =
              'The image tool did not complete its first generation. No replacement attempt was made.';
            return;
          }
          let bytes;
          if (typeof i.savedPath === 'string' && fs.existsSync(i.savedPath)) {
            try {
              bytes = read(i.savedPath, 24000000);
            } catch {
              // The in-memory result can still contain that exact same first generation.
            }
          }
          if (!bytes?.length && typeof i.result === 'string')
            bytes = Buffer.from(i.result.replace(/^data:image\/[\w+.-]+;base64,/, ''), 'base64');
          check(
            bytes?.length >= 1000 && bytes.length <= 24000000,
            'Could not recover the first image.',
          );
          const mime =
            bytes.readUInt16BE(0) === 0xffd8
              ? 'jpeg'
              : bytes.readUInt32BE(0) === 0x89504e47
                ? 'png'
                : bytes.toString('ascii', 8, 12) === 'WEBP'
                  ? 'webp'
                  : null;
          check(mime, 'Unrecognized image format.');
          notes.output = { image: 'data:image/' + mime + ';base64,' + bytes.toString('base64') };
          write(join(artifactDir, key() + '.' + mime), bytes);
        } catch {
          imageProblem = 'Could not retain the first image. No replacement attempt was made.';
        }
      }
    };
    const startedTurn = await client.call('turn/start', {
      threadId: thread,
      input: [{ type: 'text', text: brief, text_elements: [] }],
      ...(model ? { model } : {}),
      ...(effort ? { effort } : {}),
    });
    turn = startedTurn.turn.id;
    timer = setTimeout(
      () => client.abort?.(Error('Codex took over 15 minutes. No automatic retry.')),
      900000,
    );
    const t = await done;
    check(
      t.status === 'completed' && !rerouted,
      'A session stopped early or switched models. No automatic retry.',
    );
    if (kind === 'photo')
      check(
        notes.output?.image && !imageProblem,
        imageProblem || 'The session did not produce an image.',
      );
    else {
      check(
        answer.trim() && answer.length <= 24000 && outputs.length === 0,
        'The first turn did not produce a short text response.',
      );
      notes.output = { text: answer };
      write(join(artifactDir, key() + '.txt'), answer);
    }
    const retrieved = queries
      .flat()
      .map((m) =>
        targets.findIndex(
          (x) =>
            x.title === m.title &&
            (x.note || '') === (m.borrow || '') &&
            (x.content || '') === (m.example || '') &&
            (!x.asset || path.basename(m.image || '') === x.asset),
        ),
      );
    const rightOnly = !retrieved.includes(-1) && new Set(retrieved).size === targets.length;
    return {
      id: 'd' + key(),
      setup,
      ...notes.output,
      evidence: {
        available: enabled.length,
        skill: looked,
        opened: [...seen],
        beforeGeneration: [...before],
        lookups: queries.map((q) => q.length),
        directRead,
        rightOnly,
        generations: outputs.length,
      },
    };
  } catch (e) {
    notes.interrupted = {
      skill: looked,
      beforeGeneration: [...before],
      lookups: queries.map((q) => q.length),
      generations: outputs.length,
      firstImageCompleted: outputs.length ? outputs[0] === 'completed' && !imageProblem : null,
    };
    if (thread && turn)
      await client.call('turn/interrupt', { threadId: thread, turnId: turn }).catch(() => {});
    throw e;
  } finally {
    clearTimeout(timer);
    delete notes.output;
    client.abort = null;
    if (thread) await client.call('thread/unsubscribe', { threadId: thread }).catch(() => {});
    await client.close();
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      brief: { type: 'string' },
      out: { type: 'string' },
      format: { type: 'string' },
      run: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  // A saved plan can supply only a fixed local brief, bounded output name and
  // medium. It cannot authorize a run or override runtime options or paths.
  let plan;
  const preset = join(__dirname, 'plan.json');
  if (
    !values.help &&
    !values.brief &&
    !values.format &&
    fs.lstatSync(preset, { throwIfNoEntry: false })
  ) {
    plan = JSON.parse(read(preset, 50_000_000));
    check(
      plan.version === 1 &&
        typeof plan.id === 'string' &&
        /^[a-f0-9]{8}$/.test(plan.id) &&
        Array.isArray(plan.targets),
      'Check the saved test settings.',
    );
    values.brief = join(__dirname, 'brief.txt');
    values.format = plan.format;
    values.out ??= join(__dirname, '..', '..', 'Tastecue-review-' + plan.id);
  }
  if (values.help || !values.brief || !values.format || !values.out) {
    console.log(
      'From your unzipped project kit, use Node.js 22+ to preview.\nnode Tests/compare.cjs --brief ./brief.txt --format copy --out "/path/to/a/new/folder"\nUse photo for an image. Add --run to start two Codex sessions using your signed-in account and its permissions. Usage limits apply. The brief and any examples the agent opens can go to the model provider. Use only a trusted kit and a trusted task. Keep the new folder outside the kit and other repositories.',
    );
    if (!values.help) process.exitCode = 1;
    return;
  }
  check(['copy', 'photo'].includes(values.format), 'Choose --format copy or --format photo.');
  const brief = read(resolve(values.brief), briefLimit * 4)
    .toString('utf8')
    .trim();
  check(
    brief.length && brief.length <= briefLimit && !brief.includes('\0'),
    'Choose a text brief between 1 and 3,000 characters.',
  );
  const kit = path.dirname(__dirname);
  const src = join(kit, '.agents/skills/tastecue'),
    rule = read(join(kit, 'AGENTS.md'), 4000).toString('utf8');
  const template = read(join(__dirname, 'review.template'), 2000000).toString('utf8');
  check(template.includes('__TASTECUE_TRIAL_DATA__'), 'Missing the review template.');
  const manifest = JSON.parse(read(join(src, 'references/library.json'), 50000000));
  const { evaluate } = require(join(src, 'scripts/match.cjs'));
  const matched = evaluate(manifest.items, brief).matches;
  check(
    matched.length > 0,
    'No target examples for the literal brief. Check the gallery phrases and exceptions before running.',
  );
  const targets = matched.map((m) => m.item);
  if (plan)
    check(
      JSON.stringify(targets.map((t) => t.id)) === JSON.stringify(plan.targets),
      'The matches changed since the preview. Rebuild the test in Tastecue.',
    );
  const refs = targets.map((t) => {
    const r = { note: t.note || '', text: t.content || t.note || '' };
    if (t.asset) {
      check(/^[a-z0-9-]{1,64}\.(jpg|png|webp)$/.test(t.asset), 'Invalid image name.');
      const mime = path.extname(t.asset).slice(1).replace('jpg', 'jpeg');
      r.image =
        'data:image/' +
        mime +
        ';base64,' +
        read(join(src, 'references', t.asset)).toString('base64');
    }
    return r;
  });
  const out = resolve(values.out);
  check(
    !fs.lstatSync(out, { throwIfNoEntry: false }),
    'Choose a new output folder. Nothing was replaced.',
  );
  let parent = fs.realpathSync(path.dirname(out));
  while (parent !== path.parse(parent).root) {
    check(
      parent !== fs.realpathSync(kit) &&
        !fs.lstatSync(join(parent, '.git'), { throwIfNoEntry: false }) &&
        !fs.lstatSync(join(parent, 'AGENTS.md'), { throwIfNoEntry: false }),
      'Choose a new folder outside the kit and other projects.',
    );
    parent = path.dirname(parent);
  }
  if (plan) console.log('Prepared ' + values.format + ' test. Results folder: ' + out);
  console.log(
    'Literal brief matched ' +
      targets.length +
      ' of ' +
      manifest.items.length +
      ' examples. Review the target set in Tastecue before dispatch. The enabled session can access all checked material.',
  );
  if (!values.run) {
    console.log('Preview only. No Codex session started. Add --run to send the brief twice.');
    return;
  }
  const bin = process.env.CODEX_BIN || 'codex';
  const env = {
    PATH: process.env.PATH,
    LANG: process.env.LANG || 'en_US.UTF-8',
    SHELL: process.env.SHELL,
    USER: process.env.USER,
    LOGNAME: process.env.LOGNAME,
    CODEX_HOME: resolve(process.env.CODEX_HOME || join(os.homedir(), '.codex')),
  };
  own(out);
  const dir = fs.realpathSync(out),
    artifacts = join(dir, 'first-outputs');
  own(artifacts);
  const drafts = [],
    notes = {};
  const client = settings({ bin, vars: env });
  const order = randomInt(2) ? ['plain', 'kit'] : ['kit', 'plain'];
  for (const setup of order) {
    const folder = fs.mkdtempSync(join(dir, 'work-')),
      home = join(folder, 'home'),
      tmp = join(folder, 'tmp'),
      cwd = join(folder, 'project');
    for (const part of [home, tmp, cwd]) own(part);
    const vars = { ...env, HOME: home, TMPDIR: tmp };
    try {
      execFileSync('git', ['init', '-q'], {
        cwd,
        env: { PATH: env.PATH, HOME: home, TMPDIR: tmp },
        timeout: 10000,
      });
      if (setup === 'kit') {
        write(join(cwd, 'AGENTS.md'), rule);
        const dest = join(cwd, '.agents/skills/tastecue');
        // Copy only the exported skill and its gallery. Never copy the brief or a prior result.
        for (const part of [
          '',
          '.agents',
          '.agents/skills',
          '.agents/skills/tastecue',
          '.agents/skills/tastecue/scripts',
          '.agents/skills/tastecue/references',
        ])
          check(fs.lstatSync(join(kit, part)).isDirectory(), 'A kit path is not a directory.');
        for (const part of [
          '.agents',
          '.agents/skills',
          '.agents/skills/tastecue',
          '.agents/skills/tastecue/scripts',
          '.agents/skills/tastecue/references',
        ])
          own(join(cwd, part));
        for (const file of [
          'SKILL.md',
          'scripts/match.cjs',
          'scripts/lookup.cjs',
          'references/library.json',
        ])
          write(join(dest, file), read(join(src, file), 50000000));
        for (const item of manifest.items)
          if (item.asset) {
            check(/^[a-z0-9-]{1,64}\.(jpg|png|webp)$/.test(item.asset), 'Invalid image name.');
            write(join(dest, 'references', item.asset), read(join(src, 'references', item.asset)));
          }
      }
      const draft = await launch(
        { bin, cwd, vars },
        setup,
        values.format,
        brief,
        targets,
        notes,
        artifacts,
      );
      drafts.push(draft);
      console.log('Finished ' + drafts.length + ' of 2. Kept the first result.');
    } catch (err) {
      try {
        const partial = incompleteRecord(brief, drafts, setup, notes.interrupted);
        write(join(dir, 'Incomplete.json'), JSON.stringify(partial, null, 2) + '\n');
        console.error(
          'Pair incomplete. Keep Incomplete.json and first-outputs private. No score was assigned.',
        );
      } catch {
        console.error('Could not write Incomplete.json. Inspect the original output folder.');
      }
      throw err;
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  }
  const board = {
    id: 'project',
    name: 'Your gallery',
    type: values.format,
    total: manifest.items.length,
    portrait:
      values.format === 'photo' &&
      drafts.every((d) => {
        const image = Buffer.from(d.image.split(',')[1], 'base64');
        return (
          image.length >= 24 &&
          image.toString('ascii', 1, 4) === 'PNG' &&
          image.readUInt32BE(20) > 1.2 * image.readUInt32BE(16)
        );
      }),
    source: 'Project',
    brief,
    scopes: [...new Set(matched.flatMap((m) => m.reasons))].join(', '),
    refs,
    drafts,
  };
  const data = {
    id: 'pair-' + key(),
    pair: true,
    client,
    model: notes.runtime.model,
    effort: notes.runtime.effort,
    rule,
    boards: [board],
  };
  write(join(dir, 'Review.html'), htmlReport(template, data));
  write(
    join(dir, 'Run.json'),
    JSON.stringify(
      {
        version: 1,
        client,
        settings: notes.runtime,
        taskSha256: sha(brief),
        sessions: 2,
        oneTurnEach: true,
        targetCount: targets.length,
        firstOutputs: drafts.map(firstOutput),
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    'Open ' +
      join(dir, 'Review.html') +
      ' to score both first drafts. The report includes the brief, reference material and outputs. Keep it private.',
  );
}
if (require.main === module)
  main().catch((e) => {
    console.error('Tastecue: ' + e.message);
    process.exitCode = 1;
  });
module.exports = { htmlReport, lookupResults, incompleteRecord };
