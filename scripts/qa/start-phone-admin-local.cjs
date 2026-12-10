// Isolated SQLite QA only: fixed loopback port, no production database or provider credentials.
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const env = { ...process.env,
  DATABASE_URL: 'file:' + path.join(root, 'output/admin-phone-test.db').replaceAll('\\', '/'),
  BETTER_AUTH_URL: 'http://localhost:3105', BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
  ADMIN_USERNAME: 'qa-admin', ADMIN_PASSWORD: randomBytes(32).toString('hex'),
  DEMO_PHONE_LOGIN: '1', LOCAL_REVIEW_DIST: '.next-admin-phone', VOICE_WARMUP: '0',
  PERSISTENCE_MODE: 'test',
  LLM_BASE_URL: '', LLM_API_KEY: '', LLM_MODEL: '', TTS_BASE_URL: '', TTS_API_KEY: '',
  DATA_DIR: path.join(root, 'output/admin-phone-data'),
};
const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3105'], { cwd: root, env, stdio: 'inherit', windowsHide: true });
child.on('exit', code => { process.exitCode = code ?? 1; });
