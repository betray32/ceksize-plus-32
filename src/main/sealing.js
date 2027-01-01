// Encrypts the list of the vault for this account, but only with a key that will still be there. Chromium makes the key the
// first time the app runs and writes it to `Local State` some seconds later: ending before that would lose the key, and the
// list with it. Until then the list is kept as it is, and written again encrypted as soon as it can be (see `due`).
import fs from 'node:fs';

const LATE = 15;   // seconds: by then a new key is on the disk
export function sealing({ encrypt, decrypt, state, uptime = process.uptime }) {
  let sure = false, loose = false;
  const kept = () => { if (!sure && uptime() > LATE) try { sure = !!JSON.parse(fs.readFileSync(state, 'utf8')).os_crypt?.encrypted_key; } catch { /* not written yet */ } return sure; };
  return {
    seal: (s) => { loose = !kept(); return loose ? s : encrypt(s).toString('base64'); },
    // A list that opens was written with a key that lasted. One that is not encrypted starts with a bracket, which base64 never has.
    unseal: (s) => { if (s.startsWith('[')) { loose = true; return s; } const text = decrypt(Buffer.from(s, 'base64')); sure = true; return text; },
    get loose() { return loose; },
    due: () => loose && kept(),
  };
}
