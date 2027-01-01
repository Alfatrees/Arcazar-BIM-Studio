import { make } from './plots.mjs'; export default async (t) => { for (const n of [5,6]) await make(t, n); };
