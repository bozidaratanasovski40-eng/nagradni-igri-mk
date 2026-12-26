import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const platform = process.argv[2];
if (!['android', 'ios'].includes(platform)) throw new Error('Choose android or ios.');
const require = createRequire(import.meta.url);
const cli = require.resolve('@capacitor/cli/bin/capacitor');
const command = existsSync(platform) ? 'sync' : 'add';
const result = spawnSync(process.execPath, [cli, command, platform], {stdio:'inherit'});
if (result.status !== 0) process.exit(result.status ?? 1);

// Apply the same Dobivka artwork to the generated launcher and launch screen.
const {readFileSync, writeFileSync, readdirSync} = await import('node:fs');
const {PNG} = require('pngjs');
const source = PNG.sync.read(readFileSync('public/icon-512.png'));
function brandImage(file, splash) {
  const header = readFileSync(file);
  const width = header.readUInt32BE(16);
  const height = header.readUInt32BE(20);
  const size = Math.min(width, height) * (splash ? 0.28 : 1);
  const image = new PNG({width,height});
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = Math.min(source.width-1, Math.max(0, Math.floor(((x-width/2)/size+0.5)*source.width)));
      const sy = Math.min(source.height-1, Math.max(0, Math.floor(((y-height/2)/size+0.5)*source.height)));
      const from = 4*(sy*source.width+sx);
      source.data.copy(image.data,4*(y*width+x),from,from+4);
    }
  }
  writeFileSync(file,PNG.sync.write(image,{colorType:2}));
}
const root = platform === 'android' ? 'android/app/src/main/res' : 'ios/App/App/Assets.xcassets';
for (const dir of readdirSync(root, {withFileTypes:true}).filter(entry => entry.isDirectory())) {
  for (const name of readdirSync(root+'/'+dir.name)) {
    if (name.endsWith('.png')) brandImage(root+'/'+dir.name+'/'+name, /splash/i.test(name));
  }
}
