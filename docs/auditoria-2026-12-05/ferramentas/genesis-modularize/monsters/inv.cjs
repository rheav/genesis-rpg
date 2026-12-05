const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const path = process.env.SRC || '/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/snap-monsters.js';
const fs = require('fs');
const text = fs.readFileSync(path, 'utf8');
const program = ts.createProgram([path], { allowJs: true, checkJs: false, noEmit: true, noResolve: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext });
const checker = program.getTypeChecker();
const sf = program.getSourceFile(path);
const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
const mode = process.argv[2] || 'top';

function declNames(st) {
  if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) return [st.name ? st.name.text : '(anon)'];
  if (ts.isVariableStatement(st)) return st.declarationList.declarations.map(d => d.name.getText(sf));
  if (ts.isImportDeclaration(st)) return ['import ' + st.moduleSpecifier.text];
  if (ts.isExportDeclaration(st)) return ['export-decl'];
  return [ts.SyntaxKind[st.kind]];
}
const isExported = (st) => (ts.getCombinedModifierFlags ? (st.modifiers || []).some(m => m.kind === ts.SyntaxKind.ExportKeyword) : false);

const topDecls = new Map(); // symbol -> name
for (const st of sf.statements) {
  if (ts.isFunctionDeclaration(st) && st.name) topDecls.set(checker.getSymbolAtLocation(st.name), st.name.text);
  if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) topDecls.set(checker.getSymbolAtLocation(d.name), d.name.text);
  if (ts.isImportDeclaration(st) && st.importClause) {
    const ic = st.importClause;
    if (ic.namedBindings && ts.isNamedImports(ic.namedBindings)) for (const el of ic.namedBindings.elements) topDecls.set(checker.getSymbolAtLocation(el.name), 'imp:' + el.name.text);
    if (ic.namedBindings && ts.isNamespaceImport(ic.namedBindings)) topDecls.set(checker.getSymbolAtLocation(ic.namedBindings.name), 'imp:' + ic.namedBindings.name.text);
  }
}

function isWrite(id) {
  const p = id.parent;
  if (ts.isBinaryExpression(p) && p.left === id && p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment) return true;
  if ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)) return true;
  return false;
}

function refsIn(node, symMap) {
  const reads = new Set(), writes = new Set();
  const visit = (n) => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      if (ts.isPropertyAccessExpression(p) && p.name === n) return;
      if (ts.isPropertyAssignment(p) && p.name === n) return;
      const sym = checker.getSymbolAtLocation(n) || (ts.isShorthandPropertyAssignment(p) ? checker.getShorthandAssignmentValueSymbol(p) : undefined);
      if (sym && symMap.has(sym)) { const nm = symMap.get(sym); reads.add(nm); if (isWrite(n)) writes.add(nm); }
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return { reads, writes };
}

if (mode === 'top') {
  for (const st of sf.statements) {
    const s = line(st.getStart(sf)), e = line(st.end);
    const names = declNames(st);
    if (ts.isImportDeclaration(st)) continue;
    const { reads } = refsIn(st, topDecls);
    names.forEach(n => reads.delete(n));
    console.log(`${s}-${e}\t${e - s + 1}\t${isExported(st) ? 'export ' : ''}${ts.SyntaxKind[st.kind].replace('Statement','').replace('Declaration','')}\t${names.join(',')}\t<- ${[...reads].join(' ')}`);
  }
}

if (mode === 'mgr') {
  const fnName = process.argv[3] || 'createMonsterManager';
  const mgr = sf.statements.find(st => ts.isFunctionDeclaration(st) && st.name && st.name.text === fnName);
  const body = mgr.body.statements;
  const closure = new Map();
  for (const p of mgr.parameters) closure.set(checker.getSymbolAtLocation(p.name), 'param:' + p.name.getText(sf));
  for (const st of body) {
    if (ts.isFunctionDeclaration(st) && st.name) closure.set(checker.getSymbolAtLocation(st.name), st.name.text);
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
      if (ts.isIdentifier(d.name)) closure.set(checker.getSymbolAtLocation(d.name), d.name.text);
      else d.name.elements && d.name.elements.forEach(el => closure.set(checker.getSymbolAtLocation(el.name), el.name.getText(sf)));
    }
  }
  const fnSet = new Set();
  for (const st of body) {
    if (ts.isFunctionDeclaration(st) && st.name) fnSet.add(st.name.text);
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) fnSet.add(d.name.getText(sf));
  }
  for (const st of body) {
    const s = line(st.getStart(sf)), e = line(st.end);
    const names = declNames(st);
    const isFn = names.some(n => fnSet.has(n));
    const kind = isFn ? 'fn' : (ts.isVariableStatement(st) ? (st.declarationList.flags & ts.NodeFlags.Const ? 'const' : 'let') : ts.SyntaxKind[st.kind]);
    const { reads, writes } = refsIn(st, closure);
    const { reads: treads } = refsIn(st, topDecls);
    names.forEach(n => { reads.delete(n); });
    const st_ = [...reads].filter(r => !fnSet.has(r));
    const calls = [...reads].filter(r => fnSet.has(r));
    const init = ts.isVariableStatement(st) && !isFn ? st.declarationList.declarations.map(d => d.initializer ? d.initializer.getText(sf).replace(/\s+/g,' ').slice(0,60) : '').join(' | ') : '';
    console.log(`${s}-${e}\t${e - s + 1}\t${kind}\t${names.join(',')}${init ? ' = ' + init : ''}\n\tstate-read: ${st_.join(' ')}\n\tstate-WRITE: ${[...writes].join(' ')}\n\tcalls-inner: ${calls.join(' ')}\n\tmodule: ${[...treads].join(' ')}`);
  }
}

if (mode === 'obj') {
  const mgr = sf.statements.find(st => ts.isFunctionDeclaration(st) && st.name && st.name.text === 'createMonsterManager');
  const decl = mgr.body.statements[0].declarationList.declarations[0];
  const obj = decl.initializer;
  const methodNames = new Set(obj.properties.filter(p => ts.isMethodDeclaration(p) || (ts.isPropertyAssignment(p) && p.initializer && (ts.isArrowFunction(p.initializer) || ts.isFunctionExpression(p.initializer)))).map(p => p.name.getText(sf)));
  const mgrSym = checker.getSymbolAtLocation(decl.name);
  const out = [];
  for (const p of obj.properties) {
    const s = line(p.getStart(sf)), e = line(p.end);
    const name = p.name ? p.name.getText(sf) : '?';
    let kind = ts.SyntaxKind[p.kind];
    if (ts.isGetAccessor(p)) kind = 'GETTER'; if (ts.isSetAccessor(p)) kind = 'SETTER';
    if (!methodNames.has(name) && ts.isPropertyAssignment(p)) { out.push(`${s}\t${e-s+1}\tFIELD\t${name} = ${p.initializer.getText(sf).slice(0,40)}`); continue; }
    const reads = new Set(), writes = new Set(), calls = new Set(); let usesThis = false; const other = new Set();
    const visit = (n) => {
      if (n.kind === ts.SyntaxKind.ThisKeyword) usesThis = true;
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && checker.getSymbolAtLocation(n.expression) === mgrSym) {
        const prop = n.name.text;
        if (methodNames.has(prop)) calls.add(prop);
        else {
          let wr = false; const par = n.parent;
          if (ts.isBinaryExpression(par) && par.left === n && par.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && par.operatorToken.kind <= ts.SyntaxKind.LastAssignment) wr = true;
          if ((ts.isPrefixUnaryExpression(par) || ts.isPostfixUnaryExpression(par)) && (par.operator === ts.SyntaxKind.PlusPlusToken || par.operator === ts.SyntaxKind.MinusMinusToken)) wr = true;
          (wr ? writes : reads).add(prop);
        }
      } else if (ts.isIdentifier(n) && checker.getSymbolAtLocation(n) === mgrSym && !(ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n)) {
        other.add('manager-as-value@' + line(n.getStart(sf)));
      }
      ts.forEachChild(n, visit);
    };
    visit(p);
    const { reads: treads, writes: twrites } = refsIn(p, topDecls);
    out.push(`${s}-${e}\t${e-s+1}\t${kind}\t${name}${usesThis ? ' [THIS]' : ''}\n\tR: ${[...reads].join(' ')}\n\tW: ${[...writes].join(' ')}\n\tcalls: ${[...calls].join(' ')}\n\tmodule: ${[...treads].join(' ')}${twrites.size ? '\n\tMODULE-WRITE: ' + [...twrites].join(' ') : ''}${other.size ? '\n\tother: ' + [...other].join(' ') : ''}`);
  }
  console.log(out.join('\n'));
}

if (mode === 'body') {
  // list statements of a method body (manager.<name>) with locals read/written
  const target = process.argv[3] || 'update';
  const mgr = sf.statements.find(st => ts.isFunctionDeclaration(st) && st.name && st.name.text === 'createMonsterManager');
  const obj = mgr.body.statements[0].declarationList.declarations[0].initializer;
  const meth = obj.properties.find(p => p.name && p.name.getText(sf) === target);
  console.log('params:', meth.parameters.map(p => p.getText(sf)).join(', '));
  const locals = new Map();
  for (const p of meth.parameters) { const add = (b) => ts.isIdentifier(b) ? locals.set(checker.getSymbolAtLocation(b), 'p:' + b.text) : b.elements.forEach(e => add(e.name)); add(p.name); }
  const mgrSym = checker.getSymbolAtLocation(mgr.body.statements[0].declarationList.declarations[0].name);
  for (const st of meth.body.statements) {
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) { const add = (b) => ts.isIdentifier(b) ? locals.set(checker.getSymbolAtLocation(b), b.text) : b.elements.forEach(e => add(e.name)); add(d.name); }
    if (ts.isFunctionDeclaration(st) && st.name) locals.set(checker.getSymbolAtLocation(st.name), st.name.text);
  }
  for (const st of meth.body.statements) {
    const s = line(st.getStart(sf)), e = line(st.end);
    const { reads, writes } = refsIn(st, locals);
    let head = st.getText(sf).split('\n')[0].slice(0, 90);
    const mprops = new Set(); const mw = new Set();
    const visit = (n) => { if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && checker.getSymbolAtLocation(n.expression) === mgrSym) { mprops.add(n.name.text); const par = n.parent; if (ts.isBinaryExpression(par) && par.left === n && par.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && par.operatorToken.kind <= ts.SyntaxKind.LastAssignment) mw.add(n.name.text); if ((ts.isPrefixUnaryExpression(par) || ts.isPostfixUnaryExpression(par)) && (par.operator === ts.SyntaxKind.PlusPlusToken || par.operator === ts.SyntaxKind.MinusMinusToken)) mw.add(n.name.text);} ts.forEachChild(n, visit); };
    visit(st);
    console.log(`${s}-${e}\t${e-s+1}\t${head}\n\tlocals R: ${[...reads].join(' ')}  W: ${[...writes].join(' ')}\n\tmanager.: ${[...mprops].join(' ')}  mW: ${[...mw].join(' ')}`);
  }
}

if (mode === 'returns') {
  const target = process.argv[3] || 'update';
  const mgr = sf.statements.find(st => ts.isFunctionDeclaration(st) && st.name && st.name.text === 'createMonsterManager');
  const obj = mgr.body.statements[0].declarationList.declarations[0].initializer;
  const meth = obj.properties.find(p => p.name && p.name.getText(sf) === target);
  const visit = (n, depthFn) => {
    if (n !== meth && (ts.isFunctionLike(n))) return; // nested fn: own returns
    if (ts.isReturnStatement(n)) console.log('return@' + line(n.getStart(sf)) + ': ' + n.getText(sf).slice(0,80));
    ts.forEachChild(n, c => visit(c));
  };
  visit(meth);
  // nested functions inside the method
  const nf = (n) => { if (n !== meth && ts.isFunctionLike(n) && !ts.isArrowFunction(n)) console.log('nested fn@' + line(n.getStart(sf)) + '-' + line(n.end) + ' ' + (n.name ? n.name.getText(sf) : '')); if (n !== meth && ts.isArrowFunction(n) && line(n.end) - line(n.getStart(sf)) > 3) console.log('arrow@' + line(n.getStart(sf)) + '-' + line(n.end)); ts.forEachChild(n, nf); };
  nf(meth);
}

if (mode === 'loop') {
  const startLine = +process.argv[3];
  let found;
  const find = (n) => { if (!found && (ts.isForStatement(n) || ts.isIfStatement(n) || ts.isBlock(n)) && line(n.getStart(sf)) === startLine) found = n; ts.forEachChild(n, find); };
  find(sf);
  const body = ts.isForStatement(found) ? found.statement : found.thenStatement || found;
  const stmts = body.statements || [body];
  for (const st of stmts) {
    const s = line(st.getStart(sf)), e = line(st.end);
    const head = st.getText(sf).split('\n')[0].slice(0, 110);
    const jumps = [];
    const v = (n) => { if (ts.isFunctionLike(n)) return; if (ts.isReturnStatement(n) || ts.isContinueStatement(n) || ts.isBreakStatement(n)) jumps.push(ts.SyntaxKind[n.kind].replace('Statement','') + '@' + line(n.getStart(sf))); ts.forEachChild(n, v); };
    v(st);
    console.log(`${s}-${e}\t${e-s+1}\t${head}${jumps.length ? '\n\t\tjumps: ' + jumps.join(' ') : ''}`);
  }
}

if (mode === 'fn') {
  const name = process.argv[3];
  const fn = sf.statements.find(st => ts.isFunctionDeclaration(st) && st.name && st.name.text === name);
  console.log('params:', fn.parameters.map(p => p.getText(sf)).join(', '));
  const locals = new Map();
  for (const p of fn.parameters) { const add = (b) => ts.isIdentifier(b) ? locals.set(checker.getSymbolAtLocation(b), 'p:' + b.text) : b.elements.forEach(e => add(e.name)); add(p.name); }
  for (const st of fn.body.statements) {
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) { const add = (b) => ts.isIdentifier(b) ? locals.set(checker.getSymbolAtLocation(b), b.text) : b.elements.forEach(e => add(e.name)); add(d.name); }
    if (ts.isFunctionDeclaration(st) && st.name) locals.set(checker.getSymbolAtLocation(st.name), st.name.text);
  }
  for (const st of fn.body.statements) {
    const s = line(st.getStart(sf)), e = line(st.end);
    const { reads, writes } = refsIn(st, locals);
    const jumps = [];
    const v = (n) => { if (ts.isFunctionLike(n)) return; if (ts.isReturnStatement(n)) jumps.push('ret@' + line(n.getStart(sf))); ts.forEachChild(n, v); };
    v(st);
    console.log(`${s}-${e}\t${e-s+1}\t${st.getText(sf).split('\n')[0].slice(0, 100)}\n\tR: ${[...reads].join(' ')}  W: ${[...writes].join(' ')}${jumps.length ? '  ' + jumps.join(' ') : ''}`);
  }
}

if (mode === 'jumps') {
  // jumps inside [a,b] lines that escape the region (target loop/function outside region)
  const a = +process.argv[3], b = +process.argv[4];
  const inR = (n) => line(n.getStart(sf)) >= a && line(n.end) <= b;
  const visit = (n) => {
    if ((ts.isContinueStatement(n) || ts.isBreakStatement(n) || ts.isReturnStatement(n)) && line(n.getStart(sf)) >= a && line(n.getStart(sf)) <= b) {
      let p = n.parent, target = null;
      while (p) {
        if (ts.isFunctionLike(p)) { target = p; break; }
        if (!ts.isReturnStatement(n) && (ts.isIterationStatement(p, false) || (ts.isBreakStatement(n) && ts.isSwitchStatement(p)))) { target = p; break; }
        p = p.parent;
      }
      const escapes = !target || !inR(target);
      if (escapes) console.log(`${ts.SyntaxKind[n.kind]}@${line(n.getStart(sf))} escapes region -> target@${target ? line(target.getStart(sf)) : '?'}: ${n.getText(sf)}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  // locals declared outside region but within enclosing function, referenced inside
  const used = new Map();
  const v2 = (n) => {
    if (ts.isIdentifier(n) && line(n.getStart(sf)) >= a && line(n.getStart(sf)) <= b) {
      const p = n.parent;
      if (!(ts.isPropertyAccessExpression(p) && p.name === n) && !(ts.isPropertyAssignment(p) && p.name === n)) {
        const sym = checker.getSymbolAtLocation(n) || (ts.isShorthandPropertyAssignment(p) ? checker.getShorthandAssignmentValueSymbol(p) : undefined);
        const d = sym && sym.declarations && sym.declarations[0];
        if (d && d.getSourceFile() === sf) {
          const dl = line(d.getStart(sf));
          const isTop = d.parent && (d.parent.parent === sf || d.parent === sf || (d.parent.parent && d.parent.parent.parent === sf) || ts.isImportSpecifier(d) || ts.isNamespaceImport(d));
          if ((dl < a || dl > b) && !isTop) { const k = n.text + '(decl@' + dl + ')'; if (!used.has(k)) used.set(k, isWrite(n)); else if (isWrite(n)) used.set(k, true); }
        }
      }
    }
    ts.forEachChild(n, v2);
  };
  v2(sf);
  console.log('outer locals used:', [...used].map(([k, w]) => k + (w ? ' WRITE' : '')).join(' '));
}
