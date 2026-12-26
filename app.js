'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const btn=(label,go,ico='',cls='')=>`<button type="button" data-go="${esc(go)}" class="${cls}">${ico?icon(ico,17):''}${esc(label)}</button>`;
const permBtn=(label,go,act,ico='',cls='')=>can(act)?btn(label,go,ico,cls):btn(label,'noPerm',ico,cls+' denied');
const opts=(items,v)=>items.map(a=>`<option ${v===a?'selected':''}>${esc(a)}</option>`).join('');
const select=(id,items,v)=>`<select id="${id}">${opts(items,v)}</select>`;
const input=(id,v='',ph='',type='text')=>`<input id="${id}" type="${type}" value="${esc(v)}" placeholder="${esc(ph)}" maxlength="150">`;
const field=(label,html,cls='')=>`<label class="field ${cls}"><span>${label}</span>${html}</label>`;
const area=(id,v,ph='',rows=3)=>`<textarea id="${id}" rows="${rows}" placeholder="${esc(ph)}" maxlength="5000">${esc(v)}</textarea>`;
const panel=(title,body,action='',cls='')=>`<section class="panel ${cls}"><div class="ph"><h2>${title}</h2>${action}</div>${body}</section>`;
const heading=(name,actions='')=>`<div class="heading"><h1>${name}</h1><div class="actions">${actions}</div></div>`;
const empty=(msg='暂无符合条件的记录')=>`<div class="empty">${icon('list',30)}${msg}</div>`;
const dbKey='factory-cooperation-v1',sessionKey='factory-cooperation-session';
let db,me=null,view='home',period='近 7 天',filters={},page=1,toastTimer;
const nav={home:['工作台','board'],report:['异常上报','edit'],work:['协同处置','layers'],history:['历史记录','history'],stats:['统计分析','chart'],kb:['知识库','book'],settings:['系统设置','gear'],help:['使用帮助','help']};
// 写操作按角色分工；删除、系统设置对三个角色全部开放，身份由登录账号决定。
const roleWrites={'班组长':['submit','update'],'上报员':['submit'],'处置员':['update']};
const can=act=>!!roleWrites[me?.role]?.includes(act);
const viewWrite={report:'submit',work:'update'};
const viewLocked=k=>!!viewWrite[k]&&!can(viewWrite[k]);
const defaultAccount=()=>({user:'admin',pass:'admin',name:'组长',role:'班组长',created:day()});
function nextAccount(){
 const prefix=day().replaceAll('-','');
 let n=1;while(db.accounts.some(a=>a.user===prefix+n))n++;
 return prefix+n;
}
const actions={toggle:()=>document.body.classList.toggle('open'),close:()=>$('dialog').close(),noPerm:()=>toast('当前角色无此权限')};
function toast(message){
 $('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3600);
}
function modal(title,body,foot='',wide=false){
 const el=$('dialog');el.className=wide?'wide':'';
 el.innerHTML=`<div class="ph"><h2>${esc(title)}</h2><button class="bare" data-go="close" aria-label="关闭">${icon('close')}</button></div><div class="dialogBody">${body}</div>${foot?'<div class="foot">'+foot+'</div>':''}`;
 if(!el.open)el.showModal();el.scrollTop=0;
}
function confirmBox(title,msg,yes,label='确认删除'){
 actions.accept=yes;modal(title,'<p>'+esc(msg)+'</p>',btn('取消','close')+btn(label,'accept','','danger'));
}
function save(patch){
 const next={...db,...patch};
 try{localStorage.setItem(dbKey,JSON.stringify(next));db=next;return true}
 catch{alert('本地保存失败。请允许浏览器存储，或先导出备份、释放空间后重试。');return false}
}
function boot(){
 try{const data=localStorage.getItem(dbKey);if(data)db=JSON.parse(data)}
 catch{alert('读取失败，请检查浏览器本地存储权限。')}
 if(!db)db={rows:sampleData(),threshold:60};
 if(!Array.isArray(db.accounts)||!db.accounts.length)db.accounts=[defaultAccount()];
 save({});
 try{const u=sessionStorage.getItem(sessionKey);me=db.accounts.find(a=>a.user===u)||null}catch{}
 document.addEventListener('click',e=>{
  const t=e.target.closest('[data-go]');if(!t)return;
  const [a,...args]=t.dataset.go.split(':');
  if(!me){if(a==='login')login();return}
  if(capture&&!['stopAudio','discardAudio','removeImage','toggle'].includes(a))return toast('请先停止或取消录音');
  if(a==='submit'&&!can('submit'))return toast('当前角色无此权限');
  if(a==='update'&&!can('update'))return toast('当前角色无此权限');
  if(nav[a])go(a);else if(actions[a])actions[a](...args);
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('open')});
 render();setInterval(clock,1000);
}
function login(){
 const u=$('loginUser').value.trim(),p=$('loginPass').value;
 const acc=db.accounts.find(a=>a.user===u&&a.pass===p);
 if(!acc){$('loginErr').textContent='账号或密码不正确';return}
 me=acc;try{sessionStorage.setItem(sessionKey,acc.user)}catch{}
 view='home';render();
}
function loginPage(){
 $('top').innerHTML=`<div class="logo">${icon('factory',25)}</div>`;
 $('side').innerHTML='';
 $('main').innerHTML=`<div class="loginWrap"><div class="loginBanner"><div class="loginBrand">${icon('factory',46)}</div><h1>双钩公司工厂突发异常协同处置平台</h1><p>现场上报 · 协同处置 · 教学演示</p></div>
 <div class="panel loginCard"><div class="ph"><h2>账号登录</h2></div><div class="pad stack">
 <p class="muted">教学演示账号体系 · 初始组长账号 <b>admin</b> / <b>admin</b></p>
 ${field('账号',input('loginUser','','请输入账号'))}${field('密码',input('loginPass','','请输入密码','password'))}
 <div id="loginErr" class="red" role="alert"></div>
 <div class="loginAction">${btn('登录','login','','primary loginBtn')}</div>
 </div></div></div>`;
 setTimeout(()=>$('loginUser')?.focus(),0);
}
function clock(){if($('clock'))$('clock').textContent=localDate().replaceAll('-','/')}
const active=r=>r.status!=='已完成';
function chromeUI(){
 const todo=db.rows.filter(active).length,urgent=db.rows.filter(r=>active(r)&&r.f.priority==='紧急').length;
 $('top').innerHTML=`<button class="bare mobile" data-go="toggle" aria-label="菜单">${icon('menu')}</button><div class="logo">${icon('factory',25)}</div><strong>工厂突发异常协同处置平台</strong><div class="spacer"></div><span id="clock"></span><button class="bare bell" data-go="alerts" aria-label="紧急异常">${icon('bell',21)}${urgent?'<i></i>':''}</button><button class="bare user" data-go="settings"><b>${esc(me.name[0])}</b><span>${esc(me.name)} · ${esc(me.role)}</span>${icon('down',15)}</button><button class="bare logout" data-go="logout" title="退出登录">${icon('logout',17)}<span>退出登录</span></button>`;
 clock();
 const link=k=>{const locked=viewLocked(k);
  return `<button class="navLink ${view===k?'selected':''}${locked?' locked':''}" data-go="${k}">${icon(nav[k][1],19)}${nav[k][0]}${locked?'<small class="lock">受限</small>':k==='work'&&todo?'<small>'+todo+'</small>':''}</button>`;};
 $('side').innerHTML=`<div class="navGroup">业务管理</div>${['home','report','work','history'].map(link).join('')}<div class="navGroup">数据与知识</div>${link('stats')}${link('kb')}<div class="spacer"></div>${link('settings')}${link('help')}<div class="local"><i></i>本地演示模式</div>`;
}
function go(v,f={}){
 if(view==='report')syncForm();
 $('dialog').close();document.body.classList.remove('open');
 view=v;filters=f;page=1;render();window.scrollTo(0,0);
}
function render(){
 document.body.classList.toggle('loginMode',!me);
 if(!me){loginPage();return}
 chromeUI();
 const page=({home:homePage,report:reportPage,history:recordsPage,stats:recordsPage,work:recordsPage,kb:knowledgePage,settings:settingsPage,help:helpPage})[view]();
 $('main').innerHTML=(viewLocked(view)?`<div class="lockTip">${icon('shield',16)} 当前身份「${esc(me.name)} · ${esc(me.role)}」在${nav[view][0]}仅供浏览，相关写操作已禁用。</div>`:'')+page;
 if(view==='report')bindForm();
 if($('period'))$('period').onchange=e=>{period=e.target.value;render()};
 if($('filters'))bindFilters();
 if($('kbSearch'))$('kbSearch').oninput=()=>{$('articles').innerHTML=articles($('kbSearch').value)};
 if($('restore'))$('restore').onchange=restoreBackup;
}
function dateRange(){
 const days={'今日':1,'近 7 天':7,'近 30 天':30}[period];
 return days?{from:day(1-days),to:day()}:{}; 
}
const metrics=[
 ['异常总数','list','#316df4',()=>true,{}],
 ['待处理','time','#ff9723',r=>r.status==='待处理',{status:'待处理'}],
 ['处理中','loader','#0cb49b',r=>r.status==='处理中',{status:'处理中'}],
 ['紧急异常','alert','#f35459',r=>r.f.priority==='紧急',{priority:'紧急'}]
];
function homePage(){
 const rows=filtered(dateRange());
 const cards=metrics.map(([title,ic,c,test],i)=>{
  const list=rows.filter(test),days=period==='近 30 天'?30:period==='全部时间'?14:7;
  const values=Array.from({length:days},(_,j)=>db.rows.filter(r=>r.created.startsWith(day(j-days+1))&&test(r)).length);
  return `<button class="metric" data-go="metric:${i}" style="--c:${c}" title="最近 ${days} 天每日上报量（按当前状态）&#10;${values.join(' / ')}"><span class="metricIcon">${icon(ic,23)}</span><div>${title}<strong>${list.length}</strong></div>${spark(values,c)}</button>`;
 }).join('');
 return heading('工作台',`<label class="period">${icon('date',16)}${select('period',['今日','近 7 天','近 30 天','全部时间'],period)}</label>`+btn('新建异常单','report','plus','primary'))+
 `<div class="metrics">${cards}</div><div class="overview">${panel('厂区异常分布',mapView(rows),`<button class="bare" aria-label="放大厂区地图" data-go="map">${icon('expand',17)}</button>`,'geo')}${panel('异常类别分布',donut(rows),btn('查看统计','statsRange','','link'),'dist')}</div>`+
 panel('最近异常',table(rows.slice(0,6)),`<button class="link" data-go="recent">查看全部 ${icon('next',14)}</button>`);
}
function mapView(rows){
 const marks=[['仓储区',39,16],['装配一区',77,36],['装配二区',58,64],['质检区',20,43]];
 return `<div class="map">${campusArt}${marks.map(([z,x,y])=>{
  const group=rows.filter(r=>zoneOf(r.f.location)===z);
  const level=priorities.findIndex(p=>group.some(r=>r.f.priority===p));
  return `<button style="left:${x}%;top:${y}%;--pin:${['#f35459','#f59e23','#2b74ed'][level]||'#91a4bb'}" class="mark" data-go="zone:${z}">${z}<b>${group.length}</b></button>`;
 }).join('')}<div class="legend">${priorities.map((x,i)=>'<span><i class="dot p'+i+'"></i>'+x+'</span>').join('')}</div></div>`;
}
const pct=(n,total)=>total?+(100*n/total).toFixed(1)+'%':'—';
function donut(rows){
 let start=0,arcs='';
 const list=categories.map((k,i)=>{
   const n=rows.filter(r=>r.f.category===k).length,len=rows.length?n*100/rows.length:0;
   if(n)arcs+=`<circle cx="60" cy="60" r="49" pathLength="100" fill="none" stroke="${colors[i]}" stroke-width="16" stroke-dasharray="${Math.max(.15,len-(len===100?0:.55))} 100" stroke-dashoffset="-${start}" transform="rotate(-90 60 60)"/>`;
   start+=len;
   return `<div class="legendRow"><i style="background:${colors[i]}"></i>${k}<b>${n}</b><span>${pct(n,rows.length)}</span></div>`;
 }).join('');
 return `<div class="donutBox"><div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="49" fill="none" stroke="#edf2f8" stroke-width="16"/>${arcs}</svg><div><strong>${rows.length}</strong>异常总数</div></div><div class="keyList">${list}</div></div>`;
}
Object.assign(actions,{
 alerts:()=>go('work',{priority:'紧急'}),recent:()=>go('history',dateRange()),statsRange:()=>go('stats',dateRange()),
 metric:i=>go('history',{...dateRange(),...metrics[i][4]}),zone:z=>go('history',{...dateRange(),zone:z}),
 map:()=>modal('厂区异常分布 · '+period,mapView(filtered(dateRange()))+'<p>数字为对应区域的异常总数，颜色取最高优先级。点击区域查看记录。图中仅标出四个主要区域。</p>','',true)
});
function knowledgePage(){
 return heading('知识库',input('kbSearch','','检索编号、设备、岗位或区域'))+
 '<p class="muted">本地教学资料 · '+knowledge.length+' 条　'+safety+'</p><div class="grid2" id="articles">'+articles('')+'</div>';
}
function articles(q){
 return knowledge.filter(k=>Object.values(k).join(' ').toLowerCase().includes(q.trim().toLowerCase())).map(k=>panel(esc(k.title),'<div class="pad"><p>'+k.body+'</p><p>'+[k.category,k.zone,k.role].join(' · ')+'</p><small>'+k.terms+'　|　'+k.source+'　'+k.updated+'</small></div>','<b class="blue">'+k.id+'</b>')).join('')||empty('未找到匹配资料');
}
function settingsPage(){
 const leader=me.role==='班组长';
 const changePw=panel('账号安全',`<div class="pad stack"><p>当前账号 <b>${esc(me.user)}</b>　姓名 <b>${esc(me.name)}</b>　角色 <b>${esc(me.role)}</b></p>
 <div class="grid2">${field('原密码',input('oldPw','','输入当前密码','password'))}${field('新密码',input('newPw','','至少 4 位','password'))}</div>
 <div class="line">${btn('修改密码','changePw','','primary')}${btn('退出登录','logout','','red')}</div></div>`);
 const members=leader?panel('成员管理',`<div class="pad stack"><small>组长可添加任意身份成员。账号按「年月日 + 当天添加序号」自动生成，初始密码 123456，成员登录后可在「账号安全」修改密码。</small>
 <div class="grid2">${field('姓名',input('mName','','如：小李'))}${field('角色',select('mRole',Object.keys(roleWrites),'处置员'))}</div>
 <div class="line"><small>将生成账号　<b class="blue">${nextAccount()}</b></small>${btn('添加成员','addMember','plus','primary')}</div>
 <div class="scroll"><table><thead><tr><th>账号</th><th>姓名</th><th>角色</th><th>加入日期</th><th>操作</th></tr></thead><tbody>${db.accounts.map(a=>`<tr><td class="num">${esc(a.user)}</td><td>${esc(a.name)}${a.user===me.user?' <small>（当前）</small>':''}</td><td>${esc(a.role)}</td><td class="num">${esc(a.created)}</td><td>${a.user==='admin'?'<small>初始账号</small>':btn('重置密码','resetPw:'+esc(a.user),'','link')+btn('删除','delMember:'+esc(a.user),'','link red')}</td></tr>`).join('')}</tbody></table></div></div>`,'<span class="tag p1">组长权限</span>'):'';
 return heading('系统设置')+changePw+members+panel('上报与复核',`<div class="pad stack">${field('图片置信度阈值（30% – 90%）',`<input id="threshold" type="number" min="30" max="90" value="${db.threshold}">`)}<small>低于该阈值时建议人工复核。已保存记录沿用上报时的阈值。</small><div>${btn('保存设置','prefs','','primary')}</div></div>`)+panel('本地数据',`<div class="pad"><p>本浏览器共 ${db.rows.length} 条记录，含 ${db.rows.filter(r=>r.sample).length} 条演示记录。备份包含图片缩略图，请妥善保管。</p><div class="actions">${btn('备份 JSON','backup','download')}<label class="button">导入备份<input type="file" hidden accept=".json" id="restore"></label>${btn('清空演示数据','clearDemo','','red')}${btn('补入演示数据','addDemo')}</div></div>`);
}
function pwOk(a,u,p){return a.user===u&&a.pass===p}
Object.assign(actions,{
 logout:()=>{me=null;try{sessionStorage.removeItem(sessionKey)}catch{};render()},
 changePw:()=>{
  const old=$('oldPw').value,p=$('newPw').value.trim();
  if(!pwOk(me,me.user,old))return toast('原密码不正确');
  if(p.length<4)return toast('新密码至少 4 位');
  me.pass=p;save({});render();toast('密码已修改');
 },
 addMember:()=>{
  const name=$('mName').value.trim(),role=$('mRole').value;
  if(!name)return toast('请填写成员姓名');
  const user=nextAccount();
  db.accounts.push({user,pass:'123456',name,role,created:day().slice(0,10)});
  save({});render();toast('已添加 '+name+'，账号 '+user+'，初始密码 123456');
 },
 resetPw:user=>confirmBox('重置密码','将账号 '+user+' 的密码重置为 123456？',()=>{
  const a=db.accounts.find(x=>x.user===user);if(!a)return;
  a.pass='123456';save({});$('dialog').close();toast('账号 '+user+' 密码已重置为 123456');
 },'确认重置'),
 delMember:user=>{
  if(user==='admin')return toast('初始组长账号不可删除');
  if(user===me.user)return toast('不能删除当前登录账号');
  confirmBox('删除成员','确认删除账号 '+user+'？其已上报的记录会保留。',()=>{
   db.accounts=db.accounts.filter(a=>a.user!==user);save({});$('dialog').close();render();toast('已删除账号 '+user);
  },'确认删除');
 },
 prefs:()=>{
  const threshold=+$('threshold').value;
  if(threshold<30||threshold>90)return toast('请填写 30 至 90 之间的阈值');
  if(save({threshold})){render();toast('设置已保存')}
 }
});
actions.clearDemo=()=>confirmBox('清空演示数据','仅移除预置演示记录，保留你创建的异常单。',()=>{if(save({rows:db.rows.filter(r=>!r.sample)}))go('settings')});
actions.addDemo=()=>{
 if(db.rows.some(r=>r.sample))return toast('已有演示数据，请先清空演示记录');
 if(save({rows:[...db.rows,...sampleData()]}))render();
};
function helpPage(){
 return heading('使用帮助')+panel('从上报到归档',`<div class="pad prose"><h3>1　现场上报</h3><p>新建异常单，上传图片或选用测试图。点击录音，允许使用麦克风，再点停止录音即可回放。也可导入 30 MB 内的音频。可用“载入案例”体验装配二区卡料流程。图片按文件名模拟，音频可回放后手工转写，未连接模型服务。</p><h3>2　分析与复核</h3><p>确认发生位置与现象。关键词规则可能误判，尤其是否定、反问或多个事件并存时。核对优先级、知识来源与责任岗位，编辑并确认模板草稿。</p><h3>3　规划与保存</h3><p>在教学地图中指定起终点并设置障碍，确认摘要后保存。协同处置列出未完成单据，可在详情中更新状态、分派岗位和填写结果。</p><h3>4　核对与导出</h3><p>工作台按上报日期统计，折线为最近 7 天每日数量（近 30 天选项显示 30 天，全部时间显示 14 天）。地图按区域取最高级别，未映射位置仍计入总数。在历史记录或统计分析中筛选并导出 CSV。</p><h3>使用边界</h3><p>请只使用自制或授权的脱敏素材。结果仅供教学，不向外发送通知，不连接生产设备，不构成作业许可。${safety} 清除浏览器数据或更换文件路径可能导致记录不可用，请定期备份。</p>${btn('新建异常单','report','plus','primary')}</div>`);
}
