import { collectModuleSpecifiers as c } from './buildcopy.mjs';
const cases = {
  basic: `import { a } from './a.js';\nexport { b } from './b.js';`,
  dynamicImport: `const m = await import('./missing.js');`,
  regexAfterParen_quote: `if (s) /'/.test(s);\nexport { z } from './z.js';`,
  divisionAfterLineComment: `const x = total // note\n  / count; const q = '/';\nexport { y } from './y.js';`,
  regexAfterOf: `for (const m of /"/g.exec(s)) {}\nexport { w } from './w.js';`,
  exportStarAs: `export * as ns from './ns.js'`,
  noSemicolonChain: `import a from './a.js'\nimport b from './b.js'\nexport { c }\nimport d from './d.js'`,
  templateNested: "const t = `${ {a: '`'}.a }`;\nimport e from './e.js';",
};
for (const [k, v] of Object.entries(cases)) console.log(k.padEnd(26), JSON.stringify(c(v)));
