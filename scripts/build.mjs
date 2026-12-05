import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DIST = join(ROOT, 'dist');

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n';
}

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

async function build() {
  const startMs = Date.now();

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  // 1. Copy HTML & optimized CSS
  const htmlPath = join(ROOT, 'index.html');
  const cssPath = join(ROOT, 'styles.css');
  if (!existsSync(htmlPath) || !existsSync(cssPath)) {
    throw new Error('Missing index.html or styles.css in project root.');
  }

  writeFileSync(join(DIST, 'index.html'), readFileSync(htmlPath, 'utf8'));
  writeFileSync(join(DIST, 'styles.css'), minifyCss(readFileSync(cssPath, 'utf8')));

  // 2. Copy src/
  const srcDir = join(ROOT, 'src');
  if (!existsSync(srcDir)) {
    throw new Error('Missing src/ directory.');
  }
  cpSync(srcDir, join(DIST, 'src'), { recursive: true });

  // 3. Copy vendored runtime assets (pixelfx + plinkfx)
  const pixelfxSrc = join(ROOT, 'vendor', 'pixelfx');
  const pixelfxDist = join(DIST, 'vendor', 'pixelfx');
  mkdirSync(pixelfxDist, { recursive: true });
  cpSync(join(pixelfxSrc, 'src'), join(pixelfxDist, 'src'), { recursive: true });
  for (const metaFile of ['package.json', 'LICENSE', 'NOTICE.md']) {
    const p = join(pixelfxSrc, metaFile);
    if (existsSync(p)) cpSync(p, join(pixelfxDist, metaFile));
  }

  const plinkfxSrc = join(ROOT, 'vendor', 'plinkfx');
  const plinkfxDist = join(DIST, 'vendor', 'plinkfx');
  mkdirSync(plinkfxDist, { recursive: true });
  for (const file of ['index.js', 'core.js', 'sounds.js', 'package.json', 'LICENSE', 'LICENSE-SOUNDS']) {
    const p = join(plinkfxSrc, file);
    if (existsSync(p)) cpSync(p, join(plinkfxDist, file));
  }

  // 3b. Copy sprites & tilesets (assets/) into dist/assets/
  const assetsSrc = join(ROOT, 'assets');
  if (!existsSync(assetsSrc)) {
    throw new Error('Missing assets/ directory.');
  }
  const assetsDist = join(DIST, 'assets');
  cpSync(assetsSrc, assetsDist, { recursive: true });

  const manifestDistPath = join(assetsDist, 'manifest.json');
  if (!existsSync(manifestDistPath)) {
    throw new Error('Missing dist/assets/manifest.json');
  }
  const manifest = JSON.parse(readFileSync(manifestDistPath, 'utf8'));
  const assetRefs = new Set(Object.keys(manifest.files || {}));
  for (const ts of Object.values(manifest.tilesets || {})) {
    if (ts?.file) assetRefs.add(ts.file);
  }
  for (const sp of Object.values(manifest.sprites || {})) {
    if (sp?.file) assetRefs.add(sp.file);
  }
  if (assetRefs.size === 0) {
    throw new Error('dist/assets/manifest.json contains zero asset references.');
  }
  const missingAssets = [];
  for (const rel of assetRefs) {
    const cleanRel = String(rel).replace(/^\.?\//, '');
    if (!existsSync(resolve(DIST, cleanRel))) {
      missingAssets.push(cleanRel);
    }
  }
  if (missingAssets.length > 0) {
    throw new Error(`Missing assets in dist/:\n${missingAssets.join('\n')}`);
  }

  // 3c. Copy interactive mockups/ showcase into dist/mockups/ when present
  const mockupsSrc = join(ROOT, 'mockups');
  if (existsSync(mockupsSrc)) {
    const mockupsDist = join(DIST, 'mockups');
    cpSync(mockupsSrc, mockupsDist, { recursive: true });
    for (const file of walkFiles(mockupsDist)) {
      if (extname(file).toLowerCase() === '.css') {
        writeFileSync(file, minifyCss(readFileSync(file, 'utf8')));
      }
    }
  }

  // 4. Verify HTML entrypoints + every JS/MJS syntax & relative ESM import in dist/
  const htmlDist = readFileSync(join(DIST, 'index.html'), 'utf8');
  for (const assetRef of ['./styles.css', './src/app/error-overlay.js', './src/main.js']) {
    if (!htmlDist.includes(assetRef)) {
      throw new Error(`dist/index.html missing expected reference: ${assetRef}`);
    }
    const resolvedAsset = resolve(DIST, assetRef);
    if (!existsSync(resolvedAsset)) {
      throw new Error(`dist/index.html references missing asset: ${assetRef}`);
    }
  }

  const distFiles = walkFiles(DIST);
  const jsFiles = distFiles.filter((f) => {
    const ext = extname(f).toLowerCase();
    return ext === '.js' || ext === '.mjs';
  });
  let totalBytes = 0;
  for (const f of distFiles) {
    totalBytes += statSync(f).size;
  }

  // Syntax check every JS/MJS file in dist/, one per call (`node --check a.js b.js` only checks a.js),
  // a few calls at a time.
  const run = promisify(execFile);
  const queue = [...jsFiles];
  const syntaxErrors = [];
  const worker = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      await run(process.execPath, ['--check', file]).catch((err) => syntaxErrors.push(err.stderr || err.message));
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, worker));
  if (syntaxErrors.length > 0) {
    throw new Error(`Syntax check failed in dist/:\n${syntaxErrors.join('\n')}`);
  }

  // Every CSS @import must resolve, in the project and in dist/: a wrong name only shows up as a 404 and a
  // screen without its styles. Follows nested @imports.
  const missingCss = [];
  const cssQueue = ['styles.css'];
  const cssSeen = new Set();
  while (cssQueue.length) {
    const cssRel = cssQueue.shift();
    if (cssSeen.has(cssRel)) continue;
    cssSeen.add(cssRel);
    const css = readFileSync(join(ROOT, cssRel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/g)) {
      const spec = m[1];
      if (/^[a-z]+:|^\/\//i.test(spec)) continue; // remote URL (fonts): not a project file
      const target = join(dirname(cssRel), spec.split(/[?#]/)[0]);
      for (const base of [ROOT, DIST]) {
        if (!existsSync(join(base, target))) missingCss.push(`${base === ROOT ? '' : 'dist/'}${target} (@import in ${cssRel})`);
      }
      if (existsSync(join(ROOT, target))) cssQueue.push(target);
    }
  }
  if (missingCss.length > 0) {
    throw new Error(`Broken CSS @import:\n${missingCss.join('\n')}`);
  }

  const brokenImports = [];
  for (const file of jsFiles) {
    const code = readFileSync(file, 'utf8');
    const specs = collectModuleSpecifiers(code);
    for (const spec of specs) {
      if (!spec.startsWith('./') && !spec.startsWith('../')) {
        brokenImports.push(`${file}: non-relative import "${spec}"`);
        continue;
      }
      const target = resolve(dirname(file), spec);
      if (!existsSync(target)) {
        brokenImports.push(`${file}: missing target "${spec}"`);
      }
    }
  }

  if (brokenImports.length > 0) {
    throw new Error(`Broken ESM imports in dist/:\n${brokenImports.join('\n')}`);
  }

  const kb = (totalBytes / 1024).toFixed(1);
  const elapsed = Date.now() - startMs;
  console.log(
    `[build] dist/ ready in ${elapsed}ms (${distFiles.length} files, ${jsFiles.length} JS modules verified, ${assetRefs.size} assets verified, ${kb} KB total)`
  );
}

await build();
