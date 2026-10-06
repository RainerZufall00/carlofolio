// Project URLs. When the repository or the GitHub Pages address changes, also update
// docs/index.html, docs/i/index.html and tools/export_legacy.py (SHARE_URL).

export const REPO_URL = 'https://github.com/RainerZufall00/carlofolio';
export const PRIVACY_URL = `${REPO_URL}/blob/main/PRIVACY.md`;

/**
 * Landing page for shared links (docs/i/ on GitHub Pages). The depot travels in the URL
 * fragment (#…), which browsers never send to the server. The page opens the app via
 * carlofolio://, or explains how to install it.
 */
export const SHARE_URL = 'https://rainerzufall00.github.io/carlofolio/i/';

export const shareLink = (payload: string) => `${SHARE_URL}#${payload}`;
