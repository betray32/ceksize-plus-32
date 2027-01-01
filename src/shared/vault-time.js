// How many minutes the vault stays open without use. Any other value, as in a file changed by hand, is the usual one.
export const MINUTES = [1, 5, 15, 30], USUAL = 5;
export const openFor = (minutes) => (MINUTES.includes(minutes) ? minutes : USUAL) * 60_000;
