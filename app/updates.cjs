const releasePage = 'https://github.com/samsamthecodeman/latex-math-panel/releases/latest';
const releaseApi = 'https://api.github.com/repos/samsamthecodeman/latex-math-panel/releases/latest';

function versionParts(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return match ? match.slice(1).map(Number) : null;
}
function isNewer(candidate, current) {
  const a = versionParts(candidate), b = versionParts(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; }
  return false;
}
async function checkForUpdates({ enabled, token, version, fetchImpl = fetch, signal }) {
  if (!enabled) return { status:'off', message:'Online update checks are off.' };
  if (!token) return { status:'token-required', message:'Add GitHub access to check this private repository.' };
  try {
    const response = await fetchImpl(releaseApi, {
      headers: { Accept:'application/vnd.github+json', Authorization:`Bearer ${token}`, 'X-GitHub-Api-Version':'2022-11-28', 'User-Agent':'LaTeX-Math-Panel' },
      signal, redirect:'error', credentials:'omit'
    });
    if (response.status === 401 || response.status === 403) return { status:'auth-error', message:'GitHub access was rejected or rate-limited. Check your token and repository access.' };
    if (response.status === 404) return { status:'not-found', message:'No release found, or this token cannot read the private repository.' };
    if (!response.ok) return { status:'error', message:`GitHub update check failed (${response.status}). Try again later.` };
    const release = await response.json();
    if (!versionParts(release.tag_name) || release.draft || release.prerelease) return { status:'error', message:'No stable release version was returned.' };
    if (isNewer(release.tag_name, version)) return { status:'update', version:release.tag_name, message:`${release.tag_name} is available. Open the release page to download it.` };
    return { status:'current', message:`You're up to date (v${version}).` };
  } catch {
    return { status:'error', message:'Could not reach GitHub. Check your connection and try again.' };
  }
}
module.exports = { checkForUpdates, isNewer, releasePage };
