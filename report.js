'use strict';
let form=null,audioUrl='',busy=false;
// 百度云 access_token 与调用结果仅在本页内存使用，不写入 form、本地记录或备份。
let baidu={token:'',apiKey:'',busy:false,result:null,error:'',draftBusy:false,draftResult:null,draftParsed:null,draftDegraded:false,draftError:''};
// 双击打开（file://）时绝对指向本地代理，否则用同源相对路径。
const apiUrl=p=>(location.protocol==='file:'?'http://127.0.0.1:8766':'')+p;
const demoText='装配二区输送线A卡料，物料无法继续进入，已经影响后续工位。';
const drafts={advice:'处置建议',notice:'班组通知',summary:'交接摘要'};
function fresh(){
 if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl='';
 form={step:0,reporter:me.name,text:'',location:'',time:'',note:'',image:null,speech:null,threshold:db.threshold,query:'',route:null,assignee:'',status:'待处理',result:'',reviewed:false,reviewNote:''};
}
function reportPage(){
 if(!form)fresh();
 const s=form.step;
 const steps=['现场上报','分析分级','处置建议','路线与确认'];
 return heading('新建异常单',(!s?btn('载入案例','sample','book'):'')+btn('重新填写','restart','reset'))+
 `<div class="steps panel">${steps.map((n,i)=>`<button data-go="step:${i}" class="${i===s?'current':i<s?'done':''}" ${i>s?'disabled':''}><i>${i<s?icon('check',16):i+1}</i>${n}</button>`).join('')}</div>`+
 [entry,analysisPage,suggestPage,routePage][s]()+
 `<div class="flowFoot"><div class="muted">${icon('shield',16)} 教学演示 · 不连接生产设备</div><div class="actions">${s?btn('上一步','prev','back'):''}${permBtn(['确认描述并分析','检索依据并生成建议','确认版本并规划路线','提交前预览'][s],'forward','submit','','primary')}</div></div>`;
}
function entry(){
 const d=form;
 return `<div class="grid2 reportGrid"><div class="stack">${panel('基本信息',`<div class="pad grid2">${field('上报人代号 *',input('reporter',d.reporter))}${field('发生时间',input('time',d.time,'','datetime-local'))}${field('发生区域',input('location',d.location,'可从描述提取或手动输入').replace('<input','<input list="zones"')+'<datalist id="zones">'+opts(Object.keys(zones))+'</datalist>')}${field('备注',input('note',d.note,'选填'))}</div>`)}
 ${panel('现场描述',`<div class="stack pad"><div><div class="actions" id="recordArea">${recordingControls()}</div><div id="recordError" class="red" role="alert"></div></div><div id="recordDetails" ${capture?'hidden':''}><div class="stack">
 ${d.speech?`<div class="hint">${esc(d.speech.filename)} · ${d.speech.mode}${audioUrl?`<audio controls src="${audioUrl}"></audio>请回放后手工转写，音频仅在本页保留。`:' · 仅演示转写结果，无原始音频'}</div>${field('原始转写',area('transcript',d.speech.transcript,'请记录原话，包含位置和异常现象',2))}<div>${btn('复制到确认文本','copyTranscript')}</div>`:'<small>点击开始，再次点击停止，最长 3 分钟。录音仅在本页回放，请手工转写或直接填写文字。</small>'}</div></div>
 ${field('最终确认文本 *',area('text',d.text,'例如，装配二区输送线A卡料，后续工位暂时无法供料。',4))}</div>`)}</div>
 ${panel('现场图片',`<div class="pad stack"><div class="line"><small>按文件名模拟分类，不分析画面。</small>${btn('选用测试图','gallery','image','link')}</div>
 <label class="drop">${d.image?`<img src="${d.image.src}" alt="现场图片预览">点击更换图片`:`${icon('image',38)}<b>点击上传现场图片</b><small>JPG、PNG、WebP · 10 MB 以内</small>`}<input type="file" id="photo" hidden accept="image/jpeg,image/png,image/webp"></label>
 ${d.image?`<div class="line"><small>${esc(d.image.filename)} · ${d.image.info}</small>${btn('移除','removeImage','','link')}</div>`:'<p class="muted">未上传图片，可仅凭文字继续。</p>'}
 <label class="line">复核阈值 <input type="range" id="score" min="30" max="90" value="${d.threshold}"><strong id="scoreVal">${d.threshold}%</strong></label>
 <div id="vision">${vision()}</div>
 ${baiduBox()}</div>`,'<span class="tag p1">模拟识别</span>')}</div>`;
}
function baiduBox(){
 const b=baidu;
 const out=b.error?`<div class="warning">${esc(b.error)}</div>`:b.result?`<div class="hint"><b>百度云识别结果</b>${b.result.map(k=>`<div class="bar"><span>${esc(k.keyword)}</span><meter min="0" max="100" value="${Math.round(k.score)}"></meter>${Math.round(k.score)}%</div>`).join('')}<small>可点「应用识别结果」替换上方模拟判定，仍以人工判定为准。</small></div>`:'<small>可选：填写百度云 access_token（由 AK / SK 换取，有效期 30 天）后，用真实图像识别替代按文件名模拟分类。令牌仅在本页内存使用，不写入记录或备份。</small>';
 return `<div class="baiduBox"><div class="line"><b>百度云 AI 识别</b><span class="tag p1">可选 · 需联网</span></div>
 ${field('access_token',input('baiduToken',b.token,'粘贴百度云 access_token'))}
 <div class="line"><button type="button" data-go="baiduDetect" class="primary" ${b.busy?'disabled':''}>${b.busy?'识别中…':'调用百度云 API'}</button>${b.result?btn('应用识别结果','baiduApply','','link'):''}</div>
 <div id="baiduOut">${out}</div></div>`;
}
async function baiduDetect(){
 if(baidu.busy)return;
 syncForm();
 baidu.token=$('baiduToken').value.trim();
 baidu.error='';baidu.result=null;
 if(!baidu.token){baidu.error='请填写百度云 access_token。';render();return}
 if(!form.image){baidu.error='请先上传或选用一张现场图片。';render();return}
 baidu.busy=true;render();
 try{
  let base64;
  if(form.image.src.startsWith('data:image/'))base64=form.image.src.slice(form.image.src.indexOf(',')+1);
  else{
   const blob=await(await fetch(form.image.src)).blob();
   base64=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(String(fr.result).split(',')[1]);fr.onerror=rej;fr.readAsDataURL(blob)});
  }
  const r=await fetch(apiUrl('/api/baidu/vision'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:baidu.token,image:base64})});
  const rj=await r.json();
  if(rj.error_code===110||rj.error_code===111)throw Error('access_token 已失效或过期，请重新获取后填写');
  if(!Array.isArray(rj.result)||!rj.result.length)throw Error(rj.error_msg||'百度云未返回识别结果');
  baidu.result=rj.result.slice(0,3).map(k=>({keyword:k.keyword,score:Math.round(k.score<=1?k.score*100:k.score)}));
  toast('百度云识别完成');
 }catch(e){
  baidu.error='调用失败：'+(e.message||'网络异常')+'。请确认已在 D:\\-test 运行 python server.py、token 有效且已开通通用物体识别。';
 }finally{baidu.busy=false;render()}
}
const visionLine='画面识别：';
function visionKeywords(text=''){
 const line=(text||'').split('\n').find(l=>l.trim().startsWith(visionLine));
 return line?line.trim().slice(visionLine.length).split(/[、,，]/).map(s=>s.trim()).filter(Boolean):[];
}
function baiduApply(){
 if(!baidu.result||!form.image)return;
 syncForm();
 const top=baidu.result[0],conf=Math.round(top.score);
 Object.assign(form.image,{mode:'百度云识别',label:top.keyword,confidence:conf,
  candidates:baidu.result.map(k=>({label:k.keyword,score:Math.round(k.score)})),
  threshold:form.image.threshold??form.threshold,low:conf<(form.image.threshold??form.threshold),correction:''});
 // 把识别标签并入左边「最终确认文本」，可手动修改或删除；重复应用时先替换旧行。
 const base=(form.text||'').split('\n').filter(l=>!l.trim().startsWith(visionLine)).join('\n').replace(/\s+$/,'');
 const tags=baidu.result.map(k=>k.keyword).join('、');
 form.text=base?base+'\n'+visionLine+tags:visionLine+tags;
 render();toast('已应用识别结果并并入确认文本，仍需人工判定');
}
const demoPhotos=["01-加工中心停机.png","02-机械臂停机.png","03-输送线纸箱卡料.png","04-料斗瓶坯堵塞.png","05-液压站油管泄漏.png","06-仓库颗粒洒落.png","07-托盘占用通道.png","08-周转车占用通道.png","09-质检工件划痕.png","10-外包装破损.png"];
const demoPath=name=>'现场测试图片/'+name;
actions.gallery=()=>{
 if(busy)return toast('正在读取图片，请稍候');
 syncForm();
 const choices=demoPhotos.map((name,i)=>{
  const v=predict(name,form.threshold);
  return `<button type="button" data-go="usePhoto:${i}"><img src="${demoPath(name)}" alt="${name.slice(3,-4)}"><b>${name.slice(3,-4)}</b><small>${v.label} · ${v.confidence}%</small></button>`;
 }).join('');
 modal('选用现场测试图',`<p class="muted">10 张 AI 生成素材，点击一张用于本单。类别和分值按文件名模拟。</p><div class="gallery">${choices}</div>`,'',true);
};
actions.usePhoto=i=>{
 const el=document.querySelector('[data-go="usePhoto:'+i+'"] img');
 if(!el.complete||!el.naturalWidth){
  $('dialog').querySelector('.muted').textContent='图片尚未加载，请稍后重试，或检查“现场测试图片”文件夹。';return;
 }
 const filename=demoPhotos[i];
 form.image={filename,src:demoPath(filename),info:el.naturalWidth+' × '+el.naturalHeight+' · AI 生成',...predict(filename,form.threshold)};
 $('dialog').close();render();
};
function vision(){
 const v=form.image;if(!v)return '';
 return `<div class="stack"><div class="line"><b>预测 · ${v.label}</b><strong class="blue">${v.confidence}%</strong></div>${v.candidates.map(k=>`<div class="bar"><span>${k.label}</span><meter min="0" max="100" value="${k.score}"></meter>${k.score}%</div>`).join('')}
 ${v.low?'<div class="warning">低于阈值，建议人工复核</div>':''}
 ${field('人工判定',select('correction',['保留预测',...labels],v.correction||'保留预测'))}</div>`;
}
function syncForm(){
 if(!form)return;
 const d=form;
 const values=(obj,fields)=>fields.forEach(k=>{if($(k))obj[k]=$(k).value.trim()});
 if(d.step===0){
  values(d,['reporter','location','time','note','text']);
  if(d.speech)values(d.speech,['transcript']);
  if(d.image&&$('correction'))d.image.correction=$('correction').selectedIndex?$('correction').value:'';
 }else if(d.step===1)values(d.f,[...Object.keys(keys),'category','priority']);
 else if(d.step===2){values(d.final,Object.keys(drafts));values(d,['assignee','query']);d.confirmed=$('confirmed').checked}
 else if(d.step===3){values(d,['status','result','reviewNote']);d.reviewed=$('reviewed').checked}
}
function bindForm(){
 const audio=document.querySelector('audio');
 if(audio)audio.onerror=()=>toast('无法播放此音频，请换用受支持的格式或移除录音后输入文字');
 if($('score')){
  $('score').oninput=e=>{
   syncForm();const t=form.threshold=+e.target.value;$('scoreVal').textContent=t+'%';
   if(form.image){Object.assign(form.image,{threshold:t,low:form.image.confidence<t});$('vision').innerHTML=vision()}
  };
  $('photo').onchange=uploadPicture;
  if($('sound'))$('sound').onchange=uploadSound;
 }
 if($('baiduToken'))$('baiduToken').oninput=e=>baidu.token=e.target.value;
 if($('baiduDraftKey'))$('baiduDraftKey').oninput=e=>baidu.apiKey=e.target.value;
 if($('priority'))$('priority').onchange=()=>{$('adjust').textContent=$('priority').value===form.raw.priority?'':'人工调整为'+$('priority').value};
 if($('confirmed'))for(const id of [...Object.keys(drafts),'assignee','query'])$(id).oninput=()=>{$('confirmed').checked=false};
 if($('start'))for(const k of ['start','end'])$(k).onchange=()=>changePath($('start').value,$('end').value,form.route?.blocks||baseBlocks);
}
function problem(id,msg){
 const el=$(id);el.focus();el.setCustomValidity(msg);el.reportValidity();
 el.addEventListener('input',()=>el.setCustomValidity(''),{once:true});return false;
}
function setStep(n){form.step=n;render();window.scrollTo(0,0)}
function forward(){
 if(!can('submit'))return toast('当前角色无此权限');
 if(busy)return toast('正在读取文件，请稍候');
 syncForm();const d=form;
 if(d.step===0){
   if(!d.reporter)return problem('reporter','请填写上报人代号');
   if(d.speech&&!d.speech.transcript)return problem('transcript','请手工转写或移除录音输入');
   if(!d.text)return problem('text','请填写包含位置和异常现象的描述');
   d.original=d.speech?.transcript||d.text;
   if(d.speech)d.speech.edited=d.original!==d.text;
   const raw=analyze(d.text,d.location,d.time.replace('T',' '));
   if(d.rawSource!==d.text||JSON.stringify(raw)!==JSON.stringify(d.raw)){d.raw=raw;d.rawSource=d.text;d.f={...raw}}
   setStep(1);
 }else if(d.step===1){
   for(const k of ['location','symptom'])if(!d.f[k])return problem(k,'待补充，请确认'+keys[k]);
   const f=d.f;f.reason=(f.priority===d.raw.priority?'':'人工从'+d.raw.priority+'调整为'+f.priority+'，原规则为')+d.raw.reason;
   if(d.matchedLocation!==f.location){
     const end=zones[zoneOf(f.location)]||'';
     d.route=end?plan(end==='A4'?'F4':'A4',end,[...baseBlocks]):null;
     d.matchedLocation=f.location;
   }
   if(d.signature!==JSON.stringify([f,d.text])){generateVersion('');d.signature=JSON.stringify([f,d.text])}
   setStep(2);
 }else if(d.step===2){
   if(d.query!==d.usedQuery)return problem('query','请先检索并重新生成，或还原上次关键词');
   for(const k of Object.keys(drafts))if(!d.final[k])return problem(k,'请填写或重新生成'+drafts[k]);
   if(!d.confirmed)return problem('confirmed','请核对并确认三个文本');
   setStep(3);
 }else{
   if(!d.route||!d.route.end)return problem('end','请为异常位置指定地图终点');
   if(d.status==='已完成'&&!d.result)return problem('result','请填写处理结果');
   modal('确认提交异常单',summaryBox(d)+`<p>处理状态　${esc(d.status)}　责任岗位　${esc(d.assignee||'待补充')}</p><p>建议路线　${point(d.route.start)} → ${point(d.route.end)} · ${d.route.status}</p><p class="warning">${safety} 仅保存至本机，不会发送消息。</p>`,btn('返回修改','close')+permBtn('确认保存','submit','submit','','primary'));
 }
}
function analysisPage(){
 const {raw,f,text,image,speech}=form;
 return panel('确认文本',`<div class="pad"><p>${esc(text)}</p><small>${speech?esc(speech.mode)+(speech.edited?' · 已人工校对修改':' · 未修改'):'文字输入'}　${image?(image.mode||'模拟识别')+' · '+image.label+' '+image.confidence+'% '+(image.low?'建议人工复核':'')+(image.correction?' · 人工判定 '+image.correction:''):'未上传图片'}</small></div>`)+
 panel('信息提取与分级',`<div class="pad stack"><div class="grid2">${Object.entries(keys).map(([k,label])=>field(label+(['symptom','location'].includes(k)?' *':''),input(k,f[k],'待补充'))).join('')}
 ${field('异常类别',select('category',categories,f.category))}${field('优先级',select('priority',priorities,f.priority))}</div>
 <div class="hint">系统分类　${raw.category}（${esc(raw.match)}）　建议优先级　${raw.priority} · ${esc(raw.reason)} <b id="adjust">${f.priority!==raw.priority?'人工调整为'+f.priority:''}</b></div>
 ${missing(raw).length?'<div class="warning">待补充　'+missing(raw).join('、')+'。请确认位置与异常现象后继续。</div>':''}<small>教学规则仅辅助分级。${safety}</small></div>`,'<span class="tag p2">关键词规则</span>');
}
function generateVersion(q){
 const d=form;
 d.query=d.usedQuery=q;d.refs=searchKB(d.f,q);d.draft=generate(d.f,d.refs);d.final={...d.draft};d.confirmed=false;d.assignee=d.f.contact||d.refs[0]?.role||'';
}
function references(refs){
 return refs.length?refs.map(k=>`<article><b class="blue">${esc(k.id)}</b>　<strong>${esc(k.title)}</strong><p>${esc(k.body)}</p><small>匹配　${esc(k.why)}<br>${esc(k.source)} · ${esc(k.updated)} · ${esc(k.role)}</small></article>`).join(''):'<div class="warning">'+noRef+'，请人工复核并补充。</div>';
}
function suggestPage(){
 const d=form;
 return `<div class="grid2 split draftSplit">${panel('知识依据',`<div class="pad stack"><div class="line">${input('query',d.query,'默认按类别、设备、位置匹配')}${btn('检索','retrieve','search')}</div><small>检索会重新生成草稿。清空关键词可恢复自动匹配。</small>${references(d.refs)}<div class="warning">教学资料，非正式规程。${safety}</div></div>`)}
 ${panel('协同处置草稿',`<div class="pad stack"><div class="line"><span class="tag p1">模板模式</span><small>可直接编辑</small></div>
 ${Object.keys(drafts).map(k=>field(drafts[k],area(k,d.final[k],'',k==='advice'?9:4))).join('')}
 ${field('指派岗位 / 代号',input('assignee',d.assignee,'待补充'))}
 <label class="check"><input type="checkbox" id="confirmed" ${d.confirmed?'checked':''}>已核对建议、通知和交接摘要，确认保存本版本</label>
 ${baiduDraftBox()}</div>`,btn('重新生成','retrieve','reset','link'))}</div>`;
}
function baiduDraftBox(){
 const b=baidu;
 const out=b.draftError?`<div class="warning">${esc(b.draftError)}</div>`:b.draftResult&&b.draftDegraded?`<div class="warning"><b>已降级为纯文本</b><small>模型未返回三段结构，本次仅把生成内容填入「处置建议」，「班组通知」「交接摘要」未改动，请手动补充或重试。</small></div>`:b.draftResult?`<div class="hint"><b>百度云生成草稿</b><small>已同步到上方「处置建议 / 班组通知 / 交接摘要」，仍以人工核对为准。可点「重新应用」恢复生成内容。</small></div>`:'<small>可选：填写千帆 API Key（bce-v3/ALTAK-...），调用文心大模型按已确认信息一次生成处置建议、班组通知、交接摘要并填入上方三个文本。密钥仅在本页内存使用，不写入记录或备份。</small>';
 return `<div class="baiduBox"><div class="line"><b>百度云大模型生成</b><span class="tag p1">可选 · 需联网</span></div>
 ${field('千帆 API Key',input('baiduDraftKey',b.apiKey||'','粘贴 bce-v3/ALTAK-... 密钥'))}
 <div class="line"><button type="button" data-go="baiduDraft" class="primary" ${b.draftBusy?'disabled':''}>${b.draftBusy?'生成中…':'调用百度云 API'}</button>${b.draftParsed?btn('重新应用','baiduDraftApply','','link'):''}</div>
 <div id="baiduDraftOut">${out}</div></div>`;
}
async function baiduDraft(){
 if(baidu.draftBusy)return;
 syncForm();
 baidu.apiKey=$('baiduDraftKey').value.trim();
 baidu.draftError='';baidu.draftResult=null;baidu.draftParsed=null;baidu.draftDegraded=false;
 if(!baidu.apiKey){baidu.draftError='请填写千帆 API Key。';render();return}
 baidu.draftBusy=true;render();
 const d=form;
 const prompt='角色：工厂异常信息整理助手。任务：依据已确认事实，为同一异常生成三段协同处置文本。\n'+
  '约束：只引用输入事实和命中依据，未知项标注「待确认」，不发布操作指令、不构成作业许可，每段结尾附安全提示「'+safety+'」。\n'+
  '只输出一个 JSON 对象，不要输出任何其他文字或代码块标记，键固定为 advice、notice、summary：\n'+
  'advice（处置建议：异常概述、建议优先级及理由、按依据逐条核查、建议通知岗位、依据编号、待确认项）\n'+
  'notice（班组通知：通知岗位、优先级与异常概述、待确认项、参考依据）\n'+
  'summary（交接摘要：时间、异常概述、分类与优先级、需与谁核对进展、待确认项、依据）\n'+
  '输入事实：\n'+
  '确认文本：'+d.text+'\n发生位置：'+d.f.location+'\n设备/对象：'+(d.f.asset||'待补充')+'\n异常现象：'+(d.f.symptom||'待补充')+'\n影响范围：'+(d.f.impact||'待确认')+'\n优先级：'+d.f.priority+'（'+d.f.reason+'）\n责任岗位：'+(d.assignee||'待确认')+'\n'+
  '知识依据：'+(d.refs.length?d.refs.map(k=>k.id+' '+k.title+'：'+k.body).join('；'):'无');
 try{
  const r=await fetch(apiUrl('/api/baidu/llm'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apiKey:baidu.apiKey,prompt})});
  const rj=await r.json();
  if(rj.error)throw Error(rj.error.message||'鉴权或模型调用失败');
  if(!rj.result)throw Error(rj.error_msg||'百度云未返回生成内容');
  baidu.draftResult=rj.result;
  // 解析三段 JSON，容错代码块标记；字段值可为字符串或嵌套对象/数组
  let parsed=null;
  try{
   const s=rj.result.replace(/^```(?:json)?\s*|\s*```$/gi,'').trim();
   const m=s.match(/\{[\s\S]*\}/);
   if(m){const o=JSON.parse(m[0]);if(o&&typeof o==='object')parsed=o}
  }catch{}
  baidu.draftParsed=parsed&&Object.keys(drafts).some(k=>parsed[k]&&(typeof parsed[k]==='string'||typeof parsed[k]==='object'))?parsed:null;
  baidu.draftDegraded=!baidu.draftParsed;
  baiduDraftApply();
 }catch(e){
  baidu.draftError='调用失败：'+(e.message||'网络异常')+'。请确认已在 D:\\-test 运行 python server.py、API Key 有效且已开通对应模型。';
 }finally{baidu.draftBusy=false;render()}
}
function draftText(v){
 if(typeof v==='string')return v.trim();
 if(Array.isArray(v))return v.map(x=>typeof x==='object'?draftText(x):String(x??'').trim()).filter(Boolean).join('、');
 if(v&&typeof v==='object')return Object.entries(v).map(([k,x])=>k+'：'+draftText(x)).filter(s=>!s.endsWith('：')).join('\n');
 return '';
}
function baiduDraftApply(){
 if(!baidu.draftResult)return;
 if(baidu.draftParsed){
  for(const k of Object.keys(drafts)){const t=draftText(baidu.draftParsed[k]);if(t)form.final[k]=t}
  toast('已同步到处置建议、班组通知、交接摘要，请核对并重新确认');
 }else{
  form.final.advice=baidu.draftResult;
  toast('模型未返回三段结构，仅填入处置建议，班组通知和交接摘要未改动，请手动补充或重试');
 }
 form.confirmed=false;
 render();
}
function points(id,v){
 return `<select id="${id}">${!v?'<option value="">选择对应节点</option>':''}${[...new Set([...Object.values(zones),...cells])].map(c=>`<option value="${c}" ${c===v?'selected':''}>${point(c)}</option>`).join('')}</select>`;
}
function routePage(){
 const d=form,r=d.route||{start:'A4',end:'',blocks:baseBlocks,nodes:[]};
 return `<div class="grid2 mapSplit">${panel('建议路线',`<div class="pad stack"><div class="grid2">${field('响应起点',points('start',r.start))}${field('异常终点 · '+esc(d.f.location),points('end',r.end))}</div>
 <div class="routeGrid">${cells.map(c=>{
  const cls=c===r.start?'start':c===r.end?'end':r.blocks.includes(c)?'blocked':r.nodes.includes(c)?'path':'';
  return `<button data-go="cell:${c}" class="${cls}" aria-label="${point(c)}">${c}<small>${c===r.start?'起点':c===r.end?'终点':cls==='blocked'?'×':placeName(c)}</small></button>`;
 }).join('')}</div>
 <small>点击格子增删障碍 ×　绿色起点　红色终点　蓝色路径　每步约 5 米</small>
 ${!r.end?'<div class="warning">位置未映射，请从上方指定异常终点。</div>':r.nodes.length?`<div class="hint">可达　${r.steps} 步 / 约 ${r.distance} 米<br>${r.nodes.join(' → ')}</div>`:'<div class="warning">不可达，通道被障碍阻断。请移除障碍或重选起终点，也可记录本次失败。</div>'}
 <small>建议路线，需现场确认通行状态。不代表真实导航或安全许可。</small></div>`,btn('重置障碍','resetPath','reset','link'))}
 ${panel('处理与复核',`<div class="pad stack">${summaryBox(d)}${field('处理状态',select('status',states,d.status))}${field('处理结果',area('result',d.result,'已完成时必填'))}
 <label class="check"><input id="reviewed" type="checkbox" ${d.reviewed?'checked':''}>已人工复核</label>${field('复核意见',area('reviewNote',d.reviewNote,'记录人工核对结果',2))}</div>`)}</div>`;
}
function changePath(start,end,blocks){
 syncForm();
 if(start===end){toast('请为起点和终点选择不同节点');render();return}
 if(blocks.includes(start)||blocks.includes(end)){toast('节点已被阻挡，请先点击格子移除障碍');render();return}
 form.route=end?plan(start,end,blocks):{start,end,blocks,nodes:[]};render();
}
function sampleImage(){
 const c=document.createElement('canvas');c.width=640;c.height=320;
 const ctx=c.getContext('2d');
 ctx.fillStyle='#d7e3f1';ctx.fillRect(0,0,640,320);
 ctx.fillStyle='#50637e';ctx.fillRect(0,85,640,170);
 for(let i=0;i<640;i+=22){ctx.fillStyle='#96b1ca';ctx.fillRect(i,96,18,148)}
 for(const [x,y,r] of [[90,160,0],[228,160,0],[330,140,.18],[420,192,-.3],[492,130,.1]]){
  ctx.save();ctx.translate(x,y);ctx.rotate(r);ctx.fillStyle='#bd8046';ctx.fillRect(-46,-42,94,87);ctx.fillStyle='#efbc80';ctx.fillRect(-46,-42,90,80);ctx.fillStyle='#ffdfac';ctx.fillRect(-10,-42,18,80);ctx.restore();
 }
 ctx.fillStyle='#314357';ctx.font='bold 22px sans-serif';ctx.fillText('装配二区   /   输送线 A     ·     模拟现场',22,50);
 return {src:c.toDataURL('image/png'),info:'640 × 320 · PNG',filename:'输送线卡料.png',...predict('卡料',form.threshold)};
}
async function uploadPicture(e){
 const file=e.target.files[0];if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10485760)return toast('请选择 10 MB 以内的 JPG、PNG 或 WebP');
 const d=form;busy=true;
 try{
  const bitmap=await createImageBitmap(file),scale=Math.min(1,760/Math.max(bitmap.width,bitmap.height));
  const c=document.createElement('canvas');c.width=Math.max(1,bitmap.width*scale);c.height=Math.max(1,bitmap.height*scale);
  c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);
  if(d!==form||view!=='report')return;syncForm();
  d.image={src:c.toDataURL('image/jpeg',.76),info:bitmap.width+' × '+bitmap.height+' · '+Math.ceil(file.size/1024)+' KB',filename:file.name,...predict(file.name,d.threshold)};
  bitmap.close();render();
 }catch{toast('图片读取失败，请检查格式或重新选择')}finally{busy=false}
}
function uploadSound(e){
 const file=e.target.files[0];if(!file)return;
 if(!file.type.startsWith('audio/')||file.size>31457280)return toast('请选择 30 MB 以内的音频文件');
 syncForm();if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=URL.createObjectURL(file);
 form.speech={mode:'手工转写',filename:file.name,transcript:''};render();
}
Object.assign(actions,{
 forward,prev:()=>{syncForm();setStep(form.step-1)},step:n=>{syncForm();setStep(+n)},
 baiduDetect,baiduApply,baiduDraft,baiduDraftApply,
 sample:()=>{syncForm();const load=()=>{$('dialog').close();fresh();Object.assign(form,{text:demoText,image:sampleImage(),time:localDate().slice(0,16).replace(' ','T'),speech:{filename:'教学样例',mode:'模拟转写',transcript:demoText}});render()};
 if(form.text||form.image||form.speech||form.location||form.note||form.time)confirmBox('载入案例','当前未提交内容将被替换。',load,'确认载入');else load()},
 restart:()=>confirmBox('重新填写','放弃当前未提交内容？',()=>{$('dialog').close();fresh();render()},'重新填写'),
 removeImage:()=>{syncForm();form.image=null;render()},
 removeSound:()=>{syncForm();form.speech=null;URL.revokeObjectURL(audioUrl);audioUrl='';render()},
 copyTranscript:()=>{$('text').value=$('transcript').value},
 retrieve:()=>{syncForm();const run=()=>{$('dialog').close();generateVersion(form.query);render();toast('已更新知识依据和草稿')};
 if(JSON.stringify(form.final)!==JSON.stringify(form.draft))confirmBox('重新生成','当前编辑的三个草稿将被替换。',run,'重新生成');else run()},
 cell:c=>{const a=$('start').value,b=$('end').value;if([a,b].includes(c))return toast('请在上方更换起终点');
 const blocks=form.route?.blocks||baseBlocks;changePath(a,b,blocks.includes(c)?blocks.filter(v=>v!==c):[...blocks,c])},
 resetPath:()=>changePath($('start').value,$('end').value,baseBlocks.filter(c=>![$('start').value,$('end').value].includes(c))),
 submit:()=>{
   const created=localDate(),row={...form,id:newId(),created,updated:created,log:[{at:created,by:me.name,status:form.status,assignee:form.assignee,result:form.result,reviewed:form.reviewed,note:form.reviewNote}]};
   if(save({rows:[row,...db.rows]})){fresh();go('history');toast('已保存 '+row.id)}
 }
});
