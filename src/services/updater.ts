import { APP_VERSION, GITHUB_REPO } from '../version';

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  downloadUrl: string;
  releaseUrl: string;
  notes: string;
}

function parseSemver(v: string): [number, number, number] {
  const clean = v.replace(/^v/i, '').trim().split('-')[0];
  const parts = clean.split('.').map((n) => parseInt(n, 10) || 0);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function isVersionNewer(latest: string, current: string): boolean {
  const [lMaj, lMin, lPat] = parseSemver(latest);
  const [cMaj, cMin, cPat] = parseSemver(current);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
}

export async function checkForAppUpdate(): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const tag = String(data.tag_name ?? '').trim();
    if (!tag) return null;

    const apkAsset = Array.isArray(data.assets)
      ? data.assets.find(
          (a: { name?: string }) =>
            typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk')
        )
      : null;

    const latestClean = tag.replace(/^v/i, '');
    return {
      currentVersion: APP_VERSION,
      latestVersion: latestClean,
      hasUpdate: isVersionNewer(latestClean, APP_VERSION),
      downloadUrl:
        apkAsset?.browser_download_url ??
        `https://github.com/${GITHUB_REPO}/releases/latest/download/CronoBeat.apk`,
      releaseUrl:
        data.html_url ?? `https://github.com/${GITHUB_REPO}/releases/latest`,
      notes: String(data.body ?? ''),
    };
  } catch {
    return null;
  }
}

export function triggerAppUpdateDownload(downloadUrl: string): void {
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.download = 'CronoBeat.apk';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
