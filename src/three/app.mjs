import {sizes,radius,network,place,layer,fractions} from './physics.mjs';
import {profile,mold} from './model-art.mjs';
import {identity} from './identity.mjs';
const $=id=>document.getElementById(id), board=$('board'), ctx=board.getContext('2d');
const styles={12:['#f1bf66','#8d571d'],24:['#78c1ae','#255e55'],36:['#ccabe3','#65427c'],48:['#add2ed','#396084'],60:['#e8a98b','#844c36']};
let gs=[], id=0, sel=null, out=null, driver=null, driveType='motor', rpm=60, sign=1, running=false, tool=null, pan=false, drag=null, od=0, it=0, mode='explore', lesson=0, goal=false, mouse=null;
let yaw=-.40, tilt=.62, orbit=false, heightLevel=1, mount='z';
let w=0,h=0, dpr=1, z=1, cx=0, cy=0, graph=network([],null), last=performance.now();
const TAU=Math.PI*2;
const by=id=>gs.find(g=>g.id===id),dfltAxis=g=>g?.axis||'z';
const limits=(n,a,b)=>Math.max(a,Math.min(b,n));
const offset=()=>w>=1010?{x:w/2,y:h*.48}:{x:w/2,y:h*.58};
const world=(x,y,at=0)=>{const o=offset(),u=(x-o.x)/z,v=((y-o.y)/z+at*Math.sin(tilt))/Math.cos(tilt);
 return {x:cx+u*Math.cos(yaw)+v*Math.sin(yaw),y:cy-u*Math.sin(yaw)+v*Math.cos(yaw)}};
const screen=(x,y,at=0)=>{const o=offset(),u=(x-cx)*Math.cos(yaw)-(y-cy)*Math.sin(yaw),v=(x-cx)*Math.sin(yaw)+(y-cy)*Math.cos(yaw);return {x:o.x+u*z,y:o.y+(v*Math.cos(tilt)-at*Math.sin(tilt))*z,d:v*Math.sin(tilt)+at*Math.cos(tilt)}};
function eventPos(e){const b=board.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
function zoomAt(value,x=offset().x,y=offset().y){const p=world(x,y);z=limits(value,.22,3.4);const q=world(x,y);cx+=p.x-q.x;cy+=p.y-q.y;$('zoom').textContent=Math.round(100*z)+'%'}
function center(){cx=gs.length?gs.reduce((v,g)=>v+g.x,0)/gs.length:0;cy=gs.length?gs.reduce((v,g)=>v+g.y,0)/gs.length:0;if(gs.length){const ex=Math.max(...gs.map(g=>Math.hypot(g.x-cx,g.y-cy)+radius(g)+25));zoomAt(Math.min(1,w/(ex*(w>=1010?3.1:2.1)),h/(2.1*ex)))}else zoomAt(1)}
function part(t,x,y){return {id:id+1,t:t==='crown'?36:+t,kind:t==='crown'?'crown':'spur',x,y,h:Math.max(heightLevel*layer,mount==='z'||t==='crown'?layer:+t*2+layer),axis:t==='crown'?'z':mount,angle:0}}
function add(t,x,y,exact=false){const g=part(t,x,y);++id;if(!exact)Object.assign(g,place(gs,g,x,y,$('snap').checked,16/z));gs.push(g);sel=g.id;sync(true);return g}
const fmt=(x,n=2)=>Number(x.toFixed(n)).toString();
function pathTo(id){if(!graph.ratios.has(id))return [];const p=[];for(let i=id;i!=null;i=graph.parents.get(i))p.unshift(by(i));return p}
function guide(){
 const lines=[
 ['1. Make a Mesh','Drag the 36-tooth gear next to the 12-tooth gear until the link lights up.'],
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
 const p=pathTo(out), n=graph.ratios.get(out), jam=graph.jammed.has(driver);
 goal=p.length>=3&&dfltAxis(by(driver))===dfltAxis(by(out))&&Math.abs(n-1/3)<1e-8&&!jam;guide();
 const g=by(sel), d=by(driver);
 $('levelout').textContent=(g&&!tool?g.h/layer:heightLevel);$('mount').value=g&&!tool?g.axis:mount;$('stack').disabled=!g||!tool||g.axis!=='z';
 const options='<option value="">Select a gear</option>'+gs.map(g=>'<option value="'+g.id+'">#'+g.id+' · '+g.t+' Teeth'+(g.id===driver?' · Input':'')+(g.id===out?' · Output':'')+'</option>').join('');
 if($('pick').dataset.options!==options){$('pick').innerHTML=options;$('pick').dataset.options=options}
 $('pick').value=sel??'';
 $('selected').textContent=g?'Gear #'+g.id+' · '+g.t+' teeth':'Select a gear to add a drive.';
 for(const b of document.querySelectorAll('.gearbtn'))b.setAttribute('aria-pressed',String(tool)===b.dataset.t);
 for(const name of ['motor','crank','output','remove'])$(name).disabled=!g||(name==='output'&&sel===driver);
 document.querySelectorAll('.nudge button').forEach(b=>b.disabled=!g);
 $('driveinfo').textContent=d?(driveType==='motor'?'Motor':'Hand crank')+' on Gear #'+d.id+' · '+d.t+' teeth.':'Select a gear and choose Motor or Crank.';
 $('motorpanel').hidden=d&&driveType==='crank';$('crankpanel').hidden=!d||driveType!=='crank';
 $('run').disabled=!d||jam;$('reverse').disabled=!d;$('run').textContent=running?'Pause Motor':'Run Motor';$('rpmval').textContent=rpm+' RPM';$('reverse').textContent=sign===1?'Reverse · CW':'Reverse · CCW';
 const conflict=jam?'Input is jammed. Separate overlapping gears or open the odd loop.':graph.jammed.size?'A separate group is jammed or overlapping.':'';
 $('mathstatus').textContent=conflict||(!d?'Attach a drive to an input gear.':!by(out)?'Set a different gear as the output.':n===undefined?'The output is not meshed to the input.':'Follow the ratios from the input to the output.');
 if(p.length>1&&!jam){
  const [num,den]=fractions(p,graph.links);
  $('pathmath').textContent=p.map(g=>'#'+g.id+' ('+g.t+'T)').join(' → ');
  const factors=p.slice(1).map((b,i)=>graph.links.get(b.id).kind==='shaft'?'1 (shaft)':p[i].t+'/'+b.t);
  $('simplify').textContent=(factors.length>6?factors.slice(0,3).join(' × ')+' × … × '+factors.slice(-2).join(' × '):factors.join(' × '))+' = '+num+'/'+den;
  $('ratio').textContent=num+':'+den+' · '+fmt(Math.abs(n))+'×';
  $('direction').textContent=((d.axis||'z')!==(by(out).axis||'z')?'Cross-axis drive':n<0?'Opposite direction':'Same direction')+(driveType==='motor'?' · '+fmt(rpm*Math.abs(n),1)+' RPM at output':'');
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
 const g=(t,x,h,axis='z',kind='spur')=>({id:++id,t,x,y:22,h,axis,kind,angle:0});
 if(example==='crown'){yaw=-.76;tilt=.73;gs=[g(36,-36,24,'z','crown'),g(12,36,48,'x')];out=2}
 else if(example==='lesson'){gs=[g(12,-96,24),g(36,34,24)];out=2}
 else {gs=[g(12,-132,24),g(36,-36,24),g(12,-36,72),g(60,108,72)];out=4}
 sel=driver=1;driveType='crank';
 }
 center();sync(true);
}
function setDrive(type){if(!by(sel))return;driver=sel;driveType=type;running=false;if(out===driver)out=null;zero();sync(true)}
for(const t of [...sizes,'crown']){
 const b=document.createElement('button');b.className='gearbtn';b.dataset.t=t;b.draggable=true;b.style.setProperty('--color',styles[t]?.[1]||'#985b32');b.innerHTML='<span aria-hidden="true">⚙</span>'+(t==='crown'?'36T Crown Gear':t+' Teeth');
 b.onclick=()=>{tool=tool===t?null:t;sync();board.focus()};b.ondragstart=e=>{e.dataTransfer.setData('text/plain',String(t));e.dataTransfer.effectAllowed='copy'};$('bin').append(b);
}
board.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
board.ondrop=e=>{e.preventDefault();const k=e.dataTransfer.getData('text/plain'),t=k==='crown'?k:+k;if(t==='crown'||sizes.includes(t)){const p=eventPos(e),q=world(p.x,p.y,part(t,0,0).h);tool=null;add(t,q.x,q.y)}};
function hit(p){
 return gs.map(g=>({g,p:screen(g.x,g.y,g.h),q:world(p.x,p.y,g.h)}))
 .filter(({g,p:q,q:f})=>g.axis==='z'?Math.hypot(f.x-g.x,f.y-g.y)<radius(g)+5:Math.hypot(p.x-q.x,p.y-q.y)<z*radius(g))
 .sort((a,b)=>b.p.d-a.p.d)[0]?.g;
}
board.oncontextmenu=e=>e.preventDefault();
board.onpointerdown=e=>{
 if(![0,1,2].includes(e.button))return;e.preventDefault();board.focus();const p=eventPos(e);
 if(e.button===2||orbit){drag={kind:'orbit',pid:e.pointerId,...p,yaw,tilt};board.setPointerCapture(e.pointerId);return}
 if(tool&&!pan&&e.button===0){const q=world(p.x,p.y,part(tool,0,0).h);add(tool,q.x,q.y);tool=null;sync();return}
 const g=pan||e.button===1?null:hit(p);
 if(g){const q=world(p.x,p.y,g.h);sel=g.id;drag={kind:'gear',pid:e.pointerId,id:g.id,dx:q.x-g.x,dy:q.y-g.y};sync()}
 else drag={kind:'pan',pid:e.pointerId,...p,cx,cy};
 board.setPointerCapture(e.pointerId);
};
board.onpointermove=e=>{
 const p=eventPos(e);mouse=p;if(!drag||drag.pid!==e.pointerId)return;
 if(drag.kind==='orbit'){yaw=drag.yaw+(p.x-drag.x)*.008;tilt=limits(drag.tilt+(p.y-drag.y)*.007,0,1.24);return}
 if(drag.kind==='pan'){const first=world(drag.x,drag.y),current=world(p.x,p.y);cx=drag.cx+first.x-current.x;cy=drag.cy+first.y-current.y;return}
 const g=by(drag.id);if(!g)return;const q=world(p.x,p.y,g.h);
 Object.assign(g,place(gs,g,q.x-drag.dx,q.y-drag.dy,$('snap').checked,15/z));sync(true);
};
board.onpointerup=board.onpointercancel=e=>{if(drag?.pid===e.pointerId)drag=null};
board.onpointerleave=()=>mouse=null;
board.addEventListener('wheel',e=>{e.preventDefault();const p=eventPos(e);zoomAt(z*Math.exp(-limits(e.deltaY,-150,150)*.0017),p.x,p.y)},{passive:false});
board.onkeydown=e=>{const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(dirs[e.key]){e.preventDefault();const [x,y]=dirs[e.key];if(e.shiftKey)nudge(x*12,y*12);else{cx+=x*60/z;cy+=y*60/z}}
 if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();lift(e.key==='PageUp'?1:-1)}
 if(e.key==='Enter'&&tool){add(tool,cx,cy);tool=null;sync()}
 if(e.key==='Escape'){tool=null;sync()}
 if(e.key==='+'||e.key==='=')zoomAt(z*1.22);if(e.key==='-')zoomAt(z/1.22);
};
function nudge(dx,dy){const g=by(sel);if(g){Object.assign(g,place(gs,g,g.x+dx,g.y+dy,$('snap').checked,9));sync(true)}}
for(const b of document.querySelectorAll('.nudge button'))b.onclick=()=>nudge(+b.dataset.dx||0,+b.dataset.dy||0);
function lift(delta){const g=by(sel);if(g&&!tool){g.h=Math.max(g.axis==='z'?layer:radius(g)+layer,Math.min(layer*32,g.h+delta*layer));Object.assign(g,place(gs,g,g.x,g.y,$('snap').checked));sync(true)}else{heightLevel=limits(heightLevel+delta,1,32);sync()}}
$('lower').onclick=()=>lift(-1);$('raise').onclick=()=>lift(1);
$('mount').onchange=e=>{const g=by(sel),a=e.target.value;if(g&&!tool){g.axis=g.kind==='crown'?'z':a;g.h=Math.max(g.h,g.axis==='z'?layer:radius(g)+layer);Object.assign(g,place(gs,g,g.x,g.y,$('snap').checked));sync(true)}else{mount=a;sync()}};
$('stack').onclick=()=>{const g=by(sel);if(!g||!tool||g.axis!=='z')return;mount='z';heightLevel=Math.max(heightLevel,g.h/layer+1);while(gs.some(q=>q.axis==='z'&&Math.hypot(q.x-g.x,q.y-g.y)<.75&&q.h===heightLevel*layer))heightLevel++;add(tool,g.x,g.y,true);tool=null;sync(true)};
$('top').onclick=()=>{tilt=0;yaw=0};$('orbit').onclick=()=>{orbit=!orbit;$('orbit').setAttribute('aria-pressed',orbit)};
$('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>{})};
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
$('corner').onclick=()=>{if(!gs.length||confirm('Replace this plate with the crown example?'))reset('crown')};
$('sample').onclick=()=>{if(!gs.length||confirm('Replace this plate with the example?'))reset(true)};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
 mode=b.dataset.mode;for(const a of document.querySelectorAll('[data-mode]'))a.setAttribute('aria-pressed',a===b);
 if(mode==='lesson'){lesson=0;if(!gs.length||confirm('Load the two-gear lesson setup?'))reset('lesson')}guide()
};
$('tasknext').onclick=()=>{lesson++;guide()};
const vocab={
 'Shaft':'An axle. Gears locked on the same shaft spin at the same speed, even if their sizes differ.',
 'Crown Gear':'A gear with teeth sticking up like a crown. A spur gear on a horizontal shaft can turn it at right angles.',
 'Compound Gear Train':'A train with two gears locked to at least one shared axle. Multiply only the meshing ratios; the shared shaft contributes a factor of one.',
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
/* xyz polygons projected by an orbitable orthographic camera. */
function path(points,fill,stroke,width=1){ctx.beginPath();for(const [i,p] of points.entries())i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function circle(p,r,color,ry=r){ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(.1,r),Math.max(.1,ry),0,0,TAU);ctx.fillStyle=color;ctx.fill()}
function xyz(g,u,v,t=0){
 const a=g.angle||0,p=u*Math.cos(a)-v*Math.sin(a),q=u*Math.sin(a)+v*Math.cos(a);
 if(g.axis==='x')return [g.x+t,g.y+p,g.h+q];
 if(g.axis==='y')return [g.x+q,g.y+t,g.h+p];
 return [g.x+p,g.y+q,g.h+t];
}
function face(g,ps,t){return ps.map(([u,v])=>screen(...xyz(g,u,v,t)))}
function surface(g,faces,labels){
 const r=radius(g),m=mold[g.kind==='crown'?'crown':g.t],s=profile(g.t,g.kind==='crown');
 const low=face(g,s,-7),top=face(g,s,7);
 const push=(p,c,stroke)=>faces.push({p,c,stroke,d:p.reduce((v,q)=>v+q.d,0)/p.length});
 for(let i=0;i<s.length;i++){const j=(i+1)%s.length;push([low[i],low[j],top[j],top[i]],m.edge)}
 push(low,m.edge);push(top,m.color,m.edge);
 const sq=[[-5,-5],[5,-5],[5,5],[-5,5]],round=(u,v,rr)=>Array.from({length:12},(_,i)=>[u+rr*Math.cos(TAU*i/12),v+rr*Math.sin(TAU*i/12)]);
 const pos=screen(...xyz(g,0,0,7));const decals=[];
 for(let i=0;i<m.holes;i++){const a=TAU*i/m.holes+.32;decals.push(face(g,round(r*.58*Math.cos(a),r*.58*Math.sin(a),r*.075),7.15))}
 decals.push(face(g,sq,7.15));
 const line=face(g,[[r*.28,0],[r*.38,0]],7.2);
 faces.push({c:null,p:null,d:top.reduce((v,q)=>v+q.d,0)/top.length+.02,paint:()=>{for(const hole of decals)path(hole,'#244843',m.edge);path(line,null,'#fff0c8',2*z)}});
 if(g.kind==='crown')for(let k=0;k<g.t;k++){
  const a=k*TAU/g.t,v=(rr,da)=>[rr*Math.cos(a+da),rr*Math.sin(a+da)];
  const p=[v(r-7,-.035),v(r+2,-.035),v(r+2,.035),v(r-7,.035)];
  const aa=face(g,p,6),bb=face(g,p,14);push(bb,'#f4cb87',m.edge);
  for(let i=0;i<4;i++){const j=(i+1)%4;push([aa[i],aa[j],bb[j],bb[i]],m.edge)}
 }
 labels.push({g,pos});
}
function draw(){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const gradient=ctx.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#668875');gradient.addColorStop(1,'#234b49');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 const corners=[world(0,0),world(w,0),world(0,h),world(w,h)],step=z<.35?72:z<.65?48:24;
 const [x0,x1,y0,y1]=[Math.min(...corners.map(q=>q.x)),Math.max(...corners.map(q=>q.x)),Math.min(...corners.map(q=>q.y)),Math.max(...corners.map(q=>q.y))];
 for(let y=Math.floor(y0/step)*step;y<y1+step;y+=step)for(let x=Math.floor(x0/step)*step;x<x1+step;x+=step){
  const p=screen(x+(Math.round(y/step)%2!==0?step/2:0),y);if(p.x<0||p.x>w||p.y<0||p.y>h)continue;
  circle(p,3.2*z,'#284e47',2.9*z*Math.cos(tilt));
 }
 const faces=[],labels=[];
 for(const g of gs){
  const p=screen(g.x,g.y,g.h), r=(radius(g)+70)*z;if(p.x<-r||p.x>w+r||p.y<-r||p.y>h+r)continue;
  const floor=screen(g.x,g.y,0);circle(floor,Math.max(4,radius(g)*.75*z),'#203c3c45',Math.max(3,radius(g)*.45*z));
  if(g.axis==='z'){path([floor,p],null,'#1a4843',9*z);path([floor,p],null,'#a9bac1',5*z)}
  else {const a=screen(...xyz(g,0,0,-33)),b=screen(...xyz(g,0,0,33));path([floor,p],null,'#274b48',6*z);path([a,b],null,'#c2d0cd',7*z)}
  if(g.id===sel||graph.jammed.has(g.id)){const rr=radius(g)+7, outline=Array.from({length:60},(_,i)=>[rr*Math.cos(TAU*i/60),rr*Math.sin(TAU*i/60)]);const q=face(g,outline,11);path([...q,q[0]],null,graph.jammed.has(g.id)?'#ffac9a':'#fff4ba',2.4)}
  surface(g,faces,labels)
 }
 faces.sort((a,b)=>a.d-b.d);for(const f of faces)f.paint?f.paint():path(f.p,f.c,f.stroke,.5);
 for(const g of gs)for(const e of graph.edges.get(g.id))if(g.id<e.gear.id){
  const b=e.gear,t=radius(g)/(radius(g)+radius(b));let p=e.kind==='crown'?screen((g.kind==='crown'?b:g).x,(g.kind==='crown'?b:g).y,(g.kind==='crown'?g:b).h+8):screen(g.x+(b.x-g.x)*t,g.y+(b.y-g.y)*t,g.h+(b.h-g.h)*t);
  circle(p,e.kind==='shaft'?4.6:4,e.kind==='shaft'?'#b6e7f1':graph.jammed.has(g.id)?'#ffc1af':'#fff0a8');
 }
 for(const {g,pos} of labels){
  if(g.id!==sel&&z<.55)continue;
  const label=(g.id===driver?'IN · ':g.id===out?'OUT · ':'')+(g.kind==='crown'?'CROWN ': '')+g.t+'T';
  ctx.font='bold 14px Comic Neue';ctx.textAlign='center';ctx.textBaseline='middle';const tw=ctx.measureText(label).width+12;
  const py=pos.y-(g.axis==='z'?0:16);ctx.fillStyle=g.id===driver?'#176b61':g.id===out?'#fae1a0':'#163b39df';ctx.beginPath();ctx.roundRect(pos.x-tw/2,py-9,tw,18,5);ctx.fill();ctx.fillStyle=g.id===out?'#163b39':'#fffdf3';ctx.fillText(label,pos.x,py);
 }
 if(tool&&mouse&&!pan&&!orbit){const preview=part(tool,0,0),p=world(mouse.x,mouse.y,preview.h);Object.assign(preview,place(gs,preview,p.x,p.y,$('snap').checked));const fs=[];surface(preview,fs,[]);ctx.save();ctx.globalAlpha=.55;for(const f of fs.sort((a,b)=>a.d-b.d))f.paint?f.paint():path(f.p,f.c,f.stroke,.5);ctx.restore()}
}
function resize(){
 const r=board.getBoundingClientRect();w=r.width;h=r.height;dpr=Math.min(devicePixelRatio||1,2);board.width=Math.round(w*dpr);board.height=Math.round(h*dpr);draw();
}
new ResizeObserver(resize).observe(board);
function frame(now){if(running)turn(sign*rpm/60*Math.min((now-last)/1000,.05));last=now;draw();requestAnimationFrame(frame)}
resize();reset(true);requestAnimationFrame(frame);
