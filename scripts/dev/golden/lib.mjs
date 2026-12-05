// Shared by the goldens: which project tree to load, and how to import a file from it.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/esm.mjs';

// The first non-flag argument lets a golden run against a copy of the repo; default is this repo.
export const rootArg = () => resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || ROOT);
export const hasFlag = (f) => process.argv.includes(f);
export const imp = (root, rel) => import(pathToFileURL(resolve(root, rel)).href);
