export const FULL_IMAGE=Object.freeze({x:0,y:0,w:1,h:1});
export function imageCrop(o){return {...FULL_IMAGE,...o.crop}}
export function imageCropError(o){
  if(o.crop===undefined)return null;
  const c=o.crop;
  return o.type!=='image'||!c||Array.isArray(c)||Object.keys(c).some(k=>!['x','y','w','h'].includes(k))||['x','y','w','h'].some(k=>!Number.isFinite(c[k]))||c.x<0||c.y<0||c.w<.001||c.h<.001||c.x+c.w>1.00000001||c.y+c.h>1.00000001?'Recorte de imagem inválido.':null;
}
export function fullImageBounds(o){const c=imageCrop(o),w=o.w/c.w,h=o.h/c.h;return {x:o.x-c.x*w,y:o.y-c.y*h,w,h}}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function adjustImageCrop(c,handle,delta,full,zoom=1){
  const dx=delta.x/full.w,dy=delta.y/full.h,minW=Math.min(1,Math.max(.001,Math.min(24/full.w,12/(full.w*zoom)))),minH=Math.min(1,Math.max(.001,Math.min(24/full.h,12/(full.h*zoom))));
  if(handle==='move')return {...c,x:clamp(c.x+dx,0,1-c.w),y:clamp(c.y+dy,0,1-c.h)};
  let l=c.x,t=c.y,r=c.x+c.w,b=c.y+c.h;
  if(handle.includes('w'))l=clamp(l+dx,0,r-minW);if(handle.includes('e'))r=clamp(r+dx,l+minW,1);
  if(handle.includes('n'))t=clamp(t+dy,0,b-minH);if(handle.includes('s'))b=clamp(b+dy,t+minH,1);
  return {x:l,y:t,w:r-l,h:b-t};
}
export function croppedImage(o,c,b=fullImageBounds(o)){return {...o,x:b.x+c.x*b.w,y:b.y+c.y*b.h,w:c.w*b.w,h:c.h*b.h,crop:{...c}}}
export function imageContentStyle(o){const c=imageCrop(o);return `position:absolute;max-width:none;width:${100/c.w}%;height:${100/c.h}%;left:${-100*c.x/c.w}%;top:${-100*c.y/c.h}%;object-fit:${o.crop?'fill':'contain'};`}
export function croppedImageSvg(o,src){const b=fullImageBounds(o);return `<svg x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}" overflow="hidden"><image href="${src}" x="${b.x-o.x}" y="${b.y-o.y}" width="${b.w}" height="${b.h}" preserveAspectRatio="${o.crop?'none':'xMidYMid meet'}"/></svg>`}
