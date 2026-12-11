const { spawn } = require('node:child_process');
const readline = require('node:readline');

class NativeBridge {
  constructor(executable, ownerPid) {
    this.sequence = 0;
    this.pending = new Map();
    this.dead = false;
    this.child = spawn(executable, [String(ownerPid)], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    // Drain stderr without exposing local window metadata in logs.
    this.child.stderr.resume();
    const fail = () => {
      this.dead = true;
      for (const { reject, timer } of this.pending.values()) { clearTimeout(timer); reject(new Error('The paste helper stopped. Restart the panel or use copy mode.')); }
      this.pending.clear();
    };
    this.child.on('error', fail);
    this.child.on('exit', fail);
    this.child.stdin.on('error', fail);
    readline.createInterface({ input: this.child.stdout }).on('line', line => {
      let result;
      try { result = JSON.parse(line); } catch { return; }
      const request = this.pending.get(result.id);
      if (!request) return;
      clearTimeout(request.timer);
      this.pending.delete(result.id);
      if (result.error) request.reject(new Error(result.error));
      else request.resolve(result.result);
    });
  }
  request(action, target = null) {
    if (this.dead) return Promise.reject(new Error('Paste helper unavailable. Use copy mode.'));
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Paste helper timed out. Command copied; paste manually.')); }, 4000);
      this.pending.set(id, { resolve, reject, timer });
      this.child.stdin.write(JSON.stringify({ id, action, target }) + '\n');
    });
  }
  stop() { this.child.kill(); }
}
module.exports = { NativeBridge };
