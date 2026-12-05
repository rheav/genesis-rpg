import fs from 'fs'; import zlib from 'zlib';
export function decode(path){
  const b=fs.readFileSync(path); let p=8, w,h,bd,ct, idat=[]; let plte=null, trns=null;
  while(p<b.length){ const len=b.readUInt32BE(p), type=b.toString('ascii',p+4,p+8), d=b.subarray(p+8,p+8+len);
    if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);bd=d[8];ct=d[9];}
    else if(type==='PLTE') plte=d; else if(type==='tRNS') trns=d; else if(type==='IDAT') idat.push(d);
    p+=12+len; }
  const raw=zlib.inflateSync(Buffer.concat(idat)); const ch={6:4,2:3,3:1,0:1,4:2}[ct]; const bpp=Math.max(1,ch*bd/8); const stride=Math.ceil(w*ch*bd/8);
  const out=new Uint8Array(w*h*4); let prev=new Uint8Array(stride);
  for(let y=0;y<h;y++){ const f=raw[y*(stride+1)]; const line=raw.subarray(y*(stride+1)+1,(y+1)*(stride+1)); const cur=new Uint8Array(stride);
    for(let x=0;x<stride;x++){ const a=x>=bpp?cur[x-bpp]:0, bb=prev[x], c=x>=bpp?prev[x-bpp]:0; let v=line[x];
      if(f===1)v+=a; else if(f===2)v+=bb; else if(f===3)v+=(a+bb)>>1; else if(f===4){const pp=a+bb-c,pa=Math.abs(pp-a),pb=Math.abs(pp-bb),pc=Math.abs(pp-c); v+= (pa<=pb&&pa<=pc)?a:(pb<=pc?bb:c);} cur[x]=v&255; }
    for(let x=0;x<w;x++){ let r,g,bl,al=255; if(ct===6){[r,g,bl,al]=cur.subarray(x*4,x*4+4);} else if(ct===2){[r,g,bl]=cur.subarray(x*3,x*3+3);} else if(ct===3){ const i= bd===8?cur[x]:(cur[(x*bd)>>3]>>(8-bd-((x*bd)&7)))&((1<<bd)-1); r=plte[i*3];g=plte[i*3+1];bl=plte[i*3+2]; al=trns&&i<trns.length?trns[i]:255;} else {r=g=bl=cur[x];}
      out.set([r,g,bl,al],(y*w+x)*4);} prev=cur; }
  return {w,h,data:out};
}
