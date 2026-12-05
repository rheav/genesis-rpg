function snapYaw24(rad){const step=Math.PI*2/24;let a=Math.round(rad/step)*step;a=((a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;if(a<=-Math.PI+1e-6)a=Math.PI;return a;}
function dir(yaw){const a=snapYaw24(yaw),c=Math.cos(a),s=Math.sin(a);if(s<=-0.58)return'N';if(s>=0.62)return'S';if(c>=0.55&&Math.abs(s)<0.45)return'E';if(c<=-0.55&&Math.abs(s)<0.45)return'W';if(c>=0)return s<0?'NE':'SE';return s<0?'NW':'SW';}
const cnt={};for(let k=0;k<24;k++){const d=dir(k*Math.PI/12);cnt[d]=(cnt[d]||0)+1;}
console.log('yaw steps per organic direction:',cnt);
for (const zs of [1.0,0.68]) console.log('zScale',zs,'WASD down-right ->',dir(Math.atan2(zs,1)),' up-left ->',dir(Math.atan2(-zs,-1)));
