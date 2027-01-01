import { make } from './plots.mjs'; export default async (t) => { for (const n of [1,2]) await make(t, n); };
