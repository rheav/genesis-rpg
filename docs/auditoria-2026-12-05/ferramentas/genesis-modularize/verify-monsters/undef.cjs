// report identifiers that resolve to no declaration (excluding known globals) per file, and imported-but-unexported names
const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const fs=require('fs'),path=require('path');
const files=process.argv.slice(2).map(f=>path.resolve(f));
const program=ts.createProgram(files,{allowJs:true,checkJs:true,noEmit:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,lib:['lib.es2022.d.ts','lib.dom.d.ts'],types:[]});
const diags=ts.getPreEmitDiagnostics(program).filter(d=>d.file&&files.includes(d.file.fileName));
const codes=new Set([2304,2305,2307,2552,2724,2614,2459,2460,2339+100000]); // cannot find name, no exported member, cannot find module, did you mean
for(const d of diags){ if(!codes.has(d.code)) continue; const {line}=d.file.getLineAndCharacterOfPosition(d.start); console.log(path.relative(process.cwd(),d.file.fileName)+':'+(line+1),d.code,ts.flattenDiagnosticMessageText(d.messageText,' ')); }
console.log('checked',files.length,'files');
