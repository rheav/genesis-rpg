const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const fs=require('fs');const path=process.argv[2];
const sf=ts.createSourceFile(path,fs.readFileSync(path,'utf8'),ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS);
const L=p=>sf.getLineAndCharacterOfPosition(p).line+1;
const ranges=process.argv[3].split(',').map(r=>{const [a,b]=r.split('-').map(Number);return [a,b??a];});
const inR=l=>ranges.some(([a,b])=>l>=a&&l<=b);
const isFn=n=>ts.isFunctionLike(n);
const isLoop=n=>ts.isForStatement(n)||ts.isForOfStatement(n)||ts.isForInStatement(n)||ts.isWhileStatement(n)||ts.isDoStatement(n);
function v(n){
  const l=L(n.getStart(sf));
  if(inR(l)){
    if(ts.isReturnStatement(n)){ let p=n.parent; while(p&&!isFn(p)) p=p.parent; if(!inR(L(p.getStart(sf)))) console.log('RETURN escapes',l,n.getText(sf).slice(0,60)); }
    if(ts.isBreakStatement(n)||ts.isContinueStatement(n)){ let p=n.parent; while(p&&!(isLoop(p)||(ts.isBreakStatement(n)&&!n.label&&ts.isSwitchStatement(p))||(n.label&&ts.isLabeledStatement(p)&&p.label.text===n.label.text))&&!isFn(p)) p=p.parent; if(!p||isFn(p)||!inR(L(p.getStart(sf)))) console.log((ts.isBreakStatement(n)?'BREAK':'CONTINUE')+' escapes',l,'target@'+(p?L(p.getStart(sf)):'?')); }
    if(ts.isIdentifier(n)&&n.text==='arguments') console.log('ARGUMENTS',l);
    if(n.kind===ts.SyntaxKind.ThisKeyword){ console.log('THIS',l); }
    if(ts.isYieldExpression&&ts.isYieldExpression(n)) console.log('YIELD',l);
    if(ts.isAwaitExpression(n)) console.log('AWAIT',l);
  }
  ts.forEachChild(n,v);
}
v(sf);
