"use strict";
let showcaseState="closed";
// Every endpoint is an untouched Figma SVG. The animation layer connects its shapes.
const NS='http://www.w3.org/2000/svg';
const frames=[...document.querySelectorAll('.frame')];
const main=document.querySelector('main');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const stage=document.createElement('div');stage.className='motion-stage';stage.setAttribute('aria-hidden','true');
main.prepend(stage);
frames.forEach((frame,i)=>frame.style.setProperty('--index',i));
main.style.setProperty('--count',frames.length);
let snapshots=[],activePair=-1,endpoint=-1,animation=null,queued=false;
const svgEl=name=>document.createElementNS(NS,name);
function rootOf(frame){return frame.querySelector('.artwork>svg');}
function ancestry(el,root){const names=[];for(let n=el.parentElement;n&&n!==root;n=n.parentElement){const v=n.dataset.layer;if(v&&!/^\d+$/.test(v))names.unshift(v);}return names.join('/');}
function describe(frame,index){
 const root=rootOf(frame), list=[];
 const group=root.querySelector(':scope>g');
 const shapes=[...group.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline,text')].filter(el=>!el.closest('defs')&&!el.parentElement.closest('text'));
 const used=new Map();
 for(const el of shapes){
  const tag=el.tagName.toLowerCase();const layer=el.dataset.layer||'';const parent=ancestry(el,root);let key;
  if(tag==='text')key='text:'+el.textContent.replace(/\s+/g,' ').trim();
  else if(layer==='Dark Panel')key='background:dark';
  else if(!layer&&tag==='rect')key='background:base';
  else if(el.parentElement===group && ['Fill-1159-Copy','Subtract'].includes(layer))key='symbol:main';
  else if(el.parentElement===group && layer.startsWith('bs '))key=layer.endsWith('_2')?'symbol:free-right':'symbol:main';
  else if(el.parentElement===group && /^Subtract_\d+$/.test(layer))key='symbol:fan-'+layer.split('_').pop();
  else key=tag+':'+parent+'/'+layer;
  const occurrence=used.get(key)||0;used.set(key,occurrence+1);if(occurrence)key+=':'+occurrence;
  let b;try{const r=el.getBBox();b={x:r.x,y:r.y,w:r.width,h:r.height};}catch{b={x:0,y:0,w:0,h:0};}
  const style=getComputedStyle(el);
  list.push({el,key,tag,box:b,fill:el.getAttribute('fill')||style.fill,stroke:el.getAttribute('stroke')||style.stroke,index});
 }
 return {root,list,map:new Map(list.map(x=>[x.key,x]))};
}
function contours(d,box){
 const chunks=d.match(/[Mm][^Mm]*/g)||[d];
 return chunks.map(chunk=>{
  const path=svgEl('path');path.setAttribute('d',chunk);let len=0;
  try{len=path.getTotalLength();}catch{}
  const points=[];const closed=/[zZ]\s*$/.test(chunk);
  for(let i=0;i<96;i++){
   try{const p=path.getPointAtLength(len*i/(closed?96:95));points.push([p.x,p.y]);}
   catch{points.push([box.x+box.w/2,box.y+box.h/2]);}
  }
  return {points,closed};
 });
}
function morphData(a,b){
 const ad=a.el.getAttribute('d'),bd=b.el.getAttribute('d');
 const number=/-?(?:\d*\.)?\d+(?:[eE][-+]?\d+)?/g;
 const av=(ad.match(number)||[]).map(Number),bv=(bd.match(number)||[]).map(Number);
 const ac=(ad.match(/[a-df-z]/ig)||[]).join(''),bc=(bd.match(/[a-df-z]/ig)||[]).join('');
 if(av.length===bv.length && ac===bc)return {numeric:true,template:ad,av,bv};
 const x=contours(a.el.getAttribute('d'),a.box),y=contours(b.el.getAttribute('d'),b.box);
 const count=Math.max(x.length,y.length);
 for(let i=0;i<count;i++){
  if(!x[i])x[i]={points:Array.from({length:96},()=>[a.box.x+a.box.w/2,a.box.y+a.box.h/2]),closed:y[i].closed};
  if(!y[i])y[i]={points:Array.from({length:96},()=>[b.box.x+b.box.w/2,b.box.y+b.box.h/2]),closed:x[i].closed};
 }
 return {x,y};
}
function color(value){
 if(!value||value==='none'||value.includes('url('))return null;
 const m=value.match(/^#([0-9a-f]{6})$/i);if(m)return [0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16));
 const rgb=value.match(/^rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/);if(rgb)return rgb.slice(1,4).map(Number);
 if(value==='white')return [255,255,255];if(value==='black')return [0,0,0];return null;
}
function fillBetween(node,property,a,b,t){const x=color(a),y=color(b);if(x&&y)node.setAttribute(property,`rgb(${x.map((v,i)=>Math.round(mix(v,y[i],t))).join(',')})`);}
function cloneVisual(item){const el=item.el.cloneNode(true);el.removeAttribute('id');return el;}
function makeAnimation(index){
 const left=snapshots[index],right=snapshots[index+1];
 const svg=svgEl('svg');svg.setAttribute('viewBox','0 0 1920 1080');svg.setAttribute('width','1920');svg.setAttribute('height','1080');
 for(const snapshot of [left,right]){const defs=snapshot.root.querySelector('defs');if(defs)svg.append(defs.cloneNode(true));}
 const records=[];const keys=[...new Set([...left.list.map(x=>x.key),...right.list.map(x=>x.key)])];
 // A background must remain beneath every moving foreground element.
 keys.sort((a,b)=>(a.startsWith('background:')?0:1)-(b.startsWith('background:')?0:1));
 for(const key of keys){
  let a=left.map.get(key),b=right.map.get(key);let duplicate=false;
  // The shared mark fans out into the four family marks, then gathers back together.
  if(!a&&b&&key.startsWith('symbol:fan-')&&left.map.has('symbol:main')){a=left.map.get('symbol:main');duplicate=true;}
  if(a&&!b&&key.startsWith('symbol:fan-')&&right.map.has('symbol:main')){b=right.map.get('symbol:main');duplicate=true;}
  if(a&&b&&a.tag===b.tag){
   const node=cloneVisual(a);svg.append(node);let morph=null;
   if(a.tag==='path'&&a.el.getAttribute('d')!==b.el.getAttribute('d'))morph=morphData(a,b);
   records.push({node,a,b,morph,duplicate,key});
  }else{
   if(a){const node=cloneVisual(a);svg.append(node);records.push({node,a,b:null,key});}
   if(b){const node=cloneVisual(b);svg.append(node);records.push({node,a:null,b,key});}
  }
 }
 stage.replaceChildren(svg);animation={svg,records,index};activePair=index;endpoint=-1;
}
function renderAnimation(t){
 for(const r of animation.records){
  const {node,a,b,morph,key}=r;
  if(!a){const enter=ease(clamp((t-.55)/.45));node.style.opacity=enter;node.setAttribute('transform',`translate(0 ${(1-enter)*18})`);continue;}
  if(!b){const exit=1-ease(clamp(t/.45));node.style.opacity=exit;if(!key.startsWith('background:'))node.setAttribute('transform',`translate(0 ${-18*(1-exit)})`);continue;}
  node.style.opacity=r.duplicate?(leftHasFan(key)?1-t:t):1;
  if(morph&&morph.numeric){
   let k=0;node.setAttribute('d',morph.template.replace(/-?(?:\d*\.)?\d+(?:[eE][-+]?\d+)?/g,()=>mix(morph.av[k],morph.bv[k++],t).toFixed(3)));
  }else if(morph){
   const d=morph.x.map((contour,k)=>{const end=morph.y[k];return contour.points.map((p,i)=>`${i?'L':'M'}${mix(p[0],end.points[i][0],t).toFixed(2)} ${mix(p[1],end.points[i][1],t).toFixed(2)}`).join(' ')+(contour.closed||end.closed?'Z':'');}).join(' ');
   node.setAttribute('d',d);
  }else if(a.tag==='rect'||a.tag==='circle'||a.tag==='ellipse'||a.tag==='line'){
   const attrs=a.tag==='rect'?['x','y','width','height','rx','ry']:a.tag==='circle'?['cx','cy','r']:a.tag==='ellipse'?['cx','cy','rx','ry']:['x1','x2','y1','y2'];
   for(const name of attrs){const av=Number(a.el.getAttribute(name)||0),bv=Number(b.el.getAttribute(name)||0);if(a.el.hasAttribute(name)||b.el.hasAttribute(name))node.setAttribute(name,mix(av,bv,t));}
  }else if(a.tag==='text'){
   const dx=b.box.x-a.box.x;const arc=Math.abs(dx)>30?Math.sin(Math.PI*t)*(dx>0?-34:34):0;node.setAttribute('transform',`translate(${dx*t} ${(b.box.y-a.box.y)*t+arc})`);
   const as=parseFloat(a.el.getAttribute('font-size')||getComputedStyle(a.el).fontSize),bs=parseFloat(b.el.getAttribute('font-size')||getComputedStyle(b.el).fontSize);
   if(Number.isFinite(as)&&Number.isFinite(bs))node.setAttribute('font-size',mix(as,bs,t));
  }
  fillBetween(node,'fill',a.fill,b.fill,t);fillBetween(node,'stroke',a.stroke,b.stroke,t);
 }
}
function leftHasFan(key){return snapshots[animation.index].map.has(key);}
function renderExact(index){if(endpoint===index)return;const copy=snapshots[index].root.cloneNode(true);copy.removeAttribute('role');copy.removeAttribute('aria-label');stage.replaceChildren(copy);endpoint=index;activePair=-1;animation=null;}
function paint(){
 queued=false;updateStepControls();if(showcaseState!=="closed"||!snapshots.length)return;const off=reduced.matches;document.documentElement.classList.toggle('no-motion',off);if(off)return;
 const travel=Math.max(1,main.offsetHeight-innerHeight);const phase=clamp(scrollY/travel)*(frames.length-1);const index=Math.min(frames.length-2,Math.floor(phase));const fraction=phase-index;
 // Exact poses pause briefly at each frame; scroll remains reversible throughout.
 if(fraction<=.15){renderExact(index);return;}
 if(fraction>=.85){renderExact(index+1);return;}
 if(activePair!==index)makeAnimation(index);
 renderAnimation(ease((fraction-.15)/.7));
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(paint);}}
function measure(){snapshots=frames.map(describe);activePair=-1;endpoint=-1;animation=null;schedule();}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);reduced.addEventListener('change',schedule);
addEventListener('keydown',event=>{if(showcaseState!=="closed"||event.target.isContentEditable||['INPUT','TEXTAREA','BUTTON'].includes(event.target.tagName))return;if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;if(!['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(event.key))return;event.preventDefault();const max=Math.max(1,main.offsetHeight-innerHeight),current=Math.round(clamp(scrollY/max)*(frames.length-1));let next=current;if(['ArrowDown','PageDown'].includes(event.key))next=Math.min(frames.length-1,current+1);if(['ArrowUp','PageUp'].includes(event.key))next=Math.max(0,current-1);if(event.key==='Home')next=0;if(event.key==='End')next=frames.length-1;scrollTo({top:next/(frames.length-1)*max,behavior:reduced.matches?'instant':'smooth'});});
if(location.hash&&!/^#frame-\d+$/.test(location.hash))history.replaceState(null,'',location.pathname+location.search);
document.fonts.ready.then(()=>{document.documentElement.classList.add('animated');measure();const match=location.hash.match(/^#frame-(\d+)$/);if(match){const n=clamp(Number(match[1])-1,0,22);scrollTo({top:n/22*(main.offsetHeight-innerHeight),behavior:'instant'});}});

const backButton=document.querySelector('#step-back');
const nextButton=document.querySelector('#step-next');
const stepStatus=document.querySelector('#step-status');
let requestedStep=null;
function currentStep(){const max=Math.max(1,main.offsetHeight-innerHeight);return Math.round(clamp(scrollY/max)*(frames.length-1));}
function updateStepControls(){
 const launcher=document.getElementById('launch-showcase');
 const phase=clamp(scrollY/Math.max(1,main.offsetHeight-innerHeight))*(frames.length-1);
 launcher.hidden=showcaseState!=='closed'||phase<frames.length-1-.12;
 const current=currentStep();
 if(requestedStep!==null&&Math.abs(scrollY-requestedStep/(frames.length-1)*Math.max(1,main.offsetHeight-innerHeight))<2)requestedStep=null;
 const shown=requestedStep===null?current:requestedStep;
 backButton.disabled=shown===0;nextButton.disabled=shown===frames.length-1;
 const text=(current+1)+' / '+frames.length;if(stepStatus.textContent!==text)stepStatus.textContent=text;
}
function stepBy(direction){const from=requestedStep===null?currentStep():requestedStep;requestedStep=clamp(from+direction,0,frames.length-1);scrollTo({top:requestedStep/(frames.length-1)*Math.max(1,main.offsetHeight-innerHeight),behavior:reduced.matches?'instant':'smooth'});updateStepControls();}
backButton.addEventListener('click',()=>stepBy(-1));nextButton.addEventListener('click',()=>stepBy(1));
for(const type of ['wheel','touchstart','keydown'])addEventListener(type,()=>{requestedStep=null;},{passive:true});
updateStepControls();

// From the final Figma pose through its circular cutout into the empty showcase.
const launcher=document.getElementById('launch-showcase');
const launchOverlay=document.getElementById('launch-overlay');
const showcase=document.getElementById('showcase');
let launchTick=0,returnScroll=0,launchStart=0;
function finishLaunch(){
 showcaseState='open';document.body.classList.remove('launching');document.body.classList.add('showcase-open');
 showcase.classList.remove('deck-ready');showcase.hidden=false;showcase.style.clipPath='';launchOverlay.replaceChildren();
 scrollTo({top:0,behavior:'instant'});showcase.querySelector('h1').focus({preventScroll:true});
}
function cancelLaunch(){
 cancelAnimationFrame(launchTick);showcaseState='closed';document.body.classList.remove('launching');showcase.classList.remove('deck-ready');showcase.hidden=true;showcase.style.clipPath='';launchOverlay.replaceChildren();schedule();launcher.focus();
}
launcher.addEventListener('click',()=>{
 if(showcaseState!=='closed')return;
 returnScroll=scrollY;showcaseState='launching';launcher.hidden=true;
 if(reduced.matches){finishLaunch();return;}
 const source=rootOf(frames[frames.length-1]);const logo=source.querySelector('[data-layer="Subtract"]');
 const copy=source.querySelector('[data-layer="Frame 1"]');
 const svg=svgEl('svg');svg.setAttribute('viewBox','0 0 1920 1080');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
 const group=svgEl('g');group.append(logo.cloneNode(true));svg.append(group);
 const text=copy.cloneNode(true);svg.append(text);launchOverlay.replaceChildren(svg);
 showcase.hidden=false;showcase.classList.add('deck-ready');document.body.classList.add('launching');launchStart=performance.now();
 // Center of the small circular aperture in the original final-frame coordinates.
 const hole={x:483.746,y:463.391,r:22.19};
 function tick(now){
  if(showcaseState!=='launching')return;
  const elapsed=now-launchStart;
  text.style.opacity=1-ease(clamp(elapsed/420));
  let scale=1,cx=hole.x,cy=hole.y,shakeX=0,shakeY=0,rotation=0;
  if(elapsed>320&&elapsed<1050){const q=clamp((elapsed-320)/730);const envelope=Math.sin(q*Math.PI)*q;shakeX=Math.sin(q*85)*4*envelope;shakeY=Math.cos(q*105)*2.8*envelope;rotation=Math.sin(q*95)*1.3*envelope;scale=1+q*.045;}
  if(elapsed>=1050){const q=clamp((elapsed-1050)/1650);const flight=q*q*q;scale=1.045+flight*105;cx=mix(hole.x,960,ease(q));cy=mix(hole.y,540,ease(q));}
  group.setAttribute('transform',`translate(${cx+shakeX} ${cy+shakeY}) rotate(${rotation}) scale(${scale}) translate(${-hole.x} ${-hole.y})`);
  const fit=Math.min(innerWidth/1920,innerHeight/1080),ox=(innerWidth-1920*fit)/2,oy=(innerHeight-1080*fit)/2;
  showcase.style.clipPath=`circle(${Math.max(0,hole.r*scale*fit-1)}px at ${ox+cx*fit}px ${oy+cy*fit}px)`;
  if(elapsed<2700)launchTick=requestAnimationFrame(tick);else finishLaunch();
 }
 launchTick=requestAnimationFrame(tick);
});
document.getElementById('back-to-story').addEventListener('click',()=>{
 showcaseState='closed';document.body.classList.remove('showcase-open');showcase.hidden=true;pausePlaceholder();history.replaceState(null,'',location.pathname+location.search+'#frame-23');
 scrollTo({top:returnScroll,behavior:'instant'});activePair=-1;endpoint=-1;schedule();launcher.focus({preventScroll:true});
});
addEventListener('keydown',event=>{if(event.key==='Escape'&&showcaseState==='launching'){event.preventDefault();cancelLaunch();}});
function pausePlaceholder(){if(window.BS_pauseBanners)window.BS_pauseBanners();}

// Continue the story into the showcase using downward scrolling alone.
let launchScrollDistance=0;
addEventListener('wheel',event=>{
 if(document.body.classList.contains('showcase-open')||document.body.classList.contains('launching'))return;
 const atEnd=scrollY+innerHeight>=document.documentElement.scrollHeight-8;
 if(atEnd&&event.deltaY>0){launchScrollDistance+=event.deltaY;if(launchScrollDistance>180){launchScrollDistance=0;document.getElementById('launch-showcase').click();}}
 else launchScrollDistance=0;
},{passive:true});
let storyTouchY=null;
addEventListener('touchstart',event=>{storyTouchY=event.touches[0]?.clientY;},{passive:true});
addEventListener('touchend',event=>{const endY=event.changedTouches[0]?.clientY;if(storyTouchY!==null&&storyTouchY-endY>50&&scrollY+innerHeight>=document.documentElement.scrollHeight-8&&!document.body.classList.contains('showcase-open')&&!document.body.classList.contains('launching'))document.getElementById('launch-showcase').click();storyTouchY=null;},{passive:true});
