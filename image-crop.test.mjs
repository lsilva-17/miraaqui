import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FULL_IMAGE,imageCrop,imageCropError,fullImageBounds,adjustImageCrop,croppedImage,imageContentStyle,croppedImageSvg} from './public/image-crop.js';
import {propertyError} from './public/element-properties.js';
import {decodeImportJson} from './public/import-content.js';
const image={id:'print',type:'image',x:100,y:200,w:600,h:400,color:'#ffffff',text:'',src:'data:image/png;base64,test'};
test('Recorte mantém a imagem original, posição real e permite restaurar depois de redimensionar',()=>{
 const crop={x:.2,y:.1,w:.5,h:.7},o=croppedImage(image,crop);assert.equal(o.src,image.src);assert.equal(o.x,220);assert.equal(o.y,240);assert.equal(o.w,300);assert.equal(o.h,280);assert.deepEqual(fullImageBounds(o),{x:100,y:200,w:600,h:400});assert.deepEqual(imageCrop(o),crop);
 const resized={...o,w:600,h:560},restored=croppedImage(resized,FULL_IMAGE);assert.equal(restored.w,1200);assert.equal(restored.h,800);assert.equal(restored.x,-20);assert.equal(restored.y,160);assert.equal(imageCropError(restored),null);
});
test('Oito alças e movimento ficam dentro da imagem e têm tamanho mínimo em qualquer zoom',()=>{
 const full=fullImageBounds(image),crop={x:.2,y:.2,w:.6,h:.6};
 for(const zoom of [.1,1,4])for(const side of ['n','ne','e','se','s','sw','w','nw','move'])for(const delta of [{x:1e5,y:1e5},{x:-1e5,y:-1e5},{x:40,y:-30}]){
  const next=adjustImageCrop(crop,side,delta,full,zoom);assert.equal(imageCropError({...image,crop:next}),null);assert.ok(next.w>0&&next.h>0);if(side==='move'){assert.equal(next.w,crop.w);assert.equal(next.h,crop.h)}
 }
 assert.equal(adjustImageCrop(crop,'e',{x:60,y:0},full).w,.7);assert.ok(Math.abs(adjustImageCrop(crop,'n',{x:0,y:40},full).y-.3)<1e-10);
});
test('Recorte persiste na cópia e importação e o SVG usa a mesma área visível',()=>{
 const o=croppedImage(image,{x:.25,y:.25,w:.5,h:.5}),decoded=decodeImportJson(JSON.stringify({format:'elo',objects:[o]})).objects[0];assert.deepEqual(decoded.crop,o.crop);assert.equal(decoded.src,image.src);assert.match(imageContentStyle(o),/width:200%/);assert.match(imageContentStyle(o),/left:-50%/);assert.match(croppedImageSvg(o,image.src),/overflow="hidden"/);assert.match(croppedImageSvg(o,image.src),/x="-150" y="-100" width="600" height="400"/);
});
test('API rejeita recortes externos, CSS, propriedades extras ou recorte em outros tipos',()=>{
 for(const crop of [null,[],{}, {x:0,y:0,w:0,h:1},{x:-.1,y:0,w:.5,h:1},{x:0,y:0,w:1.1,h:1},{x:0,y:0,w:1,h:NaN},{...FULL_IMAGE,css:'url(x)'}])assert.ok(propertyError({...image,crop}));
 assert.ok(propertyError({...image,type:'sticky',crop:FULL_IMAGE}));assert.equal(propertyError(image),null);assert.equal(propertyError({...image,crop:FULL_IMAGE}),null);
});
