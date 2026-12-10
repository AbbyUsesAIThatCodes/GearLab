export const sizes=[12,24,36,48,60], pitch=2;
export const radius=g=>g.t*pitch, gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)-radius(a)-radius(b);
export function network(gs,driver){
 const edges=new Map(gs.map(g=>[g.id,[]])), overlaps=[];
 for(let i=0;i<gs.length;i++)for(let j=i+1;j<gs.length;j++){
  const a=gs[i],b=gs[j],d=gap(a,b);
  if(Math.abs(d)<.75){edges.get(a.id).push(b);edges.get(b.id).push(a)}
  else if(d<-.75)overlaps.push([a.id,b.id]);
 }
 const start=gs.find(g=>g.id===driver), ratios=new Map(), parents=new Map(), jammed=new Set();
 const seen=new Set();
 for(const root of [...(start?[start]:[]),...gs]){
   if(seen.has(root.id))continue;
   const q=[root], v=new Map([[root.id,1]]);let jam=false;seen.add(root.id);
   for(const a of q)for(const b of edges.get(a.id)){
    const n=-v.get(a.id)*a.t/b.t;
    if(v.has(b.id)){if(Math.abs(v.get(b.id)-n)>1e-8)jam=true}
    else{v.set(b.id,n);seen.add(b.id);q.push(b);if(root===start)parents.set(b.id,a.id)}
   }
   if(overlaps.some(([a,b])=>v.has(a)||v.has(b)))jam=true;
   if(jam)for(const a of q)jammed.add(a.id);
   if(root===start)for(const [id,n] of v)ratios.set(id,n);
 }
 return {edges,overlaps,ratios,parents,jammed};
}
export function place(gs,g,x,y,snap=true,tol=18){
 const others=gs.filter(b=>b.id!==g.id);
 let best=null;
 if(snap){
   const candidates=[];
   for(const b of others){
    const dx=x-b.x,dy=y-b.y,d=Math.hypot(dx,dy),r=radius(b)+radius(g);
    if(d>0&&Math.abs(d-r)<tol)candidates.push({x:b.x+dx*r/d,y:b.y+dy*r/d});
   }
   // A gear can snap to two neighbors at once when the two pitch circles intersect.
   for(let i=0;i<others.length;i++){
    const a=others[i],r=radius(a)+radius(g);
    if(Math.abs(Math.hypot(x-a.x,y-a.y)-r)>tol*2)continue;
    for(let j=i+1;j<others.length;j++){
     const b=others[j],s=radius(b)+radius(g),dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
     if(!d||d>r+s||d<Math.abs(r-s))continue;
     const u=(r*r-s*s+d*d)/(2*d),h=Math.sqrt(Math.max(0,r*r-u*u)),nx=dx/d,ny=dy/d;
     for(const k of [-1,1]) candidates.push({x:a.x+u*nx-k*h*ny,y:a.y+u*ny+k*h*nx});
    }
   }
   const contacts=p=>others.filter(b=>Math.abs(gap({...g,...p},b))<.5).length;
   const cost=p=>Math.hypot(p.x-x,p.y-y)-(contacts(p)-1)*tol*.35;
   candidates.sort((a,b)=>cost(a)-cost(b));
   best=candidates.find((p)=>Math.hypot(p.x-x,p.y-y)<tol&&others.every(b=>gap({...g,...p},b)>=-.7));
 }
 return best||{x,y};
}
export const gcd=(a,b)=>b?gcd(b,a%b):a;
