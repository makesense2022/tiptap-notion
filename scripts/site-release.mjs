import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// The deployment supplies the committed source revision. Local builds use Git.
let sourceCommit = process.env.SITE_SOURCE_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA || '';
if (!sourceCommit) {
  try { sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { sourceCommit = 'unknown'; }
}
if (!/^[a-f0-9]{40}$/.test(sourceCommit)) sourceCommit = 'unknown';
const output = 'dist-demo';
function assets(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return assets(file);
    if (!/\.(?:html|js|css)$/.test(entry.name)) return [];
    return [{ path: '/' + path.relative(output, file).split(path.sep).join('/'), sha256: createHash('sha256').update(readFileSync(file)).digest('hex') }];
  });
}
const release = { sourceCommit, builtAt: new Date().toISOString(), assets: assets(output).sort((a, b) => a.path.localeCompare(b.path)) };
writeFileSync(path.join(output, 'site-release.json'), JSON.stringify(release, null, 2) + '\n');
console.log(JSON.stringify({ sourceCommit, releaseManifest: 'dist-demo/site-release.json', verifiedAssetCount: release.assets.length }));
