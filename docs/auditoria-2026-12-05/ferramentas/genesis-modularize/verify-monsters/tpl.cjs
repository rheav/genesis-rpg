const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const fs=require('fs');const path=process.argv[2];
const sf=ts.createSourceFile(path,fs.readFileSync(path,'utf8'),ts.ScriptTarget.ES2022,true,ts.ScriptKind.JS);
const L=p=>sf.getLineAndCharacterOfPosition(p).line+1;
let n=0;
(function v(x){ if((ts.isTemplateExpression(x)||ts.isNoSubstitutionTemplateLiteral(x)||ts.isStringLiteral(x))&&L(x.getStart(sf))!==L(x.end)){console.log('MULTILINE',L(x.getStart(sf)),L(x.end));n++;} ts.forEachChild(x,v);})(sf);
console.log('multiline literals:',n);
