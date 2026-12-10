// VEX IQ-inspired molded forms, not dimensioned CAD.
const tau=2*Math.PI;
const cache=new Map();
export function profile(t,crown){
 const key=t+':'+crown;if(cache.has(key))return cache.get(key);
 const r=t*2,p=[];
 for(let i=0;i<t;i++)for(const [f,d] of crown?[[0,2],[.45,2]]:[[0,-4],[.14,-4],[.25,3],[.63,3],[.75,-4]]){
  const a=(i+f)*tau/t;p.push([(r+d)*Math.cos(a),(r+d)*Math.sin(a)]);
 }
 cache.set(key,p);return p;
}
export const mold={
 12:{color:'#e2b051',edge:'#a36629',holes:0},
 24:{color:'#50a794',edge:'#286254',holes:4},
 36:{color:'#9272ba',edge:'#594279',holes:6},
 48:{color:'#5594c7',edge:'#315d80',holes:6},
 60:{color:'#d78961',edge:'#873e35',holes:8},
 crown:{color:'#dea65c',edge:'#985b32',holes:6}
};
