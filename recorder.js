'use strict';
// 只在用户点击后申请音频轨道。录制数据仅在此页回放，不上传。
let capture=null;
function recordingControls(){
 const c=capture;
 if(c?.closing)return '<small role="status">正在准备回放…</small>';
 if(c&&!c.recorder)return btn('取消请求','discardAudio','','')+'<small role="status">正在等待麦克风授权…</small>';
 if(c)return btn('停止录音','stopAudio','','danger')+`<strong class="red" role="status">录音中 <span id="elapsed">${elapsed(c)}</span></strong>`+btn('取消','discardAudio','','link');
 return btn(form.speech?'重新录音':'点击录音','record','mic','primary')+
  `<label class="button importSound">导入音频<input type="file" id="sound" accept="audio/*" aria-label="导入音频"></label>`+
  (form.speech?btn('移除录音','removeSound','','link'):'');
}
function elapsed(c){
 const n=Math.floor((performance.now()-c.started)/1000);
 return pad(Math.floor(n/60))+':'+pad(n%60);
}
function releaseMic(c){
 clearInterval(c.timer);
 c.stream?.getTracks().forEach(track=>track.stop());
}
function discardAudio(){
 const c=capture;
 if(!c)return;
 capture=null;
 if(c.recorder?.state==='recording')c.recorder.stop();
 releaseMic(c);
 updateRecorder();
}
function updateRecorder(){
 if(!$('recordArea'))return;
 $('recordArea').innerHTML=recordingControls();
 if($('sound'))$('sound').onchange=uploadSound;
 if($('recordDetails'))$('recordDetails').hidden=!!capture;
 if($('recordTip'))$('recordTip').hidden=!!capture;
}
function stopAudio(){
 const c=capture;
 if(!c?.recorder||c.closing)return;
 c.closing=true;
 if(c.recorder.state==='recording')c.recorder.stop();
 releaseMic(c);
 updateRecorder();
}
function micError(message){
 if($('recordError'))$('recordError').textContent=message+'。可导入音频或填写文字。';
}
async function record(){
 if(capture)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
  micError(window.isSecureContext?'当前浏览器不支持录音，请用新版 Edge 或 Chrome':'请通过 localhost 或 HTTPS 打开网页以录音');return;
 }
 syncForm();
 document.querySelector('audio')?.pause();
 $('recordError').textContent='';
 const c=capture={chunks:[]};
 updateRecorder();
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  c.stream=stream;
  // 用户可能已取消，稍后才收到浏览器授权。
  if(capture!==c){releaseMic(c);return}
  const recorder=c.recorder=new MediaRecorder(stream);
  recorder.ondataavailable=e=>{if(capture===c&&e.data.size)c.chunks.push(e.data)};
  recorder.onerror=()=>{
   if(capture!==c)return;
   discardAudio();micError('录音中断，请检查麦克风后重试');
  };
  recorder.onstop=()=>{
   releaseMic(c);
   if(capture!==c)return;
   capture=null;
   const type=c.chunks[0]?.type||recorder.mimeType;
   const blob=new Blob(c.chunks,{type});
   if(!blob.size){updateRecorder();micError('未录到声音，请重新录制');return}
   const ext=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
   syncForm();
   if(audioUrl)URL.revokeObjectURL(audioUrl);
   audioUrl=URL.createObjectURL(blob);
   form.speech={mode:'现场录音 · 手工转写',filename:'现场录音-'+localDate().replace(/[: ]/g,'-')+'.'+ext,transcript:''};
   render();
  };
  recorder.start();
  c.started=performance.now();
  c.timer=setInterval(()=>{
   if(capture!==c)return;
   if($('elapsed'))$('elapsed').textContent=elapsed(c);
   if(performance.now()-c.started>=180000){stopAudio();toast('录音已达 3 分钟，已自动停止')}
  },250);
  updateRecorder();
 }catch(e){
  if(capture!==c)return;
  discardAudio();
  const errors={NotAllowedError:'未获得麦克风权限，请允许此页面使用麦克风后重试',NotFoundError:'未检测到麦克风',NotReadableError:'麦克风不可用，可能被其他程序占用'};
  micError(errors[e.name]||'无法开始录音，请检查设备和浏览器权限');
 }
}
window.addEventListener('pagehide',discardAudio);
Object.assign(actions,{record,stopAudio,discardAudio});
