// usage: node free.cjs file  "a-b,c-d" [label]   -> identifiers referenced inside ranges, declared outside ranges
const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const fs=require('fs');
const path=require('path').resolve(process.argv[2]);
const program=ts.createProgram([path],{allowJs:true,checkJs:false,noEmit:true,noResolve:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext});
const checker=program.getTypeChecker();
const sf=program.getSourceFile(path);
const L=p=>sf.getLineAndCharacterOfPosition(p).line+1;
const ranges=process.argv[3].split(',').map(r=>{const [a,b]=r.split('-').map(Number);return [a,b??a];});
const inR=l=>ranges.some(([a,b])=>l>=a&&l<=b);
const topSet=new Set(sf.statements);
const out=new Map();
function visit(n){
  if(ts.isIdentifier(n)){
    const l=L(n.getStart(sf));
    if(inR(l)){
      // skip property names in a.b and object literal keys
      const p=n.parent;
      const isProp=(ts.isPropertyAccessExpression(p)&&p.name===n)||(ts.isPropertyAssignment(p)&&p.name===n)||(ts.isMethodDeclaration(p)&&p.name===n)||(ts.isPropertySignature&&ts.isPropertySignature(p)&&p.name===n);
      if(!isProp){
        let sym=checker.getSymbolAtLocation(n);
        if(ts.isShorthandPropertyAssignment(p)) sym=checker.getShorthandAssignmentValueSymbol(p);
        if(sym&&sym.declarations&&sym.declarations.length){
          const d=sym.declarations[0];
          if(d.getSourceFile()===sf){
            const dl=L(d.getStart(sf));
            if(!inR(dl)){
              // find kind: top-level or local
              let a=d; while(a.parent&&a.parent!==sf) a=a.parent;
              let kind;
              if(ts.isImportDeclaration(a)) kind='import';
              else if((ts.isVariableStatement(a)&&a.declarationList.declarations.includes(d))||(ts.isFunctionDeclaration(a)&&a===d)) kind='top';
              else kind='local@'+dl;
              const key=n.text+' ['+kind+']';
              if(!out.has(key)) out.set(key,[]);
              const arr=out.get(key); if(arr.length<4) arr.push(l);
              // write?
              if((ts.isBinaryExpression(p)&&p.left===n&&p.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&p.operatorToken.kind<=ts.SyntaxKind.LastAssignment)||ts.isPrefixUnaryExpression(p)&&(p.operator===ts.SyntaxKind.PlusPlusToken||p.operator===ts.SyntaxKind.MinusMinusToken)||ts.isPostfixUnaryExpression(p)){ out.set(key+' WRITE', (out.get(key+' WRITE')||[]).concat(l)); }
            }
          }
        } else if(!sym){ const key=n.text+' [unresolved/global]'; if(!out.has(key)) out.set(key,[l]); }
      }
    }
  }
  ts.forEachChild(n,visit);
}
visit(sf);
const lab=process.argv[4]||'';
for(const [k,v] of [...out].sort()) console.log(lab+'\t'+k+'\t'+v.join(','));
