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
function load(){const k=key();if(k!==currentKey){currentKey=k;state=JSON.parse(localStorage.getItem(k)||'null');fill();}}
function store(next){localStorage.setItem(currentKey,JSON.stringify(next));state=next;}
function fill(){const n=new Date();f('Date').value=state?.date||date(n);f('Start').value=state?.start||time(n);f('BS').value=state?.bs||'12:00';f('BE').value=state?.be||'13:00';f('Break').checked=state?.hasBreak??true;}
function range(s,end){const start=stamp(s.date,s.start);let bs=stamp(s.date,s.bs),be=stamp(s.date,s.be);if(be<=bs)be+=86400000;let overlaps=[];if(s.hasBreak)for(const offset of [-86400000,0,86400000]){const a=Math.max(start,bs+offset),b=Math.min(end,be+offset);if(b>a)overlaps.push([a,b]);}return {start,overlaps,net:Math.max(0,end-start-overlaps.reduce((n,p)=>n+p[1]-p[0],0))};}
function clock(ms){const n=Math.floor(ms/1000);return pad(Math.floor(n/3600))+':'+pad(Math.floor(n/60)%60)+':'+pad(n%60);}
function refresh(){load();f('Begin').disabled=!!state;f('Finish').disabled=!state;f('Discard').hidden=!state;f('Date').disabled=!!state?.end;f('Clock').textContent=state?clock(range(state,state.end||Date.now()).net):'00:00:00';const worked=state?Math.floor(range(state,state.end||Date.now()).net/60000):0;const dow=state?new Date(state.date+'T12:00:00').getDay():1;const limit=dow===0?0:dow===6?240:(Number($id('daily').value)||8)*60;const fmt=n=>pad(Math.floor(n/60))+'h '+pad(n%60)+'min';f('Normal').textContent=fmt(Math.min(worked,limit));f('Extra').textContent=fmt(Math.max(0,worked-limit));f('Status').textContent=state?(state.end?'Encerrada — aguardando salvamento':'Em andamento'):'Pronto para iniciar';f('Finish').textContent=state?.end?'Revisar e salvar':'Encerrar jornada';}
function fields(){return {date:f('Date').value,start:f('Start').value,bs:f('BS').value,be:f('BE').value,hasBreak:f('Break').checked};}
function valid(s){if(!Number.isFinite(stamp(s.date,s.start))||stamp(s.date,s.start)>Date.now())throw Error('Informe uma entrada válida, não futura.');if(s.hasBreak&&(!s.bs||!s.be||s.bs===s.be))throw Error('Informe um intervalo válido.');}
function safe(fn){return ()=>{try{load();fn();refresh();}catch(e){f('Status').textContent=e.message;}};}
f('Begin').onclick=safe(()=>{if(state)return;const n=new Date(),s={...fields(),date:date(n),start:time(n)};valid(s);store(s);fill();});
for(const id of ['Date','Start','BS','BE','Break'])f(id).addEventListener('change',safe(()=>{if(!state)return;const s={...state,...fields()};try{valid(s);if(s.end&&stamp(s.date,s.start)>=s.end)throw Error('Entrada deve anteceder a saída.');store(s);}catch(e){fill();throw e;}}));
f('Discard').onclick=safe(()=>{if(state&&confirm('Descartar somente esta jornada em andamento?')){store(null);fill();}});
f('Finish').onclick=safe(()=>{if(!state)return;const end=state.end||Math.floor(Date.now()/60000)*60000;const r=range(state,end);if(end-r.start>=86400000||r.net<60000)throw Error('A jornada deve ter entre 1 minuto e menos de 24 horas líquidas.');if(r.overlaps.length>1)throw Error('Revise manualmente: há dois intervalos na jornada.');store({...state,end});resetForm();activateSectionTab('entryCard',false);openEntryForm(state.date);$id('start').value=state.start;$id('end').value=time(new Date(end));const b=r.overlaps[0];$id('break2').value=b?'yes':'no';if(b){$id('breakStart').value=time(new Date(b[0]));$id('breakEnd').value=time(new Date(b[1]));}toggleDayType();const original=$id('saveBtn').onclick.shiftOriginal||$id('saveBtn').onclick;const owner=currentKey;const before=new Set(entries.map(e=>String(e.id)));$id('saveBtn').onclick=function(ev){try{original.call(this,ev);if(key()===owner&&entries.some(e=>!before.has(String(e.id)))&&storageAvailable){localStorage.removeItem(owner);state=null;fill();refresh();}}finally{this.onclick=original;}};$id('saveBtn').onclick.shiftOriginal=original;});
try{refresh();setInterval(()=>{try{refresh();}catch(e){f('Status').textContent='Não foi possível recuperar a jornada.';}},1000);}catch(e){f('Status').textContent='Controle de jornada indisponível neste navegador.';}
})();