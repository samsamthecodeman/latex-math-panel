const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'native-bin');
fs.mkdirSync(output, { recursive: true });
if (process.platform === 'win32') {
  const powershell = path.join(process.env.WINDIR, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  execFileSync(powershell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'build-native.ps1')], { stdio: 'inherit', windowsHide: true });
} else if (process.platform === 'darwin') {
  const source = path.join(root, 'native', 'MacPasteHelper.swift');
  for (const arch of ['x86_64', 'arm64']) {
    execFileSync('xcrun', ['swiftc', '-O', '-target', `${arch}-apple-macos11.0`, source, '-o', path.join(output, `helper-${arch}`)], { stdio: 'inherit' });
  }
  execFileSync('lipo', ['-create', path.join(output, 'helper-x86_64'), path.join(output, 'helper-arm64'), '-output', path.join(output, 'paste-helper')], { stdio: 'inherit' });
  for (const arch of ['x86_64', 'arm64']) fs.unlinkSync(path.join(output, `helper-${arch}`));
  execFileSync('codesign', ['--force', '--sign', '-', path.join(output, 'paste-helper')], { stdio: 'inherit' });
} else throw new Error('Build on Windows or macOS.');
