import { t } from '../web/i18n.mjs';
// Room coordinates match the 1024 × 512 top tile of rooms.png.
export function speaker(muted, invite = false) {
  const mark = muted
    ? 'M10 4h2v2h2V4h2v2h-2v2h2v2h-2V8h-2v2h-2V8h2V6h-2Z'
    : 'M10 4h1v1h1v4h-1v1h-1V8h1V6h-1ZM12 2h2v2h1v6h-1v2h-2v-1h1V9h1V5h-1V3h-1Z';
  return '<svg viewBox="0 0 16 14" aria-hidden="true" shape-rendering="crispEdges"><path d="M0 4h3V3h2V2h1V1h2v12H6v-1H5v-1H3v-1H0Z'+mark+'"/></svg>'+(invite?t('开启音效'):muted?t('音效关'):t('音效开'));
}

const TAU = 2*Math.PI;
const windows = [
  [233,248,3,5],[262,258,4,4],[293,232,3,5],[347,239,3,4],
  [421,268,4,5],[463,275,4,5],[498,269,3,4],[527,274,4,5],
  [611,282,4,5],[624,282,4,5],[658,285,3,5],[690,276,3,4],
  [746,299,4,6],[757,299,4,6],[778,299,4,6],[789,299,4,6]
];
const stars = [[252,119],[315,44],[352,59],[401,63],[489,47],[587,54],[661,47],[749,85],[788,123],[715,153],[301,149],[271,168],[624,177],[346,180],[738,66],[813,53]];
const sleep = ['0000000','0111110','1000001'];
const curious = ['0011100','0111110','1110011','1100011','1100011','0111110','0011100'];
const smile = ['0011100','0111110','1100011','1000001'];
const heart = ['0110110','1111111','1111111','0111110','0011100','0001000'];
const blink = ['1111111'];

function rect(c,x,y,w,h,color,alpha=1) {
  c.globalAlpha=alpha;
  c.fillStyle=color;
  c.fillRect(Math.round(x),Math.round(y),w,h);
}
function glow(c,x,y,r,color,alpha) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  rect(c,x-r,y-r,r*2,r*2,g,alpha);
}
function star(c,x,y,r,color,alpha) {
  rect(c,x-r,y,r*2+1,1,color,alpha);
  rect(c,x,y-r,1,r*2+1,color,alpha);
  if(r>2)rect(c,x-1,y-1,3,3,'#fff7c6',alpha);
}
function sprite(c,x,y,rows,color,size=1) {
  rows.forEach((row,j)=>[...row].forEach((cell,i)=>{
    if(cell!=='1')return;
    const left=Math.round(x+i*size),top=Math.round(y+j*size);
    rect(c,left,top,Math.round(x+(i+1)*size)-left,Math.round(y+(j+1)*size)-top,color);
  }));
}

// Behind each wisp, reconstruct the narrow strip of wall/sky from its two edges.
// Keep the original atlas untouched, and never read pixels in the animation loop.
function backdrop(image) {
  const base=document.createElement('canvas');
  base.width=1024;base.height=512;
  const c=base.getContext('2d',{willReadFrequently:true});
  c.drawImage(image,0,0);
  function strip(x,y,w,h,center,radius) {
    const patch=c.getImageData(x,y,w,h);
    const pixels=patch.data;
    for(let j=0;j<h;j++){
      const a=j*w*4, b=a+(w-1)*4;
      for(let i=1;i<w-1;i++){
        const mix=Math.min(1,Math.max(0,(radius+3-Math.abs(x+i-center(j+y)))/3));
        const noise=(i*67+j*73+i*j*11)%9-4;
        for(let k=0;k<3;k++){
          const idx=a+i*4+k;
          const newValue=pixels[a+k]+(pixels[b+k]-pixels[a+k])*i/(w-1)+noise;
          pixels[idx]+=mix*(newValue-pixels[idx]);
        }
      }
    }
    c.putImageData(patch,x,y);
  }
  strip(203,319,33,63,()=>219,13);
  strip(567,253,33,45,y=>574+(297-y)*.36,7);
  return base;
}

function steam(c,t,dark) {
  // Successive parcels follow the same rising plume at different ages.
  for(let wisp=0;wisp<2;wisp++){
    for(let j=0;j<38;j++){
      const u=((t/3050+j/38+wisp*.42)%1);
      const phase=t*.0018-u*10+wisp*(.4+u*.9);
      const x=218+wisp*3+(3+5*u)*Math.sin(phase)+2.7*u*Math.cos(phase*1.8);
      const y=382-u*63;
      const a=(1-u**1.5)*(.54+.19*Math.sin(u*13-t*.004+wisp))*(wisp ? .52 : .98);
      const width=3+Math.floor(u*4);
      rect(c,x-width/2,y,width,2,dark?'#b5c9ff':'#ffe3be',a);
      rect(c,x-width/2-2,y,width+4,2,'#fff5e1',a*.17);
    }
  }
  for(let i=0;i<30;i++){
    const u=(i/30+t/5200)%1;
    const x=574+u*17+Math.sin(u*9-t*.0014)*2.8;
    rect(c,x-2-u*5,298-u*44,5+Math.round(8*u),3,'#eab5fa',.43*(1-u**1.6));
  }
}

function skyline(c,t) {
  stars.forEach(([x,y],i)=>{
    const k=(.5+.5*Math.cos(t/(530+43*i)+i*35))**4;
    star(c,x,y,1+Math.round(2*k),i%3?'#fffde2':'#a9eaff',.17+.79*k);
    if(k>.45)glow(c,x,y,7,'#b5e0ff',.62*k);
  });
  const meteor=((t+13200)%21700)/1250;
  if(meteor<1){
    for(let j=0;j<23;j++){
      const u=meteor-j*.009;
      if(u<0)continue;
      const x=810-u*125,y=49+u*58;
      rect(c,x,y,2,1,'#dff9ff',Math.sin(Math.PI*meteor)*(1-j/23));
      if(j===0)star(c,x,y,2,'#fff4ca',Math.sin(Math.PI*meteor));
    }
  }
  windows.forEach(([x,y,w,h],i)=>{
    const k=Math.sin(t/(2100+i*149)+i*17);
    if(k>.86)rect(c,x,y,w,h,i%4?'#171e58':'#ffd883',Math.min(.9,(k-.86)*8));
  });
  // Small distant cloud banks move behind the nearer, detailed clouds.
  for(const [x,y,len,speed] of [[288,191,45,.00021],[728,156,52,.00014],[652,197,34,.00018]]){
    for(let i=0;i<len;i++){
      const h=Math.round((Math.sin(i*.37)+Math.sin(i*.71)*.45+2.3)*Math.sin(i/len*Math.PI)*1.6);
      if(h>0){
        const drift=Math.sin(t*speed+x)*23;
        const offset=Math.round(2*Math.sin(i*.16+speed*t));
        rect(c,x+i*2+drift,y-h+offset,2,h,'#a6b2ff',.13);
      }
    }
  }
}

// Calculate the unlit area once, preserving cool sky light and monitor reflections.
// Warm highlights have wider falloff than the lamp's central cone.
function nightLighting(base) {
  const unlit=document.createElement('canvas');
  unlit.width=495;unlit.height=512;
  const c=unlit.getContext('2d',{willReadFrequently:true});
  c.drawImage(base,0,0);
  const frame=c.getImageData(0,0,495,512);
  const clamp=x=>Math.max(0,Math.min(1,x));
  const falloff=x=>{const a=clamp(1-x);return a*a*(3-2*a)};
  for(let y=80;y<512;y++){
    for(let x=0;x<495;x++){
      const q=4*(y*495+x);
      const [r,g,b]=frame.data.subarray(q,q+3);
      const reach=falloff((Math.hypot(x-216,y-335)-52)/225);
      const warmth=clamp((r-b+14)/67);
      const sky=clamp((b-r)/32)*clamp((x-214)/15)*clamp((341-y)/16);
      const desk=clamp((y-391)/28)*falloff(Math.abs(x-175)/306);
      const direct=reach*(1-.88*sky);
      const gold=warmth*clamp((r-73)/94)*Math.max(reach,desk);
      const k=Math.max(direct*.84,desk*.57,gold*.97);
      frame.data[q]   = r*(1-.94*k);
      frame.data[q+1] = g*(1-.91*k);
      frame.data[q+2] = b*(1-.83*k)+k*16;
    }
  }
  c.putImageData(frame,0,0);
  glow(c,203,344,159,'#1a2765',.26);
  glow(c,380,367,82,'#4abffe',.10);
  return unlit;
}

function light(c,t,unlit) {
  if(unlit){
    c.globalAlpha=1;
    c.drawImage(unlit,0,0);
    return;
  }
  glow(c,212,296,93,'#ffb24a',.11+.025*Math.sin(t/800));
  for(let i=0;i<35;i++){
    const u=(i*.631+t/(6200+i*120))%1;
    const x=210+((i*37)%89-43)*(.8+u*.4)+4*Math.sin(t/1220+i);
    rect(c,x,295+u*79,i%5?1:2,2,'#fff3ac',.69*Math.sin(Math.PI*u)**2);
  }
}

function robot(c,t,state,still) {
  const joy=t<state.heartUntil, blinking=t<state.blinkUntil; if(still)t=0;
  const eyes=joy?heart:blinking?blink:state.look?curious:(t%13900>12100?sleep:smile);
  rect(c,673,370,31,14,'#041511');
  const ink=joy?'#ff84a0':'#c2ff41';
  for(const x of [674,691]){
    glow(c,x+5,377,10,ink,.18);
    const offset=state.look&&!joy?state.lookX:0;
    sprite(c,x+offset,377-Math.floor(eyes.length*.75),eyes,ink,1.5);
  }
  const pulse=(1+Math.sin(t/421))/2;
  glow(c,691,343,14+6*pulse,'#ffbd33',.2+.56*pulse);
  star(c,691,343,3+Math.floor(pulse*6),'#fff6ba',.55+pulse*.45);
  for(let i=0;i<4;i++){
    const u=(t/(joy?960:3600)+i*.24)%1;
    star(c,691+(i%2?1:-1)*(4+u*15),343-u*20,i%2?1:2,'#ffe68f',Math.sin(Math.PI*u)**3*(joy?1:.79));
  }
}

function cat(c,img,t,state,still) {
  const awake=t<state.wakeUntil; if(still)t=3950;
  const breath=awake?2:Math.round(1.25-1.25*Math.cos(TAU*t/3950));
  c.globalAlpha=1;
  // Lift the shoulder with the belly resting on the desk. The head stays still.
  if(breath){
    c.save();c.beginPath();
    c.moveTo(565,381);c.lineTo(625,378);c.lineTo(632,405);
    c.lineTo(619,415);c.lineTo(589,416);c.lineTo(585,394);c.closePath();c.clip();
    c.drawImage(img,563,375,71,44,563,375-breath,71,44);c.restore();
  }
  if(awake||t%10300<230){
    // Two frames for the ear tufts.
    sprite(c,546,386,['110000','111100','111111','111110','011100'],'#ffbf62',1.65);
    sprite(c,548,389,['11000','11110','11100','01000'],'#b54016',1.5);
  }
  if(!awake)return;
  rect(c,547,410,10,4,'#ed9a46');
  rect(c,565,411,12,4,'#f59a43');
  for(const x of [548,568]){
    rect(c,x,411,8,1,'#623110');
    rect(c,x+1,409,6,7,'#462210');rect(c,x+2,409,4,6,'#231814');
    rect(c,x+2,409,2,2,'#fff6c6');
  }
  const u=Math.min(1,(state.wakeUntil-t)/1800);
  if(u>.14)sprite(c,557,365+u*10,['01100110','11111111','11111111','01111110','00111100','00011000'],'#ff9b99',1.55);
}

function leaves(c,t) {
  // New terminal leaves on the two vines, articulated around their stems.
  for(const [x,y,sign] of [[172,228,1],[889,189,-1],[907,461,1]]){
    const sway=Math.round(2.2*Math.sin(t/1320+x));
    for(let i=0;i<10;i++){
      const dx=Math.round(sway*i/9);
      rect(c,x+dx,y+i,1,2,'#59602b');
      if(i===4||i===9){
        const dir=i===4?sign:-sign;
        for(let j=0;j<7;j++){
          const z=x+dx+j*dir;
          rect(c,z,y+i+j/2,2,Math.min(j+2,8-j)+1,'#53651d');
          rect(c,z,y+i+j/2,2,1,'#b8bb45');
        }
      }
    }
  }
}

export function mountIntro(scene,bar,image,sound) {
  const abort=new AbortController();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;canvas.setAttribute('aria-hidden','true');
  scene.querySelector('.art').after(canvas);
  const c=canvas.getContext('2d');
  c.imageSmoothingEnabled=false;
  const state={lamp:true,blinkUntil:0,heartUntil:0,look:false,lookX:0,wakeUntil:0};
  const now=()=>performance.now()-start;
  const start=performance.now();
  let base,night,raf=0,last=-100,nextBlink=2100,hover=false,hoverAt=0;
  const terminal=scene.querySelector('.tiny');
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal:abort.signal});
  const prop=(name,left,top,width,height,activate)=>{
    const el=document.createElement('button');
    el.type='button';el.className='prop';el.setAttribute('aria-label',name);
    Object.assign(el.style,{left:left/10.24+'cqw',top:top/10.24+'cqw',width:width/10.24+'cqw',height:height/10.24+'cqw'});
    on(el,'click',()=>{activate(el);render(true)});
    scene.append(el);
    return el;
  };
  const lamp=prop(t('台灯'),155,234,97,69,el=>{
    state.lamp=!state.lamp;
    el.setAttribute('aria-pressed',String(state.lamp));
    sound(state.lamp?[523,784]:[392,262]);
  });
  lamp.setAttribute('aria-pressed','true');
  prop(t('摸摸橘猫'),540,380,95,54,()=>{
    state.wakeUntil=now()+2050;
    sound([587,698,659]);
  });
  const bot=prop(t('和机器人打招呼'),655,333,73,103,()=>{
    state.heartUntil=now()+1150;
    state.blinkUntil=state.heartUntil+120;
    sound([659,988,1318,988]);
  });
  on(bot,'pointermove',e=>{
    const bounds=bot.getBoundingClientRect();
    state.lookX=Math.round(((e.clientX-bounds.left)/bounds.width-.5)*3);
  });
  for(const event of ['pointerenter','focus','pointerleave','blur']){
    const active=event==='pointerenter'||event==='focus';
    on(bot,event,()=>{state.look=active;render(true)});
    for(const el of [scene.querySelector('.go'),bar.querySelector('[data-action=start]')]){
      on(el,event,()=>{hover=active;hoverAt=now();render(true)});
    }
  }
  function render(force=false){
    const time=now();
    if(!force&&time-last<1000/24)return;
    last=time;
    const t=reduce.matches?0:time;
    const phase=t%17000;
    let line='> READY';
    if(phase>=10800&&phase<13400)line=phase<12300?'> git status':'> OK';
    if(hover)line='> PRESS ENTER';
    const label=hover&&!reduce.matches?line.slice(0,2+Math.floor((time-hoverAt)/38)):line;
    if(terminal.textContent!==label)terminal.textContent=label;
    if(!base)return;
    if(time>nextBlink&&!reduce.matches){
      state.blinkUntil=time+145;
      nextBlink=time+2800+Math.random()*4200;
    }
    c.globalAlpha=1;
    c.drawImage(base,0,0);
    if(!state.lamp)night??=nightLighting(base);
    light(c,t,state.lamp?null:night);
    skyline(c,t);
    steam(c,t,!state.lamp);
    leaves(c,t);
    cat(c,base,time,state,reduce.matches);
    robot(c,time,state,reduce.matches);
  }
  function loop(){
    if(abort.signal.aborted)return;
    render();
    if(!reduce.matches||now()<Math.max(state.wakeUntil,state.blinkUntil)+100)raf=requestAnimationFrame(loop);
    else raf=0;
  }
  function refresh(){
    cancelAnimationFrame(raf);
    render(true);
    raf=requestAnimationFrame(loop);
  }
  on(reduce,'change',refresh);
  on(scene,'click',()=>{if(reduce.matches)refresh()});
  function ready(){
    if(abort.signal.aborted)return;
    base=backdrop(image);refresh();
  }
  if(image.naturalWidth)ready();else on(image,'load',ready);
  return ()=>{abort.abort();cancelAnimationFrame(raf)};
}
