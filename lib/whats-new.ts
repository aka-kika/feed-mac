// What's new: shown once after an update, and from Settings, About. The notes are the release notes file of this
// version (docs/release-notes/<version>.md), built into the app without its install line. A first install shows nothing.
declare const __FEED_VERSION__: string;
declare const __FEED_NOTES__: string;
export const version = typeof __FEED_VERSION__ === 'string' ? __FEED_VERSION__ : '';
export const notes = typeof __FEED_NOTES__ === 'string' ? __FEED_NOTES__ : '';
const KEY = 'feed-whats-new';
/** True once per version on a device that used Feed before. A device that never saved a Feed setting is a first install: it only remembers the version. */
export function shouldShowWhatsNew() {
  try {
    const seen = localStorage.getItem(KEY);
    if (seen === version) return false;
    const usedBefore = seen !== null || Object.keys(localStorage).some(k => k.startsWith('feed-'));
    if (!usedBefore || !notes) { markWhatsNewSeen(); return false; }
    return true;
  } catch { return false; }
}
export function markWhatsNewSeen() { try { localStorage.setItem(KEY, version); } catch {} }
