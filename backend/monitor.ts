import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

export type Sample = { cpu: number; memory: number; devices?: number; limited?: boolean };

export function warnings(sample: Sample) {
  const issues = [];
  if (sample.cpu >= 0.9) issues.push('CPU >= 90%');
  if (sample.memory >= 0.85) issues.push('RAM >= 85%');
  if ((sample.devices ?? 0) >= 0.8) issues.push('Geräte >= 80%');
  if (sample.limited) issues.push('VAG-Limit erreicht');
  return issues;
}

// Node's resident memory and process CPU vs. the limits in compose.yaml.
export function monitor(service: string, extra?: () => Promise<Partial<Sample>>) {
  let cpu = process.cpuUsage(),
    at = performance.now(),
    previous = '',
    sent = '',
    lastAttempt = -Infinity;
  async function check() {
    try {
      const now = performance.now(),
        delta = process.cpuUsage(cpu);
      const sample = {
        cpu: (delta.user + delta.system) / (1000 * (now - at)),
        memory: process.memoryUsage().rss / (512 * 1024 * 1024),
      };
      cpu = process.cpuUsage();
      at = now;
      const state = warnings({ ...sample, ...(await extra?.()) }).join(', ');
      const text = 'Linienblick · ' + service + ' · ' + (state || 'Auslastung normal');
      if (state !== previous) console.warn(text);
      previous = state;
      if (process.env.ALERT_WEBHOOK_FILE && state !== sent && now - lastAttempt >= 300000) {
        lastAttempt = now;
        const url = new URL((await readFile(process.env.ALERT_WEBHOOK_FILE, 'utf8')).trim());
        if (url.protocol !== 'https:') throw Error();
        const response = await fetch(url, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(5000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        await response.body?.cancel();
        if (!response.ok) throw Error();
        sent = state;
      }
    } catch {
      console.warn('Auslastungsprüfung oder Alarmversand fehlgeschlagen');
    } finally {
      setTimeout(check, 30000).unref();
    }
  }
  setTimeout(check, 30000).unref();
}
