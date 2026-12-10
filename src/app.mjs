import {sizes,radius,network,place,gap,gcd} from './physics.mjs';
import {identity} from './identity.mjs';
const $=id=>document.getElementById(id), board=$('board'), ctx=board.getContext('2d');
const styles={12:['#f1bf66','#8d571d'],24:['#78c1ae','#255e55'],36:['#ccabe3','#65427c'],48:['#add2ed','#396084'],60:['#e8a98b','#844c36']};
let gs=[], id=0, sel=null, out=null, driver=null, driveType='motor', rpm=60, sign=1, running=false, tool=null, pan=false, drag=null, od=0, it=0, mode='explore', lesson=0, goal=false, mouse=null;
let w=0,h=0, dpr=1, z=1, cx=0, cy=0, graph=network([],null), last=performance.now();
const TAU=Math.PI*2;
const by=id=>gs.find(g=>g.id===id);
const limits=(n,a,b)=>Math.max(a,Math.min(b,n));
const world=(x,y)=>({x:cx+(x-w/2)/z,y:cy+(y-h/2)/z});
const screen=(x,y)=>({x:(x-cx)*z+w/2,y:(y-cy)*z+h/2});
function eventPos(e){const b=board.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
function zoomAt(value,x=w/2,y=h/2){const p=world(x,y);z=limits(value,.22,3.4);cx=p.x-(x-w/2)/z;cy=p.y-(y-h/2)/z;$('zoom').textContent=Math.round(100*z)+'%'}
function center(){cx=gs.length?gs.reduce((v,g)=>v+g.x,0)/gs.length:0;cy=gs.length?gs.reduce((v,g)=>v+g.y,0)/gs.length:0;if(gs.length){const extent=Math.max(...gs.map(g=>Math.abs(g.x-cx)+radius(g)+25)), tall=Math.max(...gs.map(g=>Math.abs(g.y-cy)+radius(g)+25));zoomAt(Math.min(1,w/(2*extent),h/(2*tall)))}else zoomAt(1)}
function add(t,x,y){const g={id:++id,t,x,y,angle:0};Object.assign(g,place(gs,g,x,y,$('snap').checked,16/z));gs.push(g);sel=g.id;sync(true);return g}
const fmt=(x,n=2)=>Number(x.toFixed(n)).toString();
function pathTo(id){if(!graph.ratios.has(id))return [];const p=[];for(let i=id;i!=null;i=graph.parents.get(i))p.unshift(by(i));return p}
function guide(){
 const lines=[
 ['1. Make a Mesh','Pull the middle gear away, then drag it next to the 12-tooth gear until the link lights up.'],
 ['2. Turn the Crank','The 12-tooth gear drives. Predict how much the 36-tooth gear will turn. Then give the crank one full turn.'],
 ['3. Try an Idler','Move the output away. Add a gear between the two and mesh both pairs. What changes: speed, direction, or both?']
 ];
 let title='Free Explore', msg='Try a tiny gear driving a giant one. Then swap who’s driving.';
 $('tasknext').hidden=mode!=='lesson'||lesson>=2;
 if(mode==='lesson')[title,msg]=lines[lesson];
 if(mode==='challenge'){title=goal?'Challenge Complete!':'The Slow Turn';msg=goal?'You got ⅓ speed, same direction. Can you build a different train that also works?':'Build at least 3 gears so the output spins at ⅓ speed in the same direction as the input.'}
 $('tasktitle').textContent=title;$('tasktext').textContent=msg;
}
function sync(alignment=false){
 graph=network(gs,driver);
 if(alignment){
  // Align the first contact along each spanning-tree edge. Extra loop contacts use the ideal model.
  const seen=new Set();
  for(const root of [...(by(driver)?[by(driver)]:[]),...gs]){
   if(seen.has(root.id))continue;const q=[root];seen.add(root.id);
   for(const a of q)for(const b of graph.edges.get(a.id))if(!seen.has(b.id)){
    const theta=Math.atan2(b.y-a.y,b.x-a.x),p=TAU/b.t;
    const target=theta+Math.PI+(theta-a.angle)*a.t/b.t-p/2;
    b.angle+=((target-b.angle+p/2)%p+p)%p-p/2;
    seen.add(b.id);q.push(b);
   }
  }
 }
 const p=pathTo(out), n=graph.ratios.get(out), jam=graph.jammed.has(driver);
 goal=p.length>=3&&Math.abs(n-1/3)<1e-8&&!jam;guide();
 const g=by(sel), d=by(driver);
 const options='<option value="">Select a gear</option>'+gs.map(g=>'<option value="'+g.id+'">#'+g.id+' · '+g.t+' Teeth'+(g.id===driver?' · Input':'')+(g.id===out?' · Output':'')+'</option>').join('');
 if($('pick').dataset.options!==options){$('pick').innerHTML=options;$('pick').dataset.options=options}
 $('pick').value=sel??'';
 $('selected').textContent=g?'Gear #'+g.id+' · '+g.t+' teeth':'Select a gear to add a drive.';
 for(const b of document.querySelectorAll('.gearbtn'))b.setAttribute('aria-pressed',tool===+b.dataset.t);
 for(const name of ['motor','crank','output','remove'])$(name).disabled=!g||(name==='output'&&sel===driver);
 document.querySelectorAll('.nudge button').forEach(b=>b.disabled=!g);
 $('driveinfo').textContent=d?(driveType==='motor'?'Motor':'Hand crank')+' on Gear #'+d.id+' · '+d.t+' teeth.':'Select a gear and choose Motor or Crank.';
 $('motorpanel').hidden=d&&driveType==='crank';$('crankpanel').hidden=!d||driveType!=='crank';
 $('run').disabled=!d||jam;$('reverse').disabled=!d;$('run').textContent=running?'Pause Motor':'Run Motor';$('rpmval').textContent=rpm+' RPM';$('reverse').textContent=sign===1?'Reverse · CW':'Reverse · CCW';
 const conflict=jam?'Input is jammed. Separate overlapping gears or open the odd loop.':graph.jammed.size?'A separate group is jammed or overlapping.':'';
 $('mathstatus').textContent=conflict||(!d?'Attach a drive to an input gear.':!by(out)?'Set a different gear as the output.':n===undefined?'The output is not meshed to the input.':'Follow the ratios from the input to the output.');
 if(p.length>1&&!jam){
  const f=gcd(d.t,by(out).t), num=d.t/f, den=by(out).t/f;
  $('pathmath').textContent=p.map(g=>'#'+g.id+' ('+g.t+'T)').join(' → ');
  const factors=p.slice(1).map((b,i)=>p[i].t+'/'+b.t);
  $('simplify').textContent=(factors.length>6?factors.slice(0,3).join(' × ')+' × … × '+factors.slice(-2).join(' × '):factors.join(' × '))+' = '+num+'/'+den+(p.length>2?' · Middle gear counts cancel.':'');
  $('ratio').textContent=num+':'+den+' · '+fmt(Math.abs(n))+'×';
  $('direction').textContent=(n<0?'Opposite direction':'Same direction')+(driveType==='motor'?' · '+fmt(rpm*Math.abs(n),1)+' RPM at output':'');
  $('torque').textContent=fmt(1/Math.abs(n))+'×';
 }else{
  $('pathmath').textContent=jam?'Train stopped':n===undefined&&d&&by(out)?'No connected path':'Input → Output';
  $('simplify').textContent='Multiply driver teeth ÷ driven teeth at each mesh.';
  $('ratio').textContent=$('torque').textContent='—';$('direction').textContent='';
 }
 counters();
}
function counters(){
 $('inturn').textContent=it.toFixed(2);$('outturn').textContent=by(out)?od.toFixed(2):'—';
 $('knob').style.left=(50+35*Math.sin(it*TAU))+'%';$('knob').style.top=(50-35*Math.cos(it*TAU))+'%';
}
function turn(turns){if(!by(driver)||graph.jammed.has(driver))return;
 it+=turns;od+=turns*(graph.ratios.get(out)||0);
 for(const g of gs){const n=graph.ratios.get(g.id);if(n!==undefined)g.angle=(g.angle+n*turns*TAU)%TAU}
 counters();
}
function zero(){it=od=0;counters()}
function reset(example=false){
 gs=[];id=0;sel=driver=out=null;tool=null;running=false;sign=1;zero();
 if(example){
  gs=[{id:++id,t:12,x:-98,y:18,angle:0},{id:++id,t:36,x:-2,y:18,angle:0},{id:++id,t:60,x:190,y:18,angle:0}];
  sel=driver=1;out=3;driveType='crank';
 }
 center();sync(true);
}
function setDrive(type){if(!by(sel))return;driver=sel;driveType=type;running=false;if(out===driver)out=null;zero();sync(true)}
for(const t of sizes){
 const b=document.createElement('button');b.className='gearbtn';b.dataset.t=t;b.draggable=true;b.style.setProperty('--color',styles[t][1]);b.innerHTML='<span aria-hidden="true">⚙</span>'+t+' Teeth';
 b.onclick=()=>{tool=tool===t?null:t;sync();board.focus()};b.ondragstart=e=>{e.dataTransfer.setData('text/plain',String(t));e.dataTransfer.effectAllowed='copy'};$('bin').append(b);
}
board.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
board.ondrop=e=>{e.preventDefault();const t=+e.dataTransfer.getData('text/plain');if(sizes.includes(t)){const p=eventPos(e),q=world(p.x,p.y);tool=null;add(t,q.x,q.y)}};
function hit(q){return gs.findLast(g=>Math.hypot(q.x-g.x,q.y-g.y)<radius(g)+5)}
board.onpointerdown=e=>{
 if(e.button!==0&&e.button!==1)return;e.preventDefault();board.focus();const p=eventPos(e),q=world(p.x,p.y);
 if(tool&&!pan&&e.button===0){add(tool,q.x,q.y);tool=null;sync();return}
 const g=pan||e.button===1?null:hit(q);
 if(g){sel=g.id;drag={kind:'gear',pid:e.pointerId,id:g.id,dx:q.x-g.x,dy:q.y-g.y};sync()}
 else drag={kind:'pan',pid:e.pointerId,...p,cx,cy};
 board.setPointerCapture(e.pointerId);
};
board.onpointermove=e=>{
 const p=eventPos(e);mouse=p;if(!drag||drag.pid!==e.pointerId)return;
 if(drag.kind==='pan'){cx=drag.cx-(p.x-drag.x)/z;cy=drag.cy-(p.y-drag.y)/z;return}
 const g=by(drag.id);if(!g)return;const q=world(p.x,p.y);
 Object.assign(g,place(gs,g,q.x-drag.dx,q.y-drag.dy,$('snap').checked,15/z));sync(true);
};
board.onpointerup=board.onpointercancel=e=>{if(drag?.pid===e.pointerId)drag=null};
board.onpointerleave=()=>mouse=null;
board.addEventListener('wheel',e=>{e.preventDefault();const p=eventPos(e);zoomAt(z*Math.exp(-limits(e.deltaY,-150,150)*.0017),p.x,p.y)},{passive:false});
board.onkeydown=e=>{const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(dirs[e.key]){e.preventDefault();const [x,y]=dirs[e.key];if(e.shiftKey)nudge(x*12,y*12);else{cx+=x*60/z;cy+=y*60/z}}
 if(e.key==='Enter'&&tool){add(tool,cx,cy);tool=null;sync()}
 if(e.key==='Escape'){tool=null;sync()}
 if(e.key==='+'||e.key==='=')zoomAt(z*1.22);if(e.key==='-')zoomAt(z/1.22);
};
function nudge(dx,dy){const g=by(sel);if(g){Object.assign(g,place(gs,g,g.x+dx,g.y+dy,$('snap').checked,9));sync(true)}}
for(const b of document.querySelectorAll('.nudge button'))b.onclick=()=>nudge(+b.dataset.dx||0,+b.dataset.dy||0);
$('pan').onclick=()=>{pan=!pan;$('pan').setAttribute('aria-pressed',pan)};
$('plus').onclick=()=>zoomAt(z*1.25);$('minus').onclick=()=>zoomAt(z/1.25);$('center').onclick=center;
$('pick').onchange=e=>{sel=+e.target.value||null;sync()};
$('motor').onclick=()=>setDrive('motor');$('crank').onclick=()=>setDrive('crank');
$('output').onclick=()=>{out=sel;zero();sync()};$('remove').onclick=()=>{gs=gs.filter(g=>g.id!==sel);if(sel===out){out=null;zero()}if(sel===driver){running=false;driver=null;zero()}sel=null;sync(true)};
$('run').onclick=()=>{running=!running;sync()};$('reverse').onclick=()=>{sign*=-1;sync()};
$('rpm').oninput=e=>{rpm=+e.target.value;sync()};$('zero').onclick=zero;
$('cw').onclick=()=>turn(1);$('ccw').onclick=()=>turn(-1);
let dial=null;
function dialAngle(e){const r=$('dial').getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)}
$('dial').onpointerdown=e=>{dial=dialAngle(e);$('dial').setPointerCapture(e.pointerId)};
$('dial').onpointermove=e=>{if(dial===null)return;const q=dialAngle(e);turn(Math.atan2(Math.sin(q-dial),Math.cos(q-dial))/TAU);dial=q};
$('dial').onpointerup=$('dial').onpointercancel=()=>{dial=null};
$('dial').onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();turn((['ArrowRight','ArrowUp'].includes(e.key)?1:-1)/12)}};
$('clear').onclick=()=>{if(!gs.length||confirm('Remove all gears from this plate?'))reset()};
$('sample').onclick=()=>{if(!gs.length||confirm('Replace this plate with the example?'))reset(true)};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
 mode=b.dataset.mode;for(const a of document.querySelectorAll('[data-mode]'))a.setAttribute('aria-pressed',a===b);
 if(mode==='lesson'){lesson=0;if(!gs.length){add(12,-90,35);add(36,90,35);driver=1;out=2;driveType='crank';sync(true)}}guide()
};
$('tasknext').onclick=()=>{lesson++;guide()};
const vocab={
 'Gear':'A wheel with teeth that can turn another gear.',
 'Mesh':'When gears are lined up so their teeth engage and the gears can turn each other.',
 'Input Gear':'The gear you turn first with a motor or crank.',
 'Output Gear':'The gear you choose to measure at the end of the train.',
 'Idler':'A middle gear on its own axle. It can change the direction or reach of a simple train, but its tooth count cancels out of the overall speed ratio.',
 'Gear Ratio':'A comparison of input and output. This lab shows output speed divided by input speed, so 1:3 means one output turn for three input turns.',
 'Torque':'Twisting effect around an axle. In an ideal simple train, slowing the output multiplies the available torque by the inverse speed ratio.',
 'RPM':'Revolutions per minute, or how many full turns happen in a minute.',
 'Jam':'A layout the gears cannot turn through. In a loop with an odd number of external gears, the same gear would need to turn both ways.',
 'Pan':'Move around the plate without moving its gears.',
 'Zoom':'Magnify or shrink the view without changing the gear sizes or ratios.'
};
function glossary(){const q=$('vocab').value.toLowerCase().trim();$('terms').replaceChildren();for(const [term,def] of Object.entries(vocab)){if(!(term+' '+def).toLowerCase().includes(q))continue;const d=document.createElement('details'),s=document.createElement('summary'),p=document.createElement('p');s.textContent=term;p.textContent=def;d.append(s,p);$('terms').append(d)}if(!$('terms').children.length)$('terms').textContent='No matching terms.'}
$('gloss').onclick=()=>{$('fieldguide').showModal();$('vocab').focus()};$('close').onclick=()=>$('fieldguide').close();$('vocab').oninput=glossary;glossary();
$('build').textContent=identity;
function disc(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=color;ctx.fill()}
function line(x,y,u,v,color,width){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
const paths=new Map();
function toothPath(t){
 if(paths.has(t))return paths.get(t);
 const r=radius({t}),p=new Path2D();
 for(let i=0;i<t;i++)for(const [f,d] of [[-.5,-3.4],[-.30,-3.4],[-.21,3.2],[.21,3.2],[.30,-3.4]]){
  const a=(i+f)*TAU/t, x=Math.cos(a)*(r+d),y=Math.sin(a)*(r+d);
  if(i===0&&f===-.5)p.moveTo(x,y);else p.lineTo(x,y);
 }
 p.closePath();paths.set(t,p);return p;
}
function gear(g,ghost=false){
 const r=radius(g), [light,dark]=styles[g.t], path=toothPath(g.t), isJam=graph.jammed.has(g.id);
 ctx.save();ctx.translate(g.x,g.y);if(ghost)ctx.globalAlpha=.55;
 if(!ghost&&(g.id===sel||isJam)){
  ctx.beginPath();ctx.arc(0,0,r+9/z,0,TAU);ctx.lineWidth=2.6/z;ctx.strokeStyle=isJam?'#ffac9a':'#fff5bd';ctx.stroke();
 }
 ctx.save();ctx.translate(2,5);ctx.rotate(g.angle);ctx.fillStyle='#193a37';ctx.fill(path);ctx.restore();
 ctx.save();ctx.rotate(g.angle);
 const metal=ctx.createLinearGradient(-r,-r,r,r);metal.addColorStop(0,'#fff6d3');metal.addColorStop(.26,light);metal.addColorStop(.78,light);metal.addColorStop(1,dark);
 ctx.fillStyle=metal;ctx.fill(path);ctx.lineWidth=1.4;ctx.strokeStyle=dark;ctx.stroke(path);
 ctx.beginPath();ctx.arc(0,0,r-8,0,TAU);ctx.lineWidth=1.4;ctx.strokeStyle=dark+'a0';ctx.stroke();
 if(r>=48)for(let i=0;i<4;i++){
  const a=i*TAU/4+.6,x=Math.cos(a)*r*.61,y=Math.sin(a)*r*.61;
  disc(x,y,r*.105,dark);disc(x,y-1,r*.063,'#e6e4ba');
 }
 line(r*.42,0,r*.75,0,dark,3);ctx.fillStyle=dark;ctx.fillRect(-5,-5,10,10);ctx.fillStyle='#fff0c8';ctx.fillRect(-2,-2,4,4);
 if(g.id===driver&&driveType==='crank'){line(0,0,r*.73,0,'#f6dd9b',5);disc(r*.73,0,6,'#49336f');disc(r*.73-1,-1,3,'#c7afe3')}
 ctx.restore();
 if(!ghost){
  const part=g.id===driver?'INPUT':g.id===out?'OUTPUT':'';
  ctx.font='bold '+Math.max(14,r<30?14:17)+'px Comic Neue';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#153e3a';ctx.fillText(g.t+'T',0,-Math.min(r*.43,22));
  if(part){const fs=12/z;ctx.font='bold '+fs+'px Comic Neue';const tw=ctx.measureText(part).width+12/z;ctx.fillStyle=g.id===driver?'#176b61':'#f4d589';ctx.beginPath();ctx.roundRect(-tw/2,r+8/z,tw,19/z,5/z);ctx.fill();ctx.fillStyle=g.id===driver?'white':'#253e37';ctx.fillText(part,0,r+17.5/z)}
 }
 ctx.restore();
}
function draw(){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const gradient=ctx.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#557c6e');gradient.addColorStop(1,'#2d5954');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(w/2,h/2);ctx.scale(z,z);ctx.translate(-cx,-cy);
 const a=world(0,0), b=world(w,h), step=z<.35?72:z<.65?48:24;
 for(let y=Math.floor(a.y/step)*step;y<=b.y+step;y+=step){
  const offset=Math.round(y/step)%2!==0?step/2:0;
  for(let x=Math.floor(a.x/step)*step-step;x<=b.x+step;x+=step){disc(x+offset,y+1,3.4,'#95b29c45');disc(x+offset,y,2.9,'#244a45')}
 }
 for(const g of gs)for(const v of graph.edges.get(g.id))if(g.id<v.id)line(g.x,g.y,v.x,v.y,graph.jammed.has(g.id)?'#ffac9a':'#ffe3a0',3.5/z);
 for(const [i,j] of graph.overlaps){const p=by(i),q=by(j);line(p.x,p.y,q.x,q.y,'#ffac9a',3.5/z)}
 for(const g of gs){
  const r=radius(g)+55/z;if(g.x+r<a.x||g.x-r>b.x||g.y+r<a.y||g.y-r>b.y)continue;gear(g);
 }
 for(const g of gs)for(const v of graph.edges.get(g.id))if(g.id<v.id){
  const t=radius(g)/(radius(g)+radius(v));
  disc(g.x+(v.x-g.x)*t,g.y+(v.y-g.y)*t,4.2/z,graph.jammed.has(g.id)?'#ffac9a':'#fff2a8');
 }
 if(tool&&mouse&&!pan){const p=world(mouse.x,mouse.y);gear({...place(gs,{t:tool,id:-1},p.x,p.y,$('snap').checked,16/z),id:-1,t:tool,angle:0},true)}
 ctx.restore();
}
function resize(){
 const r=board.getBoundingClientRect();w=r.width;h=r.height;dpr=Math.min(devicePixelRatio||1,2);board.width=Math.round(w*dpr);board.height=Math.round(h*dpr);draw();
}
new ResizeObserver(resize).observe(board);
function frame(now){if(running)turn(sign*rpm/60*Math.min((now-last)/1000,.05));last=now;draw();requestAnimationFrame(frame)}
resize();reset(true);requestAnimationFrame(frame);
