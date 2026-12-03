import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, readlinkSync } from 'node:fs';

// Fail closed if the platform cannot prove the listener belongs to the child.
export function listeners(port, platform = process.platform) {
  if (platform === 'win32') {
    const output = execFileSync('netstat.exe', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
    return output.split(/\r?\n/).map(line => line.trim().split(/\s+/)).filter(parts =>
      parts.length >= 5 && parts[0] === 'TCP' && parts[3] === 'LISTENING' && parts[1].endsWith(`:${port}`)
    ).map(parts => ({ address: parts[1].slice(0, -String(port).length - 1), pid: Number(parts[4]) }));
  }
  if (platform === 'linux') {
    const rows = ['/proc/net/tcp', '/proc/net/tcp6'].flatMap(path => readFileSync(path, 'utf8').trim().split('\n').slice(1).map(line => line.trim().split(/\s+/)));
    const selected = rows.filter(row => row[3] === '0A' && parseInt(row[1].split(':')[1], 16) === port);
    return selected.map(row => ({ address: row[1].split(':')[0] === '0100007F' ? '127.0.0.1' : row[1].split(':')[0], inode: row[9] }));
  }
  throw new Error(`Unsupported platform for listener ownership: ${platform}`);
}

export function assertListenerOwned(port, pid, platform = process.platform) {
  const found = listeners(port, platform);
  if (found.length !== 1 || found[0].address !== '127.0.0.1') throw new Error(`Port ${port} is not exclusively bound to IPv4 loopback`);
  if (platform === 'win32') {
    if (found[0].pid !== pid) throw new Error(`Port ${port} is owned by an unexpected process`);
  } else {
    const fds = readdirSync(`/proc/${pid}/fd`).map(fd => {
      try { return readlinkSync(`/proc/${pid}/fd/${fd}`); } catch { return ''; }
    });
    if (!fds.includes(`socket:[${found[0].inode}]`)) throw new Error(`Port ${port} is owned by an unexpected process`);
  }
}
