const REGEX_PREV_CHARS = new Set(['=', '(', '[', ',', ':', '?', '!', '&', '|', '^', '~', '+', '-', '*', '%', '<', '>', '{', '}', ';', '\n']);
const REGEX_PREV_WORDS = new Set(['return', 'case', 'throw', 'await', 'yield', 'else', 'typeof']);

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

/**
 * Extract relative/package specifiers from top-level static ESM `import` and
 * `export ... from` declarations without false positives inside comments, regexes,
 * or template-literal code snippets.
 */
function collectModuleSpecifiers(code) {
  const specs = [];
  const len = code.length;
  let state = 'normal';
  let quote = '';
  let inRegexClass = false;
  let braceDepth = 0;
  const tplStack = [];
  let prevSigChar = '\n';
  let prevIdent = '';
  let stmtMode = null; // null | 'import_head' | 'import' | 'export_head' | 'export'
  let stmtBraceDepth = 0;
  let expectFromSpec = false;

  for (let i = 0; i < len; i++) {
    const ch = code[i];
    const next = code[i + 1] || '';

    if (state === 'lineComment') {
      if (ch === '\n') {
        state = 'normal';
        if (prevSigChar !== '\\') prevSigChar = '\n';
      }
      continue;
    }

    if (state === 'blockComment') {
      if (ch === '*' && next === '/') {
        state = 'normal';
        i++;
      }
      continue;
    }

    if (state === 'string') {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) {
        state = 'normal';
        prevSigChar = quote;
      }
      continue;
    }

    if (state === 'regex') {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '[') {
        inRegexClass = true;
      } else if (ch === ']' && inRegexClass) {
        inRegexClass = false;
      } else if (ch === '/' && !inRegexClass) {
        state = 'normal';
        prevSigChar = '/';
      }
      continue;
    }

    if (state === 'template') {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '$' && next === '{') {
        tplStack.push(braceDepth);
        braceDepth++;
        state = 'normal';
        prevSigChar = '{';
        prevIdent = '';
        i++;
        continue;
      }
      if (ch === '`') {
        state = 'normal';
        prevSigChar = '`';
      }
      continue;
    }

    // state === 'normal'
    if (ch === '/' && next === '/') {
      state = 'lineComment';
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      state = 'blockComment';
      i++;
      continue;
    }
    if (ch === '/' && (REGEX_PREV_CHARS.has(prevSigChar) || REGEX_PREV_WORDS.has(prevIdent))) {
      state = 'regex';
      inRegexClass = false;
      prevIdent = '';
      continue;
    }
    if (ch === '`') {
      state = 'template';
      stmtMode = null;
      expectFromSpec = false;
      prevIdent = '';
      continue;
    }

    if (ch === '"' || ch === "'") {
      // Read quoted string literal, checking if part of top-level static import/export
      const q = ch;
      let val = '';
      let j = i + 1;
      for (; j < len; j++) {
        const c = code[j];
        if (c === '\\') {
          val += c + (code[j + 1] || '');
          j++;
          continue;
        }
        if (c === q) break;
        val += c;
      }
      if ((stmtMode === 'import_head' || (stmtMode && expectFromSpec)) && stmtBraceDepth === 0) {
        specs.push(val);
        stmtMode = null;
        expectFromSpec = false;
      }
      i = j;
      prevSigChar = q;
      prevIdent = '';
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      if (ch === '\n' && (stmtMode === 'import_head' || stmtMode === 'export_head')) {
        // newline inside multiline import/export is valid
      }
      continue;
    }

    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < len && isIdentPart(code[j])) j++;
      const word = code.slice(i, j);
      i = j - 1;

      if (stmtMode === 'import_head') {
        stmtMode = word === 'type' ? 'import_head' : 'import';
      } else if (stmtMode === 'export_head') {
        if (word === 'type') {
          stmtMode = 'export_head';
        } else if (word === 'function' || word === 'const' || word === 'let' || word === 'var' || word === 'class' || word === 'async' || word === 'default') {
          stmtMode = null;
          expectFromSpec = false;
        } else {
          stmtMode = 'export';
        }
      } else if (stmtMode && stmtBraceDepth === 0 && word === 'from') {
        expectFromSpec = true;
      } else if (stmtMode === 'export' && stmtBraceDepth === 0 && !expectFromSpec && word !== 'as' && prevIdent !== 'as') {
        // Semicolon-less `export { ... }` without `from`: close statement and re-evaluate `word`
        stmtMode = null;
        expectFromSpec = false;
        if (braceDepth === 0 && (word === 'import' || word === 'export')) {
          stmtMode = word === 'import' ? 'import_head' : 'export_head';
          stmtBraceDepth = 0;
        }
      } else if (!stmtMode && braceDepth === 0) {
        if (word === 'import') {
          stmtMode = 'import_head';
          stmtBraceDepth = 0;
          expectFromSpec = false;
        } else if (word === 'export') {
          stmtMode = 'export_head';
          stmtBraceDepth = 0;
          expectFromSpec = false;
        }
      }

      prevIdent = word;
      prevSigChar = word[word.length - 1];
      continue;
    }

    // Punctuation handling
    if (stmtMode === 'import_head' && (ch === '(' || ch === '.')) {
      // Dynamic import(...) or import.meta — not a static ESM import declaration
      stmtMode = null;
      expectFromSpec = false;
    } else if (stmtMode === 'import_head' || stmtMode === 'export_head') {
      if (ch === '{' || ch === '*') {
        stmtMode = stmtMode === 'import_head' ? 'import' : 'export';
      }
    }

    if (ch === '{') {
      braceDepth++;
      if (stmtMode) stmtBraceDepth++;
    } else if (ch === '}') {
      if (tplStack.length > 0 && braceDepth - 1 === tplStack[tplStack.length - 1]) {
        tplStack.pop();
        braceDepth--;
        state = 'template';
        stmtMode = null;
        expectFromSpec = false;
        prevIdent = '';
        continue;
      }
      braceDepth = Math.max(0, braceDepth - 1);
      if (stmtMode) stmtBraceDepth = Math.max(0, stmtBraceDepth - 1);
    } else if (ch === ';' && stmtBraceDepth === 0) {
      stmtMode = null;
      expectFromSpec = false;
    }

    prevSigChar = ch;
    prevIdent = '';
  }

  return specs;
}

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
const root = process.argv[2];
const walk = (d, o = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); e.isDirectory() ? walk(f, o) : f.endsWith('.js') && o.push(f); } return o; };
let bad = 0;
for (const f of walk(join(root, 'src/ui'))) {
  const specs = collectModuleSpecifiers(readFileSync(f, 'utf8'));
  for (const s of specs) if (!existsSync(resolve(dirname(f), s))) { console.log('BROKEN', f, s); bad++; }
  console.log(f.replace(root, ''), '->', specs.join(', ') || '(none)');
}
console.log(bad ? 'FAIL' : 'build import check OK');
