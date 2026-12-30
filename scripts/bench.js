// node scripts/bench.js <folder> [threads,threads,...]
import { scan } from '../src/engine/scanner.js';
const [root, list = '1,4,8,16'] = process.argv.slice(2);
for (const t of list.split(',')) {
  const { store, ms, native } = await scan(root, { threads: +t }).done;
  console.log(`${t} threads  ${(ms / 1000).toFixed(2)} s  ${store.files[0]} files  ${store.dirs[0]} folders  ${(store.size[0] / 1e9).toFixed(2)} GB  ${Math.round((store.files[0] + store.dirs[0]) / ms * 1000)} entries/s  native=${native}  denied=${store.denied}`);
}
