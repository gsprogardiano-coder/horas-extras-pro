(()=>{'use strict';
const $id=id=>document.getElementById(id);
const root=$id('shiftPanel');if(!root)return;
const f=id=>$id('shift'+id);
const pad=n=>String(n).padStart(2,'0');
const date=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const time=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const stamp=(d,t)=>new Date(d+'T'+t+':00').getTime();
const key=()=> 'gardy-shift-v2:'+ (typeof authUser!=='undefined'&&authUser?.id||dataKey());
let currentKey='',state=null;
const resumeKey='gardy-shift-resume-v3';
const account=()=>typeof authUser!=='undefined'&&authUser?.id||null;
function load(){const k=key();if(k!==currentKey){const previous=currentKey;const owner=account();const pointer=JSON.parse(localStorage.getItem(resumeKey)||'null');let next=JSON.parse(localStorage.getItem(k)||'null');if(!next&&pointer&&((owner&&pointer.owner===owner)||(!owner&&pointer.owner===null&&pointer.key===k))){next=JSON.parse(localStorage.getItem(pointer.key)||'null');}if(!next&&owner&&previous&&state&&pointer?.key===previous&&pointer.owner===null){next=state;localStorage.setItem(k,JSON.stringify(next));localStorage.removeItem(previous);}currentKey=k;state=next;if(state&&owner){localStorage.setItem(k,JSON.stringify(state));localStorage.setItem(resumeKey,JSON.stringify({key:k,owner}));}fill();}}
function store(next){localStorage.setItem(currentKey,JSON.stringify(next));if(next)localStorage.setItem(resumeKey,JSON.stringify({key:currentKey,owner:account()}));else if(JSON.parse(localStorage.getItem(resumeKey)||'null')?.key===currentKey)localStorage.removeItem(resumeKey);state=next;}
function fill(){const n=new Date();f('Date').value=state?.date||date(n);f('Start').value=state?.start||time(n);f('BS').value=state?.bs||'12:00';f('BE').value=state?.be||'13:00';f('Break').checked=state?.hasBreak??true;}
function range(s,end){const start=stamp(s.date,s.start);let bs=stamp(s.date,s.bs),be=stamp(s.date,s.be);if(be<=bs)be+=86400000;let overlaps=[];if(s.hasBreak)for(const offset of [-86400000,0,86400000]){const a=Math.max(start,bs+offset),b=Math.min(end,be+offset);if(b>a)overlaps.push([a,b]);}return {start,overlaps,net:Math.max(0,end-start-overlaps.reduce((n,p)=>n+p[1]-p[0],0))};}
function clock(ms){const n=Math.floor(ms/1000);return pad(Math.floor(n/3600))+':'+pad(Math.floor(n/60)%60)+':'+pad(n%60);}
let lastSignature='',lastAnnualSignature='';
window.gardyLiveYear=()=>state?.date?.slice(0,4)||null;
window.gardyLiveProjection=function(month){if(!state||state.date.slice(0,7)!==month||(state.entryId&&entries.some(e=>String(e.id)===String(state.entryId))))return null;const end=state.end||Math.floor(Date.now()/60000)*60000;const rr=range(state,end);const worked=Math.floor(rr.net/60000);const dow=new Date(state.date+'T12:00:00').getDay();const limit=dow===0?0:dow===6?240:Math.max(0,Number($id('daily').value)||8)*60;const extraMinutes=Math.max(0,worked-limit);const rate=Math.max(0,Number($id('salary').value)||0)/Math.max(1,Number($id('divisor').value)||220);const origin=stamp(state.date,'00:00');const minute=t=>Math.floor((t-origin)/60000);let night=overlapNight(minute(rr.start),minute(end));for(const p of rr.overlaps)night-=overlapNight(minute(p[0]),minute(p[1]));return {worked,extraMinutes,extraValue:extraMinutes/60*rate,night:Math.max(0,night)};};
function refresh(){const wall=$id('shiftWallClock');if(wall)wall.textContent=new Date().toLocaleTimeString('pt-BR',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});load();const type=f('Type');if(type){if(state)type.value='work';type.disabled=!!state;const work=type.value==='work';f('Begin').disabled=!!state||!work;f('Finish').disabled=!state||!work;f('Register').hidden=work;f('Register').style.display=work?'none':'';for(const id of ['Start','BS','BE','Break'])f(id).disabled=!work;}else{f('Begin').disabled=!!state;f('Finish').disabled=!state;}f('Discard').hidden=!state;f('Date').disabled=!!state?.end;f('Clock').textContent=state?clock(range(state,state.end||Date.now()).net):'00:00:00';const worked=state?Math.floor(range(state,state.end||Date.now()).net/60000):0;const dow=state?new Date(state.date+'T12:00:00').getDay():1;const limit=dow===0?0:dow===6?240:(Number($id('daily').value)||8)*60;const fmt=n=>pad(Math.floor(n/60))+'h '+pad(n%60)+'min';f('Normal').textContent=fmt(Math.min(worked,limit));f('Extra').textContent=fmt(Math.max(0,worked-limit));const month=$id('month').value;const projection=window.gardyLiveProjection(month);if(/^\d{4}-\d{2}$/.test(month)){const base=financeMonthMetrics(month);const totalMinutes=Math.round(base.extraMinutes);for(const id of ['heroHours','dashOvertime','overtime'])$id(id).textContent=fmtHours(totalMinutes);for(const id of ['heroTotal','extraValue'])$id(id).textContent=money(base.extraValue);$id('dashValue').textContent=money(base.total);$id('worked').textContent=fmtHours(base.worked);$id('night').textContent=fmtHours(base.list.reduce((sum,e)=>sum+(Number(calc(e).night)||0),0)+(projection?.night||0));$id('dsrValue').textContent=money(base.dsr);const signature=JSON.stringify([month,projection,base.worked,base.extraValue,base.dsr,$id('annualYear').value,$id('salary').value,$id('dependents').value,$id('otherDiscounts').value]);if(signature!==lastSignature){lastSignature=signature;renderSalary(base.list,base.extraValue,0,base.dsr);updatePaymentComparison();renderFinancialComparison();}}const annualSignature=JSON.stringify([state?.date,worked,limit,$id('annualYear').value,$id('salary').value,$id('divisor').value,entries.length]);if(annualSignature!==lastAnnualSignature){renderAnnualPerformance();lastAnnualSignature=annualSignature;}f('Status').textContent=state?(state.end?'Encerrada — aguardando salvamento':'Em andamento'):(f('Type')&&f('Type').value!=='work'?'Pronto para registrar dia':'Pronto para iniciar');f('Finish').textContent=state?.end?'Revisar e salvar':'Encerrar jornada';}
function fields(){return {date:f('Date').value,start:f('Start').value,bs:f('BS').value,be:f('BE').value,hasBreak:f('Break').checked};}
function valid(s){if(!Number.isFinite(stamp(s.date,s.start))||stamp(s.date,s.start)>Date.now())throw Error('Informe uma entrada válida, não futura.');if(s.hasBreak&&(!s.bs||!s.be||s.bs===s.be))throw Error('Informe um intervalo válido.');}
function safe(fn){return ()=>{try{load();fn();refresh();}catch(e){f('Status').textContent=e.message;}};}
f('Begin').onclick=safe(()=>{if(state||f('Type')&&f('Type').value!=='work')return;const n=new Date(),s={...fields(),date:date(n),start:time(n)};valid(s);store(s);fill();});
if(f('Type')){f('Type').addEventListener('change',safe(()=>{}));f('Register').onclick=safe(()=>{if(state)return;const dayType=f('Type').value,d=f('Date').value;if(!['off','absence_justified','absence_unjustified'].includes(dayType))return;if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>date(new Date()))throw Error('Informe uma data válida, não futura.');if(entries.some(e=>e.date===d))throw Error('Já existe registro nesta data. Edite pelo calendário.');const label=f('Type').selectedOptions[0].text;if(!confirm('Registrar '+label+' em '+d.split('-').reverse().join('/')+'?'))return;const id=window.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(16).slice(2);entries.push({id,date:d,dayType,start:'',end:'',breakStart:'',breakEnd:'',hasBreak:false,obs:''});persist();if(!storageAvailable)throw Error('Não foi possível salvar.');f('Type').value='work';fill();});}
for(const id of ['Date','Start','BS','BE','Break'])f(id).addEventListener('change',safe(()=>{if(!state)return;const s={...state,...fields()};try{valid(s);if(s.end&&stamp(s.date,s.start)>=s.end)throw Error('Entrada deve anteceder a saída.');store(s);}catch(e){fill();throw e;}}));
f('Discard').onclick=safe(()=>{if(state&&confirm('Descartar somente esta jornada em andamento?')){store(null);fill();}});
f('Finish').onclick=safe(()=>{
 if(!state)return;
 if(!confirm('Deseja encerrar a jornada?'))return;
 const end=state.end||Math.floor(Date.now()/60000)*60000;
 const r=range(state,end);
 if(end-r.start>=86400000||r.net<60000)throw Error('A jornada deve ter entre 1 minuto e menos de 24 horas líquidas.');
 if(r.overlaps.length>1)throw Error('Há dois intervalos. Ajuste o intervalo antes de encerrar.');
 const b=r.overlaps[0];
 const id=state.entryId||(window.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(16).slice(2));
 const entry={id,date:state.date,dayType:'work',start:state.start,end:time(new Date(end)),breakStart:b?time(new Date(b[0])):'',breakEnd:b?time(new Date(b[1])):'',hasBreak:!!b,obs:''};
 store({...state,end,entryId:id});
 const existing=entries.findIndex(e=>String(e.id)===String(id));
 if(existing<0)entries.push(entry);else entries[existing]=entry;
 persist();
 if(!storageAvailable)throw Error('Não foi possível salvar. Tente encerrar novamente.');
 store(null);fill();refresh();
 f('Status').textContent='Jornada encerrada e salva.';
});
window.addEventListener('pageshow',()=>{try{refresh();}catch(e){}});document.addEventListener('visibilitychange',()=>{if(!document.hidden)try{refresh();}catch(e){}});try{refresh();setInterval(()=>{try{refresh();}catch(e){f('Status').textContent='Não foi possível recuperar a jornada.';}},1000);}catch(e){f('Status').textContent='Controle de jornada indisponível neste navegador.';}
})();