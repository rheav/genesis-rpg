const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const fs=require('fs');const path=process.argv[2];
const sf=ts.createSourceFile(path,fs.readFileSync(path,'utf8'),ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS);
const L=p=>sf.getLineAndCharacterOfPosition(p).line+1;
const fn=sf.statements.find(s=>ts.isFunctionDeclaration(s)&&s.name.text==='createMonsterManager');
for(const st of fn.body.statements){ console.log('BODY',L(st.getStart(sf))+'-'+L(st.end), ts.SyntaxKind[st.kind]);
  if(ts.isVariableStatement(st)){ const init=st.declarationList.declarations[0].initializer; if(init&&ts.isObjectLiteralExpression(init)) for(const p of init.properties){ console.log('  PROP',L(p.getStart(sf))+'-'+L(p.end),ts.SyntaxKind[p.kind],p.name&&p.name.getText(sf));
    if(ts.isMethodDeclaration(p)&&p.name.getText(sf)==='update') for(const s2 of p.body.statements) console.log('    UPD',L(s2.getStart(sf))+'-'+L(s2.end),ts.SyntaxKind[s2.kind],s2.getText(sf).slice(0,70).replace(/\n/g,' '));
  }}
}
