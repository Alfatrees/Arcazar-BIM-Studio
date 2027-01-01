import { make } from './plots.mjs'; export default async (t) => { for (const n of [3,4]) await make(t, n); };
