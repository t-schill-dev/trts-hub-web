// Copies the API contract from trts-client-portal-service into src/contract.
// Run after the API's contract changes:
//   npm run sync-contract                       (service repo next to this one)
//   npm run sync-contract -- path/to/service    (anywhere else)
// The copy carries a checksum; src/test/contract.test.ts fails if someone
// edits the copy by hand instead of changing the API and syncing.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const serviceDir = resolve(process.argv[2] ?? '../trts-client-portal-service');
const source = readFileSync(resolve(serviceDir, 'src/contract/index.ts'), 'utf8');
const sha = createHash('sha256').update(source).digest('hex');
const header =
  `// GENERATED: copied from trts-client-portal-service/src/contract/index.ts by npm run sync-contract.\n` +
  `// Do not edit here: change the API's contract, then sync. sha256: ${sha}\n`;
writeFileSync('src/contract/index.ts', header + source);
console.log(`contract synced (sha256 ${sha.slice(0, 12)})`);
