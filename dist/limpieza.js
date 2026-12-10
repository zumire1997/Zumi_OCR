'use strict';
window.ZumiClean=function({state,$,page,checkpoint,render,renderOverlay,changed,tell,runTask,isBusy,isCancelled,setMode,selectedBoxes,releaseOCR}){
 const NS='http://www.w3.org/2000/svg';let draft=null,draftPage='',drawing=null,preview=null;const decoded=new Map();
 const uid=()=>globalThis.crypto?.randomUUID?.()||'clean'+Date.now()+Math.random();
 function svg(tag,attrs){const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;}
 function shapePath(ctx,e){ctx.beginPath();if(e.shape==='ellipse')ctx.ellipse(e.x+e.w/2,e.y+e.h/2,e.w/2,e.h/2,0,0,Math.PI*2);else if(e.shape==='brush'){ctx.lineWidth=e.size;ctx.lineCap=ctx.lineJoin='round';const pts=e.points;ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);if(pts.length===1)ctx.lineTo(pts[0][0]+.01,pts[0][1]);}else ctx.rect(e.x,e.y,e.w,e.h);}
 function drawShape(ctx,e,color){ctx.fillStyle=ctx.strokeStyle=color;shapePath(ctx,e);e.shape==='brush'?ctx.stroke():ctx.fill();}
 function shapeSVG(e,color,extra={}){
  const attrs={fill:color,'pointer-events':'none',...extra};
  if(e.shape==='ellipse')return svg('ellipse',{cx:e.x+e.w/2,cy:e.y+e.h/2,rx:e.w/2,ry:e.h/2,...attrs});
  if(e.shape==='brush')return svg('path',{d:e.points.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ')+' l .01 0',...attrs,fill:'none',stroke:color,'stroke-width':e.size,'stroke-linecap':'round','stroke-linejoin':'round'});
  return svg('rect',{x:e.x,y:e.y,width:e.w,height:e.h,...attrs});
 }
 function resetDraft(){draft=null;drawing=null;draftPage=page()?.id||'';}
 function refresh(){if(draftPage!==page()?.id)resetDraft();const p=page();$('cleanSummary').textContent=p?.blob?(p.cleanEdits?.length||0)+' cambios · '+p.filename:'Carga una imagen para limpiar.';const locked=isBusy()||!p?.blob;$('fillClean').disabled=$('aiClean').disabled=locked||!draft;$('clearCleanMask').disabled=locked||!draft;$('resetCleanPage').disabled=locked||!p?.cleanEdits?.length;$('cleanFromBox').disabled=locked||selectedBoxes().length!==1;$('stage').classList.toggle('cleaning',state.mode==='clean');}
 function overlay(s,p){if(draftPage!==p.id)resetDraft();for(const e of p.cleanEdits||[]){s.append(e.kind==='ai'?svg('image',{x:e.x,y:e.y,width:e.w,height:e.h,href:e.dataURL,'pointer-events':'none'}):shapeSVG(e,e.color));}
  if(draft&&state.mode==='clean')s.append(shapeSVG(draft,'#ff45996b',{stroke:'#ff5caa','stroke-width':1/state.zoom,'stroke-dasharray':String(5/state.zoom)}));
 }
 function point(e){const r=$('overlay').getBoundingClientRect(),p=page();return [Math.max(0,Math.min(p.width,(e.clientX-r.left)/state.zoom)),Math.max(0,Math.min(p.height,(e.clientY-r.top)/state.zoom))];}
 function bounds(points,size,p){const x=Math.max(0,Math.floor(Math.min(...points.map(a=>a[0]))-size/2)),y=Math.max(0,Math.floor(Math.min(...points.map(a=>a[1]))-size/2));return{x,y,w:Math.min(p.width-x,Math.ceil(Math.max(...points.map(a=>a[0]))+size/2-x)),h:Math.min(p.height-y,Math.ceil(Math.max(...points.map(a=>a[1]))+size/2-y))};}
 const el=$('overlay');
 function rgbToHex(r,g,b){return '#'+[r,g,b].map(n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,'0')).join('');}
 function computeBubblePatch(d,W,H,px,py,tol){
  const sx=Math.max(0,Math.min(W-1,Math.round(px))),sy=Math.max(0,Math.min(H-1,Math.round(py)));
  let sr=0,sg=0,sb=0,sc=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const nx=sx+dx,ny=sy+dy;if(nx<0||nx>=W||ny<0||ny>=H)continue;
   const o=(ny*W+nx)*4;sr+=d[o];sg+=d[o+1];sb+=d[o+2];sc++;
  }
  sr=Math.round(sr/sc);sg=Math.round(sg/sc);sb=Math.round(sb/sc);
  const tolSq=tol*tol*3;
  const visited=new Uint8Array(W*H);
  const maxPixels=Math.min(2500000,Math.floor(W*H*0.38));
  const queue=new Int32Array(maxPixels+4);
  let head=0,tail=0;
  const startIdx=sy*W+sx;
  visited[startIdx]=1;queue[tail++]=startIdx;
  let minX=sx,maxX=sx,minY=sy,maxY=sy,count=0;
  while(head<tail){
   const idx=queue[head++];count++;
   if(count>maxPixels)return {error:'open'};
   const x=idx%W,y=(idx-x)/W;
   if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
   if(x>0){const ni=idx-1;if(!visited[ni]){const o=ni*4,dr=d[o]-sr,dg=d[o+1]-sg,db=d[o+2]-sb;if(dr*dr+dg*dg+db*db<=tolSq){visited[ni]=1;queue[tail++]=ni;}}}
   if(x+1<W){const ni=idx+1;if(!visited[ni]){const o=ni*4,dr=d[o]-sr,dg=d[o+1]-sg,db=d[o+2]-sb;if(dr*dr+dg*dg+db*db<=tolSq){visited[ni]=1;queue[tail++]=ni;}}}
   if(y>0){const ni=idx-W;if(!visited[ni]){const o=ni*4,dr=d[o]-sr,dg=d[o+1]-sg,db=d[o+2]-sb;if(dr*dr+dg*dg+db*db<=tolSq){visited[ni]=1;queue[tail++]=ni;}}}
   if(y+1<H){const ni=idx+W;if(!visited[ni]){const o=ni*4,dr=d[o]-sr,dg=d[o+1]-sg,db=d[o+2]-sb;if(dr*dr+dg*dg+db*db<=tolSq){visited[ni]=1;queue[tail++]=ni;}}}
  }
  const bw=maxX-minX+1,bh=maxY-minY+1;
  if(bw<8||bh<8)return {error:'small'};
  const pw=bw+2,ph=bh+2;
  const outside=new Uint8Array(pw*ph);
  const q2=new Int32Array(pw*ph);
  let h2=0,t2=0;
  outside[0]=1;q2[t2++]=0;
  while(h2<t2){
   const ci=q2[h2++],cx=ci%pw,cy=(ci-cx)/pw;
   const nbrs=[[cx-1,cy],[cx+1,cy],[cx,cy-1],[cx,cy+1]];
   for(const [nx,ny] of nbrs){
    if(nx<0||nx>=pw||ny<0||ny>=ph)continue;
    const ni=ny*pw+nx;if(outside[ni])continue;
    const gx=minX+nx-1,gy=minY+ny-1;
    if(gx>=minX&&gx<=maxX&&gy>=minY&&gy<=maxY&&visited[gy*W+gx])continue;
    outside[ni]=1;q2[t2++]=ni;
   }
  }
  const mask=new Uint8Array(bw*bh);
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)if(!outside[(y+1)*pw+(x+1)])mask[y*bw+x]=1;
  const eroded=new Uint8Array(bw*bh),doErode=bw>18&&bh>18;
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
   const i=y*bw+x;if(!mask[i])continue;
   if(!doErode){eroded[i]=1;continue;}
   if(x>0&&x+1<bw&&y>0&&y+1<bh&&mask[i-1]&&mask[i+1]&&mask[i-bw]&&mask[i+bw])eroded[i]=1;
  }
  const patch=canvas(bw,bh),pctx=patch.getContext('2d'),pImg=pctx.createImageData(bw,bh),pd=pImg.data;
  for(let i=0;i<bw*bh;i++){if(!eroded[i])continue;const o=i*4;pd[o]=sr;pd[o+1]=sg;pd[o+2]=sb;pd[o+3]=255;}
  pctx.putImageData(pImg,0,0);
  const dataURL=patch.toDataURL('image/png');
  patch.width=patch.height=0;
  return {edit:{kind:'ai',x:minX,y:minY,w:bw,h:bh,dataURL}};
 }
 async function cleanClosedBubble(px,py){
  const p=page();if(!p?.blob||isBusy())return;
  const tol=Math.max(5,Math.min(100,Number($('cleanTolerance')?.value)||36));
  const full=await compose(p);
  try{
   const W=full.width,H=full.height,d=full.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;
   const res=computeBubblePatch(d,W,H,px,py,tol);
   if(res.error==='open')return tell('Este globo o cuadro parece abierto (se escapó al fondo). Baja la tolerancia o usa Rectángulo / Pincel.');
   if(res.error==='small')return tell('Zona muy pequeña. Haz clic sobre el fondo limpio dentro del globo (no sobre una letra).');
   apply(res.edit);
   tell('Globo limpiado con 1 clic (Ctrl+Z para deshacer).');
  }finally{full.width=full.height=0;}
 }
 async function sampleColorAt(px,py){
  const p=page();if(!p?.blob||isBusy())return;
  const full=await compose(p);
  try{
   const x=Math.max(0,Math.min(full.width-1,Math.round(px))),y=Math.max(0,Math.min(full.height-1,Math.round(py)));
   const pxData=full.getContext('2d',{willReadFrequently:true}).getImageData(x,y,1,1).data;
   const hex=rgbToHex(pxData[0],pxData[1],pxData[2]);
   $('cleanColor').value=hex;
   $('cleanShape').value='rect';syncCleanShapeUI();refresh();
   tell('Color copiado: '+hex.toUpperCase());
  }finally{full.width=full.height=0;}
 }
 function erasePatchAt(px,py){
  const p=page();if(!p?.cleanEdits?.length||isBusy())return;
  for(let i=p.cleanEdits.length-1;i>=0;i--){
   const e=p.cleanEdits[i];
   if(px>=e.x&&px<=e.x+e.w&&py>=e.y&&py<=e.y+e.h){
    checkpoint();
    p.cleanEdits=p.cleanEdits.filter((_,idx)=>idx!==i);
    render();changed();
    tell('Parche de limpieza eliminado (Ctrl+Z para deshacer).');
    return;
   }
  }
  tell('No hay ningún parche de limpieza en ese punto.');
 }
 async function cleanAllPageBubbles(){
  const p=page();if(!p?.blob||isBusy())return;
  if(!p.boxes?.length)return tell('Esta página no tiene cajas OCR todavía. Escanea la página primero.');
  const tol=Math.max(5,Math.min(100,Number($('cleanTolerance')?.value)||36));
  const full=await compose(p);
  try{
   const W=full.width,H=full.height,d=full.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;
   const newEdits=[];let skipped=0;
   const covered=new Set();
   for(const b of p.boxes){
    const probes=[
     [b.x+3,b.y+3],[b.x+b.w-3,b.y+3],[b.x+3,b.y+b.h-3],[b.x+b.w-3,b.y+b.h-3],
     [b.x-4,b.y+b.h/2],[b.x+b.w+4,b.y+b.h/2]
    ];
    let done=false;
    for(const [qx,qy] of probes){
     if(qx<0||qx>=W||qy<0||qy>=H)continue;
     const o=(Math.round(qy)*W+Math.round(qx))*4;
     const lum=0.299*d[o]+0.587*d[o+1]+0.114*d[o+2];
     if(lum<160)continue;
     const res=computeBubblePatch(d,W,H,qx,qy,tol);
     if(res.edit){
      const key=res.edit.x+','+res.edit.y+','+res.edit.w+','+res.edit.h;
      if(!covered.has(key)){covered.add(key);newEdits.push({...res.edit,id:uid()});}
      done=true;break;
     }
    }
    if(!done)skipped++;
   }
   if(!newEdits.length)return tell('No se detectaron globos cerrados claros en las cajas de esta página.');
   checkpoint();
   p.cleanEdits=[...(p.cleanEdits||[]),...newEdits];
   resetDraft();render();changed();
   tell(newEdits.length+' '+(newEdits.length===1?'globo cerrado limpiado':'globos cerrados limpiados')+(skipped?' ('+skipped+' abiertos/complejos omitidos)':'')+'. Ctrl+Z deshace todo.');
  }finally{full.width=full.height=0;}
 }
 el.addEventListener('pointerdown',e=>{if(state.mode!=='clean')return;if(window.ZumiTouch?.shouldIgnoreDraw(e))return;e.stopImmediatePropagation();if(isBusy()||!page()?.blob||e.button!==0)return;e.preventDefault();resetDraft();const start=point(e),shape=$('cleanShape').value;if(shape==='bubble'){cleanClosedBubble(start[0],start[1]);return;}if(shape==='eyedropper'){sampleColorAt(start[0],start[1]);return;}if(shape==='eraser'){erasePatchAt(start[0],start[1]);return;}drawing={id:e.pointerId,start};draft={kind:'fill',shape,x:start[0],y:start[1],w:0,h:0};if(shape==='brush')Object.assign(draft,{points:[start],size:Math.max(2,Math.min(200,Number($('cleanBrushSize').value)||24)),...bounds([start],Number($('cleanBrushSize').value)||24,page())});el.setPointerCapture(e.pointerId);renderOverlay();refresh();},true);
 el.addEventListener('pointermove',e=>{if(state.mode!=='clean')return;e.stopImmediatePropagation();if(!drawing||drawing.id!==e.pointerId)return;e.preventDefault();const pos=point(e),start=drawing.start;if(draft.shape==='brush'){const last=draft.points.at(-1);if(Math.hypot(pos[0]-last[0],pos[1]-last[1])<1)return;if(draft.points.length<5000)draft.points.push(pos);Object.assign(draft,bounds(draft.points,draft.size,page()));}else Object.assign(draft,{x:Math.floor(Math.min(start[0],pos[0])),y:Math.floor(Math.min(start[1],pos[1])),w:Math.ceil(Math.abs(pos[0]-start[0])),h:Math.ceil(Math.abs(pos[1]-start[1]))});renderOverlay();},true);
 function finish(e){if(state.mode!=='clean')return;e.stopImmediatePropagation();if(!drawing||drawing.id!==e.pointerId)return;drawing=null;if(e.type==='pointercancel'||draft.w<2||draft.h<2)draft=null;renderOverlay();refresh();}
 el.addEventListener('pointerup',finish,true);el.addEventListener('pointercancel',finish,true);
 window.ZumiCleanCancel=()=>{if(drawing){drawing=null;draft=null;renderOverlay();refresh();}};
 if($('markClean'))$('markClean').onclick=()=>{setMode('clean');tell('Marca en la imagen la zona que quieres rellenar o limpiar.');};
 function syncCleanShapeUI(){
  const v=$('cleanShape').value;
  $('brushSizeLabel').hidden=v!=='brush';
  if($('cleanToleranceLabel'))$('cleanToleranceLabel').hidden=v!=='bubble';
  if($('bubbleCleanMode'))$('bubbleCleanMode').classList.toggle('active',v==='bubble'&&state.mode==='clean');
 }
 $('cleanShape').onchange=()=>{syncCleanShapeUI();resetDraft();setMode('clean');renderOverlay();refresh();if($('cleanShape').value==='bubble')tell('Haz 1 clic sobre el fondo blanco/sólido dentro de un globo o cuadro cerrado.');};
 if($('bubbleCleanMode'))$('bubbleCleanMode').onclick=()=>{$('cleanShape').value='bubble';syncCleanShapeUI();resetDraft();setMode('clean');renderOverlay();refresh();tell('Modo 1 clic activo: haz clic dentro de cualquier globo o cuadro cerrado para limpiarlo.');};
 if($('eyedropperClean'))$('eyedropperClean').onclick=()=>{$('cleanShape').value='eyedropper';syncCleanShapeUI();resetDraft();setMode('clean');renderOverlay();refresh();tell('Cuentagotas activo (I): haz clic en cualquier color de la imagen.');};
 if($('eraserClean'))$('eraserClean').onclick=()=>{$('cleanShape').value='eraser';syncCleanShapeUI();resetDraft();setMode('clean');renderOverlay();refresh();tell('Borrador de parches activo: haz clic sobre cualquier limpieza previa para quitarla.');};
 if($('cleanAllBubbles'))$('cleanAllBubbles').onclick=cleanAllPageBubbles;
 $('cleanFromBox').onclick=()=>{const b=selectedBoxes()[0];if(!b)return;draftPage=page().id;draft={kind:'fill',shape:$('cleanShape').value==='ellipse'?'ellipse':'rect',x:b.x,y:b.y,w:b.w,h:b.h};setMode('clean');renderOverlay();refresh();};
 $('clearCleanMask').onclick=()=>{resetDraft();renderOverlay();refresh();};
 function apply(edit){const p=page();if(!p?.blob||isBusy())return;checkpoint();p.cleanEdits=[...(p.cleanEdits||[]),{...edit,id:uid()}];resetDraft();render();changed();}
 $('fillClean').onclick=()=>{if(draft)apply({...draft,color:$('cleanColor').value});};
 $('resetCleanPage').onclick=()=>{if(isBusy()||!page()?.cleanEdits?.length)return;checkpoint();page().cleanEdits=[];resetDraft();render();changed();tell('Limpieza de esta página restaurada. Puedes deshacer este cambio.');};
 async function image(dataURL){let im=decoded.get(dataURL);if(!im){im=new Image();im.src=dataURL;await im.decode();decoded.set(dataURL,im);if(decoded.size>20)decoded.delete(decoded.keys().next().value);}return im;}
 async function compose(p,region={x:0,y:0,w:p.width,h:p.height}){
  if(!p?.blob||!p.image)throw Error('Falta la imagen original de '+p.filename+'.');
  const c=document.createElement('canvas');c.width=region.w;c.height=region.h;const ctx=c.getContext('2d',{willReadFrequently:true});
  try{if(!ctx)throw Error('La página supera el tamaño de imagen admitido por el dispositivo.');ctx.drawImage(p.image,region.x,region.y,region.w,region.h,0,0,region.w,region.h);ctx.save();ctx.translate(-region.x,-region.y);
   for(const e of p.cleanEdits||[]){if(e.x+e.w<region.x||e.y+e.h<region.y||e.x>region.x+region.w||e.y>region.y+region.h)continue;if(e.kind==='ai')ctx.drawImage(await image(e.dataURL),e.x,e.y,e.w,e.h);else drawShape(ctx,e,e.color);}ctx.restore();return c;
  }catch(e){c.width=c.height=0;throw e;}
 }
 function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
 function histMedian(hist,total){
  let acc=0,half=(total+1)>>1;
  for(let v=0;v<256;v++){acc+=hist[v];if(acc>=half)return v;}
  return 255;
 }
 function buildSmartMask(before,region,mask,pageW,pageH,lamaScale){
  const rw=region.w,rh=region.h;
  const mScale=Math.min(1,640/Math.max(rw,rh));
  const mw=Math.max(1,Math.round(rw*mScale)),mh=Math.max(1,Math.round(rh*mScale)),N=mw*mh;
  const workImg=canvas(mw,mh),workMask=canvas(mw,mh);
  let lamaCanvas=null,alphaCanvas=null;
  try{
   const wig=workImg.getContext('2d',{willReadFrequently:true});
   wig.drawImage(before,0,0,mw,mh);
   const img=wig.getImageData(0,0,mw,mh).data;
   const wmg=workMask.getContext('2d',{willReadFrequently:true});
   wmg.scale(mw/rw,mh/rh);wmg.translate(-region.x,-region.y);drawShape(wmg,mask,'white');
   const md=wmg.getImageData(0,0,mw,mh).data;
   const base=new Uint8Array(N),dist=new Int16Array(N);dist.fill(-1);
   const q=new Int32Array(N);let head=0,tail=0;
   for(let i=0;i<N;i++){if(md[i*4+3]>64){base[i]=1;dist[i]=0;q[tail++]=i;}}
   const isBrush=mask.shape==='brush';
   const brushPx=isBrush?Math.max(4,mask.size*mScale):12*mScale;
   const seedR=isBrush?Math.max(2,Math.min(5,Math.round(3*mScale))):Math.max(1,Math.round(2*mScale));
   const maxReach=isBrush?Math.max(36,Math.min(56,Math.round(Math.max(36,brushPx*2.2)))):Math.max(14,Math.min(26,Math.round(18*mScale)));
   const minLamaDilate=Math.ceil(3/(Math.max(0.1,lamaScale)/mScale));
   const dilateR=isBrush?Math.max(7,minLamaDilate,Math.min(13,Math.round(Math.max(8,brushPx*0.35)))):Math.max(4,minLamaDilate,Math.min(8,Math.round(5*mScale)));
   const ringMin=Math.max(6,seedR+3),ringMax=Math.max(ringMin+16,Math.min(36,ringMin+22));
   const maxDist=Math.max(maxReach+2,ringMax);
   while(head<tail){
    const idx=q[head++],d=dist[idx];if(d>=maxDist)continue;
    const nd=d+1,x=idx%mw,y=(idx-x)/mw;
    if(x>0&&dist[idx-1]===-1){dist[idx-1]=nd;q[tail++]=idx-1;}
    if(x+1<mw&&dist[idx+1]===-1){dist[idx+1]=nd;q[tail++]=idx+1;}
    if(y>0&&dist[idx-mw]===-1){dist[idx-mw]=nd;q[tail++]=idx-mw;}
    if(y+1<mh&&dist[idx+mw]===-1){dist[idx+mw]=nd;q[tail++]=idx+mw;}
   }
   const histR=new Uint32Array(256),histG=new Uint32Array(256),histB=new Uint32Array(256);
   let ringCount=0;
   for(let i=0;i<N;i++){
    if(dist[i]>=ringMin&&dist[i]<=ringMax){
     const o=i*4;histR[img[o]]++;histG[img[o+1]]++;histB[img[o+2]]++;ringCount++;
    }
   }
   let bgR=255,bgG=255,bgB=255,bgSpread=0;
   if(ringCount>0){
    bgR=histMedian(histR,ringCount);bgG=histMedian(histG,ringCount);bgB=histMedian(histB,ringCount);
    const histDev=new Uint32Array(256);
    for(let i=0;i<N;i++){
     if(dist[i]>=ringMin&&dist[i]<=ringMax){
      const o=i*4,dev=Math.min(255,Math.round((Math.abs(img[o]-bgR)+Math.abs(img[o+1]-bgG)+Math.abs(img[o+2]-bgB))/3));
      histDev[dev]++;
     }
    }
    bgSpread=histMedian(histDev,ringCount);
   }
   const uniformBg=bgSpread<24;
   const inkThresh3=Math.round((uniformBg?Math.max(34,bgSpread*2.6+22):Math.max(68,bgSpread*2.3+28))*3);
   const inkFollow3=Math.round(Math.max(24,(inkThresh3/3)*0.72)*3);
   const stepTol3=(uniformBg?68:34)*3;
   const seen=new Uint8Array(N),absorbed=new Uint8Array(N),cq=new Int32Array(N);
   const maxCompPx=Math.min(Math.floor(N*0.28),uniformBg?22000:4500);
   const edgeL=region.x<=0,edgeR=region.x+rw>=pageW,edgeT=region.y<=0,edgeB=region.y+rh>=pageH;
   for(let i=0;i<N;i++){
    if(dist[i]<0||dist[i]>seedR||seen[i])continue;
    const o0=i*4;
    if(Math.abs(img[o0]-bgR)+Math.abs(img[o0+1]-bgG)+Math.abs(img[o0+2]-bgB)<inkThresh3)continue;
    seen[i]=1;let cHead=0,cTail=0,escaped=false;cq[cTail++]=i;
    while(cHead<cTail){
     const ci=cq[cHead++],cx=ci%mw,cy=(ci-cx)/mw,co=ci*4,cr=img[co],cg=img[co+1],cb=img[co+2];
     for(let dy=-1;dy<=1;dy++){
      const ny=cy+dy;if(ny<0||ny>=mh)continue;
      const row=ny*mw;
      for(let dx=-1;dx<=1;dx++){
       if(!dx&&!dy)continue;
       const nx=cx+dx;if(nx<0||nx>=mw)continue;
       const ni=row+nx;if(seen[ni])continue;
       const no=ni*4,nr=img[no],ng=img[no+1],nb=img[no+2];
       if(Math.abs(nr-bgR)+Math.abs(ng-bgG)+Math.abs(nb-bgB)<inkFollow3)continue;
       if(Math.abs(nr-cr)+Math.abs(ng-cg)+Math.abs(nb-cb)>stepTol3)continue;
       const hitsInner=(nx<=1&&!edgeL)||(nx>=mw-2&&!edgeR)||(ny<=1&&!edgeT)||(ny>=mh-2&&!edgeB);
       if(hitsInner||dist[ni]<0||dist[ni]>maxReach||cTail>=maxCompPx){escaped=true;seen[ni]=1;continue;}
       seen[ni]=1;cq[cTail++]=ni;
      }
     }
    }
    if(!escaped){for(let k=0;k<cTail;k++)absorbed[cq[k]]=1;}
   }
   const INF=30000,ch=new Int16Array(N);
   for(let i=0;i<N;i++)ch[i]=(base[i]|absorbed[i])?0:INF;
   for(let y=0;y<mh;y++){
    const row=y*mw,prev=row-mw;
    for(let x=0;x<mw;x++){
     const i=row+x;let v=ch[i];if(!v)continue;
     if(x>0&&ch[i-1]+2<v)v=ch[i-1]+2;
     if(y>0){
      if(ch[prev+x]+2<v)v=ch[prev+x]+2;
      if(x>0&&ch[prev+x-1]+3<v)v=ch[prev+x-1]+3;
      if(x+1<mw&&ch[prev+x+1]+3<v)v=ch[prev+x+1]+3;
     }
     ch[i]=v;
    }
   }
   for(let y=mh-1;y>=0;y--){
    const row=y*mw,next=row+mw;
    for(let x=mw-1;x>=0;x--){
     const i=row+x;let v=ch[i];if(!v)continue;
     if(x+1<mw&&ch[i+1]+2<v)v=ch[i+1]+2;
     if(y+1<mh){
      if(ch[next+x]+2<v)v=ch[next+x]+2;
      if(x+1<mw&&ch[next+x+1]+3<v)v=ch[next+x+1]+3;
      if(x>0&&ch[next+x-1]+3<v)v=ch[next+x-1]+3;
     }
     ch[i]=v;
    }
   }
   const outer=dilateR*2,feather=Math.max(2,Math.min(4,Math.floor(dilateR/2))),inner=(dilateR-feather)*2,range=Math.max(1,outer-inner);
   lamaCanvas=canvas(mw,mh);const lg=lamaCanvas.getContext('2d'),lImg=lg.createImageData(mw,mh),ld=lImg.data;
   alphaCanvas=canvas(mw,mh);const ag=alphaCanvas.getContext('2d'),aImg=ag.createImageData(mw,mh),ad=aImg.data;
   for(let i=0;i<N;i++){
    const d=ch[i];if(d>outer)continue;
    const o=i*4;
    ld[o]=ld[o+1]=ld[o+2]=ld[o+3]=255;
    ad[o]=ad[o+1]=ad[o+2]=255;
    if(d<=inner)ad[o+3]=255;
    else{const t=1-(d-inner)/range;ad[o+3]=Math.round(255*t*t*(3-2*t));}
   }
   lg.putImageData(lImg,0,0);ag.putImageData(aImg,0,0);
   return {lamaCanvas,alphaCanvas};
  }finally{workImg.width=workImg.height=workMask.width=workMask.height=0;}
 }
 async function ai(){if(!draft||isBusy())return;if(!await ZumiLama.stored()){await modelStatus();$('lamaDialog').showModal();return;}
  const p=page(),mask=structuredClone(draft);await runTask(async()=>{await releaseOCR();if(isCancelled())return;
   const span=Math.max(mask.w,mask.h);
   const pad=span>380?64:Math.max(80,Math.min(136,Math.round(span*0.5)));
   const x=Math.max(0,mask.x-pad),y=Math.max(0,mask.y-pad),region={x,y,w:Math.min(p.width-x,mask.w+pad+(mask.x-x)),h:Math.min(p.height-y,mask.h+pad+(mask.y-y))};
   const scale=Math.min(1,512/Math.max(region.w,region.h)),sw=Math.max(1,Math.round(region.w*scale)),sh=Math.max(1,Math.round(region.h*scale)),w=Math.ceil(sw/64)*64,h=Math.ceil(sh/64)*64;
   let before,small,maskSmall,result,patch,previewAfter,smart;
   try{
    before=await compose(p,region);
    smart=buildSmartMask(before,region,mask,p.width,p.height,scale);
    small=canvas(w,h);const g=small.getContext('2d',{willReadFrequently:true});
    g.drawImage(before,0,0,sw,sh);
    if(w>sw)g.drawImage(before,region.w-1,0,1,region.h,sw,0,w-sw,sh);
    if(h>sh)g.drawImage(before,0,region.h-1,region.w,1,0,sh,sw,h-sh);
    if(w>sw&&h>sh)g.drawImage(before,region.w-1,region.h-1,1,1,sw,sh,w-sw,h-sh);
    maskSmall=canvas(w,h);const mg=maskSmall.getContext('2d',{willReadFrequently:true});
    mg.drawImage(smart.lamaCanvas,0,0,sw,sh);
    const mImg=mg.getImageData(0,0,w,h),mData=mImg.data;
    for(let i=0;i<mData.length;i+=4){const on=mData[i+3]>20;mData[i]=mData[i+1]=mData[i+2]=mData[i+3]=on?255:0;}
    const out=await ZumiLama.clean(g.getImageData(0,0,w,h),mImg,tell);if(isCancelled()||page()?.id!==p.id)return;
    result=canvas(w,h);result.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(out.pixels),w,h),0,0);
    patch=canvas(region.w,region.h);const pg=patch.getContext('2d');pg.drawImage(result,0,0,sw,sh,0,0,region.w,region.h);
    pg.globalCompositeOperation='destination-in';pg.drawImage(smart.alphaCanvas,0,0,region.w,region.h);
    previewAfter=canvas(region.w,region.h);previewAfter.getContext('2d').drawImage(before,0,0);previewAfter.getContext('2d').drawImage(patch,0,0);
    preview={pageId:p.id,edit:{kind:'ai',...region,dataURL:patch.toDataURL('image/png')}};
    $('cleanBefore').src=before.toDataURL('image/png');$('cleanAfter').src=previewAfter.toDataURL('image/png');$('cleanPreviewDialog').showModal();tell('Vista previa lista. Aplica la limpieza si el resultado te sirve.');
   }finally{for(const c of [before,small,maskSmall,result,patch,previewAfter,smart?.lamaCanvas,smart?.alphaCanvas])if(c)c.width=c.height=0;}
  });
 }
 $('aiClean').onclick=ai;
 $('applyCleanPreview').onclick=()=>{if(preview&&preview.pageId===page()?.id){const edit=preview.edit;$('cleanPreviewDialog').close();apply(edit);}else $('cleanPreviewDialog').close();};
 $('cleanPreviewDialog').addEventListener('close',()=>{preview=null;$('cleanBefore').removeAttribute('src');$('cleanAfter').removeAttribute('src');});
 async function modelStatus(){const has=Boolean(await ZumiLama.stored());$('lamaStatus').textContent=has?'Modelo disponible en este dispositivo.':'Modelo opcional: 206 MB. La limpieza se procesa en tu dispositivo.';$('forgetLama').disabled=!has;}
 $('setupLama').onclick=async()=>{await modelStatus();$('lamaDialog').showModal();};
 $('downloadLama').onclick=()=>{$('lamaDialog').close();runTask(async()=>{const saved=await ZumiLama.download(tell);tell(saved?'Manga LaMa listo. Marca una zona y pulsa Limpiar con IA.':'Modelo listo para esta sesión. No hubo espacio para recordarlo; puedes guardarlo como archivo .onnx.');});};
 $('openLama').onclick=()=>$('lamaInput').click();$('lamaInput').onchange=e=>{const file=e.target.files[0];e.target.value='';if(!file)return;$('lamaDialog').close();runTask(async()=>{const saved=await ZumiLama.install(file,tell);tell(saved?'Modelo guardado. Pulsa Limpiar con IA para usarlo.':'Modelo listo para esta sesión; no hubo espacio para guardarlo en el dispositivo.');});};
 $('forgetLama').onclick=async()=>{try{await ZumiLama.forget();await modelStatus();}catch(e){$('lamaStatus').textContent=e.message;}};
 document.querySelectorAll('[data-clean-close]').forEach(b=>b.onclick=()=>$(b.dataset.cleanClose).close());
 async function readEdits(raw,p){if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>2000)throw Error('Limpieza inválida.');const out=[];for(const value of raw){const e=structuredClone(value);if(!e||!['ai','fill'].includes(e.kind)||!['x','y','w','h'].every(k=>Number.isFinite(e[k]))||e.x<0||e.y<0||e.w<1||e.h<1||p.width&&(e.x+e.w>p.width||e.y+e.h>p.height))throw Error('Coordenadas de limpieza inválidas.');
   if(e.kind==='ai'){if(typeof e.dataURL!=='string'||!/^data:image\/png;base64,/.test(e.dataURL)||e.dataURL.length>40000000)throw Error('Recorte de limpieza inválido.');const im=await image(e.dataURL);if(im.naturalWidth!==e.w||im.naturalHeight!==e.h)throw Error('Tamaño de recorte de limpieza inválido.');}
   else{if(!['rect','ellipse','brush'].includes(e.shape)||!/^#[0-9a-f]{6}$/i.test(e.color))throw Error('Relleno inválido.');if(e.shape==='brush'&&(!Number.isFinite(e.size)||e.size<2||e.size>200||!Array.isArray(e.points)||!e.points.length||e.points.length>5000||e.points.some(pt=>!Array.isArray(pt)||pt.length!==2||!pt.every(Number.isFinite)||pt[0]<0||pt[1]<0||p.width&&(pt[0]>p.width||pt[1]>p.height))))throw Error('Trazo inválido.');}out.push(e);
  }return out;
 }
 return {refresh,overlay,compose,readEdits,resetDraft,trimCache:()=>decoded.clear(),onTab:key=>{if(key==='clean')setMode('clean');else{if(state.mode==='clean')setMode(matchMedia('(pointer:coarse)').matches&&$('panMode')?'pan':'select');window.ZumiLama?.release?.();}refresh();}};
};
