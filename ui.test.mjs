import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as cropping from './public/image-crop.js';
import * as markup from './public/text-markup.js';
import * as geometry from './public/canvas-geometry.js';
import * as properties from './public/element-properties.js';
import * as roadmap from './public/roadmap.js';
import * as shapes from './public/shapes.js';
import * as importing from './public/import-content.js';

// Run the real UI handlers with a minimal DOM and an in-memory save endpoint.
// This covers gestures and undo without browser input limitations or production data.
async function ui(){
  const nodes=new Map(),requests=[],listeners=new Map();
  const node=selector=>{
    if(!nodes.has(selector))nodes.set(selector,{style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){}},hidden:true,
      addEventListener(type,fn){listeners.set(selector+':'+type,fn)},setAttribute(k,v){(this.attributes??={})[k]=v},focus(){this.focused=true},select(){},append(){},remove(){},showModal(){},close(){},setRangeText(value,start,end){this.value=this.value.slice(0,start)+value+this.value.slice(end)},setPointerCapture(){},contains(){return true},
      getBoundingClientRect(){return {left:0,top:0,width:1200,height:700}},querySelector(){return null},querySelectorAll(){return []}});
    return nodes.get(selector);
  };
  const tools=['select','hand','shapes','sticky','text','rect','ellipse','diamond','line','pen','frame'].map(tool=>Object.assign(node('tool-'+tool),{dataset:{tool}}));
  const colors=Array.from({length:10},(_,i)=>Object.assign(node('color-'+i),{dataset:{noteColor:i===0?'#fff0a9':'#c9e8ff'}}));
  const arrangeButtons=['left','centerX','right','top','centerY','bottom','distributeX','distributeY'].map(action=>Object.assign(node('arrange-'+action),{dataset:{arrange:action}}));
  const textPositionButtons=[...['left','center','right'].map(textAlign=>Object.assign(node('text-align-'+textAlign),{dataset:{textAlign}})),...['top','middle','bottom'].map(textVertical=>Object.assign(node('text-vertical-'+textVertical),{dataset:{textVertical}}))];
  const document={createElement:tag=>node('created-'+tag),querySelector:selector=>selector==='dialog[open]'?null:node(selector),querySelectorAll:s=>s==='[data-tool]'?tools:s==='[data-note-color]'?colors:s==='[data-arrange]'?arrangeButtons:s==='[data-text-align], [data-text-vertical]'?textPositionButtons:[],
    elementsFromPoint(){return []},elementFromPoint(){return {closest(){return null}}},getElementById(id){return node(id)},addEventListener(type,fn){listeners.set(type,fn)},documentElement:node('root')};
  const context=vm.createContext({...cropping,...markup,...geometry,...properties,...roadmap,...shapes,...importing,document,window:{addEventListener(){}},crypto:{randomUUID:()=>crypto.randomUUID()},
    location:{hash:'',replace(url){requests.push({navigation:url})}},URLSearchParams,sessionStorage:(()=>{const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)}})(),structuredClone,setTimeout,clearTimeout,console,fetch:async(url,options)=>{requests.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>({})}}});
  const source=(await readFile(new URL('./public/app.js',import.meta.url),'utf8')).replace(/^import[^\n]+\n/,'').replace(/init\(\);\s*$/,'');
  vm.runInContext(source+'\nglobalThis.ui={state,vp,finishDrag,undo,redo,selectObjects,changeDragConstraint,groupSelection,ungroupSelection,toggleSelectionLock,formatSelection,arrangeSelection,orderSelection,deleteSelected,copySelection,pasteSelection,setSelectionColor,renderEndpoints,readOnly,template,saveRoadmap,saveInlineRoadmap,beginTextEdit,finishTextEdit,beginImageCrop,finishImageCrop,insertEditingText,applyAppearance,chooseShape,svgExport,applyExternalPayload,openImportPanel,avatarContent,syncGooglePhotoIfNeeded,setGoogleEnabled(value){googleEnabled=value},nodes:null};',context);
  const app=context.ui;app.state.board={id:'fixture'};app.state.pan={x:100,y:50};app.state.zoom=2;
  const target={dataset:{id:'source'},closest:s=>s==='[data-id]'?target:null};
  const event=(x,y,alt=true)=>({button:0,pointerId:1,clientX:x,clientY:y,altKey:alt,target,preventDefault(){}});
  return {...app,requests,node,tools,colors,arrangeButtons,textPositionButtons,event,listeners};
}

test('Painel visual mostra prévia sem salvar, aplica com um clique e permite desfazer com o painel aberto',async()=>{
  const app=await ui();for(const [id,x,y]of [['source',100,100],['second',400,150],['third',700,200]])app.state.objects.set(id,{id,type:'sticky',x,y,w:180,h:160,color:'#ffffff',text:id});app.selectObjects(['source','second','third']);assert.equal(app.node('#arrangeBtn').hidden,false);app.node('#arrangeBtn').onclick();assert.equal(app.node('#arrangePopover').hidden,false);assert.equal(app.arrangeButtons.length,8);
  const left=app.arrangeButtons.find(b=>b.dataset.arrange==='left');left.onpointerenter();assert.match(app.node('#arrangePreview').innerHTML,/x="100"/);assert.equal(app.state.objects.get('second').x,400);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);left.onpointerleave();assert.equal(app.node('#arrangePreview').innerHTML,'');
  const top=app.arrangeButtons.find(b=>b.dataset.arrange==='top');top.onclick();await app.state.pending;assert.ok([...app.state.objects.values()].every(o=>o.y===100));assert.equal(app.node('#arrangePopover').hidden,false);top.onclick();await app.state.pending;assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
  app.node('#arrangePopover').onkeydown({key:'z',ctrlKey:true,preventDefault(){}});await app.state.pending;assert.equal(app.state.objects.get('second').y,150);app.node('#arrangePopover').onkeydown({key:'z',ctrlKey:true,shiftKey:true,preventDefault(){}});await app.state.pending;assert.equal(app.state.objects.get('second').y,100);
});
test('Distribuição exige três unidades, respeita grupos e bloqueia edição de visualizadores',async()=>{
  const app=await ui();for(const [id,x,groupId]of [['source',100,'group'],['second',300,'group'],['third',650,null],['fourth',1000,null]])app.state.objects.set(id,{id,type:'sticky',x,y:100,w:100,h:100,color:'#ffffff',text:id,groupId});app.selectObjects(['source','third']);app.node('#arrangeBtn').onclick();assert.equal(app.arrangeButtons.find(b=>b.dataset.arrange==='distributeX').disabled,true);assert.equal(app.node('#arrangeCount').textContent,'2 itens');app.selectObjects(['source','third','fourth']);assert.equal(app.node('#arrangePopover').hidden,true);app.node('#arrangeBtn').onclick();const distribute=app.arrangeButtons.find(b=>b.dataset.arrange==='distributeX');assert.equal(distribute.disabled,false);distribute.onclick();await app.state.pending;assert.equal(app.state.objects.get('second').x-app.state.objects.get('source').x,200);
  app.state.user={role:'viewer'};app.selectObjects(['source','third']);assert.equal(app.node('#arrangeBtn').disabled,true);assert.equal(app.node('#arrangePopover').hidden,true);app.node('#arrangeBtn').onclick();assert.equal(app.node('#arrangePopover').hidden,true);
});

test('Organizar aparece somente para várias unidades e grupos têm um contorno único',async()=>{
  const app=await ui();for(const [id,x,groupId]of [['source',100,'first'],['second',250,'first'],['third',600,'last'],['fourth',750,'last']])app.state.objects.set(id,{id,type:'rect',x,y:100,w:100,h:100,text:id,color:'#ffffff',groupId});
  app.selectObjects([]);assert.equal(app.node('#arrangeBtn').hidden,true);
  app.selectObjects(['source'],false);assert.equal(app.node('#arrangeBtn').hidden,true);assert.equal(app.node('#groupBounds').hidden,true);assert.equal(app.node('#objectSelection').hidden,false);
  app.selectObjects(['source']);assert.equal(app.node('#arrangeBtn').hidden,true);assert.equal(app.node('#selectionCount').textContent,'1 grupo selecionado');assert.equal(app.node('#objectSelection').hidden,true);assert.equal((app.node('#groupBounds').innerHTML.match(/selection-group-outline/g)||[]).length,1);assert.match(app.node('#groupBounds').innerHTML,/width:250px;height:100px/);
  app.selectObjects(['source','third']);assert.equal(app.node('#arrangeBtn').hidden,false);assert.equal(app.node('#selectionCount').textContent,'2 itens selecionados');assert.equal((app.node('#groupBounds').innerHTML.match(/selection-group-outline/g)||[]).length,2);
  app.vp.onpointerdown({...app.event(320,280,false),shiftKey:true});app.finishDrag();assert.deepEqual([...app.state.selection],['third','fourth']);assert.equal(app.node('#arrangeBtn').hidden,true);
  const html=await readFile(new URL('./public/index.html',import.meta.url),'utf8');assert.ok(html.indexOf('id="arrangeBtn"')<html.indexOf('id="textQuickbar"'));assert.match(html,/<button id="arrangeBtn"[^>]*hidden[^>]*>[\s\S]*?<span>Organizar<\/span>/);
});

test('Prévia e alinhamento usam a caixa do grupo e desfazer recupera todos os membros',async()=>{
  const app=await ui(),objects=[{id:'source',type:'frame',x:100,y:100,w:300,h:250,groupId:'first'},{id:'label',type:'text',x:125,y:140,w:180,h:40,groupId:'first',text:'Título'},{id:'third',type:'frame',x:600,y:250,w:400,h:300,groupId:'last'},{id:'fourth',type:'text',x:640,y:310,w:200,h:40,groupId:'last',text:'Outro título'}];
  for(const o of objects)app.state.objects.set(o.id,{...o,color:'#ffffff'});app.selectObjects(['source','third']);app.node('#arrangeBtn').onclick();const top=app.arrangeButtons.find(b=>b.dataset.arrange==='top');top.onfocus();assert.equal((app.node('#arrangePreview').innerHTML.match(/<rect /g)||[]).length,1);assert.match(app.node('#arrangePreview').innerHTML,/x="600" y="100" width="400" height="300"/);assert.equal(app.requests.length,0);
  top.onclick();await app.state.pending;assert.equal(app.state.objects.get('fourth').y,160);assert.equal(app.state.objects.get('third').y,100);assert.equal(app.state.objects.get('fourth').x-app.state.objects.get('third').x,40);assert.equal(app.state.objects.get('fourth').groupId,'last');assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
  app.undo();await app.state.pending;for(const o of objects){assert.equal(app.state.objects.get(o.id).x,o.x);assert.equal(app.state.objects.get(o.id).y,o.y)}app.redo();await app.state.pending;assert.equal(app.state.objects.get('fourth').y,160);
});

test('Duplo clique entra no grupo sem desagrupar e arrasta somente o membro selecionado',async()=>{
  const app=await ui();app.state.objects.set('source',{...sticky(),groupId:'group'});app.state.objects.set('second',{...sticky(),id:'second',x:600,y:350,groupId:'group'});
  const click=()=>{const e=pointer(app,320,280);app.vp.onpointerdown(e);app.vp.onpointerup(e)};click();assert.equal(app.state.selection.size,2);assert.equal(app.state.editingGroup,null);click();assert.equal(app.state.editingGroup,'group');assert.deepEqual([...app.state.selection],['source']);assert.equal(app.node('#exitGroupBtn').hidden,false);assert.equal(app.node('#arrangeBtn').hidden,true);assert.match(app.node('#groupBounds').innerHTML,/editing-group-outline/);assert.match(app.node('#objectSelection').innerHTML,/data-id="source"/);
  app.vp.ondblclick(pointer(app,320,280));assert.equal(app.node('created-textarea').value,undefined);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
  app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointermove(pointer(app,560,400));app.vp.onpointerup(pointer(app,560,400));await app.state.pending;
  assert.equal(app.state.objects.get('source').x,220);assert.equal(app.state.objects.get('source').y,160);assert.equal(app.state.objects.get('second').x,600);assert.equal(app.state.objects.get('second').y,350);assert.equal(app.requests.find(r=>r.url.endsWith('/objects')).body.changes.length,1);assert.ok([...app.state.objects.values()].every(o=>o.groupId==='group'));
  app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').x,100);assert.equal(app.state.editingGroup,'group');app.redo();await app.state.pending;assert.equal(app.state.objects.get('source').x,220);
  const key={key:'Enter',target:{tagName:'DIV',closest(){return null}},preventDefault(){}};app.listeners.get('keydown')(key);const input=app.node('created-textarea');input.value='Só este item foi editado';app.finishTextEdit();await app.state.pending;assert.equal(app.state.objects.get('source').text,'Só este item foi editado');assert.equal(app.state.objects.get('second').text,sticky().text);assert.equal(app.state.objects.get('source').groupId,'group');
  app.node('#exitGroupBtn').onclick();assert.equal(app.state.editingGroup,null);assert.equal(app.state.selection.size,2);assert.equal(app.node('#exitGroupBtn').hidden,true);assert.doesNotMatch(app.node('#groupBounds').innerHTML,/editing-group-outline/);
});

test('Dentro do grupo seleciona, alinha e remove apenas os membros escolhidos; fora volta à seleção de grupos',async()=>{
  const app=await ui();for(const [id,x,groupId]of [['source',100,'group'],['second',400,'group'],['third',700,'group'],['outside',1100,'other'],['outside-2',1400,'other']])app.state.objects.set(id,{...sticky(),id,x,groupId});app.vp.ondblclick(pointer(app,320,280));assert.equal(app.state.editingGroup,'group');
  app.selectObjects(['source','second']);assert.equal(app.state.selection.size,2);assert.equal(app.node('#arrangeBtn').hidden,false);app.arrangeSelection('left');await app.state.pending;assert.equal(app.state.objects.get('second').x,100);assert.equal(app.state.objects.get('third').x,700);
  app.selectObjects(['source','second']);const e={...pointer(app,320,280),shiftKey:true};app.vp.onpointerdown(e);app.vp.onpointerup(e);assert.deepEqual([...app.state.selection],['second']);
  app.selectObjects(['source']);app.deleteSelected();await app.state.pending;assert.equal(app.state.objects.has('source'),false);assert.equal(app.state.objects.get('second').groupId,'group');assert.equal(app.state.objects.get('third').groupId,'group');app.undo();await app.state.pending;
  app.listeners.get('keydown')({key:'Escape',target:{tagName:'DIV',closest(){return null}},preventDefault(){}});assert.equal(app.state.editingGroup,null);assert.equal(app.state.selection.size,3);
  app.vp.ondblclick(pointer(app,320,280));const blank=pointer(app,2100,1700,{blank:true});app.vp.onpointerdown(blank);app.vp.onpointerup(blank);assert.equal(app.state.editingGroup,null);assert.equal(app.state.selection.size,0);
  app.selectObjects(['outside']);assert.equal(app.state.selection.size,2);assert.equal(app.node('#arrangeBtn').hidden,true);
});

test('Entrada no grupo respeita bloqueio e visualização e encerra após desagrupamento remoto',async()=>{
  for(const viewer of [false,true]){const app=await ui();app.state.objects.set('source',{...sticky(),groupId:'group',locked:!viewer});app.state.objects.set('second',{...sticky(),id:'second',x:500,groupId:'group'});if(viewer)app.state.user={role:'viewer'};app.vp.ondblclick(pointer(app,320,280));assert.equal(app.state.editingGroup,null);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0)}
  const app=await ui();app.state.objects.set('source',{...sticky(),groupId:'group'});app.state.objects.set('second',{...sticky(),id:'second',x:500,groupId:'group'});app.vp.ondblclick(pointer(app,320,280));assert.equal(app.state.editingGroup,'group');for(const o of app.state.objects.values())o.groupId=null;app.selectObjects(['source'],false);assert.equal(app.state.editingGroup,null);assert.equal(app.node('#exitGroupBtn').hidden,true);
});
test('Escape fecha o painel e remove a prévia mantendo a seleção',async()=>{
  const app=await ui();for(const [id,x]of [['source',100],['second',400]])app.state.objects.set(id,{id,type:'sticky',x,y:100,w:100,h:100,color:'#ffffff',text:id});app.selectObjects(['source','second']);app.node('#arrangeBtn').onclick();app.arrangeButtons[0].onfocus();assert.ok(app.node('#arrangePreview').innerHTML);app.listeners.get('keydown')({key:'Escape',preventDefault(){},target:{tagName:'BUTTON',closest(){return true}}});assert.equal(app.node('#arrangePopover').hidden,true);assert.equal(app.node('#arrangePreview').innerHTML,'');assert.equal(app.state.selection.size,2);
});

test('UI loads, registers all color choices and Alt drag clones the text with reversible history',async()=>{
  const app=await ui(),source={id:'source',type:'sticky',x:100,y:100,w:240,h:190,color:'#c9e8ff',text:'Original',textStyle:{fontSize:21,align:'left',color:'#045077'},textMarks:[{from:0,to:4,bold:true}]};
  app.state.objects.set(source.id,source);
  assert.ok(app.tools.every(b=>typeof b.onclick==='function'));
  assert.ok(app.colors.every(b=>typeof b.onclick==='function'));
  app.vp.onpointerdown(app.event(320,280));
  app.vp.onpointermove(app.event(560,400));
  app.vp.onpointerup(app.event(560,400));
  await app.state.pending;
  const copy=[...app.state.objects.values()].find(o=>o.id!=='source');
  assert.equal(app.state.objects.size,2);assert.equal(copy.x,220);assert.equal(copy.y,160);
  assert.equal(copy.w,240);assert.equal(copy.h,190);assert.equal(copy.color,source.color);assert.equal(copy.text,'Original');assert.deepEqual(copy.textStyle,source.textStyle);assert.deepEqual(copy.textMarks,source.textMarks);
  assert.deepEqual(app.state.objects.get('source'),source);
  const saves=app.requests.filter(r=>r.url.endsWith('/objects'));
  assert.equal(saves.length,1);assert.equal(saves[0].body.changes.length,1);assert.deepEqual(saves[0].body.changes[0].object.textMarks,source.textMarks);
  app.undo();await app.state.pending;assert.equal(app.state.objects.size,1);assert.ok(app.state.objects.has('source'));
  app.redo();await app.state.pending;assert.equal(app.state.objects.get(copy.id).text,'Original');
});

test('Alt click and canceled Alt drag do not create a note or save a change',async()=>{
  for(const cancel of [false,true]){
    const app=await ui(),source={id:'source',type:'sticky',x:100,y:100,w:180,h:160,color:'#fff0a9',text:'Original'};
    app.state.objects.set(source.id,source);app.vp.onpointerdown(app.event(320,280));
    if(cancel){app.vp.onpointermove(app.event(560,400));app.finishDrag(true)}else app.vp.onpointerup(app.event(320,280));
    await app.state.pending;assert.equal(app.state.objects.size,1);assert.deepEqual(app.state.objects.get('source'),source);
    assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
  }
});

const sticky=()=>({id:'source',type:'sticky',x:100,y:100,w:180,h:160,color:'#c9e8ff',text:'Original'});
test('Barra compacta alterna painéis, fecha com Escape e ao trocar seleção sem perder dimensões ou alinhamento',async()=>{
  const app=await ui();app.state.objects.set('source',{...sticky(),type:'rect'});app.state.objects.set('other',{...sticky(),id:'other'});app.selectObjects(['source']);app.node('#selectionMore').onclick();assert.equal(app.node('#selectionMorePanel').hidden,false);assert.equal(app.node('#selectionMore').attributes['aria-expanded'],'true');
  app.node('#objectWidth').value='260';app.node('#objectWidth').onchange();await app.state.pending;assert.equal(app.state.objects.get('source').w,260);assert.equal(app.node('#selectionMorePanel').hidden,false);
  app.node('#textAlignmentBtn').onclick();assert.equal(app.node('#selectionMorePanel').hidden,true);assert.equal(app.node('#textAlignmentPanel').hidden,false);app.node('#textQuickVertical').value='bottom';app.node('#textQuickVertical').onchange();await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.vertical,'bottom');
  app.listeners.get('#selectionbar:keydown')({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(app.node('#textAlignmentPanel').hidden,true);assert.equal(app.node('#textAlignmentBtn').focused,true);
  app.node('#selectionMore').onclick();app.selectObjects(['other']);assert.equal(app.node('#selectionMorePanel').hidden,true);assert.equal(app.node('#selectionMore').attributes['aria-expanded'],'false');
});
test('Bloqueio rápido permite desbloquear e barra continua protegida para visualizadores',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.selectObjects(['source']);app.node('#selectionLock').onclick();await app.state.pending;assert.equal(app.state.objects.get('source').locked,true);assert.equal(app.node('#selectionLock').attributes['aria-label'],'Desbloquear seleção');assert.equal(app.node('#textQuickBold').disabled,true);app.node('#selectionLock').onclick();await app.state.pending;assert.equal(app.state.objects.get('source').locked,false);app.state.user={role:'viewer'};app.selectObjects(['source']);assert.equal(app.node('#selectionLock').disabled,true);assert.equal(app.node('#duplicateBtn').disabled,true);assert.equal(app.node('#objectWidth').disabled,true);
});
test('Texto se mantém centralizado durante edição e ao salvar; digitar mais linhas recalcula a posição',async()=>{
  for(const type of ['sticky','rect','ellipse','text']){const app=await ui(),source={...sticky(),type,h:240};app.state.objects.set('source',source);const input=app.beginTextEdit('source');assert.equal(input.className,'object-text-editor');assert.match(input.style.cssText,/text-align:center/);assert.ok(parseFloat(input.style.paddingTop)>40);const before=parseFloat(input.style.paddingTop);input.value='Primeira\nSegunda\nTerceira';input.oninput();assert.ok(parseFloat(input.style.paddingTop)<before);assert.equal(input.style.height,'240px');input.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(properties.textFormat(app.state.objects.get('source')).vertical,'middle');assert.equal(properties.textFormat(app.state.objects.get('source')).align,'center');assert.equal(app.node('#obj-source .label').hidden,false)}
  const app=await ui();app.state.objects.set('source',{...sticky(),textStyle:{align:'left',vertical:'top'}});const input=app.beginTextEdit('source');assert.match(input.style.cssText,/text-align:left/);assert.equal(input.style.paddingTop,'19px');input.value='Mudança cancelada';input.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(app.state.objects.get('source').text,'Original');
});
test('Presença usa foto Google válida, conserva iniciais e rejeita endereços externos ou HTML',async()=>{
  const app=await ui(),user={name:'Lucas Silva',avatarUrl:'https://lh3.googleusercontent.com/photo=s96-c'};const html=app.avatarContent(user);assert.match(html,/avatar-initials">LS/);assert.match(html,/data-profile-photo/);assert.match(html,/referrerpolicy="no-referrer"/);for(const avatarUrl of ['javascript:alert(1)','https://evil.test/photo','https://lh3.googleusercontent.com.evil.test/photo','https://lh3.googleusercontent.com/photo" onerror="bad'])assert.doesNotMatch(app.avatarContent({...user,avatarUrl}),/<img/);let removed=false;app.listeners.get('error')({target:{matches:()=>true,remove(){removed=true}}});assert.equal(removed,true);
});
test('Ferramenta de seta começa dentro da nota, conecta, cria novo card no vazio e preserva o modo de seleção',async()=>{
  for(const mode of ['connect','blank','cancel','click']){const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('target',{...sticky(),id:'target',x:500});app.state.tool='line';app.vp.onpointerdown(pointer(app,450,400));
    if(mode==='click'){app.vp.onpointerup(pointer(app,450,400));assert.equal(app.state.objects.size,2);const target={dataset:{id:'target'},closest(s){return s==='[data-id]'?this:null}};app.vp.onpointerdown({...pointer(app,1150,400),target})}
    else{const end=mode==='connect'?{x:500,y:180}:{x:800,y:400};app.vp.onpointermove(pointer(app,end.x*2+100,end.y*2+50,{blank:true}));if(mode==='cancel')app.finishDrag(true);else app.vp.onpointerup(pointer(app,end.x*2+100,end.y*2+50,{blank:true}))}
    await app.state.pending;assert.equal(app.state.objects.get('source').x,100);assert.equal(app.state.objects.get('source').y,100);const lines=[...app.state.objects.values()].filter(o=>o.type==='line');if(mode==='cancel'){assert.equal(lines.length,0);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0)}else{assert.equal(lines.length,1);assert.equal(lines[0].from,'source');if(mode!=='blank')assert.equal(lines[0].to,'target');else assert.equal(app.state.objects.size,4);assert.equal(app.state.tool,'select');app.undo();await app.state.pending;assert.equal(app.state.objects.size,2)}
  }
  const app=await ui();app.state.objects.set('source',sticky());app.vp.onpointerdown(pointer(app,450,400));app.vp.onpointermove(pointer(app,650,500));app.vp.onpointerup(pointer(app,650,500));await app.state.pending;assert.equal(app.state.objects.size,1);assert.equal(app.state.objects.get('source').x,200);
});
test('Arrastar aresta angular salva o caminho, preserva pontas e permite desfazer, refazer e cancelar',async()=>{
  const app=await ui(),line={...geometry.newFreeArrow({x:100,y:100},{x:500,y:300},'source'),lineStyle:{route:'elbow',start:'none',end:'arrow'}};app.state.objects.set('source',line);app.selectObjects(['source']);assert.match(app.node('#endpointHandles').innerHTML,/data-line-segment="middle"/);const segment={dataset:{lineSegment:'middle',lineId:'source',axis:'x'}},target={closest:s=>s==='[data-line-segment]'?segment:null};
  app.vp.onpointerdown({...pointer(app,700,450),target});app.vp.onpointermove(pointer(app,820,500));app.vp.onpointerup(pointer(app,820,500));await app.state.pending;assert.equal(app.state.objects.get('source').lineStyle.elbow.offset,60);assert.deepEqual(app.state.objects.get('source').points,line.points);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').lineStyle.elbow,undefined);app.redo();await app.state.pending;assert.equal(app.state.objects.get('source').lineStyle.elbow.offset,60);
  app.vp.onpointerdown({...pointer(app,820,450),target});app.vp.onpointermove(pointer(app,900,500));app.finishDrag(true);assert.equal(app.state.objects.get('source').lineStyle.elbow.offset,60);
  app.listeners.get('#endpointHandles:keydown')({key:'ArrowRight',shiftKey:true,target,preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(app.state.objects.get('source').lineStyle.elbow.offset,65);app.state.user={role:'viewer'};app.selectObjects(['source']);assert.equal(app.node('#endpointHandles').innerHTML,'');
});
test('Enviar forma para trás coloca o fundo abaixo das setas, persiste e desfaz a camada',async()=>{
  const app=await ui(),shape={...sticky(),type:'rect',w:700,h:400,text:'Fundo do fluxo',z:10,shapeStyle:{...shapes.DEFAULT_SHAPE_STYLE}},line={...geometry.newFreeArrow({x:120,y:150},{x:500,y:200},'arrow'),z:20},card={...sticky(),id:'card',z:30};
  for(const o of [shape,line,card])app.state.objects.set(o.id,o);app.selectObjects(['source']);app.orderSelection(false);await app.state.pending;
  const back=app.state.objects.get('source');assert.equal(properties.elementLayer(back),1);assert.ok(properties.elementLayer(back)<properties.elementLayer(line));assert.ok(properties.elementLayer(line)<properties.elementLayer(card));assert.match(app.node('#objects').innerHTML,/data-id="source" data-layer="1"/);
  const svg=app.svgExport();assert.ok(svg.indexOf('d="M120 150 L500 200"')>svg.indexOf('Fundo do fluxo'));assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
  app.undo();await app.state.pending;assert.equal(properties.elementLayer(app.state.objects.get('source')),3);app.redo();await app.state.pending;assert.equal(properties.elementLayer(app.state.objects.get('source')),1);app.orderSelection(true);await app.state.pending;assert.equal(properties.elementLayer(app.state.objects.get('source')),3);assert.ok(app.state.objects.get('source').z>card.z);
  assert.equal(properties.elementLayer({type:'frame',z:100}),0);assert.equal(properties.elementLayer({type:'line',z:-20}),2);assert.equal(properties.elementLayer({type:'pen',z:-20}),4);
});
test('Frame é selecionado pelo interior, pode ser movido e os objetos internos continuam selecionáveis',async()=>{
  const app=await ui(),frame={...sticky(),type:'frame',w:500,h:400};app.state.objects.set('source',frame);
  app.vp.onpointerdown(pointer(app,500,450));app.vp.onpointerup(pointer(app,500,450));assert.deepEqual([...app.state.selection],['source']);assert.equal(app.node('created-textarea').value,undefined);
  app.vp.onpointerdown(pointer(app,500,450));app.vp.onpointermove(pointer(app,700,550));app.vp.onpointerup(pointer(app,700,550));await app.state.pending;assert.equal(app.state.objects.get('source').x,200);assert.equal(app.state.objects.get('source').y,150);
  app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').x,100);
  app.state.objects.set('inside',{...sticky(),id:'inside',x:140,y:140});const target={dataset:{id:'inside'},closest(s){return s==='[data-id]'?this:null}};
  app.vp.onpointerdown({...pointer(app,450,400),target});app.vp.onpointerup({...pointer(app,450,400),target});assert.deepEqual([...app.state.selection],['inside']);
  app.state.tool='line';app.vp.onpointerdown(pointer(app,800,650));app.vp.onpointermove(pointer(app,900,750));app.vp.onpointerup(pointer(app,900,750));await app.state.pending;assert.equal([...app.state.objects.values()].filter(o=>o.type==='line'&&o.free).length,1);
});
test('Alt arraste duplica formas, frames, textos, imagens, desenhos, linhas e roadmap preservando o conteúdo',async()=>{
  const fixtures=['sticky',...shapes.SHAPE_TYPES,'frame','text','image','pen','roadmap','line'];
  for(const type of fixtures){
    const app=await ui(),source={...sticky(),type,text:'Conteúdo',textStyle:{fontFamily:'Poppins',fontSize:21,color:'#045077'},...(type==='frame'?{frameStyle:{...properties.DEFAULT_FRAME_STYLE,opacity:45}}:{}),...(shapes.SHAPE_TYPES.includes(type)?{shapeStyle:{...shapes.DEFAULT_SHAPE_STYLE,opacity:65}}:{}),...(type==='image'?{src:'data:image/png;base64,test'}:{}),...(['line','pen'].includes(type)?{points:[[0,0],[1,1]],...(type==='line'?{free:true,lineStyle:{start:'none',end:'arrow',pattern:'dashed',width:3}}:{})}:{}),...(type==='roadmap'?{roadmap:roadmap.newRoadmap('source',new Date('2026-11-04T12:00:00Z')).roadmap}:{})};
    app.state.objects.set('source',source);app.vp.onpointerdown(pointer(app,320,280,{alt:true}));app.vp.onpointermove(pointer(app,560,400,{alt:true}));app.vp.onpointerup(pointer(app,560,400,{alt:true}));await app.state.pending;
    const copy=[...app.state.objects.values()].find(o=>o.id!=='source');assert.ok(copy,type);assert.equal(copy.type,type);assert.equal(copy.x,220);assert.equal(copy.y,160);assert.equal(copy.text,source.text);assert.equal(copy.color,source.color);assert.equal(copy.w,source.w);assert.equal(copy.h,source.h);
    for(const key of ['textStyle','shapeStyle','frameStyle','lineStyle','points','src','roadmap'])assert.deepEqual(copy[key],source[key],type+' '+key);
    assert.deepEqual(app.state.objects.get('source'),source);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.size,1);app.redo();await app.state.pending;assert.equal(app.state.objects.size,2);
  }
});
test('Alt arraste duplica grupos com conexões internas e permite cancelar a cópia inteira',async()=>{
  for(const cancel of [false,true]){
    const app=await ui(),a={...sticky(),type:'rect',groupId:'group'},b={...a,id:'second',x:400},line={id:'connection',type:'line',from:'source',to:'second',x:0,y:0,w:1,h:1,color:'#000000',text:'Ligação'};
    for(const o of [a,b,line])app.state.objects.set(o.id,o);app.vp.onpointerdown(pointer(app,320,280,{alt:true}));app.vp.onpointermove(pointer(app,560,400,{alt:true}));if(cancel)app.finishDrag(true);else app.vp.onpointerup(pointer(app,560,400,{alt:true}));await app.state.pending;
    if(cancel){assert.equal(app.state.objects.size,3);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);continue}
    const copies=[...app.state.objects.values()].filter(o=>!['source','second','connection'].includes(o.id)),cards=copies.filter(o=>o.type==='rect'),copyLine=copies.find(o=>o.type==='line');assert.equal(copies.length,3);assert.equal(cards[0].groupId,cards[1].groupId);assert.notEqual(cards[0].groupId,'group');assert.equal(copyLine.from,cards[0].id);assert.equal(copyLine.to,cards[1].id);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects'))[0].body.changes.length,3);app.undo();await app.state.pending;assert.equal(app.state.objects.size,3);
  }
});
test('Alt arraste de seta ligada cria cópia com pontas móveis sem mover os blocos originais',async()=>{
  const app=await ui(),a={...sticky(),id:'a'},b={...a,id:'b',x:500},line={...geometry.newFreeArrow({x:0,y:0},{x:100,y:0},'source'),free:false,from:'a',to:'b',text:'Relação'};delete line.points;
  for(const o of [a,b,line])app.state.objects.set(o.id,o);const original=geometry.connectionGeometry(line,app.state.objects);
  app.vp.onpointerdown(pointer(app,800,410,{alt:true}));app.vp.onpointermove(pointer(app,1000,510,{alt:true}));app.vp.onpointerup(pointer(app,1000,510,{alt:true}));await app.state.pending;
  const copy=[...app.state.objects.values()].find(o=>!['a','b','source'].includes(o.id)),path=geometry.connectionGeometry(copy,app.state.objects);assert.equal(copy.from,undefined);assert.equal(copy.to,undefined);assert.equal(path.start.x,original.start.x+100);assert.equal(path.start.y,original.start.y+50);assert.equal(path.end.x,original.end.x+100);assert.equal(path.end.y,original.end.y+50);assert.equal(app.state.objects.get('a').x,100);assert.equal(app.state.objects.get('source').from,'a');
});
test('Alt sem arrastar, cancelamento, bloqueio e visualização não duplicam elementos',async()=>{
  for(const mode of ['click','cancel','locked','viewer']){const app=await ui(),source={...sticky(),type:'rect',locked:mode==='locked'};app.state.objects.set('source',source);if(mode==='viewer')app.state.user={role:'viewer'};app.vp.onpointerdown(pointer(app,320,280,{alt:true}));if(mode!=='click')app.vp.onpointermove(pointer(app,560,400,{alt:true}));if(mode==='cancel')app.finishDrag(true);else app.vp.onpointerup(pointer(app,mode==='click'?320:560,mode==='click'?280:400,{alt:true}));await app.state.pending;assert.equal(app.state.objects.size,1);assert.deepEqual(app.state.objects.get('source'),source);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0)}
});
test('Arrastar entre dois cards mostra espaços iguais, salva só o card movido e desfaz o encaixe',async()=>{
  const app=await ui();for(const [id,x]of [['left',0],['source',200],['right',500]])app.state.objects.set(id,{...sticky(),id,x,w:100});
  app.vp.onpointerdown(pointer(app,500,410));app.vp.onpointermove(pointer(app,606,410));assert.equal(app.state.objects.get('source').x,250);assert.match(app.node('#spacingGuides').innerHTML,/150 px/);assert.equal(app.state.objects.get('left').x,0);assert.equal(app.state.objects.get('right').x,500);
  app.vp.onpointerup(pointer(app,606,410));await app.state.pending;assert.equal(app.node('#spacingGuides').innerHTML,'');const saves=app.requests.filter(r=>r.url.endsWith('/objects'));assert.equal(saves.length,1);assert.equal(saves[0].body.changes.length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').x,200);app.redo();await app.state.pending;assert.equal(app.state.objects.get('source').x,250);
});
test('Shift preserva o ângulo e cancelar remove guias sem salvar a posição encaixada',async()=>{
  const app=await ui();for(const [id,x]of [['left',0],['source',200],['right',500]])app.state.objects.set(id,{...sticky(),id,x,w:100});
  app.vp.onpointerdown(pointer(app,500,410));app.vp.onpointermove(pointer(app,606,410));assert.equal(app.state.objects.get('source').x,250);app.changeDragConstraint(true);assert.equal(app.state.objects.get('source').x,253);assert.doesNotMatch(app.node('#spacingGuides').innerHTML,/150 px/);app.changeDragConstraint(false);assert.equal(app.state.objects.get('source').x,250);app.finishDrag(true);assert.equal(app.state.objects.get('source').x,200);assert.equal(app.node('#spacingGuides').innerHTML,'');assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});
test('Alt arraste encaixa uma cópia no intervalo da sequência e cancelar preserva as notas originais',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('next',{...sticky(),id:'next',x:460});app.vp.onpointerdown(pointer(app,320,410,{alt:true}));app.vp.onpointermove(pointer(app,1766,410,{alt:true}));const copy=[...app.state.objects.values()].find(o=>!['source','next'].includes(o.id));assert.equal(copy.x,820);assert.match(app.node('#spacingGuides').innerHTML,/180 px/);app.finishDrag(true);assert.equal(app.state.objects.size,2);assert.equal(app.node('#spacingGuides').innerHTML,'');
});
test('Encaixe vertical corrige card alguns pixels abaixo dos vizinhos, mostra guia e persiste a altura',async()=>{
  const app=await ui();app.state.zoom=1;for(const [id,x,y]of [['left',160,120],['source',440,123.667],['right',720,120]])app.state.objects.set(id,{...sticky(),id,x,y});const event=pointer(app,1000,450);app.vp.onpointerdown(event);app.vp.onpointermove(pointer(app,1004,450));near(app.state.objects.get('source').y,120);assert.equal(app.state.objects.get('source').x,440);assert.match(app.node('#spacingGuides').innerHTML,/alignment-guide/);assert.match(app.node('#spacingGuides').innerHTML,/100 px/);app.vp.onpointerup(pointer(app,1004,450));await app.state.pending;near(app.state.objects.get('source').y,120);assert.equal(app.node('#spacingGuides').innerHTML,'');app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').y,123.667);
});
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-8,value+' != '+expected);
function pointer(app,x,y,{shift=false,alt=false,blank=false}={}){return {...app.event(x,y,alt),shiftKey:shift,...(blank?{target:{closest(){return null}}}:{})}}

test('Shift arrasta uma nota já selecionada no eixo horizontal e preserva Shift clique',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.selectObjects(['source']);
  app.vp.onpointerdown(pointer(app,320,280,{shift:true}));app.vp.onpointermove(pointer(app,560,300,{shift:true}));app.vp.onpointerup(pointer(app,560,300,{shift:true}));await app.state.pending;
  assert.equal(app.state.objects.get('source').x,220);assert.equal(app.state.objects.get('source').y,100);assert.equal(app.state.selection.size,1);
  app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').x,100);
  app.vp.onpointerdown(pointer(app,320,280,{shift:true}));app.vp.onpointerup(pointer(app,320,280,{shift:true}));await app.state.pending;assert.equal(app.state.selection.size,0);
  app.vp.onpointerdown(pointer(app,320,280,{shift:true}));app.vp.onpointerup(pointer(app,320,280,{shift:true}));assert.equal(app.state.selection.size,1);
});

test('Pressionar e soltar Shift durante o arraste atualiza a prévia sem acumular deslocamentos',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());
  app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointermove(pointer(app,560,300));assert.equal(app.state.objects.get('source').y,110);
  app.changeDragConstraint(true);assert.equal(app.state.objects.get('source').y,100);assert.match(app.node('#dragGuide').innerHTML,/0°/);
  app.changeDragConstraint(false);assert.equal(app.state.objects.get('source').y,110);assert.equal(app.node('#dragGuide').innerHTML,'');
  app.vp.onpointerup(pointer(app,560,300,{shift:true}));await app.state.pending;assert.equal(app.state.objects.get('source').y,100);assert.equal(app.node('#dragGuide').innerHTML,'');
});

test('Grupo com nota e seta livre mantém espaçamento e direção de 30 graus',async()=>{
  const app=await ui(),line=geometry.newFreeArrow({x:400,y:100},{x:500,y:100},'line');app.state.objects.set('source',sticky());app.state.objects.set('line',line);app.selectObjects(['source','line']);
  app.vp.onpointerdown(pointer(app,320,280,{shift:true}));app.vp.onpointermove(pointer(app,560,400,{shift:true}));app.vp.onpointerup(pointer(app,560,400,{shift:true}));await app.state.pending;
  const note=app.state.objects.get('source'),arrow=app.state.objects.get('line');near((note.y-100)/(note.x-100),Math.tan(Math.PI/6));near(arrow.x-note.x,300);near(arrow.y-note.y,0);assert.equal(app.state.selection.size,2);
  app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').x,100);assert.equal(app.state.objects.get('line').x,400);
});

test('Alt com Shift clona o conteúdo alinhado verticalmente e Escape cancela',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.vp.onpointerdown(pointer(app,320,280,{alt:true,shift:true}));app.vp.onpointermove(pointer(app,340,500,{alt:true,shift:true}));app.vp.onpointerup(pointer(app,340,500,{alt:true,shift:true}));await app.state.pending;
  const copy=[...app.state.objects.values()].find(o=>o.id!=='source');assert.equal(copy.x,100);assert.equal(copy.y,210);assert.equal(copy.text,'Original');assert.equal(copy.color,'#c9e8ff');assert.equal(app.state.objects.get('source').y,100);
  app.undo();await app.state.pending;app.vp.onpointerdown(pointer(app,320,280,{shift:true}));app.vp.onpointermove(pointer(app,560,400,{shift:true}));app.finishDrag(true);assert.equal(app.state.objects.get('source').x,100);assert.equal(app.node('#dragGuide').innerHTML,'');
});

test('Seta livre preta salva o mesmo ângulo de 30 graus mostrado na prévia',async()=>{
  const app=await ui();app.state.tool='line';app.vp.onpointerdown(pointer(app,400,350,{blank:true}));app.vp.onpointermove(pointer(app,640,470,{blank:true,shift:true}));assert.match(app.node('#dragGuide').innerHTML,/30°/);
  app.vp.onpointerup(pointer(app,640,470,{blank:true,shift:true}));await app.state.pending;const arrow=[...app.state.objects.values()][0],g=geometry.connectionGeometry(arrow,app.state.objects);near((g.end.y-g.start.y)/(g.end.x-g.start.x),Math.tan(Math.PI/6));assert.equal(arrow.color,'#000000');assert.match(app.node('#links').innerHTML,/stroke="#000000"/);
  app.undo();await app.state.pending;assert.equal(app.state.objects.size,0);app.redo();await app.state.pending;assert.equal(app.state.objects.size,1);
});

test('Ferramentas criam formas brancas e texto escuro por padrão',async()=>{
  for(const type of ['rect','ellipse','diamond','text']){const app=await ui();app.state.tool=type;app.vp.onpointerdown(pointer(app,500,400,{blank:true}));await app.state.pending;assert.equal([...app.state.objects.values()][0].color,type==='text'?'#1e131e':'#ffffff')}
});


test('Shift na bolinha cria card branco alinhado e seta preta com uma única ação de desfazer',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());
  const handle={dataset:{side:'right'}},target={dataset:{id:'source'},closest:s=>s==='[data-id]'?target:s==='.connection-handle'?handle:null};
  app.vp.onpointerdown({...pointer(app,698,410,{shift:true}),target});app.vp.onpointermove({...pointer(app,1080,460,{shift:true}),target});app.vp.onpointerup({...pointer(app,1080,460,{shift:true}),target});await app.state.pending;
  const card=[...app.state.objects.values()].find(o=>o.type==='sticky'&&o.id!=='source'),line=[...app.state.objects.values()].find(o=>o.type==='line');
  near(card.y+card.h/2,180);assert.equal(card.color,'#ffffff');assert.equal(line.color,'#000000');assert.equal(app.state.objects.size,3);app.undo();await app.state.pending;assert.equal(app.state.objects.size,1);
});


test('Agrupar persiste seleção conjunta, formata o grupo e desfaz cada ação',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('second',{...sticky(),id:'second',x:400});app.selectObjects(['source','second']);app.groupSelection();await app.state.pending;
  const group=app.state.objects.get('source').groupId;assert.ok(group);assert.equal(app.state.objects.get('second').groupId,group);app.selectObjects(['source']);assert.equal(app.state.selection.size,2);
  app.formatSelection({fontFamily:'Georgia',fontSize:28,bold:true,align:'center',color:'#045077'});await app.state.pending;for(const o of app.state.objects.values())assert.equal(o.textStyle.fontSize,28);
  app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').textStyle,undefined);assert.equal(app.state.objects.get('source').groupId,group);
  app.ungroupSelection();await app.state.pending;app.selectObjects(['source']);assert.equal(app.state.selection.size,1);app.undo();await app.state.pending;app.selectObjects(['source']);assert.equal(app.state.selection.size,2);
  app.selectObjects(['source'],false);assert.equal(app.state.selection.size,1);app.formatSelection({fontSize:36});await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.fontSize,36);assert.equal(app.state.objects.get('second').textStyle,undefined);
});

test('Bloqueio impede movimento, exclusão e formatação até desbloquear',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.selectObjects(['source']);app.toggleSelectionLock();await app.state.pending;assert.equal(app.state.objects.get('source').locked,true);
  app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointermove(pointer(app,560,400));app.vp.onpointerup(pointer(app,560,400));app.setSelectionColor('#ffb8b8');app.formatSelection({fontSize:40});app.deleteSelected();await app.state.pending;
  assert.equal(app.state.objects.size,1);assert.equal(app.state.objects.get('source').x,100);assert.equal(app.state.objects.get('source').textStyle,undefined);assert.equal(app.state.objects.get('source').color,'#c9e8ff');
  app.toggleSelectionLock();await app.state.pending;app.formatSelection({fontSize:40});await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.fontSize,40);
});

test('Copiar e colar preserva fonte e cria um grupo independente',async()=>{
  const app=await ui();app.state.objects.set('source',{...sticky(),groupId:'old-group',textStyle:{fontSize:23,italic:true}});app.state.objects.set('second',{...sticky(),id:'second',groupId:'old-group',x:400});app.selectObjects(['source']);app.copySelection();app.pasteSelection({x:700,y:500});await app.state.pending;
  const copies=[...app.state.objects.values()].filter(o=>!['source','second'].includes(o.id));assert.equal(copies.length,2);assert.notEqual(copies[0].groupId,'old-group');assert.equal(copies[0].groupId,copies[1].groupId);assert.equal(copies[0].textStyle.fontSize,23);assert.equal(copies[0].x,700);app.undo();await app.state.pending;assert.equal(app.state.objects.size,2);
});

test('Paleta aplica HEX personalizado ao conjunto e permite desfazer',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('second',{...sticky(),id:'second',x:400});app.selectObjects(['source','second']);app.setSelectionColor('#f0612d');await app.state.pending;assert.ok([...app.state.objects.values()].every(o=>o.color==='#f0612d'));app.undo();await app.state.pending;assert.ok([...app.state.objects.values()].every(o=>o.color==='#c9e8ff'));
});


test('Selecionar individualmente dentro de um grupo exclui somente aquele membro',async()=>{
  const app=await ui();app.state.objects.set('source',{...sticky(),groupId:'g'});app.state.objects.set('second',{...sticky(),id:'second',groupId:'g',x:400});app.selectObjects(['source'],false);app.deleteSelected();await app.state.pending;assert.equal(app.state.objects.size,1);assert.ok(app.state.objects.has('second'));app.undo();await app.state.pending;assert.equal(app.state.objects.size,2);
});


test('Alterar cor de texto formatado atualiza a cor visível e preserva a fonte',async()=>{
  const app=await ui();app.state.objects.set('source',{...sticky(),type:'text',color:'#000000',textStyle:{color:'#045077',fontSize:30,bold:true}});app.selectObjects(['source']);app.setSelectionColor('#f0612d');await app.state.pending;const o=app.state.objects.get('source');assert.equal(o.color,'#f0612d');assert.equal(o.textStyle.color,'#f0612d');assert.equal(o.textStyle.fontSize,30);assert.equal(o.textStyle.bold,true);
});


test('Arrastar a ponta salva uma conexão parcial e desfazer restaura a âncora',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('dest',{...sticky(),id:'dest',x:500});const line={id:'line',type:'line',from:'source',to:'dest',fromSide:'right',color:'#000000',x:0,y:0,w:1,h:1};app.state.objects.set('line',line);app.selectObjects(['line']);assert.match(app.node('#endpointHandles').innerHTML,/Mover fim da seta/);
  const handle={dataset:{endpoint:'end',lineId:'line'}},target={closest:s=>s==='[data-endpoint]'?handle:null};app.vp.onpointerdown({...pointer(app,1100,410),target});app.vp.onpointermove(pointer(app,900,700));app.vp.onpointerup(pointer(app,900,700));await app.state.pending;
  const moved=app.state.objects.get('line');assert.equal(moved.to,undefined);assert.deepEqual(JSON.parse(JSON.stringify(moved.toPoint)),{x:400,y:325});assert.equal(moved.from,'source');app.undo();await app.state.pending;assert.equal(app.state.objects.get('line').to,'dest');app.redo();await app.state.pending;assert.equal(app.state.objects.get('line').to,undefined);
});
test('Visualizador não move objetos, formata ou cria cópias e não vê controles de ponta',async()=>{
  const app=await ui();app.state.user={role:'viewer',admin:false};app.state.objects.set('source',sticky());app.selectObjects(['source']);app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointermove(pointer(app,560,400));app.vp.onpointerup(pointer(app,560,400));app.formatSelection({fontSize:60});app.setSelectionColor('#ff0000');app.deleteSelected();await app.state.pending;assert.equal(app.state.objects.size,1);assert.equal(app.state.objects.get('source').x,100);assert.equal(app.state.objects.get('source').textStyle,undefined);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
  app.state.objects.set('line',geometry.newFreeArrow({x:0,y:0},{x:100,y:50},'line'));app.selectObjects(['line']);app.renderEndpoints();assert.equal(app.node('#endpointHandles').innerHTML,'');
});


test('Alterações enfileiradas de uma sessão antiga não são enviadas depois de trocar de sessão',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.selectObjects(['source']);app.formatSelection({fontSize:30});app.state.authVersion++;app.state.board=null;await assert.rejects(app.state.pending,/sessão mudou/);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});


test('Ambas as pontas encaixam no ponto externo sem hit do DOM, salvam e desfazem',async()=>{
  for(const endpoint of ['start','end']){
    const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('dest',{...sticky(),id:'dest',x:500});
    const line=geometry.newFreeArrow({x:350,y:330},{x:430,y:370},'line');app.state.objects.set('line',line);app.selectObjects(['line']);
    const handle={dataset:{endpoint,lineId:'line'}},target={closest:s=>s==='[data-endpoint]'?handle:null};
    app.vp.onpointerdown({...pointer(app,800,710),target});
    // The blue port is 38 screen pixels outside the right edge; no object under pointer.
    const x=100+280*2+38,y=50+180*2+5;
    app.vp.onpointermove(pointer(app,x,y));assert.match(app.node('#connectionPreview').innerHTML,/#4262ff20/);
    app.vp.onpointerup(pointer(app,x,y));await app.state.pending;
    const key=endpoint==='start'?'from':'to',saved=app.state.objects.get('line');assert.equal(saved[key],'source');assert.equal(saved[key+'Side'],'right');
    assert.deepEqual(JSON.parse(JSON.stringify(geometry.connectionGeometry(saved,app.state.objects)[endpoint])),{x:280,y:180});
    assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
    app.undo();await app.state.pending;assert.equal(app.state.objects.get('line').free,true);
    app.redo();await app.state.pending;assert.equal(app.state.objects.get('line')[key],'source');
  }
});
test('Reconectar perto da borda preserva posição livre; afastar e cancelar restaura original',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());const line=geometry.newFreeArrow({x:350,y:330},{x:430,y:370},'line');app.state.objects.set('line',line);app.selectObjects(['line']);
  const target={closest:s=>s==='[data-endpoint]'?{dataset:{endpoint:'start',lineId:'line'}}:null};app.vp.onpointerdown({...pointer(app,800,710),target});
  app.vp.onpointermove(pointer(app,670,500));assert.equal(app.state.objects.get('line').from,'source');near(app.state.objects.get('line').fromAnchor.y,.78125);
  app.vp.onpointermove(pointer(app,850,500));assert.equal(app.state.objects.get('line').from,undefined);assert.equal(app.node('#connectionPreview').innerHTML,'');
  app.finishDrag(true);assert.deepEqual(app.state.objects.get('line'),line);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});


test('Criar ligação reconhece bolinha externa do destino sem criar card extra',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('dest',{...sticky(),id:'dest',x:500});
  const object={dataset:{id:'source'}},handle={dataset:{side:'right'}},target={closest:s=>s==='[data-id]'?object:s==='.connection-handle'?handle:null};
  app.vp.onpointerdown({...pointer(app,698,410),target});app.vp.onpointermove(pointer(app,1057,415));app.vp.onpointerup(pointer(app,1057,415));await app.state.pending;
  assert.equal(app.state.objects.size,3);const line=[...app.state.objects.values()].find(o=>o.type==='line');assert.equal(line.from,'source');assert.equal(line.to,'dest');assert.equal(line.toSide,'left');assert.deepEqual(JSON.parse(JSON.stringify(line.toAnchor)),{x:0,y:.5});assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
});


test('Template Roadmap salva datas e status, muda escala e desfaz a alteração inteira',async()=>{
  const app=await ui(),objects=app.template('roadmap');assert.equal(objects.length,1);const object=objects[0];assert.equal(object.type,'roadmap');app.state.objects.set(object.id,object);
  const value=structuredClone(object.roadmap);value.view='quarter';value.tasks[0].start='2026-01-01';value.tasks[0].end='2026-06-30';value.tasks[0].status='in_progress';
  await app.saveRoadmap(object.id,'Plano de produto',value);const saved=app.state.objects.get(object.id);assert.equal(saved.text,'Plano de produto');assert.equal(saved.roadmap.view,'quarter');assert.equal(saved.roadmap.tasks[0].status,'in_progress');
  assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.get(object.id).roadmap.view,'month');app.redo();await app.state.pending;assert.equal(app.state.objects.get(object.id).roadmap.tasks[0].status,'in_progress');
  app.state.user={role:'viewer'};await assert.rejects(app.saveRoadmap(object.id,'Tentativa',value),/não pode/);assert.equal(app.state.objects.get(object.id).text,'Plano de produto');
});


test('Segundo clique edita texto; Enter salva, Ctrl Enter quebra linha e Escape cancela',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointerup(pointer(app,320,280));assert.equal(app.node('created-textarea').value,undefined);
  app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointerup(pointer(app,320,280));const input=app.node('created-textarea');assert.equal(input.value,'Original');input.value='Primeira';input.selectionStart=8;input.selectionEnd=8;
  const key=(key,ctrlKey=false)=>({key,ctrlKey,preventDefault(){},stopPropagation(){}});input.onkeydown(key('Enter',true));assert.equal(input.value,'Primeira\n');input.value+='Segunda';input.onkeydown(key('Enter'));await app.state.pending;assert.equal(app.state.objects.get('source').text,'Primeira\nSegunda');assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
  app.beginTextEdit('source');input.value='Cancelar';input.onkeydown(key('Escape'));assert.equal(app.state.objects.get('source').text,'Primeira\nSegunda');app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').text,'Original');
});
test('Texto em seta ancorada é editável e preserva extremos e estilo',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('dest',{...sticky(),id:'dest',x:500});const line={id:'line',type:'line',x:0,y:0,w:1,h:1,color:'#000000',text:'',from:'source',to:'dest',lineStyle:{start:'dot',end:'none',pattern:'dashed',width:3}};app.state.objects.set('line',line);app.selectObjects(['line']);
  const target={closest:s=>s==='[data-line]'?{dataset:{line:'line'}}:null};app.vp.onpointerdown({...pointer(app,800,410),target});app.vp.onpointerup({...pointer(app,800,410),target});const input=app.node('created-textarea');input.value='Depende de';app.finishTextEdit();await app.state.pending;
  const saved=app.state.objects.get('line');assert.equal(saved.text,'Depende de');assert.equal(saved.from,'source');assert.equal(saved.to,'dest');assert.equal(saved.lineStyle.start,'dot');assert.match(app.node('#lineLabels').innerHTML,/Depende de/);
  app.state.user={role:'viewer'};assert.equal(app.beginTextEdit('line'),undefined);
});
test('Estilos de frames e linhas persistem em grupo e desfazem',async()=>{
  const app=await ui();app.state.objects.set('frame',{...sticky(),id:'frame',type:'frame'});app.state.objects.set('line',geometry.newFreeArrow({x:0,y:0},{x:100,y:10},'line'));app.selectObjects(['frame','line']);
  app.applyAppearance('frame',{opacity:35,pattern:'dotted',strokeColor:'#f0612d',showText:false,labelPosition:'inside'});app.applyAppearance('line',{start:'dot',end:'arrow',pattern:'dashed',width:4});await app.state.pending;
  assert.equal(app.state.objects.get('frame').frameStyle.opacity,35);assert.equal(app.state.objects.get('line').lineStyle.start,'dot');app.undo();await app.state.pending;assert.equal(app.state.objects.get('line').lineStyle,undefined);app.redo();await app.state.pending;assert.equal(app.state.objects.get('line').lineStyle.width,4);
});
test('Editor de frame salva cores, transparência e contorno em grupo com desfazer',async()=>{
  const app=await ui(),first=geometry.newFrameFromDrag({x:0,y:0},{x:400,y:300},'frame'),second={...first,id:'second',x:450};app.state.objects.set(first.id,first);app.state.objects.set(second.id,second);app.selectObjects(['frame','second']);
  const fields={frameFill:'#cbeef3',frameTransparency:'60',framePattern:'none',frameStroke:'#f0612d',frameWidth:'3',frameRadius:'8',frameShowText:'true',frameLabelPosition:'inside'};
  for(const [key,value]of Object.entries(fields))app.node('#'+key).value=value;
  app.node('#appearanceBtn').onclick();assert.equal(app.node('#frameStroke').disabled,true);assert.match(app.node('#frameStylePreview').style.cssText,/rgba\(203,238,243,0.4\)/);
  app.node('#frameStyleForm').onsubmit({preventDefault(){}});await app.state.pending;
  for(const id of ['frame','second']){const saved=app.state.objects.get(id);assert.equal(saved.color,'#cbeef3');assert.equal(saved.frameStyle.opacity,40);assert.equal(saved.frameStyle.pattern,'none');assert.equal(saved.frameStyle.strokeColor,'#f0612d')}
  app.undo();await app.state.pending;assert.equal(app.state.objects.get('frame').color,'#ffffff');assert.equal(app.state.objects.get('second').frameStyle.opacity,100);
  app.node('#appearanceBtn').onclick();app.node('#framePattern').value='solid';app.node('#framePattern').oninput();assert.equal(app.node('#frameStroke').disabled,false);assert.equal(app.node('#frameWidth').disabled,false);
  app.node('#frameTransparency').value='0';app.node('#frameStyleForm').onsubmit({preventDefault(){}});await app.state.pending;assert.equal(app.state.objects.get('frame').frameStyle.opacity,100);assert.equal(app.state.objects.get('frame').frameStyle.pattern,'solid');
});
test('Frames dos templates usam o mesmo fundo branco e contorno dos frames arrastados',async()=>{
  const app=await ui();for(const kind of ['brainstorm','kanban','retro']){const frames=app.template(kind).filter(o=>o.type==='frame');assert.ok(frames.length);for(const frame of frames){assert.equal(frame.color,'#ffffff');assert.equal(frame.frameStyle.opacity,100);assert.equal(frame.frameStyle.pattern,'solid')}}
});
test('Edição inline do roadmap muda apenas a atividade escolhida e remove percentual legado',async()=>{
  const app=await ui(),object=app.template('roadmap')[0];object.roadmap.tasks[0]={...object.roadmap.tasks[0],progress:100};app.state.objects.set(object.id,object);
  const values={'[data-inline-title]':'Atividade no quadro','[data-inline-start]':'2026-10-01','[data-inline-end]':'2026-11-15','[data-inline-status]':'in_progress'},form={dataset:{inlineRoadmap:object.id,inlineTask:object.roadmap.tasks[0].id},querySelector:s=>({value:values[s]})};
  await app.saveInlineRoadmap(form);const saved=app.state.objects.get(object.id);assert.equal(saved.roadmap.tasks[0].title,'Atividade no quadro');assert.equal(saved.roadmap.tasks[0].status,'in_progress');assert.equal(saved.roadmap.tasks[0].progress,undefined);assert.equal(saved.roadmap.tasks[1].title,object.roadmap.tasks[1].title);
  app.state.user={role:'viewer'};await assert.rejects(app.saveInlineRoadmap(form),/não pode/);
});


test('Espaço ativa mão temporária, move só a tela e restaura a ferramenta ao soltar',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.tool='rect';const key={key:' ',code:'Space',target:{tagName:'DIV',closest(){return null}},preventDefault(){}};
  app.listeners.get('keydown')(key);assert.equal(app.vp.style.cursor,'grab');app.vp.onpointerdown(pointer(app,320,280));assert.equal(app.vp.style.cursor,'grabbing');app.vp.onpointermove(pointer(app,560,400));assert.equal(app.state.pan.x,340);assert.equal(app.state.pan.y,170);assert.equal(app.state.objects.get('source').x,100);
  app.listeners.get('keydown')({...key,repeat:true});app.vp.onpointermove(pointer(app,800,600));assert.equal(app.state.pan.x,580);app.listeners.get('keyup')(key);assert.equal(app.vp.style.cursor,'crosshair');assert.equal(app.state.tool,'rect');app.vp.onpointermove(pointer(app,900,650));assert.equal(app.state.pan.x,580);app.vp.onpointerup(pointer(app,900,650));assert.equal(app.state.objects.size,1);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});
test('Espaço digitado em campo não ativa mão; visualizador também pode mover a tela',async()=>{
  const app=await ui();app.state.tool='select';let prevented=false;const key={key:' ',code:'Space',target:{tagName:'TEXTAREA',closest(){return null}},preventDefault(){prevented=true}};app.listeners.get('keydown')(key);assert.equal(prevented,false);
  app.state.user={role:'viewer'};app.listeners.get('keydown')({...key,target:{tagName:'DIV',closest(){return null}}});assert.equal(app.vp.style.cursor,'grab');app.vp.onpointerdown(pointer(app,300,250));app.vp.onpointermove(pointer(app,400,300));app.vp.onpointerup(pointer(app,400,300));assert.equal(app.state.pan.x,200);app.listeners.get('keyup')(key);assert.equal(app.vp.style.cursor,'default');
});
test('Pressionar Espaço durante arraste desfaz a prévia e muda para navegação',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.selectObjects(['source']);app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointermove(pointer(app,560,400));assert.equal(app.state.objects.get('source').x,220);
  const key={key:' ',code:'Space',target:{tagName:'DIV',closest(){return null}},preventDefault(){}};app.listeners.get('keydown')(key);assert.equal(app.state.objects.get('source').x,100);app.vp.onpointermove(pointer(app,660,450));assert.equal(app.state.pan.x,200);assert.equal(app.state.pan.y,100);app.listeners.get('keyup')(key);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});


test('Frame só é criado ao soltar o arraste, respeita zoom e desfaz como ação única',async()=>{
  const app=await ui();app.state.tool='frame';app.vp.onpointerdown(pointer(app,500,400,{blank:true}));assert.equal(app.state.objects.size,0);app.vp.onpointermove(pointer(app,900,650,{blank:true}));assert.equal(app.state.objects.size,0);assert.equal(app.node('#selectionRect').hidden,false);assert.equal(app.node('#selectionRect').style.width,'400px');
  app.vp.onpointerup(pointer(app,900,650,{blank:true}));await app.state.pending;const frame=[...app.state.objects.values()][0];assert.equal(frame.type,'frame');assert.equal(frame.x,200);assert.equal(frame.y,175);assert.equal(frame.w,200);assert.equal(frame.h,125);assert.equal(app.state.tool,'select');assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
  app.undo();await app.state.pending;assert.equal(app.state.objects.size,0);app.redo();await app.state.pending;assert.equal(app.state.objects.get(frame.id).w,200);
});
test('Clique, arraste muito curto e cancelamento não deixam frames nem salvamentos',async()=>{
  for(const action of ['click','short','cancel']){const app=await ui();app.state.tool='frame';app.vp.onpointerdown(pointer(app,500,400,{blank:true}));if(action==='cancel'){app.vp.onpointermove(pointer(app,900,650,{blank:true}));app.finishDrag(true)}else app.vp.onpointerup(pointer(app,action==='short'?504:500,400,{blank:true}));await app.state.pending;assert.equal(app.state.objects.size,0);assert.equal(app.node('#selectionRect').hidden,true);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0)}
});
test('Criar frame por cima de elemento bloqueado preserva o elemento e visualizador não cria',async()=>{
  const app=await ui();app.state.objects.set('source',{...sticky(),locked:true});app.state.tool='frame';app.vp.onpointerdown(pointer(app,320,280));app.vp.onpointermove(pointer(app,800,600,{blank:true}));app.vp.onpointerup(pointer(app,800,600,{blank:true}));await app.state.pending;assert.equal(app.state.objects.size,2);assert.equal(app.state.objects.get('source').x,100);assert.equal(app.state.objects.get('source').locked,true);
  const viewer=await ui();viewer.state.user={role:'viewer'};viewer.state.tool='frame';viewer.vp.onpointerdown(pointer(viewer,320,280,{blank:true}));viewer.vp.onpointermove(pointer(viewer,800,600,{blank:true}));viewer.vp.onpointerup(pointer(viewer,800,600,{blank:true}));assert.equal(viewer.state.objects.size,0);assert.equal(viewer.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});


test('Ferramenta de linha desenha diretamente sem janela e começa preta, angular e com seta no fim',async()=>{
  const app=await ui();app.tools.find(t=>t.dataset.tool==='line').onclick();assert.equal(app.state.tool,'line');assert.notEqual(app.node('#modal').open,true);
  app.vp.onpointerdown(pointer(app,400,300,{blank:true}));app.vp.onpointermove(pointer(app,800,550,{blank:true}));app.vp.onpointerup(pointer(app,800,550,{blank:true}));await app.state.pending;const line=[...app.state.objects.values()][0];assert.equal(line.type,'line');assert.equal(line.color,'#000000');assert.equal(line.lineStyle.start,'none');assert.equal(line.lineStyle.end,'arrow');assert.equal(line.lineStyle.route,'elbow');assert.equal(app.node('#lineQuickbar').hidden,false);
});
test('Barra rápida aplica estilo, inverte pontas e desfaz sem perder texto ou ancoragem',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.state.objects.set('dest',{...sticky(),id:'dest',x:500});const line={id:'quick',type:'line',from:'source',to:'dest',fromSide:'right',toSide:'left',x:0,y:0,w:1,h:1,text:'Depende de',color:'#000000'};app.state.objects.set(line.id,line);app.selectObjects([line.id]);
  for(const [id,value]of [['lineQuickRoute','elbow'],['lineQuickPattern','dashed'],['lineQuickStart','dot'],['lineQuickEnd','arrow'],['lineQuickWidth','4']])app.node('#'+id).onchange({target:{value}});await app.state.pending;
  assert.equal(app.state.objects.get('quick').lineStyle.width,4);app.node('#lineQuickWidth').oninput({target:{value:'5'}});await app.state.pending;assert.equal(app.state.objects.get('quick').lineStyle.width,5);assert.equal(app.state.objects.get('quick').from,'source');assert.equal(app.state.objects.get('quick').text,'Depende de');assert.ok(geometry.connectionGeometry(app.state.objects.get('quick'),app.state.objects).points.every((p,i,ps)=>!i||p.x===ps[i-1].x||p.y===ps[i-1].y));
  app.node('#lineQuickSwap').onclick();await app.state.pending;assert.equal(app.state.objects.get('quick').lineStyle.start,'arrow');assert.equal(app.state.objects.get('quick').lineStyle.end,'dot');app.undo();await app.state.pending;assert.equal(app.state.objects.get('quick').lineStyle.start,'dot');app.redo();await app.state.pending;assert.equal(app.state.objects.get('quick').lineStyle.start,'arrow');
  app.node('#lineQuickText').onclick();assert.equal(app.node('created-textarea').value,'Depende de');app.finishTextEdit(true);
});
test('Barra rápida aceita seleção de várias linhas e respeita visualização e bloqueio',async()=>{
  const app=await ui();for(const id of ['a','b'])app.state.objects.set(id,geometry.newFreeArrow({x:0,y:0},{x:100,y:50},id));app.selectObjects(['a','b']);app.node('#lineQuickPattern').onchange({target:{value:'dotted'}});await app.state.pending;assert.ok([...app.state.objects.values()].every(o=>o.lineStyle.pattern==='dotted'));
  app.state.user={role:'viewer'};app.selectObjects(['a','b']);assert.equal(app.node('#lineQuickStart').disabled,true);app.node('#lineQuickStart').onchange({target:{value:'dot'}});await app.state.pending;assert.ok([...app.state.objects.values()].every(o=>!o.lineStyle.start));
  app.state.user=null;app.state.objects.set('a',{...app.state.objects.get('a'),locked:true});app.selectObjects(['a']);assert.equal(app.node('#lineQuickEnd').disabled,true);
});

test('Clique simples nas quatro bolinhas cria card e seta em uma ação, sem duplicar no evento click',async()=>{
  for(const side of ['top','right','bottom','left']){
    const app=await ui();app.state.objects.set('source',sticky());const handle={dataset:{side}},object={dataset:{id:'source'}},target={closest:s=>s==='[data-id]'?object:s==='.connection-handle'?handle:null},event={...pointer(app,320,280),target};
    app.vp.onpointerdown(event);app.vp.onpointerup(event);app.listeners.get('#viewport:click')({...event,detail:1});await app.state.pending;
    const card=[...app.state.objects.values()].find(o=>o.type==='sticky'&&o.id!=='source'),line=[...app.state.objects.values()].find(o=>o.type==='line');assert.equal(app.state.objects.size,3);assert.equal(card.color,'#ffffff');assert.equal(line.from,'source');assert.equal(line.to,card.id);assert.equal(line.fromSide,side);assert.equal(line.lineStyle.start,'none');assert.equal(line.lineStyle.end,'arrow');assert.equal(app.state.tool,'select');assert.equal(app.state.selected,card.id);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);
    const source=app.state.objects.get('source');if(side==='right')assert.ok(card.x>source.x+source.w);if(side==='left')assert.ok(card.x+card.w<source.x);if(side==='top')assert.ok(card.y+card.h<source.y);if(side==='bottom')assert.ok(card.y>source.y+source.h);
    app.undo();await app.state.pending;assert.equal(app.state.objects.size,1);app.redo();await app.state.pending;assert.equal(app.state.objects.size,3);
  }
});
test('Clique com pequeno movimento funciona; cancelar, bloquear e visualizar não criam cards',async()=>{
  for(const mode of ['jitter','cancel','locked','viewer','keyboard']){
    const app=await ui();app.state.objects.set('source',{...sticky(),locked:mode==='locked'});if(mode==='viewer')app.state.user={role:'viewer'};
    const handle={dataset:{side:'right'}},object={dataset:{id:'source'}},target={closest:s=>s==='[data-id]'?object:s==='.connection-handle'?handle:null},event={...pointer(app,320,280),target};
    if(mode==='keyboard')app.listeners.get('#viewport:click')({...event,detail:0});else{app.vp.onpointerdown(event);if(mode==='jitter')app.vp.onpointermove({...event,clientX:324});if(mode==='cancel')app.finishDrag(true);else app.vp.onpointerup({...event,clientX:mode==='jitter'?324:320})}
    await app.state.pending;assert.equal(app.state.objects.size,['jitter','keyboard'].includes(mode)?3:1);
    if(['locked','viewer'].includes(mode)){app.listeners.get('#viewport:click')({...event,detail:0});await app.state.pending;assert.equal(app.state.objects.size,1)}
  }
});

test('Formas são desenhadas na área arrastada, ficam sem título e desfazem em uma ação',async()=>{
  for(const key of ['rounded','circle','triangle','hexagon','pill']){const app=await ui();app.chooseShape(key);app.vp.onpointerdown(pointer(app,700,550,{blank:true}));app.vp.onpointermove(pointer(app,300,250,{blank:true}));assert.match(app.node('#connectionPreview').innerHTML,/<(rect|ellipse|polygon)/);assert.equal(app.state.objects.size,0);app.vp.onpointerup(pointer(app,300,250,{blank:true}));await app.state.pending;const o=[...app.state.objects.values()][0];assert.equal(o.x,100);assert.equal(o.text,'');assert.equal(o.shapeStyle.opacity,100);assert.equal(o.color,'#ffffff');assert.equal(o.shapeStyle.pattern,'solid');assert.match(app.node('#objects').innerHTML,/shape-surface/);app.undo();await app.state.pending;assert.equal(app.state.objects.size,0);app.redo();await app.state.pending;assert.equal(app.state.objects.size,1)}
});
test('Clique cria forma padrão, cancelar não salva e visualizador não pode criar formas',async()=>{
  const app=await ui();app.chooseShape('hexagon');app.vp.onpointerdown(pointer(app,400,300,{blank:true}));app.vp.onpointerup(pointer(app,400,300,{blank:true}));await app.state.pending;const shape=[...app.state.objects.values()][0];assert.equal(shape.type,'hexagon');assert.equal(shape.w,180);assert.equal(shape.h,140);const saved=app.requests.filter(r=>r.url.endsWith('/objects')).length;app.chooseShape('triangle');app.vp.onpointerdown(pointer(app,400,300,{blank:true}));app.vp.onpointermove(pointer(app,600,500,{blank:true}));app.finishDrag(true);assert.equal(app.state.objects.size,1);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,saved);app.state.user={role:'viewer'};app.chooseShape('circle');assert.equal(app.state.tool,'shape');app.vp.onpointerdown(pointer(app,800,600,{blank:true}));app.vp.onpointerup(pointer(app,800,600,{blank:true}));assert.equal(app.state.objects.size,1);
});
test('Aparência de formas persiste em grupo, mantém texto e sai corretamente no SVG',async()=>{
  const app=await ui();for(const key of ['diamond','hexagon']){const o=shapes.newShapeFromDrag(key,{x:100,y:100},{x:300,y:240},key);o.text='Atividade';app.state.objects.set(o.id,o)}app.selectObjects(['diamond','hexagon']);app.applyAppearance('shape',{strokeColor:'#f0612d',strokeWidth:3,pattern:'dashed',opacity:25});await app.state.pending;for(const o of app.state.objects.values()){assert.equal(o.text,'Atividade');assert.equal(o.shapeStyle.opacity,25)}assert.match(app.svgExport(),/fill-opacity="0.25"/);assert.match(app.svgExport(),/stroke-dasharray="12 9"/);assert.match(app.svgExport(),/Atividade/);app.undo();await app.state.pending;assert.equal(app.state.objects.get('hexagon').shapeStyle.opacity,100);app.state.objects.get('hexagon').locked=true;app.applyAppearance('shape',{opacity:0});await app.state.pending;assert.equal(app.state.objects.get('hexagon').shapeStyle.opacity,100);
});

test('Largura e altura numéricas são independentes, persistem e podem ser desfeitas',async()=>{
  const app=await ui(),shape={...shapes.newShapeFromDrag('rectangle',{x:100,y:100},{x:600,y:180},'source'),text:'Etapa'};app.state.objects.set('source',shape);app.selectObjects(['source']);assert.equal(app.node('#objectQuickbar').hidden,false);assert.equal(app.node('#objectWidth').value,500);assert.equal(app.node('#objectHeight').value,80);
  app.node('#objectWidth').value='650';app.node('#objectWidth').onchange();await app.state.pending;assert.equal(app.state.objects.get('source').w,650);assert.equal(app.state.objects.get('source').h,80);app.node('#objectHeight').value='180';app.node('#objectHeight').onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(app.state.objects.get('source').h,180);assert.equal(app.state.objects.get('source').text,'Etapa');app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').h,80);app.node('#objectWidth').value='0';app.node('#objectWidth').onchange();await app.state.pending;assert.equal(app.state.objects.get('source').w,650);
  app.state.user={role:'viewer'};app.node('#objectWidth').value='800';app.node('#objectWidth').onchange();await app.state.pending;assert.equal(app.state.objects.get('source').w,650);
});
test('Arraste pela lateral preserva a altura, mantém texto e salva uma única ação',async()=>{
  const app=await ui(),shape={...shapes.newShapeFromDrag('rectangle',{x:100,y:100},{x:500,y:180},'source'),text:'Conteúdo'};app.state.objects.set('source',shape);app.selectObjects(['source']);const parent={dataset:{id:'source'}},handle={dataset:{corner:'e'},closest:s=>s==='[data-id]'?parent:s==='.resize'?handle:null};app.vp.onpointerdown({...pointer(app,1100,330),target:handle});app.vp.onpointermove(pointer(app,1200,410,{blank:true}));app.vp.onpointerup(pointer(app,1200,410,{blank:true}));await app.state.pending;assert.equal(app.state.objects.get('source').w,450);assert.equal(app.state.objects.get('source').h,80);assert.equal(app.state.objects.get('source').text,'Conteúdo');assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').w,400);assert.equal(app.node('created-textarea').value,undefined);
});
test('Barra de texto aplica fonte, tamanho, cor e posições em formas e grupos',async()=>{
  const app=await ui();for(const [id,type,x]of [['source','rect',100],['other','ellipse',600]])app.state.objects.set(id,{id,type,x,y:100,w:300,h:150,text:'Texto',color:'#ffffff'});app.selectObjects(['source','other']);assert.equal(app.node('#textQuickbar').hidden,false);assert.equal(app.node('#objectQuickbar').hidden,true);
  for(const [id,value]of [['textQuickFont','Georgia'],['textQuickSize','28'],['textQuickColor','#045077'],['textQuickAlign','right'],['textQuickVertical','bottom']]){app.node('#'+id).value=value;app.node('#'+id).onchange();await app.state.pending}app.node('#textQuickBold').onclick();await app.state.pending;for(const o of app.state.objects.values()){assert.equal(o.textStyle.fontFamily,'Georgia');assert.equal(o.textStyle.fontSize,28);assert.equal(o.textStyle.color,'#045077');assert.equal(o.textStyle.align,'right');assert.equal(o.textStyle.vertical,'bottom');assert.equal(o.textStyle.bold,true)}assert.match(app.svgExport(),/align-items:flex-end/);assert.match(app.node('#objects').innerHTML,/align-items:flex-end/);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.bold,undefined);
  app.node('#textQuickSize').value='0';app.node('#textQuickSize').onchange();await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.fontSize,28);app.state.objects.get('source').locked=true;app.node('#textQuickFont').value='Arial';app.node('#textQuickFont').onchange();await app.state.pending;assert.equal(app.state.objects.get('other').textStyle.fontFamily,'Georgia');
});
test('Editar texto pela barra abre o input sem depender do segundo clique',async()=>{
  const app=await ui();app.state.objects.set('source',shapes.newShapeFromDrag('rectangle',{x:100,y:100},{x:600,y:180},'source'));app.selectObjects(['source']);app.node('#textQuickEdit').onclick();const input=app.node('created-textarea');input.value='Texto na forma';input.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(app.state.objects.get('source').text,'Texto na forma');assert.equal(app.node('#textFormatBtn').hidden,false);app.node('#textFormatBtn').onclick();assert.match(app.node('#modalTitle').textContent,/Fonte e texto/);
});

test('Controle de tamanho aceita ajuste pelo teclado e respeita bloqueios',async()=>{
  const app=await ui();app.state.objects.set('source',shapes.newShapeFromDrag('rectangle',{x:100,y:100},{x:600,y:180},'source'));app.selectObjects(['source']);const parent={dataset:{id:'source'}},handle={dataset:{corner:'e'},closest:s=>s==='[data-id]'?parent:null},event={key:'ArrowRight',target:{closest:()=>handle},preventDefault(){},stopPropagation(){}};app.listeners.get('#viewport:keydown')(event);await app.state.pending;assert.equal(app.state.objects.get('source').w,501);assert.equal(app.state.objects.get('source').h,80);app.listeners.get('#viewport:keydown')({...event,shiftKey:true});await app.state.pending;assert.equal(app.state.objects.get('source').w,511);app.state.objects.get('source').locked=true;app.listeners.get('#viewport:keydown')(event);await app.state.pending;assert.equal(app.state.objects.get('source').w,511);
});

test('Texto de conexão usa campo claro, mantém a cor da seta e oculta o rótulo antigo durante a edição',async()=>{
  for(const color of ['#000000','#f0612d']){const app=await ui(),line={...geometry.newFreeArrow({x:100,y:150},{x:600,y:150},'source'),text:'Insumos levantados?',color,lineStyle:{start:'dot',end:'arrow',pattern:'dashed',width:3}};app.state.objects.set('source',line);app.beginTextEdit('source');const input=app.node('created-textarea'),label=app.node('#lineLabels [data-line="source"]'),hint=app.node('created-div');assert.equal(input.className,'line-text-editor');assert.match(input.style.cssText,/background:#ffffff/);assert.equal(input.style.left,'350px');assert.equal(input.style.top,'150px');assert.equal(label.hidden,true);assert.equal(hint.id,'lineTextHint');input.value='Dependência validada';input.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(label.hidden,false);const saved=app.state.objects.get('source');assert.equal(saved.text,'Dependência validada');assert.equal(saved.color,color);assert.deepEqual(saved.lineStyle,line.lineStyle);assert.deepEqual(saved.points,line.points);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').text,line.text)}
});
test('Editor de conexão cresce com o conteúdo, suporta nova linha e cancela sem salvar',async()=>{
  const app=await ui(),line={...geometry.newFreeArrow({x:100,y:150},{x:600,y:150},'source'),text:'OK'};app.state.objects.set('source',line);app.beginTextEdit('source');const input=app.node('created-textarea');assert.equal(input.style.width,'120px');input.value='Uma dependência com uma descrição suficientemente longa para envolver várias linhas';input.scrollHeight=100;input.oninput();assert.equal(input.style.width,'260px');assert.equal(input.style.height,'102px');input.selectionStart=input.selectionEnd=input.value.length;input.onkeydown({key:'Enter',ctrlKey:true,preventDefault(){},stopPropagation(){}});assert.ok(input.value.endsWith('\n'));assert.equal(app.state.objects.get('source').text,'OK');let hintRemoved=false;app.node('created-div').remove=()=>{hintRemoved=true};input.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(hintRemoved,true);assert.equal(app.state.objects.get('source').text,'OK');assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});

test('Rótulo transparente abre um espaço real no traço e a exportação mantém a transparência',async()=>{
  const app=await ui(),line={...geometry.newFreeArrow({x:100,y:150},{x:600,y:150},'source'),text:'Insumos levantados?',lineStyle:{end:'arrow',pattern:'solid',width:2}};app.state.objects.set('source',line);app.selectObjects(['source']);app.applyAppearance('line',{width:3});await app.state.pending;assert.match(app.node('#links').innerHTML,/<mask id="label-cut-source"/);assert.match(app.node('#links').innerHTML,/mask="url\(#label-cut-source\)"/);assert.match(app.node('#lineLabels').innerHTML,/max-width:260px/);const svg=app.svgExport();assert.match(svg,/<foreignObject/);assert.match(svg,/Insumos levantados\?/);assert.match(svg,/mask="url\(#label-cut-source\)"/);assert.doesNotMatch(svg,/background:#fff/);assert.match(svg,/marker-end="url\(#arrow\)"/);
});

test('Ctrl+V usa conteúdo externo mesmo após uma cópia interna e salva o lote em uma ação',async()=>{
  const app=await ui();app.state.objects.set('source',sticky());app.selectObjects(['source']);app.copySelection();app.node('#editor').hidden=false;let prevented=false;const added=await app.listeners.get('paste')({target:{tagName:'DIV'},clipboardData:{files:[],getData:type=>type==='text/plain'?'Pesquisa\nPlanejamento\nEntrega':''},preventDefault(){prevented=true}});await app.state.pending;assert.equal(prevented,true);assert.equal(added.length,3);assert.equal(app.state.objects.size,4);assert.deepEqual(added.map(o=>o.text),['Pesquisa','Planejamento','Entrega']);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.size,1);
});
test('Copiar e colar pela área de transferência mantém grupos e conexões sem reutilizar IDs',async()=>{
  const app=await ui();for(const [id,x]of [['source',100],['other',500]])app.state.objects.set(id,{...sticky(),id,x,groupId:'group'});app.state.objects.set('line',{id:'line',type:'line',from:'source',to:'other',x:0,y:0,w:1,h:1,text:'Fluxo',color:'#000000'});app.selectObjects(['source','other']);app.node('#editor').hidden=false;const clipboard=new Map();app.listeners.get('copy')({target:{tagName:'DIV'},clipboardData:{setData:(type,value)=>clipboard.set(type,value)},preventDefault(){}});assert.ok(clipboard.get('text/html').includes('data-miraaqui'));const pasted=await app.listeners.get('paste')({target:{tagName:'DIV'},clipboardData:{files:[],getData:type=>clipboard.get(type)||''},preventDefault(){}});await app.state.pending;assert.equal(pasted.length,3);const line=pasted.find(o=>o.type==='line');assert.ok(pasted.some(o=>o.id===line.from));assert.notEqual(line.from,'source');assert.equal(pasted.filter(o=>o.type==='sticky')[0].groupId,pasted.filter(o=>o.type==='sticky')[1].groupId);
});
test('Colar em campo de texto não cria objetos e visualizador não importa',async()=>{
  const app=await ui();app.node('#editor').hidden=false;const event={target:{tagName:'TEXTAREA'},clipboardData:{files:[],getData:()=> 'Algo'},preventDefault(){throw Error('Não deve interceptar edição de campo')}};await app.listeners.get('paste')(event);assert.equal(app.state.objects.size,0);app.state.user={role:'viewer'};await app.applyExternalPayload({text:'Ideia'});assert.equal(app.state.objects.size,0);assert.equal(app.requests.length,0);
});
test('Importação assíncrona não grava em outro quadro após navegação',async()=>{
  const app=await ui();let release;const file={name:'clipboard.json',type:'application/json',size:100,text:()=>new Promise(resolve=>release=resolve)},pending=app.applyExternalPayload({files:[file]});app.state.board={id:'outro'};release(JSON.stringify({format:'elo',objects:[{...sticky()}]}));const result=await pending;assert.equal(result,null);assert.equal(app.state.objects.size,0);assert.equal(app.requests.length,0);
});

test('Controles visuais aplicam as seis posições em grupo, mostram o estado e mantêm desfazer',async()=>{
 const app=await ui();for(const id of ['source','second'])app.state.objects.set(id,{...sticky(),id});app.selectObjects(['source','second']);
 for(const button of app.textPositionButtons){const key=button.dataset.textAlign?'align':'vertical',value=button.dataset.textAlign||button.dataset.textVertical;button.onclick();await app.state.pending;for(const o of app.state.objects.values())assert.equal(o.textStyle[key],value);assert.equal(button.attributes['aria-pressed'],'true')}
 app.undo();await app.state.pending;for(const o of app.state.objects.values())assert.equal(o.textStyle.vertical,'middle');
 app.node('#textAlignmentBtn').onclick();app.node('#textVerticalBtn').onclick();assert.equal(app.node('#textAlignmentPanel').hidden,true);assert.equal(app.node('#textVerticalPanel').hidden,false);app.listeners.get('#selectionbar:keydown')({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(app.node('#textVerticalPanel').hidden,true);assert.equal(app.node('#textVerticalBtn').focused,true);
 app.state.user={role:'viewer'};app.selectObjects(['source','second']);for(const button of app.textPositionButtons)assert.equal(button.disabled,true);const before=JSON.stringify([...app.state.objects.values()]);app.textPositionButtons[0].onclick();assert.equal(JSON.stringify([...app.state.objects.values()]),before);
});
test('Foto sincroniza automaticamente ao retomar sessão sem botão e preserva o quadro',async()=>{
 const app=await ui();app.state.board.id='a'.repeat(32);app.setGoogleEnabled(true);assert.equal(app.syncGooglePhotoIfNeeded({photoSync:true}),false);app.state.user={name:'Colega',email:'colega@caaqui.com'};app.state.org='caaqui';app.setGoogleEnabled(false);assert.equal(app.syncGooglePhotoIfNeeded({photoSync:true}),false);app.setGoogleEnabled(true);assert.equal(app.syncGooglePhotoIfNeeded({photoSync:false}),false);app.state.dirty=true;assert.equal(app.syncGooglePhotoIfNeeded({photoSync:true}),false);assert.equal(app.requests.length,0);app.state.dirty=false;assert.equal(app.syncGooglePhotoIfNeeded({photoSync:true}),true);assert.equal(app.requests[0].navigation,'/api/auth/google/photo-sync?board='+'a'.repeat(32));
 assert.equal(app.syncGooglePhotoIfNeeded({photoSync:true}),false);assert.equal(app.requests.length,1);app.node('#profile').onclick();assert.doesNotMatch(app.node('#modalBody').innerHTML,/Sincronizar|syncGooglePhoto|Foto de perfil/);assert.match(app.node('#modalBody').innerHTML,/Sair da conta/);
});

test('Ctrl B funciona na seleção e na barra, evita repetição e respeita bloqueio e visualização',async()=>{
 const app=await ui();for(const id of ['source','other'])app.state.objects.set(id,{...sticky(),id});app.selectObjects(['source','other']);
 const key=(extra={})=>({key:'b',ctrlKey:true,preventDefault(){this.prevented=true},target:{tagName:'BUTTON',closest:s=>s==='#selectionbar'?{}:null},...extra});
 app.listeners.get('keydown')(key());await app.state.pending;for(const o of app.state.objects.values())assert.equal(o.textStyle.bold,true);
 app.listeners.get('keydown')(key({repeat:true}));await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.bold,true);
 app.listeners.get('keydown')(key({ctrlKey:false,metaKey:true}));await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.bold,false);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.bold,true);
 app.state.user={role:'viewer'};app.listeners.get('keydown')(key());await app.state.pending;assert.equal(app.state.objects.get('source').textStyle.bold,true);
});
test('Ctrl B durante edição mantém o cursor, salva com o texto e desfaz como uma ação',async()=>{
 for(const type of ['sticky','rect','line','frame']){const app=await ui();app.state.objects.set('source',type==='line'?{...geometry.newFreeArrow({x:0,y:0},{x:400,y:100},'source'),text:'Original'}:{...sticky(),type});app.selectObjects(['source']);const input=app.beginTextEdit('source'),before=properties.textFormat(app.state.objects.get('source')).bold;input.value='Texto editado';input.selectionStart=0;input.selectionEnd=input.value.length;
  input.onkeydown({key:'b',ctrlKey:true,preventDefault(){},stopPropagation(){}});assert.equal(input.style.fontWeight,before?'400':'700');assert.equal(input.selectionStart,0);assert.equal(input.selectionEnd,input.value.length);assert.equal(app.state.objects.get('source').text,'Original');
  input.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(app.state.objects.get('source').text,'Texto editado');assert.equal(app.state.objects.get('source').textStyle.bold,!before);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').text,'Original');assert.equal(properties.textFormat(app.state.objects.get('source')).bold,before);
  app.beginTextEdit('source');input.onkeydown({key:'b',metaKey:true,preventDefault(){},stopPropagation(){}});input.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(properties.textFormat(app.state.objects.get('source')).bold,before);
 }
});
test('Arrastar junção mostra guia, encaixa sem mover pontas, permite Alt e desfazer',async()=>{
 const app=await ui(),make=(id,x1,y1,x2,y2)=>({...geometry.newFreeArrow({x:x1,y:y1},{x:x2,y:y2},id),lineStyle:{route:'elbow'}}),line=make('source',100,100,500,300),reference=make('other',140,300,540,500);app.state.objects.set(line.id,line);app.state.objects.set(reference.id,reference);app.selectObjects(['source']);
 const target={closest:s=>s==='[data-line-segment]'?{dataset:{lineSegment:'middle',lineId:'source',axis:'x'}}:null};app.vp.onpointerdown({...pointer(app,700,450),target});app.vp.onpointermove({...pointer(app,774,450),altKey:false});assert.match(app.node('#dragGuide').innerHTML,/connection-alignment-guide/);assert.equal(geometry.connectionGeometry(app.state.objects.get('source'),app.state.objects).elbowPoints[2].x,340);
 app.vp.onpointerup({...pointer(app,774,450),altKey:false});await app.state.pending;assert.equal(app.node('#dragGuide').innerHTML,'');assert.deepEqual(app.state.objects.get('source').points,line.points);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').lineStyle.elbow,undefined);
 app.vp.onpointerdown({...pointer(app,700,450),target});app.vp.onpointermove({...pointer(app,774,450),altKey:true});assert.equal(app.node('#dragGuide').innerHTML,'');assert.equal(geometry.connectionGeometry(app.state.objects.get('source'),app.state.objects).elbowPoints[2].x,337);app.finishDrag(true);
});

test('Ctrl B em parte do texto salva apenas o trecho marcado, preserva conteúdo e desfaz',async()=>{
 const app=await ui();app.state.objects.set('source',{...sticky(),text:'Discovery técnico'});app.selectObjects(['source']);const input=app.beginTextEdit('source');input.selectionStart=0;input.selectionEnd=9;input.onkeydown({key:'b',ctrlKey:true,preventDefault(){},stopPropagation(){}});input.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});await app.state.pending;
 const o=app.state.objects.get('source');assert.equal(o.text,'Discovery técnico');assert.deepEqual(JSON.parse(JSON.stringify(o.textMarks)),[{from:0,to:9,bold:true}]);assert.equal(o.textStyle?.bold,undefined);assert.ok(app.node('#objects').innerHTML.includes('<span style="font-weight:700">Discovery</span> técnico'));assert.ok(app.svgExport().includes('<span style="font-weight:700">Discovery</span> técnico'));app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').textMarks,undefined);
});

test('Botão B preserva a seleção do editor e o Ctrl B no cursor afeta apenas a próxima digitação',async()=>{
 const app=await ui();app.state.objects.set('source',{...sticky(),text:'Objetivo claro'});const input=app.beginTextEdit('source');input.selectionStart=0;input.selectionEnd=8;let prevented=false;app.node('#textQuickBold').onpointerdown({preventDefault(){prevented=true},stopPropagation(){}});assert.equal(prevented,true);app.node('#textQuickBold').onclick();assert.equal(app.state.objects.get('source').textMarks,undefined);
 input.selectionStart=input.selectionEnd=14;input.onkeydown({key:'b',ctrlKey:true,preventDefault(){},stopPropagation(){}});app.insertEditingText(' e relevante');assert.equal(input.value,'Objetivo claro e relevante');input.onkeydown({key:'z',ctrlKey:true,preventDefault(){},stopPropagation(){}});assert.equal(input.value,'Objetivo claro');input.onkeydown({key:'z',ctrlKey:true,shiftKey:true,preventDefault(){},stopPropagation(){}});assert.equal(input.value,'Objetivo claro e relevante');
 input.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});await app.state.pending;const saved=app.state.objects.get('source');assert.equal(saved.textStyle?.bold,undefined);assert.deepEqual(JSON.parse(JSON.stringify(saved.textMarks)),[{from:0,to:8,bold:true},{from:14,to:26,bold:true}]);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').text,'Objetivo claro');
});

test('Duplo clique em imagem abre recorte, ajusta pelas teclas e salva ou desfaz como uma ação',async()=>{
 const app=await ui(),image={...sticky(),type:'image',src:'data:image/png;base64,test',w:600,h:400};app.state.objects.set('source',image);app.vp.ondblclick({target:{closest:s=>s==='[data-id]'?{dataset:{id:'source'}}:null}});assert.equal(app.node('#selectionbar').hidden,true);assert.equal(app.node('#obj-source').hidden,true);const root=app.node('created-div');root.onkeydown({key:'ArrowLeft',shiftKey:true,target:{closest:()=>({dataset:{cropHandle:'e'}})},preventDefault(){},stopPropagation(){}});app.node('#imageCropApply').onclick();await app.state.pending;const cropped=app.state.objects.get('source');assert.equal(cropped.w,595);assert.equal(cropped.h,400);assert.equal(cropped.src,image.src);assert.ok(cropped.crop);assert.match(app.svgExport(),/overflow="hidden"/);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').crop,undefined);assert.equal(app.state.objects.get('source').w,600);
 app.beginImageCrop('source');app.node('#imageCropReset').onclick();app.node('#imageCropCancel').onclick();await app.state.pending;assert.equal(app.state.objects.get('source').crop,undefined);
});

test('Recorte protege visualização, bloqueio, cancelamento e alterações concorrentes',async()=>{
 for(const locked of [true,false]){const app=await ui(),image={...sticky(),type:'image',src:'data:image/png;base64,test',locked};app.state.objects.set('source',image);if(!locked)app.state.user={role:'viewer'};app.beginImageCrop('source');assert.equal(app.node('created-div').id,undefined);assert.equal(app.requests.length,0)}
 const app=await ui(),image={...sticky(),type:'image',src:'data:image/png;base64,test'};app.state.objects.set('source',image);app.beginImageCrop('source');app.state.objects.set('source',{...image,x:999});app.finishImageCrop(false);await app.state.pending;assert.equal(app.state.objects.get('source').x,999);assert.equal(app.requests.length,0);
});

test('Dois cliques de ponteiro abrem o recorte mesmo quando a captura impede o evento dblclick',async()=>{
 const app=await ui();app.state.objects.set('source',{...sticky(),type:'image',src:'data:image/png;base64,test'});
 const event=pointer(app,320,280);app.vp.onpointerdown(event);app.vp.onpointerup(event);assert.equal(app.node('created-div').id,undefined);
 app.vp.onpointerdown(event);app.vp.onpointerup(event);assert.equal(app.node('created-div').id,'imageCropBar');assert.equal(app.node('#selectionbar').hidden,true);app.finishImageCrop(true);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,0);
});

test('Seleção usa uma camada própria com dimensões exatas e redimensiona o objeto de trás sem reordenar',async()=>{
 const app=await ui(),source={...sticky(),type:'frame',w:600,h:360,z:-5,frameStyle:{...properties.DEFAULT_FRAME_STYLE}},front={...sticky(),id:'front',x:650,y:180,z:8};app.state.objects.set('source',source);app.state.objects.set('front',front);app.selectObjects(['source']);
 const overlay=app.node('#objectSelection');assert.equal(overlay.hidden,false);assert.match(overlay.innerHTML,/left:100px;top:100px;width:600px;height:360px/);assert.match(overlay.innerHTML,/data-id="source"/);assert.equal((overlay.innerHTML.match(/class="resize /g)||[]).length,8);assert.equal((overlay.innerHTML.match(/class="connection-handle /g)||[]).length,4);
 const handle={dataset:{corner:'e'}},target={closest:s=>s==='[data-id]'?{dataset:{id:'source'}}:s==='.resize'?handle:null};app.vp.onpointerdown({...pointer(app,1500,450),target});app.vp.onpointermove({...pointer(app,1580,450),target});app.vp.onpointerup({...pointer(app,1580,450),target});await app.state.pending;
 assert.equal(app.state.objects.get('source').w,640);assert.equal(app.state.objects.get('source').h,360);assert.equal(app.state.objects.get('source').z,-5);assert.deepEqual(app.state.objects.get('front'),front);assert.equal(app.requests.filter(r=>r.url.endsWith('/objects')).length,1);assert.match(overlay.innerHTML,/width:640px;height:360px/);app.undo();await app.state.pending;assert.equal(app.state.objects.get('source').w,600);
});

test('Controles da camada de seleção respeitam bloqueio, acesso e foco do teclado',async()=>{
 const app=await ui();app.state.objects.set('source',sticky());app.selectObjects(['source']);const handle={dataset:{corner:'e'},closest:s=>s==='.resize'?handle:s==='[data-id]'?{dataset:{id:'source'}}:null};app.listeners.get('#viewport:keydown')({key:'ArrowRight',target:handle,preventDefault(){},stopPropagation(){}});await app.state.pending;assert.equal(app.state.objects.get('source').w,181);assert.equal(app.node('#objectSelection [data-id="source"] .resize-e').focused,true);
 app.state.objects.set('source',{...app.state.objects.get('source'),locked:true});app.selectObjects(['source']);assert.doesNotMatch(app.node('#objectSelection').innerHTML,/class="resize|class="connection-handle/);app.state.objects.set('source',{...sticky(),locked:false});app.state.user={role:'viewer'};app.selectObjects(['source']);assert.doesNotMatch(app.node('#objectSelection').innerHTML,/class="resize|class="connection-handle/);app.selectObjects([]);assert.equal(app.node('#objectSelection').hidden,true);assert.equal(app.node('#objectSelection').innerHTML,'');
});
