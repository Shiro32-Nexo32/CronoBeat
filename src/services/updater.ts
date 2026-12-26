import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';
import { APP_VERSION, GITHUB_REPO } from '../version';

interface InAppUpdaterNative {
  getInstalledVersion(): Promise<{ versionName: string }>;
  installApk(options: { url: string }): Promise<{ started: boolean }>;
  addListener(
    eventName: 'progress',
    listenerFunc: (data: { percent: number }) => void
  ): Promise<PluginListenerHandle>;
}

const InAppUpdater = registerPlugin<InAppUpdaterNative>('InAppUpdater');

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

async function getCurrentVersion(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const info = await InAppUpdater.getInstalledVersion();
      if (info?.versionName) return info.versionName;
    } catch {
      // fallback a la constante JS
    }
  }
  return APP_VERSION;
}

export async function checkForAppUpdate(): Promise<UpdateInfo | null> {
  try {
    const installedVersion = await getCurrentVersion();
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
      currentVersion: installedVersion,
      latestVersion: latestClean,
      hasUpdate: isVersionNewer(latestClean, installedVersion),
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

/**
 * En Android nativo (APK): descarga en streaming dentro de la app y abre el instalador
 * de actualización de Android encima de la app actual (igual que SmartDrive).
 * En navegador web: descarga el archivo normalmente.
 */
export async function installAppUpdate(
  downloadUrl: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    let listener: PluginListenerHandle | null = null;
    try {
      if (onProgress) {
        listener = await InAppUpdater.addListener('progress', ({ percent }) => {
          onProgress(percent);
        });
      }
      await InAppUpdater.installApk({ url: downloadUrl });
    } finally {
      await listener?.remove();
    }
    return;
  }

  // Fallback para navegador web
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.download = 'CronoBeat.apk';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
