// 教学规则、知识表与建议模板由编程智能体辅助实现，全部在本地运行。
'use strict';
const categories=['设备运行','物料/物流','工艺质量','环境/安全','其他'];
const priorities=['紧急','较紧急','一般'], states=['待处理','处理中','待复核','已完成'];
const labels=['设备停机迹象','物料堵塞','现场泄漏/洒落','通道占用','其他'];
const zones={'仓储区':'E2','装配一区':'I3','装配二区':'G6','质检区':'B4','维修点':'A4','主通道':'F4'};
const keys={asset:'设备 / 对象',location:'发生位置',symptom:'异常现象',impact:'影响范围',time:'发生时间',contact:'建议联系人'};
const pad=n=>String(n).padStart(2,'0');
function localDate(d=new Date()){
 return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')+' '+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
}
function day(offset=0){
 const d=new Date(); d.setDate(d.getDate()+offset); return localDate(d).slice(0,10);
}
const zoneOf=s=>Object.keys(zones).find(z=>s.includes(z));
function predict(filename,threshold){
 const tests=[/停机|停止|故障|shutdown/i,/堵|卡料|堆积|block|case_001/i,/漏|洒|spill/i,/通道|占用|占道/i];
 let i=tests.findIndex(re=>re.test(filename));
 const confidence=i<0?46:[82,78,73,75][i];
 if(i<0)i=4;
 const second=Math.round((100-confidence)*.63);
 const candidates=[confidence,second,100-confidence-second].map((score,k)=>({label:labels[(i+k)%5],score}));
 return {mode:'模拟识别',label:labels[i],confidence,candidates,threshold,low:confidence<threshold,correction:''};
}
const categoryRules=[
 [3,/受伤|火情|冒烟|泄漏|漏油|洒落|起火|危险|占道|通道占用|安全隐患|异味|漏水|渗漏|烟雾|明火/],
 [1,/卡料|堵住|卡住|堵塞|堵料|积料|堆积|断料|供料|缺料|缺货|物流|无法输送|物料/],
 [2,/尺寸|偏差|工艺|质量|缺陷|超差|不合格|良率|划痕|色差|超标/],
 [0,/停机|停止运行|停转|停产|振动|报警|异响|故障|过热|温度|异常停|无法启动|断电|失灵/]
];
function analyze(text,location='',time=''){
 const facts=text.replace(/(?:没有发生|没有|未发生|无|未见|未发现|未|不存在)(?:人员受伤|人员伤亡|人身危险|火情|明火|受伤|泄漏|停机|影响|停产|危险)/g,'');
 const find=(re,src=text)=>(src.match(re)||[])[0]||'';
 const symptom=find(/通道占用|无法启动|无法输送|无法供料|无法运行|无法供应|异常停机|温度过高|温度异常|尺寸偏差|尺寸超差|关键产线停机|停机|停止运行|卡料|堵住|卡住|堵塞|堵料|积料|堆积|断料|缺料|停产|停转|振动|报警|异响|故障|过热|断电|失灵|泄漏|洒落|渗漏|漏水|漏油|火情|起火|明火|烟雾|冒烟|危险|受伤|占道|被占用|占用|异味|缺陷|不合格|划痕|色差|超标|超差|偏差|损坏|破损|异常/,facts);
 const assetFound=find(/(?:[0-9一二三四五六七八九十]+号)?(?:输送线|传送带|输送带|输送机|生产线|产线|风机|装配线|装配机|压缩机|空压机|机床|机械臂|叉车|货架|照明灯|指示灯|管道|管线|油管|阀门|检测仪|检测台|工件|冲压机|数控车床|电机|电柜|配电箱|水泵|机器人|AGV|包装机|打印机|设备|通道|物料|看板)(?:[A-Za-z0-9#-]+)?|[A-Z]{1,6}-?\d{2,}/i);
 const vision=(text.match(/画面识别：([^\n]+)/)||[])[1]||'';
 const asset=[assetFound,vision].filter(Boolean).join('、');
 const impact=text.split(/[，。；,;！\n]/).find(s=>/影响|无法|中断|停产|停工|停线|维持|受阻/.test(s))||'';
 const timeFound=find(/(?:(?:\d{4}[-年/]\d{1,2}[-月/]\d{1,2}日?|今天|昨天|今日)?\s*(?:早上|上午|下午|晚上)?\d{1,2}(?:[:：]\d{2}|点(?:半|\d{1,2}分)?))/);
 const contact=find(/设备维修班|维修班|安全员|班组长|质检员|物流班|值班员|仓管员|维修工|现场负责人/);
 const place=location||zoneOf(text)||find(/(?:[A-Za-z0-9一二三四五六七八九十]+号?)?(?:装配|包装|喷涂|焊接|生产|加工|冲压|机加|原料|成品|仓储|物流|检测|质检|装卸|[A-Za-z0-9一二三四五六七八九十]+号?)(?:车间|库房|仓库|区|工位)/);
 // 只排除直接否定的危险词，复杂语义交给人工复核。

 const rule=categoryRules.find(([,re])=>re.test(facts));
 const high=facts.match(/受伤|伤亡|危险|起火|火情|冒烟|明火|严重泄漏|关键(?:生产线|产线|设备)(?:已|突然)?停机|紧急停机|全线停产/);
 const medium=facts.match(/停机|停止运行|堵住|停线|停产|停工|中断|无法|供料受阻|卡料|堵塞|堵料|断料|缺料|泄漏|漏油|影响(?:了)?(?:当前|后续|下游|生产|工序|产线|装配)|通道占用/);
 return {asset,location:place,symptom,impact,time:time||timeFound.trim(),contact,category:categories[rule?rule[0]:4],
 priority:priorities[high?0:medium?1:2],reason:high?'紧急关键词「'+high[0]+'」':medium?'生产受阻关键词「'+medium[0]+'」':'未命中紧急或生产受阻规则，默认一般，请人工核对',match:rule?facts.match(rule[1])[0]:'未匹配'};
}
const knowledge=[
 ['SOP-003','输送线卡料核查记录',1,'输送线 输送带 卡料 堵塞 堵住 传送带','装配二区','设备维修班','向当班人员核对入口积料情况，记录受影响工位和最后正常供料时间。'],
 ['CASE-004','下游工位供料中断案例',1,'供料 卡料 物料 输送线','装配二区','物流班','历史样例曾出现下游等待物料的情况，建议核对相关工位的反馈。'],
 ['SOP-009','仓储物流异常登记',1,'缺料 货架 叉车 堆积 断料','仓储区','仓管员','核实物料批次、库存记录与需求工位。'],
 ['SOP-001','设备停机信息核查',0,'停机 故障 机床 机器人 机械臂 产线','装配一区','设备维修班','核对设备编号、报警记录和停机时间，汇总受影响的生产环节。'],
 ['CASE-002','电机异响与温升案例',0,'电机 异响 振动 过热 风机','装配二区','设备维修班','比对当班巡检记录中的异常时段与设备标识，记录反馈来源。'],
 ['SOP-008','设备报警信息登记',0,'报警 检测台 温度 空压机','质检区','设备维修班','核实已有报警截图、时间及设备所在工位。'],
 ['SOP-005','质量偏差复核',2,'尺寸 工件 超差 偏差 划痕','质检区','质检员','核对样本批次、检验记录与适用版本，标记待复核范围。'],
 ['CASE-007','装配工艺偏差案例',2,'工艺 不合格 色差 装配线','装配一区','质检员','历史样例曾有批次差异，建议核对工单与检验报告的对应关系。'],
 ['SOP-006','泄漏与洒落情况上报',3,'泄漏 漏油 管道 油管 洒落','仓储区','安全员','汇总已有的地点、涉及物料与人员影响信息，交现场负责人核验。'],
 ['SOP-012','现场安全事件登记',3,'危险 火情 受伤 冒烟 明火 起火 配电箱','装配一区','安全员','向现场负责人报告已知情况，注明消息来源、时间及待确认的人员情况。'],
 ['CASE-011','物流通道占用案例',3,'通道 占用 叉车 占道','主通道','物流班','核对通道编号及封闭记录，通行情况由现场负责人核验。'],
 ['SOP-010','维修点交接记录',0,'维修工 维修点 工单','维修点','设备维修班','核对报修单号和接班岗位，记录尚未确认的项目。']
].map(([id,title,i,terms,zone,role,body])=>({id,title,category:categories[i],terms,zone,role,body,source:id.startsWith('CASE')?'教学案例集':'教学规程样例',updated:'2026-05-10'}));
function searchKB(f,q=''){
 const query=q.trim().toLowerCase();
 return knowledge.map(k=>{
   const hits=k.terms.split(' ').filter(w=>(f.asset+f.symptom).includes(w));
   const area=f.location.includes(k.zone),type=k.category===f.category;
   const reasons=[...hits,...(area?[k.zone]:[]),...(type?[k.category]:[])];
   const score=query?Number(Object.values(k).join(' ').toLowerCase().includes(query)):hits.length*5+Number(type)*3+Number(area);
   return {...k,score,why:query?'搜索「'+q+'」':reasons.join('、')};
 }).filter(k=>k.score).sort((a,b)=>b.score-a.score).filter((k,i,hits)=>query||hits[0].score<5||k.score>=5).slice(0,query?12:3);
}
const noRef='知识库未找到相关依据', safety='涉及安全、停机、复位或危险作业，由现场负责人核验。';
const missing=f=>Object.keys(keys).filter(k=>!f[k]).map(k=>keys[k]);
/* AI 辅助设计的结构化提示词，离线由以下模板执行。
角色：工厂异常信息整理助手。任务：准备协同草稿。
约束：只引用输入事实和命中条目，未知项待确认，不发布操作指令。
输入：确认字段、优先级理由、岗位与来源。输出：概述、核查、通知、依据、缺项、安全提示、交接。 */
function generate(f,refs){
 const desc=f.location+' · '+(f.asset||'对象待补充')+' · '+f.symptom+'。影响范围为'+(f.impact||'待确认')+'。';
 const role=[...new Set([f.contact,...refs.map(k=>k.role)].filter(Boolean))].join('、')||'岗位待确认';
 const sources=refs.map(k=>k.id+' '+k.title).join('、')||noRef;
 const check=refs.map((k,i)=>(i+1)+'. '+k.body+' ['+k.id+']').join('\n')||'核查项待人工填写，请联系现场负责人确认。';
 const pending='待确认项：'+(missing(f).join('、')||'现场情况及处置授权');
 return {advice:desc+'\n建议优先级：'+f.priority+'（'+f.reason+'）\n建议核查：\n'+check+'\n建议通知：'+role+'\n依据：'+sources+'\n'+pending+'\n'+safety,
 notice:role+'，请协同核实以下异常并反馈进度。\n【'+f.priority+'】'+desc+'\n'+pending+'。参考：'+sources+'。'+safety,
 summary:(f.time||'时间待确认')+'，'+desc+'分类为'+f.category+'，优先级为'+f.priority+'。请与'+role+'核对进展。'+pending+'。依据：'+sources+'。'+safety};
}
const cells=Array.from({length:77},(_,i)=>String.fromCharCode(65+i%11)+(Math.floor(i/11)+1));
const baseBlocks=['C2','D2','F2','G3','H3','B5','C5','F5','G5','J4','J5','F6'];
function plan(start,end,blocks){
 const queue=[[start]],seen=new Set([...blocks,start]);
 let nodes=[];
 for(let i=0;i<queue.length;i++){
   const path=queue[i],last=path.at(-1),n=cells.indexOf(last);
   if(last===end){nodes=path;break}
   for(const j of [n+1,n+11,n-1,n-11]){
     if(!cells[j]||Math.abs(n%11-j%11)>1||seen.has(cells[j]))continue;
     seen.add(cells[j]);queue.push([...path,cells[j]]);
   }
 }
 const steps=nodes.length?nodes.length-1:null;
 return {version:'教学地图 v1',start,end,blocks,nodes,steps,distance:steps===null?null:steps*5,status:nodes.length?'可达':'不可达'};
}
const placeName=c=>Object.keys(zones).find(z=>zones[z]===c)||'';
const point=c=>[placeName(c),c].filter(Boolean).join(' ');
const newId=()=> 'INC-'+day().replaceAll('-','')+'-'+crypto.randomUUID().slice(0,6).toUpperCase();
function sampleData(){
 const cases=[
 ['装配二区','输送线A卡料，后续工位暂时无法供料'],
 ['装配一区','关键产线停机，影响当前工序'],
 ['仓储区','货架旁物料堆积，影响范围待确认'],
 ['质检区','工件尺寸偏差，影响本批次抽检'],
 ['装配二区','电机B2温度过高，仍可维持生产'],
 ['仓储区','油管严重泄漏，影响装卸工位'],
 ['装配一区','机械臂R03异响，影响当前装配'],
 ['质检区','看板显示异常'],
 ['装配一区','空压机报警，影响当前工序'],
 ['装配二区','物料堵塞，供料受阻'],
 ['仓储区','叉车通道占用，影响物料运输'],
 ['质检区','检测台故障，影响当前工序'],
 ['装配一区','装配线工件划痕，影响本批次'],
 ['装配二区','输送带停机，后续工位等待'],
 ['仓储区','货架缺料，无法供应'],
 ['装配一区','电机振动，局部异常']
 ];
 const rows=[];
 [5,4,7,3,5,4,4,2,4,3,5,2,3,4].forEach((count,d)=>{
  for(let i=0;i<count;i++){
    const n=rows.length,[loc,desc]=cases[n%cases.length],text=loc+desc;
    const t=new Date(); t.setDate(t.getDate()-d);
    const limit=d?18*60:t.getHours()*60+t.getMinutes();
    const mins=Math.max(0,limit-8-i*83);
    t.setHours(Math.floor(mins/60),mins%60,0,0);
    const created=localDate(t),reporter='U-0'+(n%5+1);
    const f=analyze(text,loc,created.slice(0,16)),refs=searchKB(f);
    const status=states[[0,1,0,3,2,0,1,3,1,3,2,3,0,1,3,0][n]??3];
    const image=n%4===0?{filename:'样例-'+f.symptom+'.jpg',...predict(f.symptom+'.jpg',60)}:null;
    const draft=generate(f,refs);
    rows.push({sample:true,id:'INC-'+created.slice(0,10).replaceAll('-','')+'-'+String(count-i).padStart(3,'0'),created,updated:created,reporter,text,original:text,note:'',image,speech:null,raw:f,f,refs,draft,final:draft,route:plan('A4',zones[loc],baseBlocks),status,result:status==='已完成'?'班组已反馈，复核记录已归档。':'',log:[{at:created,by:reporter,status}],reviewed:status==='已完成'&&!!image?.low,reviewNote:'',assignee:refs[0]?.role||''});
  }
 });
 return rows;
}
