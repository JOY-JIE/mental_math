'use strict';
// 第二阶段：参数控制和题目生成；倒计时、作答、历史记录尚未实现。
const settings={mode:'add',minDigits:1,maxDigits:2,count:2,rounds:1,interval:1.0};
const limits={minDigits:1,maxDigits:1,count:2,rounds:1};
const caps={minDigits:9,maxDigits:9,count:99,rounds:99};
const $=id=>document.getElementById(id);
function showPage(id){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===id));window.scrollTo(0,0)}
function render(){for(const key of Object.keys(limits))$(key).textContent=settings[key];$('intervalButton').textContent=settings.interval.toFixed(1);document.querySelectorAll('[data-step]').forEach(b=>{const [key,delta]=b.dataset.step.split(':');b.disabled=Number(delta)<0 ? settings[key] <= (key==='maxDigits'?settings.minDigits:limits[key]) : settings[key]>=caps[key];});document.querySelectorAll('[data-mode]').forEach(b=>{const selected=b.dataset.mode===settings.mode;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});}
function change(key,delta){const lower=key==='maxDigits'?settings.minDigits:limits[key];const next=settings[key]+delta;settings[key]=Math.max(lower,Math.min(caps[key],next));if(key==='minDigits'&&settings.minDigits>settings.maxDigits){settings.maxDigits=settings.minDigits;$('notice').textContent='最大位数已同步为最小位数。';}else $('notice').textContent='';render();}
function validate(s){if(!['add','mixed'].includes(s.mode))throw Error('请先选择练习模式。');for(const key of Object.keys(limits)){if(!Number.isSafeInteger(s[key])||s[key]<limits[key]||s[key]>caps[key])throw Error(`${key} 参数无效。`);}if(s.maxDigits<s.minDigits)throw Error('最大位数不能小于最小位数。');if(!Number.isFinite(s.interval)||s.interval<.1||s.interval>30||Math.round(s.interval*10)!==s.interval*10)throw Error('间隔必须在0.1～30.0秒且最多一位小数。');}
// Crypto rejection sampling prevents modulo bias. Range is within Number.MAX_SAFE_INTEGER.
function uniformInt(min,max){if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min>max)throw Error('随机范围无效');const range=max-min+1;if(range>4294967296)throw Error('随机范围超过当前实现限制');const domain=4294967296,limit=Math.floor(domain/range)*range;const bytes=new Uint32Array(1);let n;do{crypto.getRandomValues(bytes);n=bytes[0]}while(n>=limit);return min+(n%range);}
function generateRound(s){validate(s);const min=10**(s.minDigits-1),max=10**s.maxDigits-1;if(!Number.isSafeInteger(max)||max-min+1>4294967296)throw Error('位数范围过大，无法均匀生成随机数。');const numbers=[];for(let i=0;i<s.count;i++){const magnitude=uniformInt(min,max);const sign=s.mode==='mixed'&&i>0&&uniformInt(0,1)===0?-1:1;numbers.push(sign*magnitude);}return numbers;}
function generatePractice(s){validate(s);return Array.from({length:s.rounds},()=>generateRound(s));}
// Pure functions exposed for manual testing in browser console.
window.mentalMathStage2={settings,validate,uniformInt,generateRound,generatePractice};
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='history')renderHistory();showPage(b.dataset.page)}));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{settings.mode=b.dataset.mode;$('notice').textContent='';render();}));
document.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>{const [key,delta]=b.dataset.step.split(':');change(key,Number(delta));}));
const dialog=$('intervalDialog');$('intervalButton').addEventListener('click',()=>{$('intervalInput').value=settings.interval.toFixed(1);$('intervalError').textContent='';dialog.showModal();});
$('intervalSave').addEventListener('click',e=>{const raw=$('intervalInput').value.trim();if(!/^(?:\d+)(?:\.\d)?$/.test(raw)||Number(raw)<.1||Number(raw)>30){e.preventDefault();$('intervalError').textContent='请输入0.1～30.0之间的数字，最多一位小数。';return;}settings.interval=Number(raw);render();});
let completedSaved=false;
let activePractice=null,roundIndex=0,roundResults=[],timers=[],roundStart=0,totalElapsed=0,input='',locked=false,session=0;
const wait=(fn,ms)=>{const id=setTimeout(fn,ms);timers.push(id);};
function cancelTimers(){timers.forEach(clearTimeout);timers=[];session++;}
function exitPractice(){cancelTimers();activePractice=null;showPage('home');}
function startPractice(){try{activePractice=generatePractice(settings);roundIndex=0;roundResults=[];totalElapsed=0;completedSaved=false;beginRound();}catch(e){$('notice').textContent=e.message;}}
function beginRound(){cancelTimers();const token=session;showPage('flash');$('flashStatus').textContent='倒计时';$('preview').textContent=`第 ${roundIndex+1} / ${activePractice.length} 轮`;let i=0;function countdown(){if(token!==session)return;if(i<3){$('flashNumber').className='big-number countdown-number';$('flashNumber').textContent=3-i;i++;wait(countdown,1000);}else{$('flashStatus').textContent='心算中';roundStart=performance.now();let j=0;function flash(){if(token!==session)return;if(j<activePractice[roundIndex].length){const numberEl=$('flashNumber');numberEl.className='big-number practice-number';numberEl.textContent=String(activePractice[roundIndex][j++]);numberEl.classList.remove('number-appearing');void numberEl.offsetWidth;numberEl.style.setProperty('--appearance-duration',`${Math.min(180,settings.interval*650)}ms`);numberEl.classList.add('number-appearing');wait(flash,(j===1 ? Math.min(1.0,settings.interval) : settings.interval)*1000);}else openAnswer();}flash();}}countdown();}
function openAnswer(){showPage('answer');input='';locked=false;$('feedback').textContent='';$('answerBox').textContent='　';$('answerBox').className='answer-box';document.querySelectorAll('#keyboard button').forEach(b=>b.disabled=false);}
function editAnswer(key){if(locked||!activePractice||!$('answer').classList.contains('active'))return;if(key==='⌫'||key==='Backspace')input=input.slice(0,-1);else if(key==='−'||key==='-'){if(!input)input='-';}else if(/^\d$/.test(key)){if(input.length<20)input+=key;}else if(key==='✔'||key==='Enter'){submitAnswer();return;}$('answerBox').textContent=input||'　';}
function submitAnswer(){if(locked||!/^ -?\d+$/.test(' '+input))return;const answer=Number(input);if(!Number.isSafeInteger(answer))return;locked=true;const elapsed=performance.now()-roundStart;totalElapsed+=elapsed;const numbers=activePractice[roundIndex],correctAnswer=numbers.reduce((a,b)=>a+b,0),ok=answer===correctAnswer;roundResults.push({numbers,userAnswer:answer,correctAnswer,ok});$('answerBox').classList.add(ok?'correct':'wrong');$('feedback').textContent=ok?'回答正确':`正确答案：${correctAnswer}`;document.querySelectorAll('#keyboard button').forEach(b=>b.disabled=true);wait(()=>{roundIndex++;if(roundIndex<activePractice.length)beginRound();else showResults();},2000);}
function showResults(){showPage('result');$('resultTitle').textContent=roundResults.every(r=>r.ok)?'回答正确':'回答错误';document.querySelector('.summary-line').textContent=`位数：${settings.minDigits}–${settings.maxDigits}　笔数：${settings.count}　轮数：${settings.rounds}　间隔：${settings.interval.toFixed(1)} 秒`;$('roundResults').replaceChildren();roundResults.forEach((r,i)=>{const p=document.createElement('p');p.textContent=`第${i+1}轮：${r.numbers.join(', ')}　你的答案：${r.userAnswer}${r.ok?'':`　正确答案：${r.correctAnswer}`}`;$('roundResults').append(p);});$('totalTime').textContent=`总用时：${(totalElapsed/1000).toFixed(1)} 秒`;saveCompletedPractice();
}
document.querySelectorAll('#keyboard button').forEach(b=>b.addEventListener('click',()=>editAnswer(b.textContent.trim())));
document.addEventListener('keydown',e=>{if(!$('answer').classList.contains('active'))return;const key=e.key;if(/^\d$/.test(key)||['-','Backspace','Enter'].includes(key)){e.preventDefault();editAnswer(key);}});
document.querySelectorAll('#flash .back,#answer .back').forEach(b=>{b.removeAttribute('data-page');b.addEventListener('click',exitPractice);});
$('retry').addEventListener('click',startPractice);
$('start').addEventListener('click',startPractice);

render();
const HISTORY_KEY='mentalMathHistory';
function validRecord(r){
 if(!r||typeof r!=='object'||Array.isArray(r))return false;
 if(typeof r.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(r.id))return false;
 if(typeof r.createdAt!=='string'||typeof r.updatedAt!=='string'||!Number.isFinite(Date.parse(r.createdAt))||!Number.isFinite(Date.parse(r.updatedAt))||!/Z$|[+-]\d\d:\d\d$/.test(r.createdAt)||!/Z$|[+-]\d\d:\d\d$/.test(r.updatedAt))return false;
 if(!['add','mixed'].includes(r.mode)||!Number.isInteger(r.minDigits)||r.minDigits<1||r.minDigits>9||!Number.isInteger(r.maxDigits)||r.maxDigits<r.minDigits||r.maxDigits>9)return false;
 if(!Number.isInteger(r.count)||r.count<2||r.count>99||!Number.isInteger(r.rounds)||r.rounds<1||r.rounds>99)return false;
 if(typeof r.interval!=='number'||r.interval<.1||r.interval>30||Math.round(r.interval*10)!==r.interval*10||!['correct','wrong'].includes(r.result)||typeof r.totalTime!=='number'||!Number.isFinite(r.totalTime)||r.totalTime<0)return false;
 if(!Array.isArray(r.roundDetails)||r.roundDetails.length!==r.rounds)return false;
 const low=10**(r.minDigits-1),high=10**r.maxDigits-1;
 let allCorrect=true;
 for(const detail of r.roundDetails){
  if(!detail||!Array.isArray(detail.numbers)||detail.numbers.length!==r.count||!Number.isSafeInteger(detail.userAnswer)||!Number.isSafeInteger(detail.correctAnswer))return false;
  if(detail.numbers.some((n,i)=>!Number.isSafeInteger(n)||Math.abs(n)<low||Math.abs(n)>high||(r.mode==='add'&&n<0)||(i===0&&n<0)))return false;
  if(detail.numbers.reduce((a,b)=>a+b,0)!==detail.correctAnswer)return false;
  if(detail.userAnswer!==detail.correctAnswer)allCorrect=false;
 }
 return r.result===(allCorrect?'correct':'wrong');
}
function loadRecords(){const raw=localStorage.getItem(HISTORY_KEY);if(raw===null)return [];const records=JSON.parse(raw);if(!Array.isArray(records)||!records.every(validRecord))throw Error('浏览器中的历史数据格式异常，请先备份站点数据。');return records;}
function writeRecords(records){localStorage.setItem(HISTORY_KEY,JSON.stringify(records));}
function saveRecord(record){if(!validRecord(record))throw Error('历史记录校验失败。');const existing=loadRecords();if(existing.some(r=>r.id===record.id))return;writeRecords([...existing,record]);}
function saveCompletedPractice(){if(completedSaved)return;completedSaved=true;const now=new Date().toISOString();const record={id:crypto.randomUUID(),createdAt:now,updatedAt:now,mode:settings.mode,minDigits:settings.minDigits,maxDigits:settings.maxDigits,count:settings.count,rounds:settings.rounds,interval:settings.interval,result:roundResults.every(r=>r.ok)?'correct':'wrong',totalTime:Number((totalElapsed/1000).toFixed(1)),roundDetails:roundResults.map(r=>({numbers:r.numbers,userAnswer:r.userAnswer,correctAnswer:r.correctAnswer}))};try{saveRecord(record);}catch(e){$('totalTime').textContent+=`；历史保存失败：${e.message}`;}}
function displayDate(iso){const d=new Date(iso);const pad=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;}
function renderHistory(){const tbody=$('historyBody');tbody.replaceChildren();try{const records=loadRecords().slice().sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));document.querySelector('#history .hint').textContent=records.length?'': '暂无历史记录';for(const r of records){const tr=document.createElement('tr');const fields=[displayDate(r.createdAt),r.mode==='add'?'加法':'加减混合',`${r.minDigits}–${r.maxDigits}`,r.count,r.rounds,r.interval.toFixed(1),r.result==='correct'?'正确':'错误',`${r.totalTime.toFixed(1)}秒`];for(const v of fields){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}tbody.append(tr);} }catch(e){$('historyMessage').textContent=`读取失败：${e.message}`;}}
$('importHistory').addEventListener('click',()=>$('historyFile').click());
$('historyFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>20*1024*1024)throw Error('文件过大（最大20MB）。');const parsed=JSON.parse(await file.text());if(!parsed||parsed.version!==1||!Array.isArray(parsed.records)||!parsed.records.every(validRecord))throw Error('版本或记录内容无效。');const existing=loadRecords(),ids=new Set(existing.map(r=>r.id)),merged=[...existing];for(const r of parsed.records){if(!ids.has(r.id)){merged.push(r);ids.add(r.id);}}writeRecords(merged);$('historyMessage').textContent=`导入成功，新增${merged.length-existing.length}条记录。`;renderHistory();}catch(err){$('historyMessage').textContent=`导入失败：${err.message}，原数据未更改。`;}finally{e.target.value='';}});
$('exportHistory').addEventListener('click',()=>{try{const records=loadRecords();const blob=new Blob([JSON.stringify({version:1,records},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='mentalMathHistory.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('historyMessage').textContent='已准备导出文件，请确认浏览器下载。';}catch(e){$('historyMessage').textContent=`导出失败：${e.message}`;}});
window.mentalMathHistoryTools={validRecord,loadRecords,saveRecord};
