export const sizes=[12,24,36,48,60], pitch=2, layer=24;
export const radius=g=>g.t*pitch;
const type=g=>g.kind==='crown'?'crown':'spur', axis=g=>g.axis||'z', ht=g=>g.h||0, near=(a,b)=>Math.abs(a-b)<.75;
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)-radius(a)-radius(b);
const sameXY=(a,b)=>near(a.x,b.x)&&near(a.y,b.y);
const side=(g)=>axis(g)==='x'?g.x:g.y;
const cross=(g)=>axis(g)==='x'?g.y:g.x;
export function connection(a,b){
 const ax=axis(a),bx=axis(b), az=ht(a), bz=ht(b);
 if(ax===bx){
  const coax=ax==='z'?sameXY(a,b):near(az,bz)&&near(cross(a),cross(b));
  const offset=ax==='z'?az-bz:side(a)-side(b);
  if(coax&&Math.abs(offset)>=layer-.75)return {kind:'shaft',ratio:1};
  if(coax&&Math.abs(offset)<layer-.75)return {kind:'collision'};
  if(type(a)!=='spur'||type(b)!=='spur')return null;
  const planar=ax==='z'?near(az,bz):near(side(a),side(b));
  const d=ax==='z'?gap(a,b):Math.hypot(cross(a)-cross(b),az-bz)-radius(a)-radius(b);
  if(planar&&near(d,0))return {kind:'mesh',ratio:-a.t/b.t};
  if(planar&&d<-.75)return {kind:'collision'};
 }
 const crown=type(a)==='crown'?a:type(b)==='crown'?b:null;
 if(crown){
  const spur=crown===a?b:a, sa=axis(spur);
  if(type(spur)==='spur'&&sa!=='z'){
   const d=sa==='x'?spur.x-crown.x:spur.y-crown.y;
   const aligned=sa==='x'?near(spur.y,crown.y):near(spur.x,crown.x);
   if(aligned&&near(Math.abs(d),radius(crown))&&near(ht(spur)-ht(crown),radius(spur))){
    const sign=Math.sign(d);
    return {kind:'crown',ratio:sign*a.t/b.t};
   }
  }
 }
 return null;
}
export function network(gs,driver){
 const edges=new Map(gs.map(g=>[g.id,[]])), overlaps=[];
 for(let i=0;i<gs.length;i++)for(let j=i+1;j<gs.length;j++){
  const a=gs[i],b=gs[j],e=connection(a,b);
  if(!e)continue;
  if(e.kind==='collision')overlaps.push([a.id,b.id]);
  else{edges.get(a.id).push({gear:b,...e});edges.get(b.id).push({gear:a,kind:e.kind,ratio:1/e.ratio})}
 }
 const start=gs.find(g=>g.id===driver), ratios=new Map(),parents=new Map(),links=new Map(),jammed=new Set(),seen=new Set();
 for(const root of [...(start?[start]:[]),...gs]){
  if(seen.has(root.id))continue;
  const q=[root], v=new Map([[root.id,1]]);let jam=false;seen.add(root.id);
  for(const a of q)for(const edge of edges.get(a.id)){
   const b=edge.gear,n=v.get(a.id)*edge.ratio;
   if(v.has(b.id)){if(Math.abs(v.get(b.id)-n)>1e-8*Math.max(1,Math.abs(n)))jam=true}
   else{v.set(b.id,n);seen.add(b.id);q.push(b);if(root===start){parents.set(b.id,a.id);links.set(b.id,edge)}}
  }
  if(overlaps.some(([a,b])=>v.has(a)||v.has(b)))jam=true;
  if(jam)for(const a of q)jammed.add(a.id);
  if(root===start)for(const [id,n] of v)ratios.set(id,n);
 }
 return {edges,overlaps,ratios,parents,links,jammed};
}
export function place(gs,g,x,y,snap=true,tol=16){
 if(!snap)return{x,y};
 const others=gs.filter(b=>b.id!==g.id),candidates=[];
 const add=(x,y)=>candidates.push({x,y});
 for(const b of others){
  if(axis(g)===axis(b)){
   if(axis(g)==='z'&&!near(ht(g),ht(b)))add(b.x,b.y);
   else if(axis(g)!=='z'&&near(ht(g),ht(b))){
    const p=side(g)===g.x?{x,y:b.y}:{x:b.x,y};
    p.x=axis(g)==='y'?b.x:x;p.y=axis(g)==='x'?b.y:y;add(p.x,p.y);
   }
   if(type(g)==='spur'&&type(b)==='spur'){
    if(axis(g)==='z'&&near(ht(g),ht(b))){
     const dx=x-b.x,dy=y-b.y,d=Math.hypot(dx,dy),r=radius(b)+radius(g);
     if(d)add(b.x+dx*r/d,b.y+dy*r/d)
    }else if(axis(g)!=='z'){
     const delta=ht(g)-ht(b), d2=(radius(g)+radius(b))**2-delta**2;
     if(d2>=0){const d=Math.sqrt(d2);for(const k of [-1,1])axis(g)==='x'?add(b.x,b.y+k*d):add(b.x+k*d,b.y)}
    }
   }
  }else if(type(b)==='crown'&&axis(g)!=='z'){
   for(const k of [-1,1])axis(g)==='x'?add(b.x+k*radius(b),b.y):add(b.x,b.y+k*radius(b));
  }else if(type(g)==='crown'&&axis(b)!=='z'){
   for(const k of [-1,1])axis(b)==='x'?add(b.x+k*radius(g),b.y):add(b.x,b.y+k*radius(g));
  }
 }
 const q=candidates.map(p=>({p,d:Math.hypot(p.x-x,p.y-y),e:others.map(b=>connection({...g,...p},b)).filter(Boolean)}))
 .filter(c=>c.d<tol&&c.e.length&&!c.e.some(e=>e.kind==='collision'))
 .sort((a,b)=>a.d-b.d-(a.e.length-b.e.length)*tol*.3);
 return q[0]?.p||{x,y};
}
export const gcd=(a,b)=>b?gcd(b,a%b):a;
export function fractions(path,links){
 // Cancel with integer arithmetic; BigInt keeps long compound trains exact.
 let n=1n,d=1n;
 for(let i=1;i<path.length;i++)if(links.get(path[i].id).kind!=='shaft'){
  n*=BigInt(path[i-1].t);d*=BigInt(path[i].t);const k=gcd(n,d);n/=k;d/=k;
 }
 return [n,d];
}
