import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, realpathSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const script = resolve('scripts/deploy-enhance.sh');
function fixture() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'aaradhya-deploy-test-')));
  for (const path of ['bin', 'remote', 'dist/images']) mkdirSync(join(root, path), { recursive: true });
  writeFileSync(join(root, 'dist/index.html'), '<html>test</html>');
  writeFileSync(join(root, 'dist/images/aaradhya-logo.png'), 'fixture');
  const target = join(root, 'remote');
  writeFileSync(join(target, '.aaradhya-deploy-target'), 'shravya.com\n');
  // Execute the real remote preflight locally; no SSH or network connection.
  writeFileSync(join(root, 'bin/ssh'), '#!/bin/bash\nexec bash -c "$4"\n', { mode: 0o755 });
  writeFileSync(join(root, 'bin/rsync'), `#!/bin/bash
printf '%s\\n' "$*" >> "$TEST_UPLOAD_LOG"
[[ "\${TEST_UPLOAD_FAIL:-}" != true ]]
`, { mode: 0o755 });
  const log = join(root, 'uploads');
  const env = {
    ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}`,
    ENHANCE_SSH_HOST: 'host.example.com', ENHANCE_SSH_PORT: '2222',
    ENHANCE_SSH_USER: 'website', ENHANCE_SSH_PRIVATE_KEY: 'test-placeholder',
    ENHANCE_SSH_KNOWN_HOSTS: 'test-placeholder', ENHANCE_DEPLOY_PATH: target,
    TEST_UPLOAD_LOG: log,
  };
  return {
    root, target, log,
    run: (overrides: Record<string, string> = {}) => spawnSync('bash', [script], {
      cwd: root, env: { ...env, ...overrides }, encoding: 'utf8',
    }),
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

test('deployment rejects missing credentials and unsafe paths without uploading', () => {
  const f = fixture();
  try {
    const invalid: Record<string, string>[] = [
      { ENHANCE_SSH_PRIVATE_KEY: '' }, { ENHANCE_DEPLOY_PATH: '/' },
      { ENHANCE_DEPLOY_PATH: '/tmp/../etc' }, { ENHANCE_SSH_HOST: 'host\nProxyCommand bad' },
      { ENHANCE_SSH_USER: 'root' }, { ENHANCE_SSH_PORT: '65536' },
    ];
    for (const overrides of invalid) assert.notEqual(f.run(overrides).status, 0);
    assert.equal(existsSync(f.log), false);
  } finally { f.cleanup(); }
});

test('deployment requires the verified domain marker before any upload', () => {
  const f = fixture();
  try {
    writeFileSync(join(f.target, '.aaradhya-deploy-target'), 'another.example');
    assert.notEqual(f.run().status, 0);
    assert.equal(existsSync(f.log), false);
    rmSync(join(f.target, '.aaradhya-deploy-target'));
    assert.notEqual(f.run().status, 0);
    assert.equal(existsSync(f.log), false);
  } finally { f.cleanup(); }
});

test('deployment rejects remote symlinks before uploading', () => {
  const f = fixture();
  try {
    symlinkSync(f.root, join(f.target, 'assets'));
    assert.notEqual(f.run().status, 0);
    assert.equal(existsSync(f.log), false);
  } finally { f.cleanup(); }
});

test('deployment preserves remote files and server config, publishing HTML last', () => {
  const f = fixture();
  try {
    const result = f.run();
    assert.equal(result.status, 0, result.stderr);
    const uploads = readFileSync(f.log, 'utf8').trim().split('\n');
    assert.equal(uploads.length, 2);
    assert.ok(uploads[0].includes('--exclude=/index.html'));
    assert.ok(uploads[0].includes('--exclude=/.htaccess'));
    assert.ok(uploads[1].includes('dist/index.html'));
    assert.ok(!uploads.some(line => line.includes('--delete')));
    assert.ok(!result.stdout.includes(f.target));
  } finally { f.cleanup(); }
});

test('failed asset transfer does not publish index.html', () => {
  const f = fixture();
  try {
    assert.notEqual(f.run({ TEST_UPLOAD_FAIL: 'true' }).status, 0);
    assert.equal(readFileSync(f.log, 'utf8').trim().split('\n').length, 1);
  } finally { f.cleanup(); }
});
