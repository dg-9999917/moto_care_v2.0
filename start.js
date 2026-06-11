const { spawn } = require('child_process');
const path = require('path');

const root = __dirname;

function startProcess(name, cmd, args, cwd) {
  const proc = spawn(cmd, args, { cwd, shell: true });

  proc.stdout.on('data', (data) => {
    data.toString().split('\n').filter(Boolean).forEach(line => {
      console.log(`[${name}] ${line}`);
    });
  });

  proc.stderr.on('data', (data) => {
    data.toString().split('\n').filter(Boolean).forEach(line => {
      console.error(`[${name}] ${line}`);
    });
  });

  proc.on('close', (code) => {
    console.log(`[${name}] 종료 (code: ${code})`);
  });

  return proc;
}

const backend = startProcess(
  'backend',
  'node',
  ['src/app.js'],
  path.join(root, 'moto-repair-backend')
);

const frontend = startProcess(
  'frontend',
  'npx',
  ['vite'],
  path.join(root, 'moto-repair-dashboard')
);

function shutdown() {
  console.log('\n종료 중...');
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('백엔드(port 3000)와 프론트엔드(port 5173) 시작 중...');
