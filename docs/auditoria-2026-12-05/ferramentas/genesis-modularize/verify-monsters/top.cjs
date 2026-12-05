const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const fs=require('fs');
const path=process.argv[2];
const text=fs.readFileSync(path,'utf8');
const sf=ts.createSourceFile(path,text,ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS);
const L=p=>sf.getLineAndCharacterOfPosition(p).line+1;
for(const st of sf.statements){
  let names;
  if(ts.isFunctionDeclaration(st)) names=[st.name.text];
  else if(ts.isVariableStatement(st)) names=st.declarationList.declarations.map(d=>d.name.getText(sf));
  else if(ts.isImportDeclaration(st)) names=['import '+st.moduleSpecifier.text];
  else names=[ts.SyntaxKind[st.kind]];
  const exp=(st.modifiers||[]).some(m=>m.kind===ts.SyntaxKind.ExportKeyword);
  console.log(`${L(st.getStart(sf))}-${L(st.end)}\t${exp?'export ':''}${names.join(',')}`);
}
