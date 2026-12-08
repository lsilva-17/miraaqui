import {arrangeChanges,groupChanges,ungroupChanges,expandGroups,elementLocked,propertyError} from './public/element-properties.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lineFormat,lineAttributes,frameFormat,frameCss,appearanceChanges} from './public/element-properties.js';
import {areaBetween,equalSpacing,newFrameFromDrag,worldPoint,selectionInArea,connectionGeometry,segmentInArea,duplicateObjects,altDragCopies,deletionIds,looseConnectionPath,resizedObject,newConnectedCard,quickConnectedCardPoint,newFreeArrow,snapPoint,DEFAULT_CARD_COLOR,DEFAULT_LINE_COLOR,attachmentAt,connectionAttachment,moveEndpoint,translateObject,elbowSegmentHandles,moveElbowSegment,snapElbowSegment,lineLabelPoint} from './public/canvas-geometry.js';
const a={id:'a',type:'sticky',x:100,y:100,w:100,h:80},b={id:'b',type:'rect',x:350,y:100,w:120,h:80},frame={id:'f',type:'frame',x:50,y:50,w:500,h:400};
test('Seta angular mantém segmentos ortogonais e permite ajustar as três arestas sem soltar as âncoras',()=>{
  const objects=new Map([a,{...b,y:300}].map(o=>[o.id,o])),line={id:'angular',type:'line',from:'a',to:'b',fromSide:'right',toSide:'left',x:0,y:0,w:1,h:1,color:'#000000',lineStyle:{route:'elbow'}};
  const orthogonal=o=>{const g=connectionGeometry(o,objects);for(let i=1;i<g.points.length;i++)assert.ok(g.points[i].x===g.points[i-1].x||g.points[i].y===g.points[i-1].y);return g};
  const initial=orthogonal(line);assert.equal(elbowSegmentHandles(line,objects).length,3);
  for(const kind of ['start','middle','end']){const moved=moveElbowSegment(line,kind,{x:60,y:-40},objects),g=orthogonal(moved);assert.deepEqual(g.start,initial.start);assert.deepEqual(g.end,initial.end);assert.equal(moved.from,'a');assert.equal(moved.to,'b');assert.equal(moved.lineStyle.elbow[kind==='middle'?'offset':kind],kind==='middle'?60:-40);assert.equal(propertyError(moved),null)}
  const moved=moveElbowSegment(line,'middle',{x:60,y:0},objects),label=lineLabelPoint(moved,objects),g=orthogonal(moved);assert.ok(g.points.slice(1).some((p,i)=>segmentInArea(g.points[i],p,{x:label.x-.1,y:label.y-.1,w:.2,h:.2})));
  for(const elbow of [{axis:'bad'},{axis:'x',offset:Infinity},{axis:'x',start:'5'},{axis:'x',extra:1},[]])assert.ok(propertyError({type:'line',lineStyle:{route:'elbow',elbow}}));
});
test('Aresta de seta alinhada pode sair da linha reta e o ajuste acompanha cópia e movimento dos blocos',()=>{
  const objects=new Map([a,b].map(o=>[o.id,o])),line={id:'angular',type:'line',from:'a',to:'b',fromSide:'right',toSide:'left',x:0,y:0,w:1,h:1,color:'#000000',lineStyle:{route:'elbow'}};const aligned={...b,y:a.y+(a.h-b.h)/2};objects.set('b',aligned);const handle=elbowSegmentHandles(line,objects)[0];assert.equal(handle.kind,'channel');const adjusted=moveElbowSegment(line,'channel',{x:0,y:-60},objects);let g=connectionGeometry(adjusted,objects);assert.equal(g.elbowPoints[1].y,g.start.y-60);assert.equal(g.elbowPoints[4].y,g.end.y-60);objects.set('a',{...a,x:a.x+50});g=connectionGeometry(adjusted,objects);assert.equal(g.start.x,a.x+a.w+50);assert.equal(g.elbowPoints[1].y,g.start.y-60);objects.set('angular',adjusted);let index=0;const copies=duplicateObjects(objects,['a','b'],()=>String(++index));assert.deepEqual(copies.find(o=>o.type==='line').lineStyle,adjusted.lineStyle);
});
test('Arestas laterais de um desvio também são arrastáveis e as ligações no topo saem por fora dos cards',()=>{
  const objects=new Map([a,b].map(o=>[o.id,o])),line={id:'line',type:'line',from:'a',to:'b',fromSide:'right',toSide:'left',x:0,y:0,w:1,h:1,color:'#000000',lineStyle:{route:'elbow'}},channel=moveElbowSegment(line,'channel',{x:0,y:-80},objects);assert.ok(elbowSegmentHandles(channel,objects).some(h=>h.kind==='leadStart'));const moved=moveElbowSegment(channel,'leadStart',{x:40,y:0},objects),g=connectionGeometry(moved,objects);assert.equal(g.elbow.leadStart,68);assert.equal(g.elbowPoints[1].x,g.start.x+68);assert.deepEqual(g.start,connectionGeometry(line,objects).start);assert.equal(propertyError(moved),null);
  const top=connectionGeometry({...line,fromSide:'top',toSide:'top'},objects);assert.ok(top.elbowPoints[2].y<Math.min(top.start.y,top.end.y));
});
test('Espaçamento igual encaixa pelas bordas em ambos os eixos e mantém tolerância visual no zoom',()=>{
  for(const vertical of [false,true]){const make=(id,pos,size=100)=>({id,type:'sticky',x:vertical?100:pos,y:vertical?pos:100,w:vertical?100:size,h:vertical?size:100}),moving=make('moving',200),left=make('left',0,80),right=make('right',500,140),objects=new Map([moving,left,right].map(o=>[o.id,o])),delta=vertical?{x:0,y:43}:{x:43,y:0};
    const result=equalSpacing(objects,[moving],delta,2);assert.equal(result.delta[vertical?'y':'x'],40);assert.equal(result.guides[0].gap,160);assert.equal(result.guides[0].axis,vertical?'y':'x');assert.equal(result.guides[0].boxes.length,3);
    assert.equal(equalSpacing(objects,[moving],delta,4).guides.length,0);assert.equal(equalSpacing(objects,[moving],delta,2,{snap:false}).delta[vertical?'y':'x'],43);
    assert.equal(moving[vertical?'y':'x'],200);
  }
});
test('Espaçamento igual repete um intervalo existente, usa o conjunto como unidade e ignora outras linhas e frames',()=>{
  const box=(id,x,y=0,w=100)=>({id,type:'rect',x,y,w,h:100}),left=box('left',0),right=box('right',200),moving=box('moving',350),objects=new Map([left,right,moving,{id:'frame',type:'frame',x:0,y:0,w:2000,h:2000}].map(o=>[o.id,o]));
  const repeat=equalSpacing(objects,[moving],{x:53,y:0},1);assert.equal(repeat.delta.x,50);assert.equal(repeat.guides[0].gap,100);
  const first=box('first',200,300,40),second=box('second',260,300,40),refs=[box('start',0,300),box('end',500,300),first,second];const grouped=equalSpacing(new Map(refs.map(o=>[o.id,o])),[first,second],{x:53,y:0},1);assert.equal(grouped.delta.x,50);assert.equal(grouped.guides[0].gap,150);
  assert.equal(equalSpacing(objects,[{...moving,y:500}],{x:53,y:0},1).guides.length,0);
});
test('Cards na mesma linha encaixam a altura e cards em coluna encaixam o centro horizontal',()=>{
  const left={id:'left',type:'sticky',x:160,y:120,w:180,h:160},middle={...left,id:'middle',x:440,y:123.667},right={...left,id:'right',x:720},objects=new Map([left,middle,right].map(o=>[o.id,o])),row=equalSpacing(objects,[middle],{x:1,y:.3},1);assert.ok(Math.abs(middle.y+row.delta.y-120)<1e-8);assert.equal(middle.x+row.delta.x,440);assert.equal(row.guides[0].gap,100);assert.ok(row.alignments.some(a=>a.axis==='y'&&a.value===200));
  const top={...left,id:'top',x:100,y:0},moving={...left,id:'moving',x:104,y:300},bottom={...left,id:'bottom',x:100,y:700},column=equalSpacing(new Map([top,moving,bottom].map(o=>[o.id,o])),[moving],{x:0,y:0},1);assert.equal(moving.x+column.delta.x,100);assert.ok(column.alignments.some(a=>a.axis==='x'&&a.value===190));
});
test('Alinhamento de cards com tamanhos diferentes reconhece topo e base sem atrair referências distantes',()=>{
  const ref={id:'ref',type:'sticky',x:0,y:100,w:100,h:200},moving={id:'moving',type:'sticky',x:400,y:103,w:180,h:160},objects=new Map([ref,moving].map(o=>[o.id,o]));assert.equal(equalSpacing(objects,[moving],{x:0,y:0},1).delta.y,-3);moving.y=137;assert.equal(equalSpacing(objects,[moving],{x:0,y:0},1).delta.y,3);moving.x=3000;assert.equal(equalSpacing(objects,[moving],{x:0,y:0},1).alignments.length,0);
});
test('Seleção funciona em ambas as direções e ignora o frame externo',()=>{const objects=new Map([a,b,frame].map(o=>[o.id,o]));assert.deepEqual(selectionInArea(objects,areaBetween({x:480,y:190},{x:90,y:90})),['a','b']);assert.deepEqual(selectionInArea(objects,{x:0,y:0,w:600,h:500}),['a','b','f']);assert.deepEqual(selectionInArea(objects,{x:201,y:181,w:40,h:20}),[])});
test('Conversão de coordenadas respeita deslocamento e zoom',()=>{assert.deepEqual(worldPoint(450,220,{x:150,y:20},2),{x:150,y:100});assert.deepEqual(worldPoint(75,30,{x:-25,y:-20},.5),{x:200,y:100})});
test('Setas ancoradas acompanham movimento e redimensionamento dos blocos',()=>{const objects=new Map([[a.id,a],[b.id,b]]),line={id:'l',type:'line',from:'a',to:'b',fromSide:'right'};let g=connectionGeometry(line,objects);assert.deepEqual(g.start,{x:200,y:140});assert.deepEqual(g.end,{x:350,y:140});assert.match(g.path,/ C/);objects.set('b',{...b,x:500,w:200});g=connectionGeometry(line,objects);assert.equal(g.end.x,500);assert.equal(connectionGeometry({...line,to:'missing'},objects),null)});
test('Seleciona conectores pela posição real, sem marcar o espaço vazio de um desenho',()=>{const line={id:'l',type:'line',from:'a',to:'b',x:0,y:0,w:1,h:1},pen={id:'p',type:'pen',x:600,y:100,w:100,h:100,points:[[0,0],[1,1]]},objects=new Map([a,b,line,pen].map(o=>[o.id,o]));assert.deepEqual(selectionInArea(objects,{x:250,y:135,w:20,h:10}),['l']);assert.deepEqual(selectionInArea(objects,{x:600,y:185,w:10,h:10}),[]);assert.equal(segmentInArea({x:-1,y:5},{x:12,y:5},{x:0,y:0,w:10,h:10}),true)});
test('Duplicar preserva as conexões internas entre os novos blocos e excluir inclui as setas ligadas',()=>{const line={id:'l',type:'line',from:'a',to:'b',fromSide:'right',x:0,y:0,w:1,h:1},objects=new Map([a,b,line].map(o=>[o.id,o]));let next=0;const copies=duplicateObjects(objects,['a','b'],()=>`copy-${++next}`);assert.equal(copies.length,3);assert.equal(copies[2].from,copies[0].id);assert.equal(copies[2].to,copies[1].id);assert.equal(copies[0].x,125);assert.equal(a.x,100);assert.deepEqual(deletionIds(objects,['a']),['a','l']);assert.deepEqual(deletionIds(objects,['a','b']),['a','b','l'])});
test('Cada bolinha cria a seta a partir do seu lado, inclusive na prévia',()=>{const objects=new Map([[a.id,a],[b.id,b]]);for(const[side,point,axis,direction]of [['top',{x:150,y:100},'y',-1],['right',{x:200,y:140},'x',1],['bottom',{x:150,y:180},'y',1],['left',{x:100,y:140},'x',-1]]){const g=connectionGeometry({from:'a',to:'b',fromSide:side,toSide:'top'},objects);assert.deepEqual(g.start,point);assert.deepEqual(g.end,{x:410,y:100});assert.ok((g.c1[axis]-point[axis])*direction>0);assert.ok(looseConnectionPath(a,{x:500,y:300},side).startsWith(`M${point.x} ${point.y} C`))}});
test('Os quatro cantos redimensionam sem deslocar o canto oposto e respeitam o tamanho mínimo',()=>{assert.deepEqual(resizedObject(a,{x:-20,y:-10},'nw'),{...a,x:80,y:90,w:120,h:90});assert.deepEqual(resizedObject(a,{x:20,y:-10},'ne'),{...a,y:90,w:120,h:90});assert.deepEqual(resizedObject(a,{x:-20,y:10},'sw'),{...a,x:80,w:120,h:90});assert.deepEqual(resizedObject(a,{x:20,y:10},'se'),{...a,w:120,h:90});const minimum=resizedObject(a,{x:999,y:999},'nw');assert.equal(minimum.w,50);assert.equal(minimum.h,35);assert.equal(minimum.x+minimum.w,a.x+a.w);assert.equal(minimum.y+minimum.h,a.y+a.h)});
test('Soltar a seta cria card centralizado na posição do ponteiro e uma ligação para a origem',()=>{for(const side of ['top','right','bottom','left']){let n=0;const source={...a,color:'#fff0a9'},point=worldPoint(700,350,{x:100,y:50},2),{card,line}=newConnectedCard(source,point,side,()=>`new-${++n}`);assert.equal(card.x+card.w/2,point.x);assert.equal(card.y+card.h/2,point.y);assert.equal(card.type,source.type);assert.equal(card.color,DEFAULT_CARD_COLOR);assert.equal(line.from,source.id);assert.equal(line.to,card.id);assert.equal(line.fromSide,side);assert.notEqual(card.id,line.id);assert.ok(connectionGeometry(line,new Map([[source.id,source],[card.id,card]])));assert.equal(source.x,100)}});
test('Conectar a partir de imagem ou frame cria nota, sem copiar conteúdo de origem',()=>{for(const type of ['image','frame','text']){let id=0;const {card,line}=newConnectedCard({...a,type,text:'Texto original',src:'data:image/png;base64,abc'},{x:-200,y:-100},'bottom',()=>`copy-${++id}`);assert.equal(card.type,'sticky');assert.equal(card.text,'Nova ideia');assert.equal(card.src,undefined);assert.equal(card.w,180);assert.equal(card.h,160);assert.equal(card.x+90,-200);assert.equal(card.y+80,-100);assert.equal(line.from,'a')}});
test('Criação por clique encontra espaço livre em cada lado e ignora frames de fundo',()=>{
  for(const side of ['top','right','bottom','left']){const objects=new Map([[a.id,a],['frame',{type:'frame',x:-1000,y:-1000,w:3000,h:3000}]]),point=quickConnectedCardPoint(a,side,objects);let id=0;const first=newConnectedCard(a,point,side,()=>`copy-${++id}`).card;objects.set(first.id,first);const second=newConnectedCard(a,quickConnectedCardPoint(a,side,objects),side,()=>`copy-${++id}`).card;assert.ok(first.x+first.w<second.x||second.x+second.w<first.x||first.y+first.h<second.y||second.y+second.h<first.y);assert.equal(a.x,100)}
});
test('Alt e arraste clona texto, tamanho e cor sem alterar a origem',()=>{const source={...a,text:'Texto para clonar',color:'#c9e8ff',w:240,h:190},[copy]=altDragCopies(new Map([[source.id,source]]),[source.id],()=> 'copy');assert.equal(copy.id,'copy');assert.equal(copy.type,'sticky');assert.equal(copy.text,'Texto para clonar');assert.equal(copy.w,240);assert.equal(copy.h,190);assert.equal(copy.color,'#c9e8ff');copy.x+=80;copy.y+=35;assert.equal(source.x,100);assert.equal(source.y,100);assert.equal(source.text,'Texto para clonar');assert.equal(copy.x,180);assert.equal(copy.y,135)});
test('Setas livres respeitam sentido do arraste, linhas horizontais e verticais e movimento posterior',()=>{for(const[start,end]of [[{x:0,y:0},{x:200,y:100}],[{x:200,y:100},{x:0,y:0}],[{x:20,y:20},{x:20,y:200}],[{x:20,y:20},{x:200,y:20}]]){const arrow=newFreeArrow(start,end,'free');const g=connectionGeometry(arrow,new Map());assert.deepEqual(g.start,start);assert.deepEqual(g.end,end);assert.ok(arrow.w>0&&arrow.h>0);const moved=connectionGeometry({...arrow,x:arrow.x+40,y:arrow.y+25},new Map());assert.deepEqual(moved.start,{x:start.x+40,y:start.y+25});assert.deepEqual(moved.end,{x:end.x+40,y:end.y+25})}});


test('Shift encaixa o ponto em 30 graus em todos os quadrantes, com eixos exatos',()=>{
  const origin={x:-120,y:37};
  assert.deepEqual(snapPoint(origin,origin),origin);
  assert.deepEqual(snapPoint(origin,{x:-20,y:47}),{x:-20,y:37});
  assert.deepEqual(snapPoint(origin,{x:-110,y:137}),{x:-120,y:137});
  for(let degrees=0;degrees<360;degrees+=30){const angle=(degrees+7)*Math.PI/180,p=snapPoint(origin,{x:origin.x+150*Math.cos(angle),y:origin.y+150*Math.sin(angle)});const result=(Math.atan2(p.y-origin.y,p.x-origin.x)*180/Math.PI+360)%360;assert.ok(Math.abs(result-degrees)<1e-9);assert.ok(Math.hypot(p.x-origin.x,p.y-origin.y)<=150+1e-9)}
});
test('Novos cards são brancos e setas são pretas; cópia Alt mantém a cor escolhida',()=>{
  let id=0;const source={...a,color:'#ffb8b8'},pair=newConnectedCard(source,{x:500,y:300},'right',()=>String(++id));
  assert.equal(pair.card.color,'#ffffff');assert.equal(pair.line.color,'#000000');assert.equal(newFreeArrow({x:0,y:0},{x:100,y:20},'line').color,'#000000');assert.equal(altDragCopies(new Map([[source.id,source]]),[source.id],()=> 'copy')[0].color,source.color);
});


test('Alinhar respeita grupos como unidades e distribuir mantém os extremos',()=>{
  const os=[{...a,groupId:'g'},{...b,groupId:'g'},{...a,id:'c',x:800,y:300},{...a,id:'d',x:1000,y:500}],map=new Map(os.map(o=>[o.id,o]));
  const changes=arrangeChanges(map,['a','c'],'top');const shifted=changes.find(c=>c.id==='c').object;assert.equal(shifted.y,100);assert.equal(changes.some(c=>c.id==='a'||c.id==='b'),false);
  const dist=arrangeChanges(map,['a','c','d'],'distributeX');const moved=dist.find(c=>c.id==='c').object;assert.equal(moved.x,685);assert.equal(dist.some(c=>c.id==='a'||c.id==='b'||c.id==='d'),false);
});

test('Organizar três grupos de frames preserva posições internas nos dois eixos',()=>{
  const objects=[];for(const [index,x,y,w,h]of [[0,100,120,300,250],[1,650,700,450,350],[2,1600,1600,600,400]]){const groupId='group-'+index;objects.push({id:'frame-'+index,type:'frame',x,y,w,h,groupId},{id:'title-'+index,type:'text',x:x+30,y:y+45,w:180,h:50,groupId},{id:'card-'+index,type:'rect',x:x+35,y:y+110,w:230,h:100,groupId})}
  const map=new Map(objects.map(o=>[o.id,o]));for(const mode of ['left','centerX','right','top','centerY','bottom','distributeX','distributeY']){const changes=arrangeChanges(map,['title-0','frame-1','card-2'],mode),after=new Map(map);for(const c of changes)after.set(c.id,c.object);for(let i=0;i<3;i++){const f=after.get('frame-'+i),t=after.get('title-'+i),c=after.get('card-'+i);assert.equal(t.x-f.x,30,mode);assert.equal(t.y-f.y,45,mode);assert.equal(c.x-f.x,35,mode);assert.equal(c.y-f.y,110,mode)}if(mode.startsWith('distribute')){const axis=mode==='distributeX'?'x':'y',size=axis==='x'?'w':'h',frames=[0,1,2].map(i=>after.get('frame-'+i));assert.equal(frames[0][axis],map.get('frame-0')[axis]);assert.equal(frames[2][axis],map.get('frame-2')[axis]);assert.equal(frames[1][axis]-(frames[0][axis]+frames[0][size]),frames[2][axis]-(frames[1][axis]+frames[1][size]))}}
});

test('Grupos bloqueados não entram na seleção por área e não podem ser agrupados novamente',()=>{
  const map=new Map([[a.id,{...a,groupId:'g',locked:true}],[b.id,{...b,groupId:'g'}]]);assert.equal(elementLocked(map,'b'),true);assert.deepEqual(selectionInArea(map,{x:0,y:0,w:1000,h:1000}),[]);assert.deepEqual(expandGroups(map,['a']),['a','b']);assert.deepEqual(groupChanges(map,['a','b'],()=> 'new'),[]);assert.deepEqual(ungroupChanges(map,['a']),[]);
});

test('Validação de texto impede CSS arbitrário e tamanhos inválidos',()=>{
  assert.equal(propertyError({textStyle:{fontFamily:'Poppins',fontSize:24,bold:true,color:'#f0612d',vertical:'middle'}}),null);
  for(const style of [{fontFamily:'url(evil)'},{fontSize:1},{fontSize:Infinity},{color:'red;display:none'},{position:'fixed'},{align:'evil'}])assert.ok(propertyError({textStyle:style}));
});


test('Pontas podem mudar de lado e manter um ponto personalizado após mover o bloco',()=>{
  const objects=new Map([[a.id,a],[b.id,b]]),line={id:'line',type:'line',from:'a',to:'b',fromSide:'top',color:'#000000',x:0,y:0,w:1,h:1};
  const changed=moveEndpoint(line,'start',{x:101,y:130},attachmentAt(a,{x:101,y:130}),objects);assert.equal(changed.fromSide,'left');assert.deepEqual(connectionGeometry(changed,objects).start,{x:100,y:130});
  objects.set('a',{...a,x:200,h:160});assert.deepEqual(connectionGeometry(changed,objects).start,{x:200,y:160});assert.equal(line.fromSide,'top');
});
test('Desprender uma ponta preserva a outra conexão e desprender ambas cria seta livre',()=>{
  const objects=new Map([[a.id,a],[b.id,b]]),line={id:'line',type:'line',from:'a',to:'b',fromSide:'right',color:'#f0612d',groupId:'g',x:0,y:0,w:1,h:1};
  const dangling=moveEndpoint(line,'end',{x:700,y:300},null,objects);assert.equal(dangling.from,'a');assert.equal(dangling.to,undefined);assert.deepEqual(connectionGeometry(dangling,objects).end,{x:700,y:300});
  const free=moveEndpoint(dangling,'start',{x:50,y:60},null,objects);assert.equal(free.free,true);assert.equal(free.color,'#f0612d');assert.equal(free.groupId,'g');assert.deepEqual(connectionGeometry(free,objects).start,{x:50,y:60});assert.deepEqual(connectionGeometry(free,objects).end,{x:700,y:300});
});
test('Seta livre pode se reconectar a um bloco e pontas soltas acompanham duplicação',()=>{
  const objects=new Map([[b.id,b]]),line=newFreeArrow({x:10,y:20},{x:200,y:100},'free');
  const attached=moveEndpoint(line,'end',{x:351,y:140},attachmentAt(b,{x:351,y:140}),objects);assert.equal(attached.to,'b');assert.deepEqual(connectionGeometry(attached,objects).start,{x:10,y:20});assert.deepEqual(connectionGeometry(attached,objects).end,{x:350,y:140});
  const translated=translateObject(attached,{x:25,y:35});assert.deepEqual(translated.fromPoint,{x:35,y:55});assert.equal(translated.to,'b');
});


test('Ímã reconhece as quatro bolinhas externas em todos os níveis de zoom',()=>{
  const card={id:'card',type:'sticky',x:100,y:100,w:180,h:160},objects=new Map([[card.id,card]]);
  for(const zoom of [.25,1,2,4])for(const [side,edge,normal] of [['top',{x:190,y:100},{x:0,y:-1}],['right',{x:280,y:180},{x:1,y:0}],['bottom',{x:190,y:260},{x:0,y:1}],['left',{x:100,y:180},{x:-1,y:0}]]){
    const point={x:edge.x+normal.x*42/zoom+normal.y*7/zoom,y:edge.y+normal.y*42/zoom+normal.x*7/zoom},attachment=connectionAttachment(objects,point,zoom);
    assert.equal(attachment.id,'card');assert.equal(attachment.side,side);assert.equal(attachment.magnetic,true);assert.deepEqual(attachment.point,edge);
  }
});
test('Ímã permite âncoras livres e solta a conexão fora da proximidade',()=>{
  const card={id:'card',type:'sticky',x:100,y:100,w:180,h:160},objects=new Map([[card.id,card]]);
  const custom=connectionAttachment(objects,{x:285,y:225},1);assert.equal(custom.id,'card');assert.equal(custom.magnetic,false);assert.deepEqual(custom.point,{x:280,y:225});
  assert.equal(connectionAttachment(objects,{x:340,y:180},1),null);assert.equal(connectionAttachment(objects,{x:320,y:220},1),null);
  assert.equal(connectionAttachment(objects,{x:318,y:180},1,{excludeId:'card'}),null);
  const ellipse={...card,id:'ellipse',type:'ellipse'};const curved=connectionAttachment(new Map([[ellipse.id,ellipse]]),{x:270,y:230},1,{targetId:'ellipse'});assert.ok(Math.abs(((curved.point.x-190)/90)**2+((curved.point.y-180)/80)**2-1)<1e-8);
});


test('Pontas e traçados são independentes e estilos rejeitam CSS e valores inválidos',()=>{
  assert.deepEqual(lineFormat({}),{start:'none',end:'arrow',pattern:'solid',width:2,route:'straight'});assert.doesNotMatch(lineAttributes({lineStyle:{start:'none',end:'none'}}),/marker-/);assert.match(lineAttributes({lineStyle:{start:'dot',end:'arrow',pattern:'dotted',width:3}}),/stroke-dasharray="0 9"/);
  for(const object of [{type:'line',lineStyle:{start:'url(evil)'}},{type:'line',lineStyle:{pattern:'x'}},{type:'line',lineStyle:{width:99}},{type:'frame',frameStyle:{opacity:101}},{type:'frame',frameStyle:{strokeColor:'red;display:none'}},{type:'frame',frameStyle:{showText:'false'}},{type:'sticky',frameStyle:{opacity:0}}])assert.ok(propertyError(object));
  assert.match(frameCss({color:'#ffffff',frameStyle:{opacity:35,pattern:'solid',strokeColor:'#f0612d'}}),/rgba\(255,255,255,0.35\)/);
});


test('Frame nasce na área arrastada em qualquer direção e mantém dimensões mínimas',()=>{
  for(const end of [{x:450,y:380},{x:-50,y:380},{x:450,y:-80},{x:-50,y:-80}]){const start={x:100,y:100},frame=newFrameFromDrag(start,end,'f');assert.equal(frame.x,Math.min(start.x,end.x));assert.equal(frame.y,Math.min(start.y,end.y));assert.equal(frame.w,Math.abs(end.x-start.x));assert.equal(frame.h,Math.abs(end.y-start.y));assert.equal(frame.color,'#ffffff');assert.equal(frame.type,'frame')}
  const small=newFrameFromDrag({x:100,y:100},{x:99,y:98},'f');assert.equal(small.x,50);assert.equal(small.y,65);assert.equal(small.w,50);assert.equal(small.h,35);
});

test('Novos frames têm fundo branco sólido e contorno; os estilos antigos são preservados',()=>{
  const frame=newFrameFromDrag({x:0,y:0},{x:400,y:300},'new');
  assert.equal(frame.color,'#ffffff');assert.equal(frameFormat(frame).opacity,100);assert.equal(frameFormat(frame).pattern,'solid');assert.match(frameCss(frame),/border:2px solid #242124/);assert.match(frameCss(frame),/rgba\(255,255,255,1\)/);
  assert.equal(frameFormat({type:'frame'}).opacity,0);assert.equal(frameFormat({type:'frame'}).pattern,'dashed');
  const styled={type:'frame',color:'#f0612d',frameStyle:{opacity:30,pattern:'none',strokeColor:'#219ebc'}};assert.match(frameCss(styled),/rgba\(240,97,45,0.3\)/);assert.match(frameCss(styled),/ none #219ebc/);
});


test('Formas reta, angular e curva preservam âncoras e seleção usa o trajeto real',()=>{
  const objects=new Map([[a.id,a],[b.id,b]]),base={id:'route',type:'line',from:'a',to:'b',fromSide:'right',toSide:'left',fromAnchor:{x:1,y:.4},toAnchor:{x:0,y:.7},x:0,y:0,w:1,h:1,color:'#000000'};
  const old=connectionGeometry(base,objects);assert.match(old.path,/ C/);
  for(const route of ['straight','elbow','curved']){const line={...base,lineStyle:{route}},g=connectionGeometry(line,objects);assert.deepEqual(g.start,old.start);assert.deepEqual(g.end,old.end);assert.ok(g.points.length>=2);assert.match(g.path,route==='curved'?/ C/:/ L/);if(route==='elbow')assert.equal(g.points.length,4);if(route==='straight')assert.equal(g.points.length,2)}
  const free=newFreeArrow({x:0,y:0},{x:200,y:100},'free');assert.match(connectionGeometry({...free,lineStyle:{route:'curved'}},new Map()).path,/ C/);const elbow={...free,lineStyle:{route:'elbow'}},map=new Map([[elbow.id,elbow]]);assert.deepEqual(selectionInArea(map,{x:97,y:40,w:6,h:10}),['free']);assert.deepEqual(selectionInArea(map,{x:10,y:40,w:5,h:5}),[]);
  assert.ok(propertyError({type:'line',lineStyle:{route:'not-a-route'}}));
});

import {SHAPES,newShapeFromDrag,shapeSvg,shapeFormat} from './public/shapes.js';
test('Todas as formas têm estilo validado, fundo independente do texto e criação reversa',()=>{
  for(const [key]of SHAPES){const o=newShapeFromDrag(key,{x:300,y:250},{x:100,y:100},key);assert.equal(propertyError(o),null);assert.equal(o.x,100);assert.equal(o.text,'');assert.equal(o.color,'#ffffff');assert.match(shapeSvg(o),/fill-opacity="1"/);assert.equal(propertyError({...o,shapeStyle:{opacity:101}}),'Aparência da forma inválida.');assert.ok(propertyError({...o,shapeStyle:{strokeColor:'url(evil)'}}));assert.ok(propertyError({...o,shapeStyle:{position:'fixed'}}));assert.ok(propertyError({...o,shapeStyle:{radius:Infinity}}))}assert.ok(propertyError({type:'sticky',shapeStyle:{opacity:10}}));
});
test('Conexões usam a borda real de triângulos e hexágonos e acompanham seu movimento',()=>{
  const tri=newShapeFromDrag('triangle',{x:0,y:0},{x:200,y:200},'tri'),hex=newShapeFromDrag('hexagon',{x:400,y:0},{x:600,y:200},'hex'),objects=new Map([[tri.id,tri],[hex.id,hex]]),line={type:'line',from:'tri',to:'hex',lineStyle:{route:'straight'}};let g=connectionGeometry(line,objects);assert.deepEqual(g.start,{x:150,y:100});assert.deepEqual(g.end,{x:400,y:100});const anchor=attachmentAt(tri,{x:180,y:80});assert.ok(anchor.anchor.x<1);const linked={...line,fromSide:anchor.side,fromAnchor:anchor.anchor};objects.set('tri',{...tri,x:50});g=connectionGeometry(linked,objects);assert.equal(g.start.x,50+anchor.anchor.x*200);const card=newConnectedCard(hex,{x:800,y:100},'right',()=>crypto.randomUUID()).card;assert.equal(card.type,'hexagon');assert.deepEqual(card.shapeStyle,shapeFormat(hex));assert.equal(card.text,'');
});

test('Controles laterais alteram somente um eixo e preservam a borda oposta',()=>{
  const o={id:'s',type:'rect',x:100,y:200,w:400,h:120};
  for(const [side,expected]of [['e',{x:100,y:200,w:430,h:120}],['w',{x:130,y:200,w:370,h:120}],['n',{x:100,y:240,w:400,h:80}],['s',{x:100,y:200,w:400,h:160}]]){const next=resizedObject(o,{x:30,y:40},side);for(const key of ['x','y','w','h'])assert.equal(next[key],expected[key])}
  const min=resizedObject(o,{x:1000,y:1000},'w');assert.equal(min.w,50);assert.equal(min.h,120);assert.equal(min.x+min.w,o.x+o.w);
});

test('Conexões diagonais automáticas usam uma única dobra e mantêm o ponto ao ajustar o caminho',()=>{
 const source={id:'source',type:'sticky',x:100,y:100,w:180,h:160,color:'#ffffff',text:'Discovery'};
 for(const [side,point]of [['bottom',{x:650,y:700}],['top',{x:650,y:-500}],['right',{x:750,y:500}],['left',{x:-500,y:500}],['bottom',{x:-450,y:700}],['top',{x:-450,y:-500}],['right',{x:750,y:-300}],['left',{x:-500,y:-300}]]){
  let id=0;const {card,line}=newConnectedCard(source,point,side,()=>String(++id));line.lineStyle={route:'elbow'};const map=new Map([source,card].map(o=>[o.id,o])),g=connectionGeometry(line,map);
  assert.equal(g.points.length,3,side+' deveria ter somente uma dobra');for(let i=1;i<g.points.length;i++)assert.ok(g.points[i].x===g.points[i-1].x||g.points[i].y===g.points[i-1].y);
  const shifted=moveElbowSegment(line,'middle',{x:1,y:1},map),next=connectionGeometry(shifted,map);assert.deepEqual(next.start,g.start);assert.deepEqual(next.end,g.end);assert.equal(next.elbow.offset,g.elbow.offset+1);assert.equal(propertyError(shifted),null);
 }
});
test('Rota em L respeita portas fixas e preserva caminhos ajustados manualmente',()=>{
 const boxes=new Map([['a',{id:'a',type:'sticky',x:0,y:0,w:180,h:160}],['b',{id:'b',type:'sticky',x:600,y:500,w:180,h:160}]]),line={id:'link',type:'line',from:'a',to:'b',fromSide:'bottom',toSide:'left',lineStyle:{route:'elbow'}};
 const g=connectionGeometry(line,boxes);assert.equal(g.points.length,3);assert.deepEqual(g.points[1],{x:90,y:580});assert.deepEqual(g.end,{x:600,y:580});
 const custom={...line,lineStyle:{route:'elbow',elbow:{axis:'y',offset:50,start:20,end:-30}}},manual=connectionGeometry(custom,boxes);assert.equal(manual.elbow.offset,50);assert.equal(manual.elbow.start,20);assert.equal(manual.elbow.end,-30);assert.ok(manual.points.length>3);
});
test('Junções de setas encaixam em segmentos verticais e horizontais com tolerância constante no zoom',()=>{
 for(const zoom of [.25,1,2,4])for(const transpose of [false,true]){
  const point=(x,y)=>transpose?{x:y,y:x}:{x,y},axis=transpose?'y':'x',make=(id,x1,y1,x2,y2)=>({...newFreeArrow(point(x1,y1),point(x2,y2),id),lineStyle:{route:'elbow'}}),moving=make('moving',0,0,400,200),reference=make('reference',20,200,420,400),map=new Map([moving,reference].map(o=>[o.id,o])),delta={x:0,y:0,[axis]:20-6/zoom};
  const result=snapElbowSegment(moving,'middle',delta,map,zoom),g=connectionGeometry(result.object,map);assert.equal(g.elbowPoints[2][axis],220);assert.equal(result.guides.length,1);assert.equal(result.guides[0].axis,axis);assert.deepEqual(g.start,connectionGeometry(moving,map).start);assert.deepEqual(g.end,connectionGeometry(moving,map).end);
  assert.equal(snapElbowSegment(moving,'middle',delta,map,zoom,{snap:false}).guides.length,0);
  const outside=snapElbowSegment(moving,'middle',{x:0,y:0,[axis]:20-12/zoom},map,zoom);assert.equal(outside.guides.length,0);
 }
});
