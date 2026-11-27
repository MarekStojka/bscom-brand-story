"use strict";
(()=>{
const photos=window.BS_PHOTOS,banners=window.BS_BANNERS;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let serial=0;
function bannerSVG(banner,kind){
 const parsed=new DOMParser().parseFromString(banner.svg,'image/svg+xml');const svg=document.importNode(parsed.documentElement,true);
 const map=new Map();for(const el of svg.querySelectorAll('[id]'))map.set(el.id,`${kind}-${serial}-${map.size}`);
 for(const el of svg.querySelectorAll('*')){for(const attr of [...el.attributes]){let value=attr.value;if(attr.name==='id')value=map.get(value);else{for(const [old,id] of map){value=value.split(`url(#${old})`).join(`url(#${id})`);if(value===`#${old}`)value=`#${id}`;}}if(value!==attr.value)el.setAttributeNS(attr.namespaceURI,attr.name,value);}}
 serial++;svg.removeAttribute('width');svg.removeAttribute('height');svg.setAttribute('role','img');svg.setAttribute('aria-label',banner.title);svg.classList.add('banner-svg');return svg;
}
function escapeText(value){return value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function pressOnly(group,chosen){group.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===chosen)));}
// Static carousel. The selected composition is untouched; peripheral cards are deliberately subdued.
let carouselCategory='all',carouselIndex=0,carouselItems=banners,dragStart=null,suppressClick=false;
const carousel=$('#banner-carousel');
let carouselManual=false;
function updateCarousel(position=carouselIndex){
 const cards=[...carousel.children],n=carouselItems.length;
 cards.forEach((card,i)=>{let offset=i-position;if(offset>n/2)offset-=n;if(offset<-n/2)offset+=n;const d=Math.abs(offset);card.style.setProperty('--offset',offset);card.style.setProperty('--distance',d);card.style.zIndex=String(100-Math.round(d*10));card.style.filter=`blur(${Math.min(4,d*3)}px) brightness(${1-Math.min(.59,d*.48)})`;card.style.opacity=String(d>2.4?0:1-Math.min(.4,d*.2));card.classList.toggle('front',i===carouselIndex);card.classList.toggle('far',d>2.4);card.setAttribute('aria-current',String(i===carouselIndex));card.tabIndex=d<1.2?0:-1;card.setAttribute('aria-hidden',String(d>2.4));});
 $('#banner-position').textContent=(carouselIndex+1)+' / '+n;$('#banner-prev').disabled=n<2;$('#banner-next').disabled=n<2;
}
function renderCarousel(){
 carouselItems=carouselCategory==='all'?banners:banners.filter(b=>b.category===carouselCategory);carouselIndex=0;carousel.replaceChildren();
 carouselItems.forEach((banner,i)=>{const card=document.createElement('button');card.className='carousel-card';card.setAttribute('aria-label',banner.title);card.append(bannerSVG(banner,'carousel'));card.addEventListener('click',()=>{if(suppressClick){suppressClick=false;return;}if(i!==carouselIndex){carouselManual=true;carouselIndex=i;updateCarousel();}else openBanner(banner);});carousel.append(card);});updateCarousel();
}
function moveCarousel(direction){carouselManual=true;carouselIndex=(carouselIndex+direction+carouselItems.length)%carouselItems.length;updateCarousel();}
$('#banner-prev').addEventListener('click',()=>moveCarousel(-1));$('#banner-next').addEventListener('click',()=>moveCarousel(1));
$('#banner-filters').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{carouselManual=true;carouselCategory=b.dataset.category;pressOnly($('#banner-filters'),b);renderCarousel();}));
carousel.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();moveCarousel(e.key==='ArrowLeft'?-1:1);}});
carousel.addEventListener('pointerdown',e=>{dragStart={x:e.clientX,y:e.clientY};});
carousel.addEventListener('pointerup',e=>{if(!dragStart)return;const dx=e.clientX-dragStart.x,dy=e.clientY-dragStart.y;dragStart=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)){suppressClick=true;moveCarousel(dx>0?-1:1);setTimeout(()=>suppressClick=false,350);}});
carousel.addEventListener('pointercancel',()=>dragStart=null);
const viewer=$('#banner-viewer');function openBanner(banner){viewer.setAttribute('aria-label','Detail banneru');$('#banner-viewer-art').replaceChildren(bannerSVG(banner,'detail'));viewer.showModal();}
$('#close-banner-viewer').addEventListener('click',()=>viewer.close());viewer.addEventListener('click',e=>{if(e.target===viewer){const r=viewer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();}});
// Feed: unique photos are sampled without repetition. Smaller categories leave spare slots empty.
let feedCategory='all',selectedSlot=0,swapArmed=false,draggedSlot=null,feedSlots=Array(9).fill(null);
function feedPool(){return feedCategory==='all'?photos:photos.filter(p=>p.category===feedCategory);}
function shuffled(items){const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
function newFeed(){const pool=shuffled(feedPool());feedSlots=Array.from({length:9},(_,i)=>pool[i]||null);selectedSlot=0;swapArmed=false;renderFeed();}
function swapSlots(from,to){[feedSlots[from],feedSlots[to]]=[feedSlots[to],feedSlots[from]];selectedSlot=to;swapArmed=false;renderFeed();$('#feed-status').textContent='Pořadí změněno.';}
function renderFeed(){
 const grid=$('#feed-preview'),old=new Map([...grid.querySelectorAll('img')].map(img=>[img.src,img.parentElement.getBoundingClientRect()]));grid.replaceChildren();
 feedSlots.forEach((photo,i)=>{const tile=document.createElement('button');tile.className='feed-tile'+(i===selectedSlot?' selected':'');tile.setAttribute('aria-label',`Pozice ${i+1}${photo?': '+photo.name:': prázdná'}`);tile.setAttribute('aria-pressed',String(i===selectedSlot));tile.draggable=!!photo;
 if(photo){const image=document.createElement('img');image.src=photo.src;image.alt=photo.name;image.draggable=false;tile.append(image);}else{const number=document.createElement('span');number.textContent=i+1;tile.append(number);}
 tile.addEventListener('click',()=>{if(swapArmed&&i!==selectedSlot){swapSlots(selectedSlot,i);}else{selectedSlot=i;swapArmed=true;renderFeed();$('#feed-status').textContent='Vybraná pozice '+(i+1)+'.';}});
 tile.addEventListener('dragstart',e=>{draggedSlot=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i));tile.classList.add('dragging');});
 tile.addEventListener('dragend',()=>{draggedSlot=null;tile.classList.remove('dragging');});tile.addEventListener('dragover',e=>{if(draggedSlot!==null){e.preventDefault();e.dataTransfer.dropEffect='move';}});tile.addEventListener('drop',e=>{e.preventDefault();if(draggedSlot!==null){const from=draggedSlot;draggedSlot=null;swapSlots(from,i);}});
 tile.addEventListener('keydown',e=>{const moves={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3};if(!(e.key in moves))return;e.preventDefault();const target=Math.max(0,Math.min(8,i+moves[e.key]));if(e.altKey){swapSlots(i,target);grid.children[target].focus();}else grid.children[target].focus();});grid.append(tile);
 });
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('user-reduced-motion'))[...grid.children].forEach((tile,i)=>{const image=tile.querySelector('img'),r=tile.getBoundingClientRect(),previous=image&&old.get(image.src);if(r.width&&r.top<innerHeight&&r.bottom>0){if(previous)tile.animate([{transform:`translate(${previous.left-r.left}px,${previous.top-r.top}px) scale(${previous.width/r.width})`},{transform:'none'}],{duration:850,easing:'cubic-bezier(.22,1,.36,1)'});else tile.animate([{opacity:0,transform:'translateY(30px) rotateX(-15deg)'},{opacity:1,transform:'none'}],{duration:700,delay:i*45,fill:'both',easing:'cubic-bezier(.22,1,.36,1)'});}});
 const pool=feedPool();$('#feed-source-count').textContent=pool.length+' / '+photos.length+' fotek';
}
function renderLibrary(){
 const pool=feedPool(),library=$('#feed-library');library.replaceChildren();
 pool.forEach(photo=>{const button=document.createElement('button');button.setAttribute('aria-label','Vložit: '+photo.name);button.title=photo.name;const image=document.createElement('img');image.src=photo.src;image.alt=photo.name;image.loading='lazy';button.append(image);button.addEventListener('click',()=>{feedSlots[selectedSlot]=photo;$('#feed-status').textContent='Vloženo do pozice '+(selectedSlot+1)+'.';selectedSlot=(selectedSlot+1)%9;swapArmed=false;renderFeed();});library.append(button);});
}
$('#feed-filters').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{feedCategory=b.dataset.category;pressOnly($('#feed-filters'),b);renderLibrary();newFeed();$('#feed-status').textContent='';}));
$('#shuffle-feed').addEventListener('click',()=>{const present=shuffled(feedSlots.filter(Boolean));feedSlots=Array.from({length:9},(_,i)=>present[i]||null);swapArmed=false;renderFeed();$('#feed-status').textContent='Pořadí promícháno.';});
$('#new-feed').addEventListener('click',()=>{newFeed();$('#feed-status').textContent='Nový výběr.';});$('#clear-feed').addEventListener('click',()=>{feedSlots=Array(9).fill(null);selectedSlot=0;swapArmed=false;renderFeed();$('#feed-status').textContent='Feed vyprázdněn.';});
$$('[data-feed-ratio]').forEach(b=>b.addEventListener('click',()=>{$('#feed-preview').dataset.ratio=b.dataset.feedRatio;pressOnly($('.feed-format'),b);}));
// Theme-specific motion keeps the source artwork as the exact final state.
const themes={
 '01':{name:'Myš: rychlé drobné pohyby, papouščí ťukání',copy:'Jako živé elektronické myši',support:'papoušky nemáme...',kind:'mouse'},
 '02':{name:'Kabeláž: zapletení a rozmotání',copy:'Kabeláž bez starostí',kind:'cable'},
 '03':{name:'Dovolená: příjezd a měkké dosednutí',copy:'Vozíte si taky něco z dovči?',kind:'travel'},
 '04':{name:'Voda: houpání a vlnění',copy:'Kachničkám odolný reproduktor',support:'...i vodě',kind:'water'},
 '05':{name:'Výkon: zdvih, váha a dosednutí',copy:'Výkon bez sypání',kind:'weight'},
 '52':{name:'Klavír: jednotlivé úhozy do kláves',copy:'Gamer tuóz',support:'Taky hrajete? · Nákup bez starostí',kind:'piano'},
 '53':{name:'Hodinky: oblouk a přesné tikání',copy:'Ten banán symbolizuje ruku!',support:'Co na něm nosíš ty?',kind:'clock'},
 '54':{name:'Kachní kvarteto: čtyři rytmické nástupy',copy:'Poslouchají Kvakkato',support:'jakože 4 kachny... · ...a jinak je to: Název reproduktoru jen za XXX Kč',kind:'quartet'},
 '55':{name:'Termín: spěch, zabrzdění a klid',copy:'Termín do rána? Bez stresu!',kind:'deadline'},
 '56':{name:'Světlo: rozsvícení a růst',copy:'“Kdyby to bylo takhle, tak kytky rostou i ve tmě”',support:'*Jeden chytrý tvůrce postu kolem roku 2026',kind:'light'},
 '57':{name:'Šnek: pomalá spirála a stopa písmen',copy:'Příšnekšenství a další doplňky',kind:'snail'}
};
let animatedIndex=0,layerAnimations=[],playing=false,raf=0,currentTime=0,startTime=0,loop=false,manualUntil=0;
const duration=6000,play=$('#play-banner'),progress=$('#banner-progress');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const motionOff=()=>reduce.matches||document.body.classList.contains('user-reduced-motion');
function pause(){playing=false;cancelAnimationFrame(raf);play.textContent='Přehrát';play.setAttribute('aria-pressed','false');}
window.BS_pauseBanners=pause;
function seek(time){currentTime=Math.max(0,Math.min(duration,time));layerAnimations.forEach(a=>a.currentTime=currentTime);progress.value=Math.round(currentTime/duration*1000);$('#animation-time').textContent=(currentTime/1000).toFixed(1).replace('.',',')+' / 6,0 s';}
function animateLayer(el,frames,timing){const wrapper=document.createElementNS('http://www.w3.org/2000/svg','g');el.replaceWith(wrapper);wrapper.append(el);wrapper.style.transformBox='fill-box';wrapper.style.transformOrigin='center';const a=wrapper.animate(frames,{...timing,fill:'both',easing:timing.easing||'cubic-bezier(.22,1,.36,1)'});a.pause();layerAnimations.push(a);}
function letterMotion(kind,i){
 const sign=i%2?1:-1,end={opacity:1,transform:'translate(0px,0px) rotate(0deg) scale(1)'};
 const recipes={
 piano:[{opacity:0,transform:`translateY(${sign>0?-65:65}px) scaleY(.3)`},{opacity:1,transform:'translateY(12px) scaleY(.76)',offset:.45},{opacity:1,transform:'translateY(-7px) scaleY(1.08)',offset:.68},end],
 cable:[{opacity:0,transform:`translate(${sign*110}px,${sign*95}px) rotate(${sign*95}deg)`},{opacity:1,transform:`translate(${-sign*38}px,${sign*32}px) rotate(${-sign*35}deg)`,offset:.4},{opacity:1,transform:`translate(${sign*12}px,${-sign*14}px) rotate(${sign*12}deg)`,offset:.73},end],
 mouse:[{opacity:0,transform:'translate(90px,-20px)'},{opacity:1,transform:'translate(-12px,6px)',offset:.7},end],
 travel:[{opacity:0,transform:'translate(220px,-80px) rotate(15deg)'},{opacity:1,transform:'translate(-10px,12px) rotate(-3deg)',offset:.72},end],
 water:[{opacity:0,transform:'translateY(65px) rotate(-8deg)'},{opacity:1,transform:'translateY(-18px) rotate(5deg)',offset:.5},{opacity:1,transform:'translateY(9px) rotate(-2deg)',offset:.75},end],
 weight:[{opacity:0,transform:'translateY(-120px) scaleY(1.25)'},{opacity:1,transform:'translateY(16px) scaleY(.65)',offset:.64},{opacity:1,transform:'translateY(-9px) scaleY(1.1)',offset:.82},end],
 clock:[{opacity:0,transform:'rotate(-75deg) translateY(-40px)'},{opacity:1,transform:'rotate(8deg)',offset:.75},end],
 quartet:[{opacity:0,transform:'translateY(45px)'},{opacity:1,transform:'translateY(-24px)',offset:.4},{opacity:1,transform:'translateY(8px)',offset:.72},end],
 deadline:[{opacity:0,transform:'translateX(-260px) skewX(-18deg)'},{opacity:1,transform:'translateX(26px) skewX(8deg)',offset:.58},{opacity:1,transform:'translateX(-8px) skewX(-2deg)',offset:.8},end],
 light:[{opacity:0,transform:'translateY(20px) scale(.92)'},{opacity:.8,offset:.24},{opacity:.12,offset:.32},{opacity:1,offset:.45},{opacity:.55,offset:.51},end],
 snail:[{opacity:0,transform:'translate(-85px,45px) rotate(-130deg) scale(.6)'},{opacity:1,transform:'translate(-25px,-15px) rotate(22deg) scale(.9)',offset:.65},end]
 };return recipes[kind];
}
// Position each glyph using the original SVG's own text metrics. The unchanged
// source text is restored at the final endpoint, retaining kerning and ligatures.
const finalText=[];
function animateLetters(text,kind,baseDelay){
 const spans=[...text.querySelectorAll('tspan')].filter(t=>!t.querySelector('tspan'));
 if(!spans.length)return false;
 const group=document.createElementNS('http://www.w3.org/2000/svg','g');
 if(text.hasAttribute('transform'))group.setAttribute('transform',text.getAttribute('transform'));
 let index=0;
 for(const span of spans){const chars=Array.from(span.textContent),n=span.getNumberOfChars();
  for(let j=0;j<Math.min(n,chars.length);j++){const char=chars[j];if(/\s/.test(char))continue;const position=span.getStartPositionOfChar(j),glyph=text.cloneNode(false);glyph.removeAttribute('id');glyph.removeAttribute('transform');glyph.setAttribute('x',position.x);glyph.setAttribute('y',position.y);for(const attr of span.attributes)if(!['x','y','dx','dy','id'].includes(attr.name))glyph.setAttributeNS(attr.namespaceURI,attr.name,attr.value);glyph.textContent=char;group.append(glyph);index++;}
 }
 if(!index)return false;
 text.parentNode.insertBefore(group,text);text.style.visibility='hidden';
 [...group.children].forEach((glyph,i)=>{const delay=baseDelay+(kind==='piano'?i*65:kind==='snail'?i*68:kind==='cable'?i*35:kind==='quartet'?(i%4)*155+Math.floor(i/4)*30:i*24);animateLayer(glyph,letterMotion(kind,i),{delay,duration:kind==='snail'?1900:kind==='cable'?2000:kind==='piano'?680:1200,easing:kind==='clock'?'steps(8,end)':'cubic-bezier(.22,1,.36,1)'});});
 finalText.push({source:text,group});return true;
}
function prepareAnimated(index){
 pause();layerAnimations.forEach(a=>a.cancel());layerAnimations=[];finalText.length=0;animatedIndex=index;
 const b=banners[index],theme=themes[b.id],svg=bannerSVG(b,'animated');$('#animated-banner-stage').replaceChildren(svg);svg.dataset.motion=theme.kind;
 const root=svg.querySelector(':scope>g');let textIndex=0;
 [...root.children].forEach(el=>{const name=el.dataset.layer||'',tag=el.tagName.toLowerCase(),logo=/BSSHOP|Group 1[123]/.test(name);
  if(logo){const motion=theme.kind==='cable'?[{opacity:0,transform:'translate(100px,180px) rotate(140deg) scale(.4)'},{opacity:1,transform:'translate(-50px,30px) rotate(-35deg)',offset:.55},{opacity:1,transform:'translate(12px,-12px) rotate(12deg)',offset:.8},{opacity:1,transform:'none'}]:letterMotion(theme.kind,0);animateLayer(el,motion,{delay:150,duration:theme.kind==='cable'?3000:1700});}
  else if(tag==='rect'&&/url\(/.test(el.getAttribute('fill')||'')){
   const moves={mouse:'translate(-14px,5px) scale(1.025)',cable:'rotate(-2deg) scale(1.06)',travel:'translateX(45px) scale(1.08)',water:'translateY(18px) rotate(-1deg) scale(1.04)',weight:'translateY(25px) scale(1.03)',piano:'translateX(-12px) scale(1.035)',clock:'rotate(-3deg) scale(1.06)',quartet:'translateY(12px) scale(1.035)',deadline:'translateX(-35px) scale(1.06)',light:'scale(1.02)',snail:'translateX(-25px) scale(1.025)'};animateLayer(el,[{transform:moves[theme.kind]},{transform:'none'}],{delay:0,duration:4800});
  }else if(tag==='text'||el.querySelector('text')){
   const texts=tag==='text'?[el]:[...el.querySelectorAll('text')];for(const t of texts){const delay=500+textIndex++*180;if(!animateLetters(t,theme.kind,delay))animateLayer(t,letterMotion(theme.kind,textIndex),{delay,duration:1600});}
  }
 });
 $('#animated-position').textContent=(index+1)+' / '+banners.length;$('#animation-theme').textContent=theme.name;$$('#animation-picker button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));seek(motionOff()?duration:0);
}
const originalSeek=seek;seek=function(time){originalSeek(time);const done=currentTime>=duration;finalText.forEach(({source,group})=>{source.style.visibility=done?'visible':'hidden';group.style.visibility=done?'hidden':'visible';});};
function tick(now){if(!playing)return;let time=now-startTime;if(time>=duration){if(loop){startTime=now;time=0;}else{seek(duration);pause();return;}}seek(time);raf=requestAnimationFrame(tick);}
play.addEventListener('click',()=>{manualUntil=Infinity;if(playing){pause();return;}if(currentTime>=duration)seek(0);playing=true;play.textContent='Pozastavit';play.setAttribute('aria-pressed','true');startTime=performance.now()-currentTime;raf=requestAnimationFrame(tick);});
progress.addEventListener('input',()=>{manualUntil=Infinity;pause();seek(Number(progress.value)/1000*duration);});$('#banner-original').addEventListener('click',()=>{manualUntil=Infinity;pause();seek(duration);});$('#banner-loop').addEventListener('click',()=>{loop=!loop;$('#banner-loop').setAttribute('aria-pressed',String(loop));});
const animationPicker=$('#animation-picker');banners.forEach((b,i)=>{const button=document.createElement('button');button.setAttribute('aria-label','Animovat: '+themes[b.id].copy);button.title=themes[b.id].name;button.append(bannerSVG(b,'animation-thumb'));button.addEventListener('click',()=>{manualUntil=Infinity;prepareAnimated(i);});animationPicker.append(button);});
reduce.addEventListener('change',()=>{if(reduce.matches){pause();seek(duration);}});
renderCarousel();renderLibrary();newFeed();document.fonts.ready.then(()=>{prepareAnimated(0);setupScrollChapters();});

function setupScrollChapters(){
 // Each chapter has its own composition and motion, while source artwork stays intact.
 const photoIntro=document.createElement('div');photoIntro.className='chapter-intro';photoIntro.append($('#fotky h1'),$('#fotky .section-note'));$('#fotky').prepend(photoIntro);
 const bannerIntro=document.createElement('div');bannerIntro.className='chapter-intro';bannerIntro.append($('#bannery .showcase-heading'),$('#bannery .carousel-controls'));$('#bannery').prepend(bannerIntro);
 const animationIntro=document.createElement('div');animationIntro.className='chapter-intro';animationIntro.append($('#animace .showcase-heading'),$('#animation-theme'));$('#animace').prepend(animationIntro);
 const chapters=[];for(const section of $$('.showcase-section')){const chapter=document.createElement('div'),pin=document.createElement('div');chapter.className='scroll-chapter';chapter.dataset.chapter=section.id;pin.className='chapter-pin';section.replaceWith(chapter);chapter.append(pin);pin.append(section);chapters.push({chapter,pin,section,p:0});}
 const logoSource=document.querySelector('#frame-23 [data-layer="Subtract"]'),flight=document.createElement('div');flight.className='scroll-flight';flight.setAttribute('aria-hidden','true');
 if(logoSource){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','420 400 360 280');svg.append(logoSource.cloneNode(true));flight.append(svg);$('#showcase').append(flight);}
  const worlds=[{category:'BSCOM',ids:['27','30','38'],accent:'#1ea5e3'},{category:'BSSHOP',ids:['10','11','12'],accent:'#e31e24'},{category:'Marketing',ids:['13','14','19'],accent:'#b8fb00'},{category:'Loxone',ids:['20','21','44'],accent:'#d8b26c'}];
 let worldIndex=0,worldManual=false;
 function openPhoto(photo){const image=document.createElement('img');image.src=photo.src;image.alt=photo.name;image.className='photo-detail-view';$('#banner-viewer-art').replaceChildren(image);viewer.setAttribute('aria-label','Detail fotografie: '+photo.name);viewer.showModal();}
 function photoButton(photo,className=''){const button=document.createElement('button');button.className=className;button.setAttribute('aria-label','Otevřít fotografii: '+photo.name);const img=document.createElement('img');img.src=photo.src;img.alt=photo.name;img.loading='lazy';button.append(img);button.addEventListener('click',()=>openPhoto(photo));return button;}
 worlds.forEach((world,i)=>{const scene=document.createElement('div');scene.className='color-scene';scene.style.setProperty('--world-accent',world.accent);scene.setAttribute('aria-label',world.category);world.ids.forEach(id=>scene.append(photoButton(photos.find(p=>p.id===id),'world-photo')));$('#color-stage').append(scene);});
 function showWorld(index){worldIndex=index;[...$('#color-stage').children].forEach((scene,i)=>{const d=i-index;scene.classList.toggle('active',d===0);scene.setAttribute('aria-hidden',String(d!==0));scene.style.transform=`translate3d(${d*65}px,${Math.abs(d)*25}px,${Math.abs(d)*-120}px) rotateY(${d*-12}deg)`;scene.style.opacity=d===0?'1':'0';scene.querySelectorAll('button').forEach(b=>b.tabIndex=d===0?0:-1);});$$('#world-filters button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));$('#world-position').textContent=(index+1)+' / '+worlds.length;}
 $$('#world-filters button').forEach((b,i)=>b.addEventListener('click',()=>{worldManual=true;showWorld(i);}));showWorld(0);
 photos.forEach(photo=>$('#photo-wall').append(photoButton(photo,'wall-photo')));
 $('#photo-wall').addEventListener('focusin',event=>{const button=event.target.closest('button');if(button){const viewport=$('.photo-wall-viewport'),left=button.offsetLeft,range=Math.max(0,$('#photo-wall').scrollWidth-viewport.clientWidth);$('#photo-wall').style.transform=`translateX(${-Math.min(range,Math.max(0,left-viewport.clientWidth/2))}px)`;}});

 const nav=$('.showcase-nav'),motionButton=document.createElement('button');motionButton.id='deck-motion';motionButton.textContent='Omezit pohyb';motionButton.setAttribute('aria-pressed','false');nav.append(motionButton);
 const meter=document.createElement('div');meter.className='deck-progress';meter.setAttribute('aria-hidden','true');nav.append(meter);
 let queued=false,lastAnimated=-1,activeId='',ready=false,lastTime=0;
 const clamp=v=>Math.max(0,Math.min(1,v));
 function measure(){const navHeight=nav.offsetHeight;document.documentElement.style.setProperty('--deck-nav',navHeight+'px');
  chapters.forEach(({section,chapter,pin})=>{const count=section.id==='bannery'?carouselItems.length:section.id==='animace'?banners.length:1;const screens=section.id==='bannery'?1+count*.48:section.id==='animace'?1+count*.82:section.id==='barevnost'?4.4:section.id==='galerie'?8:section.id==='fotky'?2.8:2;chapter.style.height=motionOff()?'auto':Math.round(innerHeight*screens)+'px';const available=innerHeight-navHeight-16;section.style.setProperty('--fit',String(Math.min(1,available/Math.max(1,section.offsetHeight))));});ready=true;schedule();
 }
 function update(now){queued=false;if(!ready||!document.body.classList.contains('showcase-open'))return;
  let unsettled=false;const dt=Math.min(50,now-(lastTime||now));lastTime=now;const smoothing=1-Math.exp(-dt/95),navHeight=nav.offsetHeight;
  const total=Math.max(1,$('#showcase').offsetHeight-innerHeight);meter.style.transform=`scaleX(${clamp(scrollY/total)})`;
  for(const c of chapters){const {chapter,section,pin}=c,r=chapter.getBoundingClientRect(),travel=chapter.offsetHeight-pin.offsetHeight,target=clamp((navHeight-r.top)/Math.max(1,travel));c.p=motionOff()?target:c.p+(target-c.p)*smoothing;if(Math.abs(c.p-target)>.0001)unsettled=true;else c.p=target;const p=c.p;
   if(motionOff()){section.style.opacity='1';continue;}
   const inside=r.top<=navHeight+innerHeight*.38&&r.bottom>=navHeight+innerHeight*.55;
   const enter=clamp((innerHeight-r.top)/(innerHeight*.8)),exit=clamp((r.bottom-navHeight)/(innerHeight*.7));section.style.opacity=String(Math.min(enter,exit));section.style.setProperty('--arrival',((1-enter)*85)+'px');section.style.setProperty('--depth',String(.96+.04*enter));section.style.setProperty('--section-tilt',((1-enter)*-5)+'deg');
   if(inside&&activeId!==section.id){activeId=section.id;document.body.dataset.deckChapter=activeId;$$('.showcase-nav a').forEach(a=>{if(a.hash==='#'+activeId)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');});}
   if(section.id==='fotky'){
    const layout=section.querySelector('.photo-layout'),reveal=clamp(p*4);layout.style.setProperty('--photo-reveal',reveal);
    section.querySelectorAll('.photo-example').forEach((photo,i)=>{const sign=i===1?1:-1,delay=i*.1,q=clamp((p-delay)*3.6);photo.style.transform=`translate3d(${(1-q)*sign*(i?110:45)}px,${(1-q)*(i?100:-45)+(p-.5)*(i%2?28:-22)}px,0) rotate(${(1-q)*sign*(i?11:5)}deg) scale(${.9+.1*q})`;photo.style.opacity=String(clamp(q*2));photo.style.clipPath=`inset(${(1-q)*16}% 0 0 0)`;const img=photo.querySelector('img');img.style.transform=`scale(${1.08-p*.06})`;});
   }
   if(section.id==='bannery'&&inside&&!carouselManual){const position=p*(carouselItems.length-1);carouselIndex=Math.round(position);carousel.classList.add('scroll-driven');updateCarousel(position);}else if(section.id==='bannery')carousel.classList.remove('scroll-driven');

   if(section.id==='barevnost'&&inside&&!worldManual){const index=Math.min(worlds.length-1,Math.floor(p*worlds.length));if(index!==worldIndex)showWorld(index);}
   if(section.id==='galerie'){const wall=$('#photo-wall'),viewport=$('.photo-wall-viewport'),range=Math.max(0,wall.scrollWidth-viewport.clientWidth);wall.style.transform=motionOff()?'none':`translate3d(${-p*range}px,0,0)`;}

   if(section.id==='feedy'){section.querySelectorAll('.feed-tile').forEach((tile,i)=>{const q=clamp((p*4.3-(i%3)*.12-Math.floor(i/3)*.13));tile.style.opacity=String(.25+.75*q);tile.style.transform=`translateY(${(1-q)*(45+(i%3)*15)}px) rotateX(${(1-q)*-12}deg)`;});}
   if(section.id==='animace'&&inside&&manualUntil!==Infinity){const t=p*banners.length,index=Math.min(banners.length-1,Math.floor(t)),fraction=index===banners.length-1&&p===1?1:t-index;if(index!==animatedIndex||lastAnimated!==index){prepareAnimated(index);lastAnimated=index;$('#animated-banner-stage').animate([{opacity:.1,transform:'translate(55px,12px) rotateY(-14deg) scale(.94)'},{opacity:1,transform:'none'}],{duration:650,easing:'cubic-bezier(.22,1,.36,1)'});}seek(clamp(fraction/.86)*duration);}
   if(section.id==='barevnost'&&logoSource){const f=clamp((p-.94)/.06),visible=f>0&&f<1&&inside;flight.classList.toggle('visible',visible);if(visible){flight.style.transform=`translate(-50%,-50%) rotate(${-20+f*28}deg) scale(${.08+Math.pow(f,3)*19})`;flight.style.opacity=String(Math.sin(f*Math.PI));}}
  }
  if(unsettled)schedule();
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(update);}}
 function releaseManual(){manualUntil=0;carouselManual=false;worldManual=false;}
 addEventListener('wheel',releaseManual,{passive:true});addEventListener('touchmove',releaseManual,{passive:true});addEventListener('keydown',e=>{if(['PageDown','PageUp','Home','End','ArrowDown','ArrowUp'].includes(e.key)&&!e.target.matches('input,button'))releaseManual();});addEventListener('scroll',schedule,{passive:true});addEventListener('resize',measure);
 new ResizeObserver(()=>{if(document.body.classList.contains('showcase-open'))measure();}).observe($('#showcase'));
 new MutationObserver(()=>{if(document.body.classList.contains('showcase-open')){measure();lastAnimated=-1;}}).observe(document.body,{attributes:true,attributeFilter:['class']});
 $('#banner-filters').addEventListener('click',measure);
 $$('.showcase-nav a').forEach(a=>a.addEventListener('click',e=>{const target=chapters.find(c=>'#'+c.section.id===a.hash);if(target){e.preventDefault();releaseManual();history.replaceState(null,'',a.hash);target.chapter.scrollIntoView({behavior:motionOff()?'instant':'smooth',block:'start'});}}));
 motionButton.addEventListener('click',()=>{const current=chapters.find(c=>c.section.id===activeId)||chapters[0],phase=current.p;const off=document.body.classList.toggle('user-reduced-motion');motionButton.setAttribute('aria-pressed',String(off));motionButton.textContent=off?'Zapnout pohyb':'Omezit pohyb';pause();if(off)seek(duration);measure();const top=current.chapter.getBoundingClientRect().top+scrollY-nav.offsetHeight;scrollTo({top:top+(off?0:phase*Math.max(0,current.chapter.offsetHeight-current.pin.offsetHeight)),behavior:'instant'});});reduce.addEventListener('change',measure);
 measure();
}

})();
