/* Питаника · админ-панель. Демо-версия: данные хранятся в браузере (localStorage). */
(function(){
"use strict";
const KEY="pitanika-admin-v1", SKEY="pitanika-admin-session";
const clone=o=>JSON.parse(JSON.stringify(o));
let DB;
try{DB=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){DB=null}
if(!DB)DB=clone(SEED);
else if(DB.version!==SEED.version){const N=clone(SEED);Object.keys(N).forEach(k=>{if(!(k in DB))DB[k]=N[k]});DB.roles=N.roles;DB.sections=N.sections;N.users.forEach(nu=>{const u=DB.users.find(x=>x.id===nu.id);if(!u)DB.users.push(nu);else Object.keys(nu).forEach(k=>{if(!(k in u))u[k]=nu[k]})});DB.version=N.version}
let S={role:"owner",member:"t1",stream:"all"};
try{Object.assign(S,JSON.parse(localStorage.getItem(SKEY)||"{}"))}catch(e){}
const UI={};// per-view ui state
function save(){try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){toast("Не удалось сохранить: мало места в браузере")}}
function saveS(){try{localStorage.setItem(SKEY,JSON.stringify(S))}catch(e){}}
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ic=(n,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]||""}</svg>`;
const fmt=n=>Number(n||0).toLocaleString("ru-RU");
const now=()=>{const d=new Date();return d.toLocaleDateString("ru-RU",{day:"numeric",month:"short"})+" "+d.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})};
function plural(n,a,b,c){n=Math.abs(n)%100;const m=n%10;if(n>10&&n<20)return c;if(m>1&&m<5)return b;if(m==1)return a;return c}
function toast(t){const el=document.getElementById("toast");el.textContent=t;el.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove("show"),2200)}
function me(){return DB.team.find(t=>t.id===S.member)||DB.team[0]}
function role(){return DB.roles.find(r=>r.id===S.role)||DB.roles[0]}
function perm(sec){if(role().id==="owner")return "full";return (role().perm||{})[sec]||"none"}
function canEdit(sec){const p=perm(sec);return p!=="none"&&p!=="view"}
function log(what){DB.log.unshift({at:now(),who:me().name,what});if(DB.log.length>500)DB.log.length=500;save()}
function scopeOk(u){const m=me();if(role().id==="owner"||m.scope.includes("*"))return true;return m.scope.includes(u.stream)}
function streamUsers(){let u=DB.users;if(S.stream!=="all")u=u.filter(x=>x.stream===S.stream);const p=perm("users");if(p==="own")u=u.filter(scopeOk);return u}
const userById=id=>DB.users.find(u=>u.id==id);
const streamName=id=>(DB.streams.find(s=>s.id===id)||{}).name||id;
const initials=n=>n.split(" ").map(x=>x[0]).join("").slice(0,2);
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const lost=u=>u.weights.length?Math.round((u.w0-u.weights[u.weights.length-1])*10)/10:0;
const lineColor=v=>v==="зелёная"?"var(--ok)":v==="красная"?"var(--bad)":"rgba(0,0,0,.25)";
function getP(path){return path.split(".").reduce((o,k)=>o==null?o:o[k],DB)}
function setP(path,val){const ks=path.split(".");const last=ks.pop();const o=ks.reduce((o,k)=>o[k],DB);o[last]=val}

/* ---------- навигация ---------- */
const NAV=[
 [null,[["overview","home","Обзор и статистика"],["traffic","spark","Статистика контента"]]],
 ["Программа",[["days","cal","Дни и недели"],["rituals","list","Задания и ритуалы"],["dailyq","q","Вопросы дня"],["checkups","check","Чекапы"],["forms","ruler","Анкеты и замеры"],["attrs","tag","Атрибуты и линии"]]],
 ["Люди",[["users","user","Участники"],["streams","users","Потоки и группы"],["team","key","Команда и доступы"]]],
 ["Общение",[["chats","chat","Чаты"],["sos","sos","SOS"],["shows","mic","Эфиры и созвоны"]]],
 ["Кейсы",[["cases","film","Модерация кейсов"]]],
 ["ИИ",[["ai","spark","Агенты и промпты"]]],
 ["Деньги",[["coins","coin","Пикоины и скидка"],["tariffs","card","Тарифы и рефералы"]]],
 ["Система",[["media","folder","Медиатека"],["notify","bell","Уведомления"],["kb","book","База знаний"],["legal","doc","Юридическое"],["log","log","Журнал действий"]]],
];
const TITLE={};NAV.forEach(g=>g[1].forEach(i=>TITLE[i[0]]=i[2]));
const PERM_LABEL={full:"Полный доступ",view:"Только просмотр",draft:"Черновики, без публикации",own:"Только свои потоки",review:"Проверка и комментарии",media:"Только медиа",contacts:"Только контакты",none:"Нет доступа"};
function badges(){
 const unread=DB.chats.filter(c=>c.kind!=="SOS").reduce((a,c)=>a+(c.unread||0),0);
 const sos=DB.sos.filter(s=>!/закрыт/.test(s.status)).length;
 const cases=DB.cases.filter(c=>c.step<6&&c.status!=="Передан куратору").length;
 return {chats:unread,sos,cases};
}
function route(){const h=location.hash.replace(/^#\/?/,"").split("/");return {sec:h[0]||"overview",id:h[1]?decodeURIComponent(h[1]):null,sub:h[2]?decodeURIComponent(h[2]):null}}
function go(sec,id,sub){location.hash="#/"+sec+(id!=null?"/"+encodeURIComponent(id):"")+(sub!=null?"/"+encodeURIComponent(sub):"")}

function shell(){
 const r=route(),b=badges(),m=me(),ro=role();
 let nav="";
 NAV.forEach(([g,items])=>{
  const vis=items.filter(i=>perm(i[0])!=="none");if(!vis.length)return;
  if(g)nav+=`<p>${g}</p>`;
  vis.forEach(([id,icn,t])=>{const bd=b[id]?`<span class="badge">${b[id]}</span>`:"";nav+=`<a href="#/${id}" class="${r.sec===id?"on":""}">${ic(icn,19)}<span class="lbl">${t}</span>${bd}</a>`});
 });
 const streams=`<option value="all">Все потоки</option>`+DB.streams.map(s=>`<option value="${s.id}" ${S.stream===s.id?"selected":""}>${esc(s.name)} · ${esc(s.status)}</option>`).join("");
 const asOpts=DB.team.map(t=>{const rr=DB.roles.find(x=>x.id===t.role);return `<option value="${t.id}" ${S.member===t.id?"selected":""}>${esc(t.name)} · ${esc(rr?rr.title:t.role)}</option>`}).join("");
 document.getElementById("app").innerHTML=`
<header class="top">
 <button class="btn sm ghost menu-btn" data-a="menu" aria-label="Меню">${ic("list",18)}</button>
 <a class="brand" href="#/overview"><img src="pitanika-ring.png" alt=""><b>Питаника</b><span class="tag">Админ</span></a>
 <span class="crumb">${esc(TITLE[r.sec]||"")}</span>
 <label class="search">${ic("search",18)}<input id="gsearch" placeholder="Поиск по людям и контенту" value="${esc(UI.gq||"")}"></label>
 <select class="sel" data-a="stream" aria-label="Поток">${streams}</select>
</header>
<div class="body">
 <aside class="nav" id="nav"><nav aria-label="Разделы админки" style="display:flex;flex-direction:column;gap:1px">${nav}</nav>
  <div class="me" style="flex-direction:column;align-items:stretch;gap:8px;margin-top:16px">
   <div class="row"><span class="av">${esc(initials(m.name))}</span><span class="grow"><b style="display:block;font-weight:600">${esc(m.name)}</b><span class="small mut">${esc(ro.title)}</span></span></div>
   <label class="small mut">Войти как
   <select class="in" data-a="as" style="margin-top:4px;padding:6px 8px">${asOpts}</select></label>
   <div class="row"><button class="btn sm ghost" data-a="export">Выгрузить</button><button class="btn sm ghost" data-a="import">Загрузить</button></div>
   <button class="btn sm ghost" data-a="reset">Вернуть тестовые данные</button>
   <a class="small" href="design.html" target="_blank" rel="noopener">Дизайн-стиль админки</a>
  </div>
 </aside>
 <main id="main"></main>
</div>`;
}
function render(){
 const r=route();
 shell();
 const main=document.getElementById("main");
 if(UI.gq&&UI.gq.length>1){main.innerHTML=V.search();return}
 if(perm(r.sec)==="none"){main.innerHTML=`<div class="lock"><h2>Нет доступа</h2><p class="mut">Роль «${esc(role().title)}» не видит раздел «${esc(TITLE[r.sec]||r.sec)}». Права меняются в разделе «Команда и доступы».</p></div>`;return}
 const fn=V[r.sec]||V.overview;
 main.innerHTML=(perm(r.sec)==="view"?`<div class="notice">У вашей роли раздел открыт только для просмотра. Правки не сохранятся.</div>`:"")+fn(r);
 if(perm(r.sec)==="view")main.querySelectorAll("input,textarea,select,button.toggle,button.wk,[data-a^='do-']").forEach(el=>el.disabled=true);
 const sc=main.querySelector("[data-scroll]");if(sc)sc.scrollTop=sc.scrollHeight;
}
window.addEventListener("hashchange",()=>{UI.gq="";render();document.getElementById("main").scrollTop=0});

/* ---------- общие кусочки ---------- */
const ph=(t,sub,right="")=>`<div class="ph"><h1>${t}</h1>${right}${sub?`<div class="sub">${sub}</div>`:""}</div>`;
const tog=(path,on,extra="")=>`<button class="toggle ${on?"on":""}" data-a="toggle" data-p="${path}" ${extra} aria-pressed="${on?"true":"false"}"></button>`;
const inp=(path,val,ph="",type="text")=>`<input class="in" data-p="${path}" ${type==="number"?'data-num="1" type="number"':'type="text"'} value="${esc(val)}" placeholder="${esc(ph)}">`;
const ta=(path,val,cls="",rows=4)=>`<textarea class="in ${cls}" data-p="${path}" rows="${rows}">${esc(val)}</textarea>`;
const field=(label,html)=>`<label class="f"><span>${label}</span>${html}</label>`;
const selp=(path,val,opts)=>`<select class="in" data-p="${path}">${opts.map(o=>{const v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return `<option value="${esc(v)}" ${String(v)===String(val)?"selected":""}>${esc(t)}</option>`}).join("")}</select>`;
const tabs=(key,list)=>{const cur=UI[key]||list[0][0];return `<div class="tabs">${list.map(([k,t])=>`<button class="${cur===k?"on":""}" data-a="tab" data-k="${key}" data-x="${k}">${t}</button>`).join("")}</div>`};
const tabCur=(key,def)=>UI[key]||def;
const statusChip=s=>{s=s||"";const c=/опубл|утвержд|готов|Идёт/i.test(s)?"":/чернов|предлож|пишет|проверк|Набор/i.test(s)?"cream":/нет|ошиб|Заверш/i.test(s)?"line":"ice";return `<span class="chip ${c}">${esc(s)}</span>`};
const bar=(v,max=100)=>`<div class="bar"><i style="width:${Math.max(0,Math.min(100,v/max*100))}%"></i></div>`;
function spark(vals){if(!vals.length)return `<p class="small mut">Данных пока нет</p>`;const mx=Math.max(...vals),mn=Math.min(...vals)-0.0001*0+ (Math.max(...vals)-Math.min(...vals))*-0.15;return `<div class="spark">${vals.map(v=>`<i style="height:${8+((v-mn)/(mx-mn||1))*40}px" title="${v}"></i>`).join("")}</div>`}
function userRow(u,cb){return `<tr class="click" data-a="nav" data-x="users/${u.id}">${cb?`<td data-stop="1"><input type="checkbox" data-a="sel" data-x="${u.id}" ${UI.sel&&UI.sel.has(u.id)?"checked":""} aria-label="Выбрать"></td>`:""}<td><div class="row" style="flex-wrap:nowrap"><span class="av">${esc(initials(u.name))}</span><span><b style="font-weight:600">${esc(u.name)}</b><br><span class="small mut">${esc(u.city)}, ${u.age} · ${esc(streamName(u.stream))}, ${esc(u.group)}</span></span></div></td>${cb?`<td><span class="chip ${u.level===0?"line":u.level===2?"cream":""}">${u.level}</span></td>`:""}<td>${u.day?"день "+u.day:"не начал"}</td><td>${lost(u)>0?"−"+String(lost(u)).replace(".",","):"+"+String(-lost(u)).replace(".",",")} кг</td><td>${u.watch}%</td><td>${u.dq}</td><td>${fmt(u.coins)}</td><td>${Object.entries(u.lines).map(([k,v])=>`<span class="dot" title="${k}: ${v}" style="background:${lineColor(v)}"></span>`).join(" ")}</td></tr>`}

/* ---------- ВИДЫ ---------- */
const V={};

V.search=function(){
 const q=UI.gq.toLowerCase();const res=[];
 DB.users.filter(scopeOk).forEach(u=>{if((u.name+" "+u.city+" "+u.phone).toLowerCase().includes(q))res.push(["Участник",u.name,`users/${u.id}`])});
 DB.content.days.forEach((d,i)=>{if((d.title+" "+d.teaserTitle+" "+d.lead).toLowerCase().includes(q))res.push(["День "+d.n,d.title,`days/${i}`])});
 DB.content.dailyQ.forEach((d,i)=>{if(d.q.toLowerCase().includes(q))res.push(["Вопрос дня "+d.day,d.q,`dailyq/${i}`])});
 DB.content.checkQ.forEach((d,i)=>{if(d.q.toLowerCase().includes(q))res.push(["Чекап "+d.code,d.q,`checkups/${i}`])});
 DB.attrs.forEach((a,i)=>{if((a.code+" "+a.title).toLowerCase().includes(q))res.push(["Атрибут",a.code+" · "+a.title,`attrs/${i}`])});
 DB.agents.forEach(a=>{if((a.title+a.prompt).toLowerCase().includes(q))res.push(["ИИ-агент",a.title,`ai/${a.id}`])});
 return ph(`Поиск: «${esc(UI.gq)}»`,`Найдено ${res.length}`)+`<div class="card pad0"><div class="list">${res.slice(0,80).map(r=>`<button class="li" data-a="nav" data-x="${r[2]}"><span class="chip line">${esc(r[0])}</span><span class="grow">${esc(r[1])}</span>${ic("chev",18)}</button>`).join("")||`<div class="empty">Ничего не нашлось</div>`}</div></div>`;
};

V.overview=function(){
 const us=streamUsers();
 const k=(t,v,s,c="")=>`<div class="kpi ${c}"><span class="mut small">${t}</span><b>${v}</b><span class="small mut">${s}</span></div>`;
 const watch=Math.round(avg(us.map(u=>u.watch))),loss=avg(us.map(lost)),ck=us.filter(u=>u.checkups>=Math.max(1,Math.floor(u.day/7))).length,meas=us.filter(u=>u.measure).length;
 const days=[...Array(14)].map((_,i)=>Math.round(us.length*(0.97-i*0.022-(i%7===5?0.04:0))));
 const cmp=DB.streams.filter(s=>DB.users.some(u=>u.stream===s.id)).map(s=>{const su=DB.users.filter(u=>u.stream===s.id);const d14=su.map(u=>u.weights.length?u.w0-u.weights[Math.min(12,u.weights.length-1)]:0);return {s,n:su.length,watch:Math.round(avg(su.map(u=>u.watch))),dq:avg(su.map(u=>u.dq/Math.max(1,Math.min(u.day,14)))).toFixed(1),ck:Math.round(su.filter(u=>u.checkups>0).length/su.length*100),meas:Math.round(su.filter(u=>u.measure).length/su.length*100),loss:avg(d14).toFixed(1).replace(".",",")}});
 const top=[...us].sort((a,b)=>(b.dq+b.dqVideo*2+b.watch/10)-(a.dq+a.dqVideo*2+a.watch/10)).slice(0,6);
 const red={};us.forEach(u=>Object.entries(u.lines).forEach(([k,v])=>{red[k]=red[k]||[0,0];red[k][v==="красная"?1:0]++}));
 const sym={};us.forEach(u=>Object.entries(u.attrs).forEach(([k,v])=>{if(v==="да")sym[k]=(sym[k]||0)+1}));
 const SYMN={s_heartburn:"Изжога",overeating:"Переедание",edema:"Отёки",sweet_craving:"Тяга к сладкому",bad_sleep:"Плохой сон",bloating:"Вздутие"};const symTop=Object.entries(sym).filter(([k])=>SYMN[k]).sort((a,b)=>b[1]-a[1]).slice(0,6);
 return ph("Обзор",(S.stream==="all"?"Все потоки":streamName(S.stream))+` · ${us.length} ${plural(us.length,"участник","участника","участников")}`,`<button class="btn sm ghost" data-a="nav" data-x="shows">${ic("mic",16)}Эфиры и созвоны</button>`)+
 `<div class="cols4" style="margin-bottom:16px">${k("Досматривают уроки",watch+" %","в среднем по участникам","mint")}${k("Сдали чекап вовремя",Math.round(ck/Math.max(1,us.length)*100)+" %",ck+" из "+us.length,"ice")}${k("Сделали замер №1",Math.round(meas/Math.max(1,us.length)*100)+" %",meas+" из "+us.length,"cream")}${k("Средний результат","−"+loss.toFixed(1).replace(".",",")+" кг","от старта","")}</div>
${(()=>{const U=DB.users,vis=DB.sources.reduce((a,x)=>a+x.visits,0),st=[["Переходы на Анкету 0",vis],["Начали Анкету 0",U.length],["Заполнили Анкету 0",U.filter(u=>u.a0==="заполнена").length],["Вошли в Telegram",U.filter(u=>u.tg).length],["Клиент 1 · купили",U.filter(u=>u.level>=1).length],["Клиент 2 · новые программы",U.filter(u=>u.level===2).length]];return `<div class="card" style="margin-bottom:16px"><div class="between"><h2 style="margin:0">Воронка: от рекламы до покупки</h2><button class="btn sm ghost" data-a="nav" data-x="traffic">Статистика контента</button></div><p class="small mut">Все потоки и источники</p><div class="funnel">${st.map(([t,v],k)=>`<div style="padding:14px;border-radius:18px;background:${["var(--soft)","var(--ice)","var(--mint)","var(--ice)","var(--cream)","var(--peach)"][k]}"><span class="small mut">${t}</span><b style="display:block;font-size:24px;font-weight:600;margin-top:4px">${fmt(v)}</b><span class="small mut">${k?Math.round(v/Math.max(1,st[k-1][1])*100)+" % от прошлого шага":"по меткам ссылок"}</span></div>`).join("")}</div></div>`})()}
 <div class="cols2" style="margin-bottom:16px">
  <div class="card"><div class="between"><h2>Просмотры уроков по дням</h2><span class="small mut">дни 1–14</span></div>${spark(days)}<div class="between small mut" style="margin-top:6px"><span>день 1</span><span>день 14</span></div></div>
  <div class="card"><h2>Красные линии</h2>${Object.entries(red).map(([k,v])=>`<div class="hbar"><span style="width:70px">${k}</span><div class="bar"><i style="width:${v[1]/Math.max(1,v[0]+v[1])*100}%;background:var(--bad)"></i></div><span class="small mut" style="width:70px;text-align:right">${v[1]} чел.</span></div>`).join("")}<h3 style="margin-top:14px">Частые симптомы</h3><div class="row" style="margin-top:8px">${symTop.map(([k,v])=>`<span class="chip blush">${SYMN[k]} · ${v}</span>`).join("")}</div></div>
 </div>
 <div class="card pad0" style="margin-bottom:16px"><div style="padding:20px 20px 0"><h2>Сравнение потоков</h2><p class="mut small" style="margin-top:-6px">За первые 14 дней каждого потока</p></div><table class="t"><tr><th>Поток</th><th>Участников</th><th>Досмотр</th><th>Вопросов в день</th><th>Чекап сдали</th><th>Замер</th><th>Вес за 2 недели</th></tr>${cmp.map(c=>`<tr><td><b style="font-weight:600">${esc(c.s.name)}</b><br><span class="small mut">${esc(c.s.status)}</span></td><td>${c.n}</td><td>${c.watch} %</td><td>${c.dq}</td><td>${c.ck} %</td><td>${c.meas} %</td><td>−${c.loss} кг</td></tr>`).join("")}</table></div>
 <div class="card pad0"><div style="padding:20px 20px 0" class="between"><h2>Самые активные</h2><button class="btn sm ghost" data-a="nav" data-x="users">Все участники</button></div><table class="t"><tr><th>Участник</th><th>День</th><th>Вес</th><th>Досмотр</th><th>Ответов</th><th>Пикоины</th><th>Линии</th></tr>${top.map(userRow).join("")}</table></div>`;
};

/* ----- Дни и недели ----- */
V.days=function(r){
 const C=DB.content,mode=tabCur("daysTab","days");
 const wkF=UI.dayWeek==null?"all":UI.dayWeek;
 let list;
 if(mode==="weeks"){list=C.weeks.map((w,i)=>`<button class="li ${r.id==i?"on":""}" data-a="nav" data-x="days/${i}"><span class="chip">${w.n}</span><span class="grow"><span class="t">${esc(w.title)}</span><br><span class="small mut">${esc(w.month)} · ${esc(w.focus||"")}</span></span>${statusChip(w.status)}</button>`).join("")}
 else{list=C.days.map((d,i)=>[d,i]).filter(([d])=>wkF==="all"||String(d.week)===String(wkF)||(wkF==="0"&&!d.week)).map(([d,i])=>`<button class="li ${r.id==i?"on":""}" data-a="nav" data-x="days/${i}"><span class="chip ${d.n===0?"cream":""}" style="min-width:36px;justify-content:center">${d.n}</span><span class="grow"><span class="t">${esc(d.title)}</span><br><span class="small mut">${d.wd?esc(d.wd)+" · ":""}${esc((d.teaserTitle||"").slice(0,60))}</span></span>${statusChip(d.status)}</button>`).join("")}
 const left=`${tabs("daysTab",[["days","Дни"],["weeks","Недели"],["months","Месяцы"]])}
 ${mode==="days"?`<div class="row" style="margin-bottom:10px"><select class="in" data-a="dayweek" style="width:auto"><option value="all">Все недели</option>${C.weeks.map(w=>`<option value="${w.n}" ${String(wkF)===String(w.n)?"selected":""}>Неделя ${w.n} · ${esc(w.title)}</option>`).join("")}</select><button class="btn sm" data-a="do-addday">${ic("plus",16)}День</button></div>`:""}
 ${mode==="months"?C.months.map((m,i)=>`<div class="card" style="margin-bottom:12px">${field("Месяц "+m.n+" · недели "+esc(m.weeks),inp(`content.months.${i}.title`,m.title))}${field("Описание",ta(`content.months.${i}.text`,m.text,"",3))}</div>`).join(""):`<div class="card pad0" style="max-height:70vh;overflow:auto"><div class="list">${list}</div></div>`}`;
 let right;
 if(mode==="weeks")right=r.id!=null&&C.weeks[r.id]?weekEd(+r.id):`<div class="card empty">Выберите неделю слева</div>`;
 else if(mode==="months")right=`<div class="card tint"><h2>Как устроена программа</h2><p class="mut">3 месяца, 13 недель, 91 день (день 0 — до старта). Месяц задаёт тему, неделя — фокус и рекомендации, день — урок, вопросы и задания. Здесь правится текст месяцев, недели и дни редактируются во вкладках рядом.</p></div>`;
 else right=r.id!=null&&C.days[r.id]?dayEd(+r.id):`<div class="card empty">Выберите день слева</div>`;
 return ph("Дни и недели",`${C.days.length} дней, ${C.weeks.length} недель. Опубликовано ${C.days.filter(d=>d.status==="Опубликован").length}, черновиков ${C.days.filter(d=>d.status==="Черновик").length}.`)+`<div class="cols">${`<div>${left}</div>`}<div>${right}</div></div>`;
};
function weekEd(i){const w=DB.content.weeks[i],p=`content.weeks.${i}`;
 return `<div class="card"><div class="between" style="margin-bottom:14px"><h2 style="margin:0">Неделя ${w.n} · ${esc(w.title)}</h2>${selp(p+".status",w.status,["Опубликован","Черновик","На проверке"])}</div>
 <div class="cols2">${field("Название недели",inp(p+".title",w.title))}${field("Фокус",inp(p+".focus",w.focus))}</div>
 ${field("Коротко",ta(p+".text",w.text,"",2))}${field("Что меняется на этой неделе",ta(p+".transform",w.transform,"",4))}${field("Зачем",ta(p+".why",w.why,"",2))}
 <div class="cols2">${field("Анонс: заголовок",inp(p+".preTitle",w.preTitle))}${field("Открывается в день",inp(p+".openDay",w.openDay))}</div>${field("Анонс: текст",ta(p+".preText",w.preText,"",2))}
 <h3 style="margin:8px 0">Рекомендации недели</h3>${(w.recs||[]).map((rc,j)=>`<div class="row" style="margin-bottom:6px;flex-wrap:nowrap"><span class="chip">${j+1}</span>${inp(`${p}.recs.${j}`,rc)}<button class="btn sm ghost" data-a="do-del" data-x="${p}.recs" data-i="${j}" aria-label="Удалить">${ic("x",14)}</button></div>`).join("")}
 <button class="btn sm" data-a="do-push" data-x="${p}.recs">${ic("plus",16)}Рекомендация</button></div>`}
function dayEd(i){const d=DB.content.days[i],p=`content.days.${i}`;
 const dq=DB.content.dailyQ.map((q,j)=>[q,j]).filter(([q])=>String(q.day)===String(d.n));
 const rit=DB.rituals.filter(x=>x.from<=d.n&&(!x.to||x.to>=d.n));
 const attrOpts=DB.attrs.map(a=>[a.code,a.code+" · "+a.title]);
 return `<div class="card" style="margin-bottom:16px">
 <div class="between" style="margin-bottom:14px"><span><span class="small mut">День ${d.n}${d.week?" · неделя "+d.week:""}${d.wd?" · "+esc(d.wd):""} · версия ${d.version||1}</span><h2 style="margin:2px 0 0">${esc(d.title)}</h2></span><span class="row">${selp(p+".status",d.status,["Опубликован","Черновик","Нет видео","На проверке"])}<button class="btn sm pri" data-a="do-publish" data-x="${i}">Опубликовать</button></span></div>
 <h3 style="margin-bottom:8px">Анонс накануне</h3>
 ${field("Заголовок-крючок",inp(p+".teaserTitle",d.teaserTitle))}${field("Текст анонса",ta(p+".teaserText",d.teaserText,"",2))}
 <h3 style="margin:8px 0">Урок</h3>
 <div class="cols2">${field("Название урока",inp(p+".title",d.title))}${field("Подзаголовок",inp(p+".lead",d.lead))}</div>
 ${field("Текст совета дня",ta(p+".advice",d.advice,"",5))}
 <div class="cols2">${field("Видео (S3, HLS)",inp(p+".video",d.video,"s3://pitanika-media/…/master.m3u8"))}${field("Аудио (S3)",inp(p+".audio",d.audio,"s3://…/audio.m4a"))}${field("Памятка PDF",inp(p+".pdf",d.pdf,"s3://…/memo.pdf"))}${field("Обложка",inp(p+".cover",d.cover,"s3://…/cover.jpg"))}${field("Длительность",inp(p+".dur",d.dur,"12:30"))}${field("Тема",inp(p+".topic",d.topic))}</div>
 <h3 style="margin:8px 0">Главы и таймкоды</h3>
 ${(d.chapters||[]).map((c,j)=>`<div class="row" style="margin-bottom:6px;flex-wrap:nowrap"><input class="in" style="width:90px" data-p="${p}.chapters.${j}.t" value="${esc(c.t)}">${inp(`${p}.chapters.${j}.title`,c.title)}<button class="btn sm ghost" data-a="do-del" data-x="${p}.chapters" data-i="${j}" aria-label="Удалить">${ic("x",14)}</button></div>`).join("")||`<p class="mut small">Глав пока нет. Помощник ИИ ссылается на них с таймкодом.</p>`}
 <button class="btn sm" data-a="do-push" data-x="${p}.chapters" data-tpl='{"t":"00:00","title":""}'>${ic("plus",16)}Глава</button>
 </div>
 <div class="card" style="margin-bottom:16px"><div class="between"><h2 style="margin:0">Лично для вас</h2><button class="btn sm" data-a="do-push" data-x="${p}.inserts" data-tpl='{"cond":[{"attr":"line_water","op":"=","val":"красная"}],"text":""}'>${ic("plus",16)}Вставка</button></div>
 <p class="small mut">Вставка показывается под уроком, только если у участника совпали условия. Переменные: {name}, {day}, {weight_lost}.</p>
 ${(d.inserts||[]).map((x,j)=>{const cp=`${p}.inserts.${j}`;const n=matchUsers(x.cond).length;return `<div class="card tint" style="margin-top:10px">${x.cond.map((c,k)=>`<div class="row" style="margin-bottom:6px;flex-wrap:nowrap"><span class="small mut" style="width:28px">${k?"и":"если"}</span><select class="in" data-p="${cp}.cond.${k}.attr" data-rr="1">${attrOpts.map(o=>`<option value="${esc(o[0])}" ${o[0]===c.attr?"selected":""}>${esc(o[1])}</option>`).join("")}</select><select class="in" style="width:70px" data-p="${cp}.cond.${k}.op" data-rr="1">${["=","≠"].map(o=>`<option ${o===c.op?"selected":""}>${o}</option>`).join("")}</select><input class="in" style="width:140px" data-p="${cp}.cond.${k}.val" data-rr="1" value="${esc(c.val)}"></div>`).join("")}
  <div class="row"><button class="btn sm ghost" data-a="do-push" data-x="${cp}.cond" data-tpl='{"attr":"coffee","op":"=","val":"Часто"}'>${ic("plus",14)}условие</button><span class="chip ice">совпадает: ${n} ${plural(n,"участник","участника","участников")}</span><span class="grow"></span><button class="btn sm danger" data-a="do-del" data-x="${p}.inserts" data-i="${j}">Удалить</button></div>
  ${field("Текст вставки",ta(cp+".text",x.text,"",2))}</div>`}).join("")||`<p class="mut small" style="margin-top:8px">Вставок нет.</p>`}
 </div>
 <div class="cols2"><div class="card"><div class="between"><h3>Вопросы дня</h3><button class="btn sm ghost" data-a="nav" data-x="dailyq">Все</button></div>${dq.map(([q,j])=>`<button class="li" style="padding:10px 0" data-a="nav" data-x="dailyq/${j}"><span class="grow">${esc(q.q)}</span>${statusChip(q.order)}</button>`).join("")||`<p class="mut small">Нет вопросов</p>`}</div>
 <div class="card"><div class="between"><h3>Ритуалы дня</h3><button class="btn sm ghost" data-a="nav" data-x="rituals">Все</button></div><div class="row" style="margin-top:10px">${rit.map(x=>`<span class="chip">${esc(x.title)}</span>`).join("")||`<span class="mut small">нет</span>`}</div></div></div>`}
function matchVal(u,a){return a.startsWith("line_")?u.lines[{line_water:"Вода",line_sugar:"Сахар",line_sleep:"Сон",line_steps:"Шаги"}[a]]:a==="tariff"?u.tariff:a==="personality"?u.personality:a==="gender"?u.gender:u.attrs[a]}
function matchUsers(cond){return DB.users.filter(u=>(cond||[]).every(c=>{let v=matchVal(u,c.attr);const eq=String(v||"").toLowerCase()===String(c.val||"").toLowerCase();return c.op==="≠"?!eq:eq}))}

/* ----- Ритуалы ----- */
V.rituals=function(){
 const t=tabCur("ritTab","rit");
 const body=t==="rit"?`<div class="card pad0"><table class="t"><tr><th>Код</th><th>Ритуал</th><th>С дня</th><th>По день</th><th>Вид отметки</th><th>Пикоины</th><th>Вкл.</th></tr>${DB.rituals.map((x,i)=>`<tr><td><span class="chip line">${esc(x.code)}</span></td><td>${inp(`rituals.${i}.title`,x.title)}</td><td style="width:90px">${inp(`rituals.${i}.from`,x.from,"","number")}</td><td style="width:90px">${inp(`rituals.${i}.to`,x.to,"до конца")}</td><td style="width:150px">${selp(`rituals.${i}.kind`,x.kind,[["yesno","да / нет"],["glasses","стаканы"],["count","число"],["time","время"],["scale","шкала"]])}</td><td style="width:90px">${inp(`rituals.${i}.reward`,x.reward,"","number")}</td><td>${tog(`rituals.${i}.active`,x.active)}</td></tr>`).join("")}</table><div style="padding:16px"><button class="btn sm" data-a="do-push" data-x="rituals" data-tpl='{"code":"R","title":"Новый ритуал","from":1,"to":"","kind":"yesno","reward":10,"active":false}'>${ic("plus",16)}Ритуал</button></div></div>`
 :`<div class="card pad0"><table class="t"><tr><th>Гаджет</th><th>Зачем</th><th>Неделя</th></tr>${DB.gadgets.map((g,i)=>`<tr><td>${inp(`gadgets.${i}.title`,g.title)}</td><td>${inp(`gadgets.${i}.why`,g.why)}</td><td style="width:90px">${inp(`gadgets.${i}.week`,g.week)}</td></tr>`).join("")}</table></div>`;
 return ph("Задания и ритуалы","Что участник отмечает каждый день. Пикоины за все ритуалы дня начисляются один раз, если отмечены все.")+tabs("ritTab",[["rit","Ритуалы"],["gad","Гаджеты"]])+body;
};

/* ----- Вопросы дня ----- */
V.dailyq=function(r){
 const t=tabCur("dqTab","daily"),C=DB.content;
 if(t!=="daily"){
  const map={interview:["interview",["id","q","hints"]],rules:["showRules",["rule","how"]],sym:["symptomQ",["id","symptom","attr","first","repeat","q"]]};
  const [k,cols]=map[t];
  return ph("Вопросы дня","")+tabs("dqTab",[["daily","Вопросы по дням"],["interview","Интервью"],["sym","По симптомам"],["rules","Правила показа"]])+`<div class="card pad0"><table class="t"><tr>${cols.map(c=>`<th>${{id:"Код",q:"Вопрос",hints:"Подсказки",rule:"Правило",how:"Как",symptom:"Симптом",attr:"Атрибут",first:"Первый день",repeat:"Повтор"}[c]}</th>`).join("")}</tr>${C[k].map((row,i)=>`<tr>${cols.map(c=>`<td>${c==="hints"||c==="how"||c==="q"?ta(`content.${k}.${i}.${c}`,row[c],"",2):inp(`content.${k}.${i}.${c}`,row[c])}</td>`).join("")}</tr>`).join("")}</table><div style="padding:16px"><button class="btn sm" data-a="do-push" data-x="content.${k}" data-tpl='{}'>${ic("plus",16)}Строка</button></div></div>`;
 }
 const dF=UI.dqDay==null?"all":UI.dqDay;
 const items=C.dailyQ.map((q,i)=>[q,i]).filter(([q])=>dF==="all"||String(q.day)===String(dF));
 const days=[...new Set(C.dailyQ.map(q=>q.day))];
 const sel=r.id!=null?C.dailyQ[r.id]:null,p=`content.dailyQ.${r.id}`;
 return ph("Вопросы дня",`${C.dailyQ.length} вопросов на ${days.length} дней. За видеоответ 45 пикоинов, голос 15, текст 5.`)+tabs("dqTab",[["daily","Вопросы по дням"],["interview","Интервью"],["sym","По симптомам"],["rules","Правила показа"]])+
 `<div class="cols"><div><div class="row" style="margin-bottom:10px"><select class="in" data-a="dqday" style="width:auto"><option value="all">Все дни</option>${days.map(d=>`<option value="${d}" ${String(dF)===String(d)?"selected":""}>День ${d}</option>`).join("")}</select><button class="btn sm" data-a="do-adddq">${ic("plus",16)}Вопрос</button></div>
 <div class="card pad0" style="max-height:70vh;overflow:auto"><div class="list">${items.map(([q,i])=>`<button class="li ${r.id==i?"on":""}" data-a="nav" data-x="dailyq/${i}"><span class="chip ${q.order==="основной"?"":"line"}">${esc(q.day)}</span><span class="grow"><span class="t">${esc(q.q)}</span><br><span class="small mut">${esc(q.rubric)} · ${esc(q.goal)}</span></span></button>`).join("")}</div></div></div>
 <div>${sel?`<div class="card"><div class="between" style="margin-bottom:12px"><span class="chip line">${esc(sel.id)}</span>${selp(p+".status",sel.status,["утверждено","предложение Claude","черновик","на проверке у нутрициолога"])}</div>
 ${field("Вопрос",ta(p+".q",sel.q,"",2))}${field("Подсказки, каждая с новой строки",ta(p+".hints",sel.hints,"",3))}
 <div class="cols2">${field("День",inp(p+".day",sel.day))}${field("Рубрика",inp(p+".rubric",sel.rubric))}${field("Порядок",selp(p+".order",sel.order,["основной","второй","третий","по поводу"]))}${field("Цель",selp(p+".goal",sel.goal,["Кейс","Данные","Рефлексия","Атрибут","Эфир"]))}${field("Способы ответа",inp(p+".mode",sel.mode))}${field("Можно в историю",selp(p+".story",sel.story,["Да","Нет"]))}</div>
 ${field("Связь с атрибутом или уроком",inp(p+".link",sel.link))}
 <div class="card tint"><span class="small mut">Как увидит участник</span><h3 style="margin:6px 0">${esc(sel.q)}</h3><ul class="s13 mut" style="margin:0;padding-left:18px">${String(sel.hints||"").split("\n").filter(Boolean).map(h=>`<li>${esc(h)}</li>`).join("")}</ul><div class="row" style="margin-top:12px"><span class="btn sm acc">Записать видео · +45</span><span class="btn sm ghost">Голосом · +15</span><span class="btn sm ghost">Текстом · +5</span></div></div>
 <div class="row" style="margin-top:14px"><button class="btn sm danger" data-a="do-del" data-x="content.dailyQ" data-i="${r.id}" data-back="dailyq">Удалить вопрос</button></div></div>`:`<div class="card empty">Выберите вопрос слева</div>`}</div></div>`;
};

/* ----- Чекапы ----- */
V.checkups=function(r){
 const C=DB.content,t=tabCur("ckTab","bank");
 const T=tabs("ckTab",[["bank","Банк вопросов"],["weeks","По неделям"],["recheck","Перепроверка симптомов"]]);
 if(t==="weeks")return ph("Чекапы","")+T+`<div class="card pad0"><table class="t"><tr><th>Неделя</th><th>Обязательных</th><th>По атрибутам, не больше</th><th>Приглашений после успеха</th><th>Вопросов в банке на неделю</th></tr>${C.checkSummary.map((s,i)=>`<tr><td>${esc(s["Неделя"])}</td><td>${inp(`content.checkSummary.${i}.Обязательных`,s["Обязательных"])}</td><td>${inp(`content.checkSummary.${i}.По атрибутам, не больше`,s["По атрибутам, не больше"])}</td><td>${inp(`content.checkSummary.${i}.Приглашений после успеха`,s["Приглашений после успеха"])}</td><td>${C.checkQ.filter(q=>q.weeks.includes(+s["Неделя"])).length}</td></tr>`).join("")}</table></div>`;
 if(t==="recheck")return ph("Чекапы","")+T+`<div class="card pad0"><table class="t"><tr><th>Симптом</th><th>Откуда</th><th>Первая проверка</th><th>Повтор</th><th>Уверенность</th><th>Статус</th></tr>${C.recheck.map((s,i)=>`<tr><td>${esc(s.symptom)}</td><td>${esc(s.where)}</td><td>${inp(`content.recheck.${i}.first`,s.first)}</td><td>${inp(`content.recheck.${i}.repeat`,s.repeat)}</td><td>${esc(s.conf)}</td><td>${statusChip(s.status)}</td></tr>`).join("")}</table></div>`;
 const wF=UI.ckWeek||"all",bF=UI.ckBlock||"all";
 const blocks=[...new Set(C.checkQ.map(q=>q.block))];
 const items=C.checkQ.map((q,i)=>[q,i]).filter(([q])=>(wF==="all"||q.weeks.includes(+wF))&&(bF==="all"||q.block===bF));
 const sel=r.id!=null?C.checkQ[r.id]:null,p=`content.checkQ.${r.id}`;
 let ed=`<div class="card empty">Выберите вопрос чекапа слева</div>`;
 if(sel){
  sel.condList=sel.condList||[];
  const n=sel.condList.length?matchUsers(sel.condList).length:DB.users.length;
  const aq=(UI.attrQ||"").toLowerCase();
  const found=aq?DB.attrs.filter(a=>(a.code+" "+a.title).toLowerCase().includes(aq)).slice(0,8):DB.attrs.filter(a=>a.important);
  ed=`<div class="card"><div class="between" style="margin-bottom:12px"><span class="row"><span class="chip line">${esc(sel.code)}</span><span class="small mut">${esc(sel.block)}</span></span>${selp(p+".status",sel.status,["утверждено","черновик","на проверке у нутрициолога"])}</div>
  ${field("Вопрос",ta(p+".q",sel.q,"",2))}<div class="cols2">${field("Тип ответа",inp(p+".type",sel.type))}${field("Варианты через «·»",inp(p+".opts",sel.opts))}</div>
  <h3 style="margin:6px 0 8px">В какие недели задавать</h3><div class="row">${[...Array(13)].map((_,k)=>`<button class="wk ${sel.weeks.includes(k+1)?"on":""}" data-a="do-week" data-x="${r.id}" data-w="${k+1}">${k+1}</button>`).join("")}</div>
  <div class="between" style="margin:16px 0 8px"><h3>Кому задавать</h3><span class="chip ice">${sel.condList.length?"по условиям: ":"всем: "}${n} ${plural(n,"участник","участника","участников")}</span></div>
  ${sel.condList.map((c,k)=>`<div class="row" style="margin-bottom:6px;flex-wrap:nowrap"><span class="small mut" style="width:28px">${k?"и":"если"}</span><span class="chip">${esc(c.attr)}</span><select class="in" style="width:70px" data-p="${p}.condList.${k}.op" data-rr="1">${["=","≠"].map(o=>`<option ${o===c.op?"selected":""}>${o}</option>`).join("")}</select><input class="in" data-p="${p}.condList.${k}.val" data-rr="1" value="${esc(c.val)}"><button class="btn sm ghost" data-a="do-del" data-x="${p}.condList" data-i="${k}">${ic("x",14)}</button></div>`).join("")||`<p class="small mut">Условий нет, вопрос видят все. Текст условия из таблицы: ${esc(sel.cond)}</p>`}
  <div class="card tint" style="margin-top:8px"><label class="search" style="width:100%;background:#fff">${ic("search",18)}<input id="attrq" placeholder="Найти атрибут: изжога, кофе, линия «Вода»…" value="${esc(UI.attrQ||"")}"></label>
  <p class="small mut" style="margin:10px 0 6px">${aq?"Найдено":"Важные атрибуты дня"}</p><div class="row">${found.map(a=>`<button class="chip ${a.important?"":"line"}" data-a="do-addcond" data-x="${r.id}" data-attr="${esc(a.code)}">${ic("plus",12)}${esc(a.title)} <span class="mut">${esc(a.code)}</span></button>`).join("")||`<span class="small mut">ничего</span>`}</div></div>
  <div class="row" style="margin-top:16px">${tog(p+".voice",sel.voice)}<span>Голосовой разбор Александра после ответа</span></div>
  ${field("Заметка для ИИ-разбора","")}${ta(p+".aiNote",sel.aiNote,"",2)}
  <div class="row" style="margin-top:14px"><button class="btn sm danger" data-a="do-del" data-x="content.checkQ" data-i="${r.id}" data-back="checkups">Удалить</button></div></div>`;
 }
 return ph("Чекапы",`Банк из ${C.checkQ.length} вопросов. Чекап раз в неделю, 300 пикоинов.`)+T+`<div class="cols"><div><div class="row" style="margin-bottom:10px"><select class="in" data-a="ckweek" style="width:auto"><option value="all">Все недели</option>${[...Array(13)].map((_,k)=>`<option value="${k+1}" ${String(wF)===String(k+1)?"selected":""}>Неделя ${k+1}</option>`).join("")}</select><select class="in" data-a="ckblock" style="width:auto;max-width:180px"><option value="all">Все блоки</option>${blocks.map(b=>`<option ${bF===b?"selected":""}>${esc(b)}</option>`).join("")}</select><button class="btn sm" data-a="do-addck">${ic("plus",16)}</button></div>
 <div class="card pad0" style="max-height:70vh;overflow:auto"><div class="list">${items.map(([q,i])=>`<button class="li ${r.id==i?"on":""}" data-a="nav" data-x="checkups/${i}"><span class="chip line">${esc(q.code)}</span><span class="grow"><span class="t">${esc(q.q)}</span><br><span class="small mut">недели ${esc(compactWeeks(q.weeks))}${q.condList&&q.condList.length?" · по условию":""}</span></span></button>`).join("")}</div></div></div><div>${ed}</div></div>`;
};
function compactWeeks(w){if(!w.length)return "нет";const s=[...w].sort((a,b)=>a-b),out=[];let a=s[0],b=s[0];for(let i=1;i<=s.length;i++){if(s[i]===b+1){b=s[i];continue}out.push(a===b?a:a+"–"+b);a=b=s[i]}return out.join(", ")}

/* ----- Анкеты ----- */
V.forms=function(){
 const t=tabCur("fTab","a0"),C=DB.content;
 const cols=t==="measure"?[["step","Шаг",60],["what","Что"],["how","Как"],["answer","Ответ"],["attr","Атрибут",140],["status","Статус",140]]:[["n","№",50],["section","Раздел",120],["q","Вопрос"],["type","Тип",150],["opts","Варианты"],["attr","Атрибут",140],["status","Статус",140]];
 return ph("Анкеты и замеры",`Анкета 0 — до старта на сайте, ${C.a0.length} вопросов. Анкета 1 — в первые дни, ${C.a1.length}. Замер — ${C.measure.length} шагов.`)+tabs("fTab",[["a0","Анкета 0"],["a1","Анкета 1"],["measure","Замер"]])+`<div class="card pad0" style="overflow:auto"><table class="t"><tr>${cols.map(c=>`<th>${c[1]}</th>`).join("")}<th></th></tr>${C[t].map((row,i)=>`<tr>${cols.map(c=>`<td ${c[2]?`style="width:${c[2]}px"`:""}>${c[0]==="q"||c[0]==="how"?ta(`content.${t}.${i}.${c[0]}`,row[c[0]],"",2):inp(`content.${t}.${i}.${c[0]}`,row[c[0]])}</td>`).join("")}<td><button class="btn sm ghost" data-a="do-del" data-x="content.${t}" data-i="${i}" aria-label="Удалить">${ic("x",14)}</button></td></tr>`).join("")}</table><div style="padding:16px"><button class="btn sm" data-a="do-push" data-x="content.${t}" data-tpl='{"status":"черновик"}'>${ic("plus",16)}Вопрос</button></div></div>`;
};

/* ----- Атрибуты ----- */
V.attrs=function(r){
 const q=(UI.attrF||"").toLowerCase();
 const list=DB.attrs.map((a,i)=>[a,i]).filter(([a])=>!q||(a.code+a.title+a.source).toLowerCase().includes(q));
 const cnt=a=>DB.users.filter(u=>u.attrs[a.code]==="да").length;
 const sel=r.id!=null?DB.attrs[r.id]:null,p=`attrs.${r.id}`;
 return ph("Атрибуты и линии",`${DB.attrs.length} атрибутов из анкет, замеров, симптомов и системы. Важные показываются первыми в поиске условий.`)+`<div class="cols"><div><div class="row" style="margin-bottom:10px"><input class="in" id="attrf" placeholder="Найти атрибут" value="${esc(UI.attrF||"")}" style="flex:1"><button class="btn sm" data-a="do-push" data-x="attrs" data-tpl='{"code":"new_attr","title":"Новый атрибут","source":"Система","type":"ответ","important":false}'>${ic("plus",16)}</button></div>
 <div class="card pad0" style="max-height:70vh;overflow:auto"><div class="list">${list.map(([a,i])=>`<button class="li ${r.id==i?"on":""}" data-a="nav" data-x="attrs/${i}">${a.important?`<span class="dot" style="background:var(--or)"></span>`:`<span class="dot" style="background:transparent"></span>`}<span class="grow"><span class="t">${esc(a.title)}</span><br><span class="small mut">${esc(a.code)} · ${esc(a.source)}</span></span></button>`).join("")}</div></div></div>
 <div>${sel?`<div class="card"><div class="cols2">${field("Код",inp(p+".code",sel.code))}${field("Название",inp(p+".title",sel.title))}${field("Откуда",selp(p+".source",sel.source,["Анкета 0","Анкета 1","Замер","Симптом","Чекап","Система","Кейс"]))}${field("Тип",selp(p+".type",sel.type,["ответ","симптом","вычисляемый","число"]))}</div>
 <div class="row">${tog(p+".important",sel.important)}<span>Важный атрибут дня, показывать первым</span></div>
 <div class="card tint" style="margin-top:16px"><span class="small mut">Сейчас «да» у</span><b style="display:block;font-size:26px;font-weight:600">${cnt(sel)} ${plural(cnt(sel),"участника","участников","участников")}</b><span class="small mut">Используется в чекапах: ${DB.content.checkQ.filter(q=>(q.condList||[]).some(c=>c.attr===sel.code)||String(q.cond).includes(sel.code)).length}, во вставках дней: ${DB.content.days.filter(d=>(d.inserts||[]).some(x=>x.cond.some(c=>c.attr===sel.code))).length}</span></div></div>`:
 `<div class="card"><h2>Линии</h2><p class="mut">Линия — то, как участник держит привычку: зелёная — держит, красная — нет, серая — копит данные.</p>${["Вода","Сахар","Сон","Шаги"].map(l=>{const c={g:0,r:0,n:0};DB.users.forEach(u=>{const v=u.lines[l];v==="зелёная"?c.g++:v==="красная"?c.r++:c.n++});const tot=c.g+c.r+c.n;return `<div style="margin:12px 0"><div class="between"><b style="font-weight:600">${l}</b><span class="small mut">${c.g} зелёных · ${c.r} красных · ${c.n} копят</span></div><div class="bar" style="display:flex"><i style="width:${c.g/tot*100}%;background:var(--ok);border-radius:0"></i><i style="width:${c.r/tot*100}%;background:var(--bad);border-radius:0"></i></div></div>`}).join("")}</div>`}</div></div>`;
};

/* ----- Участники ----- */
const LEVELS={0:"Клиент 0 · бесплатно",1:"Клиент 1 · купил Питанику",2:"Клиент 2 · новые программы"};
const srcTitle=id=>(DB.sources.find(s=>s.id===id)||{title:id||"—"}).title;
function filteredUsers(){
 const q=(UI.uq||"").toLowerCase(),f=UI.uf||"all",lv=UI.ulv==null?"all":UI.ulv,src=UI.usrc||"all";
 let us=streamUsers().filter(u=>!q||(u.name+u.city+u.phone).toLowerCase().includes(q));
 if(lv!=="all")us=us.filter(u=>String(u.level)===String(lv));
 if(src!=="all")us=us.filter(u=>u.source===src);
 if(f==="red")us=us.filter(u=>Object.values(u.lines).includes("красная"));
 if(f==="debts")us=us.filter(u=>u.debts>0);
 if(f==="silent")us=us.filter(u=>u.day>0&&u.dq<u.day*0.5);
 if(f==="noa0")us=us.filter(u=>u.a0!=="заполнена");
 const sort=UI.us||"day";return [...us].sort((a,b)=>sort==="coins"?b.coins-a.coins:sort==="loss"?lost(b)-lost(a):sort==="watch"?b.watch-a.watch:a.name.localeCompare(b.name));
}
V.users=function(r){
 if(r.id)return userCard(userById(r.id));
 UI.sel=UI.sel||new Set();
 const us=filteredUsers(),f=UI.uf||"all",lv=UI.ulv==null?"all":String(UI.ulv);
 const fb=(k,t)=>`<button class="chip ${f===k?"dark":"line"}" data-a="uf" data-x="${k}">${t}</button>`;
 const lb=(k,t)=>`<button class="chip ${lv===k?"dark":"line"}" data-a="ulv" data-x="${k}">${t} · ${streamUsers().filter(u=>k==="all"||String(u.level)===k).length}</button>`;
 const selN=[...UI.sel].filter(id=>userById(id)).length,allOn=us.length&&us.every(u=>UI.sel.has(u.id));
 return ph("Участники",`${us.length} ${plural(us.length,"человек","человека","человек")} ${S.stream==="all"?"во всех потоках":"в потоке «"+esc(streamName(S.stream))+"»"}`,canEdit("users")?`<button class="btn sm" data-a="do-adduser">${ic("plus",16)}Участник</button>`:"")+
 `<div class="row" style="margin-bottom:10px">${lb("all","Все клиенты")}${lb("0","Клиент 0 · бесплатно")}${lb("1","Клиент 1 · купили")}${lb("2","Клиент 2 · новые программы")}</div>
 <div class="row" style="margin-bottom:12px"><input class="in" id="uq" placeholder="Имя, город или телефон" value="${esc(UI.uq||"")}" style="width:240px">${fb("all","Все")}${fb("red","Красная линия")}${fb("debts","Есть долги")}${fb("silent","Молчат")}${fb("noa0","Не дозаполнили Анкету 0")}<select class="in" data-a="usrc" style="width:auto"><option value="all">Все источники</option>${DB.sources.map(s=>`<option value="${s.id}" ${UI.usrc===s.id?"selected":""}>${esc(s.title)}</option>`).join("")}</select><span class="grow"></span><select class="in" data-a="usort" style="width:auto">${[["day","По имени"],["loss","По результату"],["coins","По пикоинам"],["watch","По досмотру"]].map(o=>`<option value="${o[0]}" ${(UI.us||"day")===o[0]?"selected":""}>${o[1]}</option>`).join("")}</select></div>
 <div class="card tint row" style="margin-bottom:12px;padding:12px 16px;position:sticky;top:-24px;z-index:5;background:#eef4f1"><b style="font-weight:600">Выбрано: ${selN}</b><button class="btn sm ghost" data-a="selall">${allOn?"Снять выбор":"Выбрать всех в списке · "+us.length}</button>${selN?`<button class="btn sm ghost" data-a="selnone">Сбросить</button>`:""}<span class="grow"></span><button class="btn sm acc" data-a="do-pushmodal" ${selN?"":"disabled"}>${ic("bell",16)}Сообщение в приложение</button><button class="btn sm ghost" data-a="do-inviteshow" ${selN?"":"disabled"}>${ic("mic",16)}Пригласить на эфир</button><button class="btn sm ghost" data-a="do-bulkcoins" ${selN?"":"disabled"}>${ic("coin",16)}Пикоины</button></div>
 <div class="card pad0"><table class="t"><tr><th style="width:36px"><input type="checkbox" data-a="selall" ${allOn?"checked":""} aria-label="Выбрать всех"></th><th>Участник</th><th>Клиент</th><th>День</th><th>Вес</th><th>Досмотр</th><th>Ответов</th><th>Пикоины</th><th>Линии</th></tr>${us.map(u=>userRow(u,true)).join("")||`<tr><td colspan="9" class="empty">Никого</td></tr>`}</table></div>`;
};
function userCard(u){
 if(!u)return `<div class="card empty">Участник не найден</div>`;
 if(!scopeOk(u))return `<div class="lock">Этот участник не в ваших потоках.</div>`;
 const i=DB.users.indexOf(u),p=`users.${i}`,contactsOnly=perm("users")==="contacts";
 const chats=DB.chats.filter(c=>c.uid===u.id);
 const cs=DB.cases.filter(c=>c.uid===u.id);
 const goal=u.goal,ls=lost(u);
 return `<div class="ph"><button class="btn sm ghost" data-a="nav" data-x="users">${ic("chev",16)} Все участники</button></div>
 <div class="cols wide"><div>
 <div class="card" style="margin-bottom:16px"><div class="row" style="flex-wrap:nowrap"><span class="av" style="width:56px;height:56px;font-size:18px">${esc(initials(u.name))}</span><span class="grow"><h2 style="margin:0">${esc(u.name)}</h2><span class="mut">${esc(u.city)}, ${u.age} · ${u.gender==="м"?"мужчина":"женщина"}</span></span></div>
 <div class="cols2" style="margin-top:16px">${field("Имя",inp(p+".name",u.name))}${field("Телефон",inp(p+".phone",u.phone))}${field("Город",inp(p+".city",u.city))}${field("Возраст",inp(p+".age",u.age,"","number"))}</div>
 ${contactsOnly?"":`<div class="cols2">${field("Поток",selp(p+".stream",u.stream,DB.streams.map(s=>[s.id,s.name])))}${field("Группа",selp(p+".group",u.group,(DB.streams.find(s=>s.id===u.stream)||{groups:[]}).groups))}${field("Тариф",selp(p+".tariff",u.tariff,DB.tariffs.map(t=>t.title).concat(["Выпускник"])))}${field("Тип личности",selp(p+".personality",u.personality,["лайтово","ласково","грубо"]))}${field("Куратор",selp(p+".curator",u.curator,DB.team.filter(t=>t.role==="curator").map(t=>t.name)))}${field("Цель, кг",inp(p+".goal",u.goal,"","number"))}</div>
 <h3 style="margin:8px 0">Эфиры и созвоны</h3><div class="row">${DB.shows.map((sh,k)=>`<button class="chip ${sh.guests.includes(u.id)?"dark":"line"}" data-a="do-guest" data-x="${k}" data-u="${u.id}">${sh.guests.includes(u.id)?"Приглашён(а): ":"Пригласить: "}${esc(sh.title)}</button>`).join("")}</div><p class="small mut" style="margin-top:8px">${LEVELS[u.level]||""} · источник: ${esc(srcTitle(u.source))} · Анкета 0: ${esc(u.a0||"")} · Telegram: ${u.tg?"вошёл(ла)":"нет"}</p>`}
 </div>
 ${contactsOnly?"":`<div class="card"><h3>Пикоины</h3><b style="font-size:30px;font-weight:600">${fmt(u.coins)}</b><span class="mut"> = скидка ${fmt(Math.min(u.coins,DB.coinCfg.cap))} ₽</span><div class="row" style="margin-top:10px"><input class="in" id="coinAdj" type="number" placeholder="Сумма" style="width:120px"><input class="in" id="coinWhy" placeholder="Причина" style="flex:1"><button class="btn sm pri" data-a="do-coins" data-x="${u.id}">Начислить</button></div><p class="small mut">Отрицательная сумма списывает. Попадёт в журнал действий.</p><p class="small mut">Друзей пригласил: ${u.referrals}, купили: ${u.refBought}</p></div>`}
 </div>
 <div>${contactsOnly?`<div class="card tint">Роль «Поддержка» видит только контакты.</div>`:`
 <div class="cols3" style="margin-bottom:16px"><div class="kpi mint"><span class="small mut">День программы</span><b>${u.day}</b><span class="small mut">${esc(streamName(u.stream))}, ${esc(u.group)}</span></div><div class="kpi cream"><span class="small mut">Сбросил(а)</span><b>${String(ls).replace(".",",")} кг</b><span class="small mut">цель ${goal} кг · старт ${String(u.w0).replace(".",",")}</span></div><div class="kpi ice"><span class="small mut">Досмотр уроков</span><b>${u.watch} %</b><span class="small mut">ответов ${u.dq}, видео ${u.dqVideo}</span></div></div>
 <div class="card" style="margin-bottom:16px"><div class="between"><h3>Вес по дням</h3><span class="small mut">${u.weights.length} замеров</span></div>${spark(u.weights)}<div class="between small mut" style="margin-top:6px"><span>${u.weights.length?String(u.weights[0]).replace('.',','):''} кг</span><span>${u.weights.length?String(u.weights[u.weights.length-1]).replace('.',','):''} кг</span></div></div>
 <div class="cols2" style="margin-bottom:16px"><div class="card"><h3 style="margin-bottom:10px">Линии</h3>${Object.entries(u.lines).map(([k,v])=>`<div class="between" style="margin:6px 0"><span>${k}</span><span class="row"><span class="dot" style="background:${lineColor(v)}"></span><span class="small">${v}</span></span></div>`).join("")}</div>
 <div class="card"><h3 style="margin-bottom:10px">Атрибуты</h3><div class="row">${Object.entries(u.attrs).map(([k,v])=>`<span class="chip ${v==="да"?"blush":"line"}">${esc((DB.attrs.find(a=>a.code===k)||{title:k}).title)}: ${esc(v)}</span>`).join("")}</div></div></div>
 <div class="cols2"><div class="card"><h3 style="margin-bottom:8px">Задания</h3><p class="s13">Чекапов сдано: ${u.checkups}<br>Замер №1: ${u.measure?"сделан":"нет"}<br>Долги: ${u.debts?`<span style="color:var(--bad)">${u.debts}</span>`:"нет"}</p></div>
 <div class="card"><h3 style="margin-bottom:8px">Общение</h3>${chats.map(c=>`<button class="li" style="padding:8px 0" data-a="nav" data-x="chats/${c.id}">${ic("chat",16)}<span class="grow">${esc(c.kind)}</span>${c.unread?`<span class="badge">${c.unread}</span>`:""}</button>`).join("")||`<p class="small mut">Чатов нет</p>`}${cs.map(c=>`<button class="li" style="padding:8px 0" data-a="nav" data-x="cases/${c.id}">${ic("film",16)}<span class="grow">Кейс: ${esc(c.title)}</span></button>`).join("")}<button class="btn sm" style="margin-top:8px" data-a="do-openchat" data-x="${u.id}">Написать</button></div></div>`}
 </div></div>`;
}

/* ----- Потоки ----- */
V.streams=function(r){
 const sel=DB.streams.find(s=>s.id===r.id)||DB.streams[0],i=DB.streams.indexOf(sel),p=`streams.${i}`;
 const su=DB.users.filter(u=>u.stream===sel.id);
 return ph("Потоки и группы","Поток — набор, который стартует в один день. Внутри — группы с общим чатом.",`<button class="btn sm" data-a="do-addstream">${ic("plus",16)}Поток</button>`)+`<div class="cols"><div class="card pad0"><div class="list">${DB.streams.map(s=>`<button class="li ${s===sel?"on":""}" data-a="nav" data-x="streams/${s.id}"><span class="grow"><span class="t">${esc(s.name)}</span><br><span class="small mut">старт ${esc(s.start)} · ${DB.users.filter(u=>u.stream===s.id).length} чел.</span></span>${statusChip(s.status)}</button>`).join("")}</div></div>
 <div class="card"><div class="cols2">${field("Название",inp(p+".name",sel.name))}${field("Старт",`<input class="in" type="date" data-p="${p}.start" value="${esc(sel.start)}">`)}${field("Статус",inp(p+".status",sel.status))}</div>
 <h3 style="margin:8px 0">Группы</h3><table class="t"><tr><th>Группа</th><th>Участников</th><th>Средний досмотр</th><th>Вес</th><th></th></tr>${sel.groups.map((g,j)=>{const gu=su.filter(u=>u.group===g);return `<tr><td>${inp(`${p}.groups.${j}`,g)}</td><td>${gu.length}</td><td>${Math.round(avg(gu.map(u=>u.watch)))} %</td><td>−${avg(gu.map(lost)).toFixed(1).replace(".",",")} кг</td><td><button class="btn sm ghost" data-a="do-del" data-x="${p}.groups" data-i="${j}">${ic("x",14)}</button></td></tr>`}).join("")}</table>
 <button class="btn sm" style="margin-top:10px" data-a="do-push" data-x="${p}.groups" data-tpl='"Новая группа"'>${ic("plus",16)}Группа</button>
 <div class="row" style="margin-top:16px"><button class="btn sm ghost" data-a="do-filterstream" data-x="${sel.id}">Показать участников потока</button></div></div></div>`;
};

/* ----- Команда ----- */
V.team=function(r){
 const t=tabCur("teamTab","people");
 const T=tabs("teamTab",[["people","Люди"],["roles","Роли и права"]]);
 if(t==="roles"){
  return ph("Команда и доступы","Права по разделам. «Только свои потоки» — куратор видит людей и чаты только своих потоков.")+T+`<div class="card pad0" style="overflow:auto"><table class="t"><tr><th>Раздел</th>${DB.roles.map(ro=>`<th>${esc(ro.title)}</th>`).join("")}</tr>${DB.sections.map(sec=>`<tr><td>${esc(TITLE[sec])}</td>${DB.roles.map((ro,ri)=>`<td><select class="in" style="padding:6px 8px;min-width:130px" data-p="roles.${ri}.perm.${sec}" ${ro.id==="owner"?"disabled":""}>${Object.entries(PERM_LABEL).map(([k,v])=>`<option value="${k}" ${ro.perm[sec]===k?"selected":""}>${v}</option>`).join("")}</select></td>`).join("")}</tr>`).join("")}</table></div>`;
 }
 const sel=DB.team.find(x=>x.id===r.id),i=DB.team.indexOf(sel),p=`team.${i}`;
 return ph("Команда и доступы",`${DB.team.length} человек в команде`,`<button class="btn sm" data-a="do-addmember">${ic("plus",16)}Добавить человека</button>`)+T+`<div class="cols"><div class="card pad0"><div class="list">${DB.team.map(m=>`<button class="li ${m===sel?"on":""}" data-a="nav" data-x="team/${m.id}"><span class="av">${esc(initials(m.name))}</span><span class="grow"><span class="t">${esc(m.name)}</span><br><span class="small mut">${esc((DB.roles.find(x=>x.id===m.role)||{}).title||m.role)} · ${esc(m.last)}</span></span></button>`).join("")}</div></div>
 <div>${sel?`<div class="card"><div class="cols2">${field("Имя",inp(p+".name",sel.name))}${field("Телефон для входа",inp(p+".phone",sel.phone))}${field("Роль",selp(p+".role",sel.role,DB.roles.map(x=>[x.id,x.title])))}</div>
 <h3 style="margin:8px 0">Потоки</h3><div class="row">${[["*","Все потоки"]].concat(DB.streams.map(s=>[s.id,s.name])).map(([id,n])=>`<button class="chip ${sel.scope.includes(id)?"dark":"line"}" data-a="do-scope" data-x="${i}" data-s="${id}">${esc(n)}</button>`).join("")}</div>
 <h3 style="margin:16px 0 8px">Что видит эта роль</h3><div class="row">${DB.sections.filter(s=>(DB.roles.find(x=>x.id===sel.role)||{perm:{}}).perm[s]!=="none").map(s=>`<span class="chip ${(DB.roles.find(x=>x.id===sel.role)).perm[s]==="full"?"":"cream"}">${esc(TITLE[s])}</span>`).join("")}</div>
 <div class="row" style="margin-top:16px"><button class="btn sm pri" data-a="as-member" data-x="${sel.id}">Войти как ${esc(sel.name)}</button>${sel.id!=="t1"?`<button class="btn sm danger" data-a="do-del" data-x="team" data-i="${i}" data-back="team">Убрать из команды</button>`:""}</div></div>`:`<div class="card tint"><h2>Как это работает</h2><p class="mut">Каждый человек входит по своему телефону. Роль задаёт, какие разделы он видит и может ли публиковать. Проверить, что видит человек, можно кнопкой «Войти как» — или в меню слева внизу.</p></div>`}</div></div>`;
};

/* ----- Чаты ----- */
V.chats=function(r){
 const kF=UI.chatKind||"all";
 let list=DB.chats.filter(c=>c.kind!=="SOS"&&(kF==="all"||c.kind===kF)&&(perm("chats")!=="own"||!c.uid||scopeOk(userById(c.uid))));
 if(perm("chats")==="own"&&role().id==="alex")list=list.filter(c=>c.kind==="Чат с Александром"||c.kind==="Чат потока");
 const sel=DB.chats.find(c=>c.id===r.id)||null;
 const kinds=["all","Чат с куратором","Чат с Александром","Помощник","Поддержка","Чат потока"];
 const u=sel&&sel.uid?userById(sel.uid):null;
 const conv=sel?`<div class="card" style="display:flex;flex-direction:column;gap:12px"><div class="between"><span><h3>${esc(u?u.name:"Чат потока · "+streamName(sel.stream))}</h3><span class="small mut">${esc(sel.kind)}</span></span>${u?`<button class="btn sm ghost" data-a="do-tosat" data-x="${sel.id}">${ic("mic",16)}В субботний эфир</button>`:""}</div>
 <div class="msgs" data-scroll>${sel.msgs.map(m=>`<div class="bubble ${m.from==="me"?"me":m.from==="ai"?"ai":""}">${m.name?`<b style="font-weight:600">${esc(m.name)}</b><br>`:""}${esc(m.t)}<div class="small mut" style="margin-top:4px">${m.from==="ai"?"ИИ · ":m.from==="me"?esc(m.who||"Вы")+" · ":""}${esc(m.at)}</div></div>`).join("")}${UI.draft&&UI.draft.id===sel.id?`<div class="bubble draft"><span class="small mut">Черновик ИИ, отредактируйте и отправьте</span><br>${esc(UI.draft.t)}</div>`:""}</div>
 <textarea class="in" id="reply" rows="3" placeholder="Ответ участнику">${esc(UI.draft&&UI.draft.id===sel.id?UI.draft.t:"")}</textarea>
 <div class="row"><button class="btn sm ghost" data-a="do-aidraft" data-x="${sel.id}">${ic("wand",16)}Черновик ИИ</button><button class="btn sm ghost" data-a="do-voice" data-x="${sel.id}">${ic("mic",16)}Голосом Александра</button><span class="grow"></span><button class="btn sm pri" data-a="do-send" data-x="${sel.id}">${ic("send",16)}Отправить</button></div></div>`:`<div class="card empty">Выберите чат</div>`;
 const card=u?`<div class="card" style="margin-top:16px"><div class="row" style="flex-wrap:nowrap"><span class="av">${esc(initials(u.name))}</span><span class="grow"><b style="font-weight:600">${esc(u.name)}</b><br><span class="small mut">${esc(u.city)}, ${u.age} · день ${u.day} · ${esc(u.tariff)}</span></span><button class="btn sm ghost" data-a="nav" data-x="users/${u.id}">Карточка</button></div>
 <div class="row" style="margin-top:12px"><span class="chip cream">−${String(lost(u)).replace(".",",")} кг</span>${Object.entries(u.lines).map(([k,v])=>`<span class="chip line"><span class="dot" style="background:${lineColor(v)}"></span>${k}</span>`).join("")}${Object.entries(u.attrs).filter(([k,v])=>v==="да"||v==="Часто").map(([k,v])=>`<span class="chip blush">${esc((DB.attrs.find(a=>a.code===k)||{title:k}).title)}</span>`).join("")}</div></div>`:"";
 return ph("Чаты",`${list.reduce((a,c)=>a+(c.unread||0),0)} непрочитанных`)+`<div class="row" style="margin-bottom:12px">${kinds.map(k=>`<button class="chip ${kF===k?"dark":"line"}" data-a="chatkind" data-x="${k}">${k==="all"?"Все":esc(k)}</button>`).join("")}</div>
 <div class="cols"><div class="card pad0"><div class="list">${list.map(c=>{const cu=c.uid?userById(c.uid):null;const last=c.msgs[c.msgs.length-1]||{t:""};return `<button class="li ${sel===c?"on":""}" data-a="nav" data-x="chats/${c.id}"><span class="av">${esc(cu?initials(cu.name):"П")}</span><span class="grow"><span class="t">${esc(cu?cu.name:"Чат потока")}</span><br><span class="small mut">${esc(c.kind)} · ${esc(last.t.slice(0,48))}</span></span>${c.unread?`<span class="badge">${c.unread}</span>`:""}</button>`}).join("")||`<div class="empty">Чатов нет</div>`}</div></div><div>${conv}${card}</div></div>`;
};

/* ----- SOS ----- */
V.sos=function(){
 return ph("SOS","Первая линия — SOS-агент. Если участник просит человека или агент видит тревожные слова, обращение попадает сюда.")+`<div class="card pad0"><table class="t"><tr><th>Участник</th><th>Когда</th><th>Что написал</th><th>Уровень</th><th>Статус</th><th></th></tr>${DB.sos.map((s,i)=>{const u=userById(s.uid)||{name:"?"};return `<tr><td><a href="#/users/${s.uid}">${esc(u.name)}</a></td><td>${esc(s.at)}</td><td>${esc(s.text)}</td><td>${selp(`sos.${i}.level`,s.level,["Агент","Куратор","Живой звонок"])}</td><td>${statusChip(s.status)}</td><td><div class="row">${/закрыт/.test(s.status)?"":`<button class="btn sm pri" data-a="do-sostake" data-x="${i}">Беру</button><button class="btn sm ghost" data-a="do-sosclose" data-x="${i}">Закрыть</button>`}</div></td></tr>`}).join("")}</table></div>
 <div class="card tint" style="margin-top:16px"><h3>Правила SOS</h3><p class="s13 mut">Подарок: один живой звонок за программу. Тревожные слова отправляют обращение дежурному куратору сразу, без агента. Ночью (23:00–8:00) отвечает агент и обещает звонок утром.</p></div>`;
};

/* ----- Эфиры и созвоны ----- */
V.shows=function(r){
 const sh=DB.shows.find(x=>x.id===r.id)||DB.shows[0],i=DB.shows.indexOf(sh),p=`shows.${i}`;
 const guests=sh.guests.map(userById).filter(Boolean);
 const cand=[...streamUsers()].filter(u=>u.day>0&&!sh.guests.includes(u.id)).sort((a,b)=>(lost(b)+b.dqVideo)-(lost(a)+a.dqVideo)).slice(0,6);
 return ph("Эфиры и созвоны","У каждого направления свои вопросы, темы и люди. Направления можно добавлять.",`<button class="btn sm" data-a="do-addshow">${ic("plus",16)}Направление</button>`)+
 `<div class="row" style="margin-bottom:16px">${DB.shows.map(x=>`<button class="chip ${x===sh?"dark":"line"}" style="height:34px;padding:0 14px;font-size:13px" data-a="nav" data-x="shows/${x.id}">${esc(x.title)} · ${x.guests.length} чел.</button>`).join("")}</div>
 <div class="cols wide"><div>
  <div class="card" style="margin-bottom:16px"><div class="cols2">${field("Название",inp(p+".title",sh.title))}${field("Когда",inp(p+".when",sh.when))}</div>${field("О чём",ta(p+".about",sh.about,"",2))}</div>
  <div class="card pad0" style="margin-bottom:16px"><div style="padding:20px 20px 0" class="between"><h2 style="margin:0">Вопросы</h2><button class="btn sm" data-a="do-push" data-x="${p}.questions" data-tpl='{"q":"Новый вопрос","n":0,"pick":true}'>${ic("plus",16)}Вопрос</button></div><table class="t" style="margin-top:10px"><tr><th>Вопрос</th><th>Спрашивали</th><th>Берём</th><th></th></tr>${sh.questions.map((q,k)=>`<tr><td>${inp(`${p}.questions.${k}.q`,q.q)}</td><td style="width:100px">${q.n||"—"}</td><td>${tog(`${p}.questions.${k}.pick`,q.pick)}</td><td style="width:90px"><div class="row" style="flex-wrap:nowrap"><button class="btn sm ghost" data-a="do-qup" data-x="${i}" data-k="${k}" aria-label="Выше">↑</button><button class="btn sm ghost" data-a="do-del" data-x="${p}.questions" data-i="${k}" aria-label="Удалить">${ic("x",14)}</button></div></td></tr>`).join("")}</table></div>
  <div class="card"><div class="between"><h2 style="margin:0">Темы</h2></div><div class="row" style="margin-top:10px">${sh.topics.map((t,k)=>`<span class="chip cream">${esc(t)} <button class="chip cream" style="height:18px;padding:0 4px" data-a="do-del" data-x="${p}.topics" data-i="${k}" aria-label="Убрать">×</button></span>`).join("")}<input class="in" id="showTopic" data-show="${i}" placeholder="новая тема, Enter" style="width:200px;padding:4px 10px"></div></div>
 </div><div>
  <div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:6px">Приглашены</h3>${guests.map(u=>`<div class="row" style="padding:8px 0;flex-wrap:nowrap;border-bottom:1px solid var(--line)"><span class="av">${esc(initials(u.name))}</span><a class="grow" href="#/users/${u.id}" style="color:#000;text-decoration:none">${esc(u.name)}<br><span class="small mut">−${String(lost(u)).replace(".",",")} кг · день ${u.day} · ${esc(u.city)}</span></a><button class="btn sm ghost" data-a="do-guest" data-x="${i}" data-u="${u.id}">Убрать</button></div>`).join("")||`<p class="small mut">Пока никого. Пригласить можно отсюда или из списка участников, выбрав людей галочками.</p>`}</div>
  <div class="card"><h3>Кого можно позвать</h3><p class="small mut">Лучший результат и больше всего видеоответов в выбранном потоке</p>${cand.map(u=>`<div class="row" style="padding:8px 0;flex-wrap:nowrap"><span class="av">${esc(initials(u.name))}</span><span class="grow">${esc(u.name)}<br><span class="small mut">−${String(lost(u)).replace(".",",")} кг · видео ${u.dqVideo}</span></span><button class="btn sm" data-a="do-guest" data-x="${i}" data-u="${u.id}">Пригласить</button></div>`).join("")}</div>
 </div></div>`;
};

/* ----- Статистика контента ----- */
V.traffic=function(){
 const all=DB.users,by=(f)=>all.filter(f);
 const rows=DB.sources.map(s=>{const su=by(u=>u.source===s.id);const a0s=su.length,a0=su.filter(u=>u.a0==="заполнена").length,paid=su.filter(u=>u.level>=1).length,l2=su.filter(u=>u.level===2).length;return {s,visits:s.visits,a0s,a0,tg:s.tgJoin,paid,l2,cpa:paid?Math.round(s.cost/paid):null,cpl:a0?Math.round(s.cost/a0):null}});
 const T=k=>rows.reduce((a,r)=>a+(r[k]||0),0),cost=DB.sources.reduce((a,s)=>a+(+s.cost||0),0);
 const reels=DB.reels.map(r=>{const ru=by(u=>u.reel===r.id);return Object.assign({},r,{leads:ru.length,paid:ru.filter(u=>u.level>=1).length})});
 const pub=DB.reels.filter(r=>r.status==="опубликован");
 const today="2026-12-13",wk="2026-12-07";
 const tagStat=DB.tags.map(t=>{const rs=reels.filter(r=>r.tags.includes(t));return {t,n:rs.length,views:rs.reduce((a,r)=>a+r.views,0),leads:rs.reduce((a,r)=>a+r.leads,0),paid:rs.reduce((a,r)=>a+r.paid,0)}}).sort((a,b)=>b.leads-a.leads);
 const mx=Math.max(...tagStat.map(t=>t.leads),1);
 const refl=[...all].filter(u=>u.referrals).sort((a,b)=>b.refBought-a.refBought||b.referrals-a.referrals).slice(0,8);
 const bl=DB.bloggers.map(b=>{const bu=by(u=>u.blogger===b.id);return Object.assign({},b,{leads:bu.length,paid:bu.filter(u=>u.level>=1).length})});
 const k=(t,v,s,c="")=>`<div class="kpi ${c}"><span class="mut small">${t}</span><b>${v}</b><span class="small mut">${s}</span></div>`;
 const tab=tabCur("trTab","src");
 const TB=tabs("trTab",[["src","Источники трафика"],["reels","Ролики и теги"],["blog","Блогеры"],["ref","Рефералы"]]);
 let body="";
 if(tab==="src")body=`<div class="card pad0" style="overflow:auto"><table class="t"><tr><th>Источник</th><th>Переходы на Анкету 0</th><th>Начали</th><th>Заполнили</th><th>Вошли в Telegram</th><th>Купили</th><th>Клиент 2</th><th>Расход, ₽</th><th>Цена заявки</th><th>Цена покупателя</th></tr>${rows.map((r,i)=>`<tr><td><b style="font-weight:600">${esc(r.s.title)}</b></td><td>${fmt(r.visits)}</td><td>${r.a0s}</td><td>${r.a0} <span class="small mut">${r.a0s?Math.round(r.a0/r.a0s*100):0} %</span></td><td>${r.tg}</td><td>${r.paid}</td><td>${r.l2}</td><td style="width:120px">${inp(`sources.${i}.cost`,r.s.cost,"","number")}</td><td>${r.cpl!=null?fmt(r.cpl)+" ₽":"—"}</td><td>${r.cpa!=null?fmt(r.cpa)+" ₽":"—"}</td></tr>`).join("")}<tr><td><b style="font-weight:600">Итого</b></td><td>${fmt(T("visits"))}</td><td>${T("a0s")}</td><td>${T("a0")}</td><td>${T("tg")}</td><td>${T("paid")}</td><td>${T("l2")}</td><td>${fmt(cost)}</td><td>${T("a0")?fmt(Math.round(cost/T("a0")))+" ₽":"—"}</td><td>${T("paid")?fmt(Math.round(cost/T("paid")))+" ₽":"—"}</td></tr></table></div><p class="small mut">Расход вводится вручную. Источник участника берётся из метки ссылки на Анкету 0.</p>`;
 if(tab==="reels")body=`<div class="cols wide"><div class="card pad0" style="overflow:auto"><div style="padding:20px 20px 0" class="between"><h2 style="margin:0">Ролики</h2><button class="btn sm" data-a="do-addreel">${ic("plus",16)}Ролик</button></div><table class="t" style="margin-top:10px"><tr><th>Ролик</th><th>Площадка</th><th>Дата</th><th>Просмотры</th><th>Переходы</th><th>Заявки</th><th>Купили</th></tr>${reels.sort((a,b)=>b.leads-a.leads).map(r=>{const i=DB.reels.findIndex(x=>x.id===r.id);return `<tr><td style="min-width:220px">${inp(`reels.${i}.title`,r.title)}<div class="row" style="margin-top:4px">${r.tags.map(t=>`<span class="chip cream">#${esc(t)}</span>`).join("")}${r.status!=="опубликован"?`<span class="chip line">${esc(r.status)}</span>`:""}</div></td><td class="s13">${esc(r.platform)}</td><td class="s13">${esc(r.date.slice(5).split("-").reverse().join("."))}</td><td>${fmt(r.views)}</td><td>${fmt(r.clicks)}</td><td><b style="font-weight:600">${r.leads}</b></td><td>${r.paid}</td></tr>`}).join("")}</table></div>
  <div class="card"><h2>Какие теги заходят</h2><p class="small mut">Заявки на Анкету 0 по тегам роликов</p>${tagStat.map(t=>`<div class="hbar"><span style="width:90px">#${esc(t.t)}</span><div class="bar"><i style="width:${t.leads/mx*100}%"></i></div><span class="small mut" style="width:110px;text-align:right">${t.leads} заявок · ${t.paid} купили</span></div>`).join("")}</div></div>`;
 if(tab==="blog")body=`<div class="card pad0"><table class="t"><tr><th>Блогер</th><th>Площадка</th><th>Дата выхода</th><th>Стоимость, ₽</th><th>Заявки</th><th>Купили</th><th>Цена покупателя</th></tr>${bl.map((b,i)=>`<tr><td>${inp(`bloggers.${i}.name`,b.name)}</td><td>${inp(`bloggers.${i}.platform`,b.platform)}</td><td>${esc(b.date)}</td><td style="width:120px">${inp(`bloggers.${i}.cost`,b.cost,"","number")}</td><td>${b.leads}</td><td>${b.paid}</td><td>${b.paid?fmt(Math.round(b.cost/b.paid))+" ₽":"—"}</td></tr>`).join("")}</table><div style="padding:16px"><button class="btn sm" data-a="do-push" data-x="bloggers" data-tpl='{"id":"b${Date.now()%10000}","name":"Новый блогер","platform":"","cost":0,"date":""}'>${ic("plus",16)}Блогер</button></div></div>`;
 if(tab==="ref")body=`<div class="cols wide"><div class="card pad0"><div style="padding:20px 20px 0"><h2>Лидеры по приглашениям</h2></div><table class="t"><tr><th>Участник</th><th>Отправил ссылок</th><th>Пришли</th><th>Купили</th><th>Пикоинов за друзей</th></tr>${refl.map(u=>`<tr class="click" data-a="nav" data-x="users/${u.id}"><td>${esc(u.name)}<br><span class="small mut">${esc(streamName(u.stream))}</span></td><td>${u.referrals*3+2}</td><td>${u.referrals}</td><td>${u.refBought}</td><td>${fmt(u.referrals*300+u.refBought*2000)}</td></tr>`).join("")}</table></div>
  <div class="card"><h2>Итого по рефералам</h2>${[["Отправлено приглашений",all.reduce((a,u)=>a+(u.referrals?u.referrals*3+2:0),0)],["Пришли по ссылке",all.reduce((a,u)=>a+u.referrals,0)],["Купили",all.reduce((a,u)=>a+u.refBought,0)]].map(([t,v])=>`<div class="between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${t}</span><b style="font-weight:600;font-size:20px">${v}</b></div>`).join("")}</div></div>`;
 return ph("Статистика контента","Откуда приходят люди, какие ролики и блогеры приводят покупателей, сколько стоит реклама.")+
 `<div class="cols4" style="margin-bottom:16px">${k("Роликов в системе",DB.reels.length,`опубликовано ${pub.length}`,"mint")}${k("За последний день",pub.filter(r=>r.date>=today).length,"новых роликов","ice")}${k("За неделю",pub.filter(r=>r.date>=wk).length,"новых роликов","cream")}${k("Расход на рекламу",fmt(cost)+" ₽",`цена покупателя ${T("paid")?fmt(Math.round(cost/T("paid"))):"—"} ₽`)}</div>`+TB+body;
};

/* ----- Кейсы ----- */
V.cases=function(r){
 const steps=DB.caseSteps,sF=UI.caseStep==null?"all":UI.caseStep;
 const fold=UI.caseFolder||"all";
 const list=DB.cases.filter(c=>(sF==="all"||c.step==sF)&&(fold==="all"||c.folders.includes(fold)));
 const sel=DB.cases.find(c=>c.id===r.id);
 let ed=`<div class="card empty">Выберите кейс</div>`;
 if(sel){const i=DB.cases.indexOf(sel),p=`cases.${i}`,u=userById(sel.uid)||{name:"?"};
  ed=`<div class="card"><div class="between"><span><h2 style="margin:0">${esc(sel.title)}</h2><span class="small mut"><a href="#/users/${u.id}">${esc(u.name)}</a> · ${esc(sel.kind)} ${esc(sel.dur)}</span></span><span class="chip ${sel.tone==="позитив"?"":sel.tone==="негатив"?"blush":"cream"}">${esc(sel.tone)}</span></div>
  <div class="steps">${steps.map((s,k)=>`<i class="${k<=sel.step?"on":""}" title="${s}"></i>`).join("")}</div><div class="between small mut"><span>Шаг: <b style="color:var(--g)">${esc(steps[sel.step])}</b></span><span>${sel.status?esc(sel.status):""}</span></div>
  ${sel.kind!=="Текст"?`<div style="margin:14px 0;height:180px;border-radius:20px;background:#0d2a20;color:#fff;display:flex;align-items:center;justify-content:center;gap:10px">${ic("play",28)}<span class="small" style="opacity:.8">${esc(sel.src)}</span></div>`:""}
  <div class="cols2" style="margin-top:12px"><div class="kpi mint"><span class="small mut">Оценка ИИ</span><b>${String(sel.score).replace(".",",")}</b><span class="small mut">${sel.fit?"подходит в кейс":"не подходит"}</span></div><div class="kpi">${field("Поправить оценку",inp(p+".score",sel.score,"","number"))}</div></div>
  ${field("Расшифровка",ta(p+".transcript",sel.transcript,"",4))}
  <h3 style="margin:6px 0 8px">Папки</h3><div class="row">${DB.caseFolders.map(f=>`<button class="chip ${sel.folders.includes(f)?"dark":"line"}" data-a="do-folder" data-x="${i}" data-f="${esc(f)}">${esc(f)}</button>`).join("")}</div>
  <h3 style="margin:14px 0 8px">Атрибуты из ответа</h3><div class="row">${sel.attrs.map((a,k)=>`<span class="chip cream">${esc(a)} <button class="chip cream" style="height:18px;padding:0 4px" data-a="do-del" data-x="${p}.attrs" data-i="${k}" aria-label="Убрать">×</button></span>`).join("")}<input class="in" id="caseAttr" placeholder="добавить" style="width:140px;padding:4px 10px" data-case="${i}"></div>
  <div class="cols2" style="margin-top:14px">${field("Шаблон монтажа",selp(p+".template",sel.template,["Кейс 9:16 · логотип, субтитры","Кейс 1:1 · до/после","Короткий 15 сек"]))}${field("Согласие",selp(p+".consent",sel.consent,["с именем и фото","только имя","анонимно","нет согласия"]))}</div>
  <div class="row" style="margin:4px 0">${tog(p+".toClientFirst",sel.toClientFirst)}<span>Сначала показать участнику на согласование</span></div>
  <div class="row" style="margin:4px 0">${tog(p+".publish",sel.publish)}<span>Публиковать в ленте «Кейсы»</span></div>
  <div class="row" style="margin:4px 0">${tog(p+".ads",sel.ads)}<span>Можно в рекламу</span></div>
  <div class="row" style="margin-top:16px">${sel.step>0?`<button class="btn sm ghost" data-a="do-casestep" data-x="${i}" data-d="-1">Назад</button>`:""}${sel.step<steps.length-1?`<button class="btn sm pri" data-a="do-casestep" data-x="${i}" data-d="1">${sel.step===4?"Отправить участнику на согласование":sel.step===3?"Запустить ИИ-монтаж":"Дальше: "+esc(steps[sel.step+1])}</button>`:`<span class="chip">Готов и отправлен</span>`}<button class="btn sm ghost" data-a="do-casecur" data-x="${i}">Передать куратору</button></div></div>`;}
 return ph("Модерация кейсов","Ответы участников, которые ИИ отметил как кандидатов в кейс. Путь: расшифровка, оценка, разметка, монтаж, согласие участника, публикация.")+
 `<div class="row" style="margin-bottom:10px"><button class="chip ${sF==="all"?"dark":"line"}" data-a="casestep" data-x="all">Все · ${DB.cases.length}</button>${steps.map((s,k)=>`<button class="chip ${String(sF)===String(k)?"dark":"line"}" data-a="casestep" data-x="${k}">${esc(s)} · ${DB.cases.filter(c=>c.step===k).length}</button>`).join("")}</div>
 <div class="row" style="margin-bottom:12px"><select class="in" data-a="casefolder" style="width:auto"><option value="all">Все папки</option>${DB.caseFolders.map(f=>`<option ${fold===f?"selected":""}>${esc(f)}</option>`).join("")}</select></div>
 <div class="cols"><div class="card pad0"><div class="list">${list.map(c=>{const u=userById(c.uid)||{name:""};return `<button class="li ${sel===c?"on":""}" data-a="nav" data-x="cases/${c.id}"><span class="chip ${c.score>=7?"":"cream"}" style="min-width:40px;justify-content:center">${String(c.score).replace(".",",")}</span><span class="grow"><span class="t">${esc(c.title)}</span><br><span class="small mut">${esc(u.name)} · ${esc(c.kind)} · ${esc(steps[c.step])}</span></span></button>`}).join("")||`<div class="empty">Нет кейсов</div>`}</div></div><div>${ed}</div></div>`;
};

/* ----- ИИ ----- */
const VARS=["name","day","week","week_title","attributes_today","lines","personality_tone","curator","debts","checkup_diff","motivation_theme","answers","results"];
function fillVars(t,u){const w=DB.content.weeks[Math.max(0,Math.ceil(u.day/7)-1)]||{};const m={name:u.name.split(" ")[0],day:u.day,week:Math.ceil(u.day/7),week_title:w.title||"",attributes_today:Object.entries(u.attrs).filter(([k,v])=>v==="да"||v==="Часто").map(([k])=>k).join(", ")||"нет",lines:Object.entries(u.lines).map(([k,v])=>k+": "+v).join(", "),personality_tone:u.personality,curator:u.curator,debts:u.debts?u.debts+" задания":"нет",checkup_diff:"вес −"+lost(u)+" кг, вода лучше",motivation_theme:"не сдаваться после срыва",answers:"(ответы участника)",results:"−"+lost(u)+" кг за "+u.day+" дней"};return t.replace(/\{(\w+)\}/g,(s,k)=>m[k]!=null?`⟦${m[k]}⟧`:s)}
V.ai=function(r){
 const sel=DB.agents.find(a=>a.id===r.id)||DB.agents[0],i=DB.agents.indexOf(sel),p=`agents.${i}`;
 const tu=userById(UI.aiUser)||DB.users[0];
 const draft=sel.draft!=null?sel.draft:sel.prompt;
 return ph("Агенты и промпты",`${DB.agents.length} агентов. Правка сохраняется черновиком, участники видят только опубликованную версию.`)+`<div class="cols"><div><div class="card pad0" style="margin-bottom:16px"><div class="list">${DB.agents.map(a=>`<button class="li ${a===sel?"on":""}" data-a="nav" data-x="ai/${a.id}">${ic("spark",18)}<span class="grow"><span class="t">${esc(a.title)}</span><br><span class="small mut">${esc(a.where)} · v${a.live}${a.draft!=null?" · есть черновик":""}</span></span></button>`).join("")}</div></div>
 <div class="card"><h3 style="margin-bottom:8px">Общие правила для всех агентов</h3>${DB.aiRules.map((x,k)=>`<div class="row" style="margin:6px 0;flex-wrap:nowrap">${tog(`aiRules.${k}.on`,x.on)}<span class="s13">${esc(x.t)}</span></div>`).join("")}</div></div>
 <div><div class="card" style="margin-bottom:16px"><div class="between"><h2 style="margin:0">${esc(sel.title)}</h2><span class="chip">${sel.draft!=null?"черновик не опубликован":"опубликована v"+sel.live}</span></div>
 <div class="cols2" style="margin-top:14px">${field("Где работает",inp(p+".where",sel.where))}${field("Когда срабатывает",inp(p+".trigger",sel.trigger))}${field("Модель, бесплатный тариф",selp(p+".model",sel.model,["Локальная · Qwen","Онлайн · DeepSeek","Онлайн"]))}${field("Модель, платный тариф",selp(p+".modelPaid",sel.modelPaid,["Локальная · Qwen","Онлайн · DeepSeek","Онлайн"]))}${field("Голос",selp(p+".voice",sel.voice,["нет","голос Александра","голос куратора"]))}${field("Ограничение",inp(p+".limit",sel.limit))}</div>
 <label class="f"><span>Промпт</span><textarea class="in code" id="promptEd" data-agent="${i}" rows="10">${esc(draft)}</textarea></label>
 <div class="row" style="margin-bottom:10px">${VARS.map(v=>`<button class="chip line" data-a="do-var" data-x="${v}">{${v}}</button>`).join("")}</div>
 <div class="row"><button class="btn sm" data-a="do-aidraftsave" data-x="${i}">Сохранить черновик</button><button class="btn sm pri" data-a="do-aipublish" data-x="${i}">Опубликовать версию ${sel.versions.length+1}</button>${sel.draft!=null?`<button class="btn sm ghost" data-a="do-aidrop" data-x="${i}">Отменить черновик</button>`:""}</div></div>
 <div class="card" style="margin-bottom:16px"><div class="between"><h3>Проверить на участнике</h3><select class="in" data-a="aiuser" style="width:auto">${DB.users.slice(0,30).map(u=>`<option value="${u.id}" ${u===tu?"selected":""}>${esc(u.name)} · день ${u.day}</option>`).join("")}</select></div>
 <p class="small mut">Так увидит промпт модель. Подставленные значения в ⟦скобках⟧. Ответ модели появится, когда подключим сервер.</p><div class="card tint pre s13" style="font-family:ui-monospace,Menlo,monospace">${esc(fillVars(draft,tu))}</div></div>
 <div class="card"><h3 style="margin-bottom:8px">Версии</h3><table class="t"><tr><th>Версия</th><th>Что изменили</th><th>Кто</th><th>Когда</th><th></th></tr>${[...sel.versions].reverse().map(v=>`<tr><td>v${v.v}${v.v===sel.live?' <span class="chip">в работе</span>':""}</td><td>${esc(v.note)}</td><td>${esc(v.who)}</td><td>${esc(v.when)}</td><td>${v.v!==sel.live?`<button class="btn sm ghost" data-a="do-airollback" data-x="${i}" data-v="${v.v}">Вернуть</button>`:""}</td></tr>`).join("")}</table></div></div></div>`;
};

/* ----- Пикоины ----- */
function coinTotals(){const own=DB.coinRules.reduce((a,r)=>a+(+r.per||0)*(+r.limit||0),0);const cfg=DB.coinCfg;const f=DB.friendRules.reduce((a,r)=>a+(+r.per||0),0);return {own,friend:f,cfg}}
V.coins=function(){
 const {own,friend,cfg}=coinTotals();
 const disc=c=>Math.min(c,cfg.cap),price=c=>cfg.price-disc(c);
 const textOnly=DB.coinRules.reduce((a,r)=>a+(/видео/i.test(r.what)&&+r.per===45?5*r.limit:/История о себе/.test(r.what)?20*r.limit:/Сердечки/.test(r.what)?0:(+r.per)*(+r.limit)),0);
 const fr=DB.friendRules.map(r=>+r.per);
 const sc=[["Только текстом, без сердечек",textOnly],["Всё видео, без друзей",own],["+1 друг купил",own+fr[0]+fr[1]+fr[2]],["+2 друга купили",own+2*(fr[0]+fr[1]+fr[2])],["+5 друзей купили",own+5*(fr[0]+fr[1]+fr[2])]];
 const over=own>cfg.cap;
 const top=[...streamUsers()].sort((a,b)=>b.coins-a.coins).slice(0,8);
 return ph("Пикоины и скидка",`1 пикоин = 1 ₽ скидки. Цена ${fmt(cfg.price)} ₽, скидка не больше ${fmt(cfg.cap)} ₽, минимальная цена ${fmt(cfg.price-cfg.cap)} ₽. Суммы ниже — предложение, ждут утверждения.`)+
 `<div class="cols4" style="margin-bottom:16px"><div class="kpi mint"><span class="small mut">Максимум за свои действия</span><b>${fmt(own)}</b><span class="small mut">за 14 дней</span></div><div class="kpi cream"><span class="small mut">За одного друга</span><b>${fmt(friend)}</b><span class="small mut">если он купит</span></div><div class="kpi ice"><span class="small mut">Потолок скидки</span><b>${fmt(cfg.cap)}</b><span class="small mut">₽</span></div><div class="kpi ${over?"blush":""}"><span class="small mut">Проверка</span><b>${over?"выше потолка":"в рамках"}</b><span class="small mut">свои действия ${over?">":"≤"} ${fmt(cfg.cap)}</span></div></div>
 <div class="cols wide"><div class="card pad0"><div style="padding:20px 20px 0"><h2>За что начисляем</h2></div><table class="t"><tr><th>Когда</th><th>За что</th><th>Пикоинов</th><th>Раз</th><th>Итого</th></tr>${DB.coinRules.map((r,i)=>`<tr><td class="small mut">${esc(r.when)}</td><td>${inp(`coinRules.${i}.what`,r.what)}</td><td style="width:90px">${inp(`coinRules.${i}.per`,r.per,"","number")}</td><td style="width:80px">${inp(`coinRules.${i}.limit`,r.limit,"","number")}</td><td style="width:80px"><b style="font-weight:600">${fmt(r.per*r.limit)}</b></td></tr>`).join("")}<tr><td></td><td><b style="font-weight:600">Всего за свои действия</b></td><td></td><td></td><td><b style="font-weight:600">${fmt(own)}</b></td></tr></table>
 <div style="padding:20px"><h3 style="margin-bottom:8px">Друзья</h3><table class="t">${DB.friendRules.map((r,i)=>`<tr><td>${inp(`friendRules.${i}.what`,r.what)}</td><td style="width:100px">${inp(`friendRules.${i}.per`,r.per,"","number")}</td></tr>`).join("")}</table>
 <div class="cols3" style="margin-top:14px">${field("Цена программы, ₽",inp("coinCfg.price",cfg.price,"","number"))}${field("Потолок скидки, ₽",inp("coinCfg.cap",cfg.cap,"","number"))}${field("Бесплатных дней",inp("coinCfg.freeDays",cfg.freeDays,"","number"))}</div>
 <h3 style="margin:8px 0">На что тратят</h3>${DB.spend.map((s,i)=>`<div class="row" style="margin:4px 0;flex-wrap:nowrap">${inp(`spend.${i}.what`,s.what)}<input class="in" style="width:180px" data-p="spend.${i}.v" value="${esc(s.v)}"></div>`).join("")}</div></div>
 <div><div class="card" style="margin-bottom:16px"><h2>Сценарии за 2 недели</h2>${sc.map(([t,c])=>`<div style="margin:12px 0"><div class="between"><span>${t}</span><b style="font-weight:600">${fmt(c)}</b></div>${bar(Math.min(c,cfg.cap),cfg.cap)}<div class="small mut" style="margin-top:4px">скидка ${fmt(disc(c))} ₽ · цена ${fmt(price(c))} ₽${c>cfg.cap?` · ${fmt(c-cfg.cap)} сверх потолка не идут в скидку`:""}</div></div>`).join("")}</div>
 <div class="card pad0"><div style="padding:20px 20px 0"><h2>Больше всех пикоинов</h2></div><table class="t">${top.map(u=>`<tr class="click" data-a="nav" data-x="users/${u.id}"><td>${esc(u.name)}</td><td class="small mut">${esc(streamName(u.stream))}</td><td><b style="font-weight:600">${fmt(u.coins)}</b></td></tr>`).join("")}</table></div></div></div>`;
};

/* ----- Тарифы ----- */
V.tariffs=function(){
 const us=DB.users,ref=us.reduce((a,u)=>a+u.referrals,0),bought=us.reduce((a,u)=>a+u.refBought,0);
 return ph("Тарифы и рефералы","")+`<div class="card pad0" style="margin-bottom:16px"><table class="t"><tr><th>Тариф</th><th>Цена, ₽</th><th>Дней</th><th>Что входит</th><th>Участников</th></tr>${DB.tariffs.map((t,i)=>`<tr><td>${inp(`tariffs.${i}.title`,t.title)}</td><td style="width:120px">${inp(`tariffs.${i}.price`,t.price,"","number")}</td><td style="width:90px">${inp(`tariffs.${i}.days`,t.days,"","number")}</td><td>${inp(`tariffs.${i}.perks`,t.perks)}</td><td>${us.filter(u=>u.tariff===t.title).length}</td></tr>`).join("")}</table><div style="padding:16px"><button class="btn sm" data-a="do-push" data-x="tariffs" data-tpl='{"title":"Новый тариф","price":0,"days":30,"perks":""}'>${ic("plus",16)}Тариф</button></div></div>
 <div class="cols3"><div class="kpi mint"><span class="small mut">Пригласили друзей</span><b>${ref}</b><span class="small mut">по реферальным ссылкам</span></div><div class="kpi cream"><span class="small mut">Друзья купили</span><b>${bought}</b><span class="small mut">конверсия ${ref?Math.round(bought/ref*100):0} %</span></div><div class="kpi ice"><span class="small mut">Начислено за друзей</span><b>${fmt(bought*2000+ref*150)}</b><span class="small mut">пикоинов</span></div></div>`;
};

/* ----- Медиатека ----- */
V.media=function(){
 const q=(UI.mq||"").toLowerCase();const list=DB.media.map((m,i)=>[m,i]).filter(([m])=>!q||(m.path+m.for+m.kind).toLowerCase().includes(q));
 return ph("Медиатека",`Файлы в хранилище S3. Здесь — ссылки и статус обработки. ${DB.media.length} файлов.`,`<button class="btn sm" data-a="do-push" data-x="media" data-tpl='{"path":"s3://pitanika-media/","kind":"Видео","for":"","size":"","status":"загружается"}'>${ic("plus",16)}Добавить ссылку</button>`)+`<input class="in" id="mq" placeholder="Найти файл" value="${esc(UI.mq||"")}" style="width:300px;margin-bottom:12px"><div class="card pad0"><table class="t"><tr><th>Путь</th><th>Тип</th><th>Для чего</th><th>Размер</th><th>Статус</th></tr>${list.map(([m,i])=>`<tr><td>${inp(`media.${i}.path`,m.path)}</td><td style="width:110px">${selp(`media.${i}.kind`,m.kind,["Видео","Аудио","Обложка","Голос","PDF"])}</td><td style="width:200px">${inp(`media.${i}.for`,m.for)}</td><td style="width:90px">${esc(m.size)}</td><td>${statusChip(m.status)}</td></tr>`).join("")}</table></div>`;
};
V.notify=function(){
 return ph("Уведомления","Расписание пушей и писем. Переменные: {name}, {day}, {day_title}, {debts}, {debts_count}.",`<button class="btn sm" data-a="do-push" data-x="notify" data-tpl='{"slot":"10:00","title":"Новое","text":"","cond":"всем","on":false}'>${ic("plus",16)}Уведомление</button>`)+`<div class="card pad0"><table class="t"><tr><th>Время</th><th>Название</th><th>Текст</th><th>Кому</th><th>Вкл.</th></tr>${DB.notify.map((n,i)=>`<tr><td style="width:120px">${inp(`notify.${i}.slot`,n.slot)}</td><td style="width:200px">${inp(`notify.${i}.title`,n.title)}</td><td>${ta(`notify.${i}.text`,n.text,"",2)}</td><td style="width:200px">${inp(`notify.${i}.cond`,n.cond)}</td><td>${tog(`notify.${i}.on`,n.on)}</td></tr>`).join("")}</table></div><div class="card pad0" style="margin-top:16px"><div style="padding:20px 20px 0" class="between"><h2 style="margin:0">Отправленные вручную</h2><button class="btn sm" data-a="nav" data-x="users">Выбрать людей и написать</button></div><table class="t" style="margin-top:10px"><tr><th>Когда</th><th>Кто</th><th>Кому</th><th>Текст</th></tr>${DB.pushes.map(x=>`<tr><td class="mut" style="width:150px">${esc(x.at)}</td><td style="width:120px">${esc(x.who)}</td><td style="width:160px">${esc(x.to)}</td><td>${esc(x.text)}</td></tr>`).join("")}</table></div>`;
};
V.kb=function(){
 return ph("База знаний","Справочники, на которые опираются ИИ-агенты и кураторы.",`<button class="btn sm" data-a="do-push" data-x="kb" data-tpl='{"title":"Новый документ","kind":"Справочник","status":"черновик"}'>${ic("plus",16)}Документ</button>`)+`<div class="card pad0"><table class="t"><tr><th>Документ</th><th>Вид</th><th>Статус</th></tr>${DB.kb.map((k,i)=>`<tr><td>${inp(`kb.${i}.title`,k.title)}</td><td style="width:160px">${selp(`kb.${i}.kind`,k.kind,["Справочник","Для ИИ","FAQ","Регламент"])}</td><td style="width:260px">${selp(`kb.${i}.status`,k.status,["черновик","на проверке у нутрициолога","утверждено","готово"])}</td></tr>`).join("")}</table></div>`;
};
V.legal=function(){
 return ph("Юридическое","Документы, которые участник принимает. Новая версия просит согласие заново.")+`<div class="card pad0"><table class="t"><tr><th>Документ</th><th>О чём</th><th>Версия</th><th>Статус</th></tr>${DB.legal.map((l,i)=>`<tr><td>${inp(`legal.${i}.title`,l.title)}</td><td>${ta(`legal.${i}.about`,l.about,"",2)}</td><td style="width:140px">${inp(`legal.${i}.version`,l.version)}</td><td style="width:180px">${selp(`legal.${i}.status`,l.status,["пишет юрист","на проверке","опубликовано"])}</td></tr>`).join("")}</table></div>`;
};
V.log=function(){
 return ph("Журнал действий",`Последние ${DB.log.length} действий команды в админке.`)+`<div class="card pad0"><table class="t"><tr><th>Когда</th><th>Кто</th><th>Что</th></tr>${DB.log.slice(0,200).map(l=>`<tr><td style="width:160px" class="mut">${esc(l.at)}</td><td style="width:160px">${esc(l.who)}</td><td>${esc(l.what)}</td></tr>`).join("")}</table></div>`;
};

/* ---------- события ---------- */
const lastLog={};
document.addEventListener("input",e=>{
 const el=e.target;
 if(el.id==="gsearch"){UI.gq=el.value;clearTimeout(UI.gt);UI.gt=setTimeout(()=>{render();const s=document.getElementById("gsearch");s.focus();s.setSelectionRange(s.value.length,s.value.length)},250);return}
 const live={uq:"uq",attrq:"attrQ",attrf:"attrF",mq:"mq"};
 if(live[el.id]){UI[live[el.id]]=el.value;clearTimeout(UI.lt);UI.lt=setTimeout(()=>{render();const s=document.getElementById(el.id);if(s){s.focus();s.setSelectionRange(s.value.length,s.value.length)}},250);return}
 if(el.dataset.p&&el.tagName!=="SELECT"){
  const sec=route().sec;if(!canEdit(sec))return;
  let v=el.value;if(el.dataset.num)v=v===""?"":Number(v);
  setP(el.dataset.p,v);save();
  const k=el.dataset.p;if(lastLog.k!==k){lastLog.k=k;log(`Изменил(а) «${TITLE[sec]}»: ${k.replace(/^content\./,"")}`)}
  if(el.dataset.rr){clearTimeout(UI.rt);UI.rt=setTimeout(()=>{const id=el.dataset.p;render();const s=document.querySelector(`[data-p="${id}"]`);if(s){s.focus()}},500)}
  if(sec==="coins"){clearTimeout(UI.ct);UI.ct=setTimeout(()=>{const id=el.dataset.p;render();const s=document.querySelector(`[data-p="${id}"]`);if(s){s.focus()}},700)}
 }
});
document.addEventListener("change",e=>{
 const el=e.target,a=el.dataset.a;
 if(a==="stream"){S.stream=el.value;saveS();render();return}
 if(a==="as"){asMember(el.value);return}
 if(a==="dayweek"){UI.dayWeek=el.value;render();return}
 if(a==="dqday"){UI.dqDay=el.value;render();return}
 if(a==="ckweek"){UI.ckWeek=el.value;render();return}
 if(a==="ckblock"){UI.ckBlock=el.value;render();return}
 if(a==="usort"){UI.us=el.value;render();return}
 if(a==="usrc"){UI.usrc=el.value;render();return}
 if(el.id==="showTopic"&&el.value.trim()){const sh=DB.shows[+el.dataset.show];sh.topics.push(el.value.trim());save();log("Тема в «"+sh.title+"»");render();return}
 if(a==="casefolder"){UI.caseFolder=el.value;render();return}
 if(a==="aiuser"){UI.aiUser=el.value;render();return}
 if(el.id==="caseAttr"&&el.value.trim()){const c=DB.cases[+el.dataset.case];c.attrs.push(el.value.trim());save();log("Кейс «"+c.title+"»: добавлен атрибут");render();return}
 if(el.id==="promptEd"){return}
 if(el.dataset.p&&el.tagName==="SELECT"){const sec=route().sec;if(!canEdit(sec))return;setP(el.dataset.p,el.value);save();log(`Изменил(а) «${TITLE[sec]}»: ${el.dataset.p.replace(/^content\./,"")} → ${el.value}`);render()}
});
function asMember(id){const m=DB.team.find(t=>t.id===id);if(!m)return;S.member=id;S.role=m.role;saveS();toast("Вы вошли как "+m.name);if(perm(route().sec)==="none")go("overview");else render()}
document.addEventListener("click",e=>{
 const el=e.target.closest("[data-a]");if(!el||el.tagName==="SELECT")return;if(el.tagName==="TR"&&e.target.closest("[data-stop]"))return;
 const a=el.dataset.a,x=el.dataset.x;
 if(a.startsWith("do-")&&!canEdit(route().sec)){toast("У вашей роли только просмотр");return}
 const A=ACT[a];if(A){e.preventDefault();A(x,el)}
});
const pushTo=(path,item)=>{const arr=getP(path);arr.push(item);save();return arr.length-1};
const ACT={
 nav:x=>{UI.gq="";location.hash="#/"+x},
 menu:()=>document.getElementById("nav").classList.toggle("open"),
 tab:(x,el)=>{UI[el.dataset.k]=x;if(route().id!=null)go(route().sec);else render()},
 uf:x=>{UI.uf=x;render()},
 chatkind:x=>{UI.chatKind=x;render()},
 casestep:x=>{UI.caseStep=x==="all"?null:+x;render()},
 "as-member":x=>asMember(x),
 toggle:(x,el)=>{const sec=route().sec;if(!canEdit(sec)){toast("У вашей роли только просмотр");return}const p=el.dataset.p;setP(p,!getP(p));save();log(`Переключил(а) «${TITLE[sec]}»: ${p}`);render()},
 export:()=>{const b=new Blob([JSON.stringify(DB,null,1)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="pitanika-admin-"+new Date().toISOString().slice(0,10)+".json";a.click()},
 import:()=>{const f=document.createElement("input");f.type="file";f.accept=".json";f.onchange=()=>{const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);if(!d.content||!d.users)throw 0;DB=d;save();toast("Данные загружены");render()}catch(e){toast("Это не файл админки")}};r.readAsText(f.files[0])};f.click()},
 reset:()=>{modal("Вернуть тестовые данные?","Все правки в этом браузере пропадут. Если они нужны, сначала нажмите «Выгрузить».","Вернуть",()=>{DB=clone(SEED);save();toast("Тестовые данные возвращены");render()})},
 "do-del":(x,el)=>{const arr=getP(x);arr.splice(+el.dataset.i,1);save();log(`Удалил(а) запись: ${x}[${el.dataset.i}]`);if(el.dataset.back)go(el.dataset.back);else render()},
 "do-push":(x,el)=>{let t=el.dataset.tpl?JSON.parse(el.dataset.tpl):{};if(typeof t==="object"&&t!==null&&x==="attrs"){}const i=pushTo(x,t);log(`Добавил(а) запись: ${x}`);if(x==="attrs")go("attrs",i);else render()},
 "do-publish":x=>{const d=DB.content.days[+x];d.version=(d.version||1)+1;d.status="Опубликован";save();log(`Опубликовал(а) день ${d.n}, версия ${d.version}`);toast(`День ${d.n} опубликован, версия ${d.version}`);render()},
 "do-addday":()=>{const C=DB.content;const n=Math.max(...C.days.map(d=>d.n))+1;C.days.push({n,week:String(Math.ceil(n/7)),wd:"",type:"",teaserTitle:"",teaserText:"",cover:"",topic:"",title:"Новый день",lead:"",advice:"",video:"",audio:"",pdf:"",dur:"",chapters:[],inserts:[],status:"Черновик",version:1});save();log("Добавил(а) день "+n);go("days",C.days.length-1)},
 "do-adddq":()=>{const day=UI.dqDay&&UI.dqDay!=="all"?UI.dqDay:"1";const i=pushTo("content.dailyQ",{id:"D"+String(day).padStart(2,"0")+"-"+(DB.content.dailyQ.filter(q=>q.day==day).length+1),day,week:String(Math.ceil(day/7)),rubric:"Тема дня",q:"Новый вопрос",hints:"",goal:"Кейс",link:"",mode:"Видео · голос · текст",story:"Да",order:"второй",status:"черновик"});log("Добавил(а) вопрос дня "+day);go("dailyq",i)},
 "do-addck":()=>{const n=DB.content.checkQ.length+1;const i=pushTo("content.checkQ",{code:"К-"+String(n).padStart(3,"0"),block:"В. По атрибутам",q:"Новый вопрос чекапа",type:"Один из списка",opts:"",weeksText:"",weeks:[],cond:"—",req:"Нет",status:"черновик",voice:false,aiNote:"",condList:[]});log("Добавил(а) вопрос чекапа");go("checkups",i)},
 "do-week":(x,el)=>{const q=DB.content.checkQ[+x],w=+el.dataset.w;const k=q.weeks.indexOf(w);k<0?q.weeks.push(w):q.weeks.splice(k,1);q.weeks.sort((a,b)=>a-b);save();log(`Чекап ${q.code}: недели ${compactWeeks(q.weeks)}`);render()},
 "do-addcond":(x,el)=>{const q=DB.content.checkQ[+x];q.condList=q.condList||[];const at=el.dataset.attr,cnt={};DB.users.forEach(u=>{const m=matchVal(u,at);if(m)cnt[m]=(cnt[m]||0)+1});const vals=Object.keys(cnt);q.condList.push({attr:at,op:"=",val:vals.includes("да")?"да":vals.includes("красная")?"красная":(vals.sort((a,b)=>cnt[a]-cnt[b])[0]||"да")});save();log(`Чекап ${q.code}: условие ${el.dataset.attr}`);render()},
 "do-adduser":()=>{const id=Math.max(...DB.users.map(u=>u.id))+1;setTimeout(()=>{const u=userById(id);if(u)Object.assign(u,{level:0,source:"ref",reel:"",blogger:"",a0:"начата",tg:false});save()},0);const s=S.stream!=="all"?S.stream:"s5";const st=DB.streams.find(x=>x.id===s);DB.users.push({id,name:"Новый участник",gender:"ж",age:35,city:"",phone:"",stream:s,group:st.groups[0]||"",day:0,tariff:"Бесплатные 2 недели",personality:"лайтово",goal:10,w0:80,weights:[],coins:0,watch:0,dq:0,dqVideo:0,checkups:0,measure:false,debts:0,lines:{"Вода":"копит данные","Сахар":"копит данные","Сон":"копит данные","Шаги":"копит данные"},attrs:{},stream_mark:false,curator:"Ирина",referrals:0,refBought:0});save();log("Добавил(а) участника");go("users",id)},
 "do-coins":x=>{const u=userById(x),v=+document.getElementById("coinAdj").value,why=document.getElementById("coinWhy").value||"ручная правка";if(!v){toast("Введите сумму");return}u.coins+=v;save();log(`${v>0?"Начислил(а)":"Списал(а)"} ${Math.abs(v)} пикоинов: ${u.name} (${why})`);toast("Баланс: "+fmt(u.coins));render()},
 "do-openchat":x=>{let c=DB.chats.find(c=>c.uid==x&&c.kind==="Чат с куратором");if(!c){c={id:"c"+Date.now(),uid:+x,kind:"Чат с куратором",unread:0,msgs:[]};DB.chats.push(c);save()}go("chats",c.id)},
 "do-addstream":()=>{const n=DB.streams.length+3;DB.streams.push({id:"s"+n+"_"+Date.now()%1000,name:"Поток "+n,start:"",status:"Набор",groups:[]});save();log("Создал(а) поток");go("streams",DB.streams[DB.streams.length-1].id)},
 "do-filterstream":x=>{S.stream=x;saveS();go("users")},
 "do-addmember":()=>{const id="t"+Date.now()%100000;DB.team.push({id,name:"Новый человек",role:"curator",scope:[],phone:"",last:"не входил"});save();log("Добавил(а) человека в команду");go("team",id)},
 "do-scope":(x,el)=>{const m=DB.team[+x],s=el.dataset.s;const k=m.scope.indexOf(s);k<0?m.scope.push(s):m.scope.splice(k,1);save();log(`Доступ ${m.name}: ${m.scope.join(", ")||"нет потоков"}`);render()},
 "do-aidraft":x=>{const c=DB.chats.find(c=>c.id===x),u=userById(c.uid);const last=[...c.msgs].reverse().find(m=>m.from==="u")||{t:""};const first=u?u.name.split(" ")[0]:"";let t;
  if(/кофе/i.test(last.t))t=`${first}, кофе на этой неделе можно, но после еды и не больше чашки в день. Изжога часто возвращается от кофе натощак. Попробуйте завтра выпить его после завтрака и напишите, что заметили.`;
  else if(/вес стоит|стоит/i.test(last.t))t=`${first}, это нормально: вес часто стоит 3–5 дней, пока тело перестраивается. Смотрите на воду и сон, у вас они ${u&&u.lines["Вода"]==="зелёная"?"в порядке":"пока проседают"}. Ваш вопрос возьмём в субботний эфир.`;
  else if(/видео|открыва|загруз/i.test(last.t))t=`${first}, спасибо, что написали. Обновите приложение и попробуйте ещё раз. Если не поможет, пришлите модель телефона, разберёмся.`;
  else t=`${first}, спасибо за вопрос. Вы на ${u?u.day:""}-м дне, и это хороший темп. Один шаг на сегодня: стакан воды до каждого приёма пищи.`;
  UI.draft={id:x,t};render()},
 "do-voice":x=>{toast("Голос Александра включится, когда подключим сервер");},
 "do-send":x=>{const t=document.getElementById("reply").value.trim();if(!t){toast("Напишите ответ");return}const c=DB.chats.find(c=>c.id===x);c.msgs.push({from:"me",t,at:new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}),who:me().name});c.unread=0;UI.draft=null;save();log("Ответил(а) в чате: "+c.kind);render()},
 "do-tosat":x=>{const c=DB.chats.find(c=>c.id===x);const last=[...c.msgs].reverse().find(m=>m.from==="u");if(!last)return;pick("Куда взять вопрос?",DB.shows.map(s=>s.title),k=>{DB.shows[k].questions.push({q:last.t,n:1,pick:true});save();log("Взял(а) вопрос в «"+DB.shows[k].title+"»");toast("Вопрос добавлен: "+DB.shows[k].title)})},
 "do-sostake":x=>{DB.sos[+x].status="в работе, "+me().name;save();log("Взял(а) SOS");render()},
 "do-sosclose":x=>{DB.sos[+x].status="закрыт, "+me().name;save();log("Закрыл(а) SOS");render()},
 "do-addshow":()=>{const id="sh"+Date.now()%100000;DB.shows.push({id,title:"Новое направление",when:"",about:"",questions:[],guests:[],topics:[]});save();log("Добавил(а) направление эфиров");go("shows",id)},
 "do-qup":(x,el)=>{const a=DB.shows[+x].questions,k=+el.dataset.k;if(k>0){[a[k-1],a[k]]=[a[k],a[k-1]];save();render()}},
 "do-guest":(x,el)=>{const sh=DB.shows[+x],u=+el.dataset.u,k=sh.guests.indexOf(u);k<0?sh.guests.push(u):sh.guests.splice(k,1);save();log(`${k<0?"Пригласил(а)":"Убрал(а)"} ${(userById(u)||{}).name}: ${sh.title}`);render()},
 sel:(x,el)=>{UI.sel=UI.sel||new Set();const id=+x;UI.sel.has(id)?UI.sel.delete(id):UI.sel.add(id);render()},
 selall:()=>{UI.sel=UI.sel||new Set();const us=filteredUsers();const all=us.length&&us.every(u=>UI.sel.has(u.id));us.forEach(u=>all?UI.sel.delete(u.id):UI.sel.add(u.id));render()},
 selnone:()=>{UI.sel=new Set();render()},
 ulv:x=>{UI.ulv=x==="all"?null:x;render()},
 "do-pushmodal":()=>pushModal([...UI.sel].map(userById).filter(Boolean)),
 "do-inviteshow":()=>{const us=[...UI.sel].map(userById).filter(Boolean);pick(`Пригласить ${us.length} ${plural(us.length,"человека","человек","человек")} на:`,DB.shows.map(s=>s.title),k=>{const sh=DB.shows[k];us.forEach(u=>{if(!sh.guests.includes(u.id))sh.guests.push(u.id)});save();log(`Пригласил(а) ${us.length} чел. на «${sh.title}»`);toast("Приглашены: "+sh.title);render()})},
 "do-bulkcoins":()=>{const us=[...UI.sel].map(userById).filter(Boolean);modal(`Пикоины для ${us.length} ${plural(us.length,"человека","человек","человек")}`,"Введите сумму и причину через пробел, например «100 за активность». Минус списывает.","Начислить",note=>{const m=String(note).trim().match(/^(-?\d+)\s*(.*)$/);if(!m){toast("Не понял сумму");return}us.forEach(u=>u.coins+= +m[1]);save();log(`Начислил(а) ${m[1]} пикоинов ${us.length} чел.: ${m[2]||"без причины"}`);toast("Готово");render()},true)},
 "do-addreel":()=>{DB.reels.unshift({id:"r"+Date.now()%100000,title:"Новый ролик",tags:[DB.tags[0]],platform:"Instagram",date:new Date().toISOString().slice(0,10),views:0,clicks:0,status:"черновик"});save();log("Добавил(а) ролик");render()},
 "do-folder":(x,el)=>{const c=DB.cases[+x],f=el.dataset.f;const k=c.folders.indexOf(f);k<0?c.folders.push(f):c.folders.splice(k,1);save();log(`Кейс «${c.title}»: папки ${c.folders.join(", ")}`);render()},
 "do-casestep":(x,el)=>{const c=DB.cases[+x];c.step=Math.max(0,Math.min(DB.caseSteps.length-1,c.step+ +el.dataset.d));c.status="";save();log(`Кейс «${c.title}»: ${DB.caseSteps[c.step]}`);toast(DB.caseSteps[c.step]);render()},
 "do-casecur":x=>{const c=DB.cases[+x];c.status="Передан куратору";save();log(`Кейс «${c.title}» передан куратору`);render()},
 "do-var":x=>{const t=document.getElementById("promptEd");if(!t)return;const s=t.selectionStart||t.value.length;t.value=t.value.slice(0,s)+"{"+x+"}"+t.value.slice(t.selectionEnd||s);t.focus()},
 "do-aidraftsave":x=>{const a=DB.agents[+x];a.draft=document.getElementById("promptEd").value;save();log(`ИИ «${a.title}»: сохранён черновик`);toast("Черновик сохранён");render()},
 "do-aipublish":x=>{const a=DB.agents[+x];const t=document.getElementById("promptEd").value;modal("Опубликовать промпт?",`«${a.title}» начнёт отвечать по новой версии ${a.versions.length+1}. Прежнюю можно будет вернуть.`,"Опубликовать",note=>{a.prompt=t;a.versions.push({v:a.versions.length+1,note:note||"Правка промпта",who:me().name,when:now(),prompt:t});a.live=a.versions.length;a.draft=null;save();log(`ИИ «${a.title}»: опубликована версия ${a.live}`);toast("Опубликовано");render()},true)},
 "do-aidrop":x=>{DB.agents[+x].draft=null;save();render()},
 "do-airollback":(x,el)=>{const a=DB.agents[+x],v=a.versions.find(v=>v.v==el.dataset.v);a.prompt=v.prompt;a.live=v.v;a.draft=null;save();log(`ИИ «${a.title}»: возврат к версии ${v.v}`);render()},
};
function modal(title,text,ok,cb,withNote){
 const bg=document.createElement("div");bg.className="modal-bg";
 bg.innerHTML=`<div class="modal" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><p class="mut">${esc(text)}</p>${withNote?`<input class="in" id="mnote" placeholder="Что изменили, коротко">`:""}<div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn sm ghost" id="mno">Отмена</button><button class="btn sm pri" id="mok">${esc(ok)}</button></div></div>`;
 document.body.appendChild(bg);
 bg.querySelector("#mno").onclick=()=>bg.remove();
 bg.onclick=e=>{if(e.target===bg)bg.remove()};
 bg.querySelector("#mok").onclick=()=>{const n=withNote?bg.querySelector("#mnote").value:"";bg.remove();cb(n)};
}
function pick(title,opts,cb){const bg=document.createElement("div");bg.className="modal-bg";bg.innerHTML=`<div class="modal" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><div class="list" style="margin-top:8px">${opts.map((o,k)=>`<button class="li" data-k="${k}" style="border-radius:12px">${ic("mic",18)}<span class="grow t">${esc(o)}</span>${ic("chev",16)}</button>`).join("")}</div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn sm ghost" id="mno">Отмена</button></div></div>`;document.body.appendChild(bg);bg.onclick=e=>{const b=e.target.closest("[data-k]");if(b){bg.remove();cb(+b.dataset.k)}else if(e.target===bg||e.target.id==="mno")bg.remove()}}
const PUSH_TPL={silent:"{name}, мы скучаем по вашим ответам. Один короткий ответ на вопрос дня, и день засчитан. Это займёт минуту.",debts:"{name}, осталось {debts} до конца дня. Успеете до полуночи, пикоины ждут.",red:"{name}, линия «{red_line}» пока красная. Сегодня один маленький шаг: {red_tip}.",cheer:"{name}, вы на {day}-м дне. Это уже путь, а не попытка. Продолжаем."};
const RED_TIP={"Вода":"стакан воды до каждого приёма пищи","Сахар":"чай без сахара после обеда","Сон":"лечь на 20 минут раньше","Шаги":"10 минут пешком после ужина"};
function pushText(t,u){const red=Object.entries(u.lines).find(([k,v])=>v==="красная");return t.replace(/\{name\}/g,u.name.split(" ")[0]).replace(/\{day\}/g,u.day).replace(/\{debts\}/g,u.debts?u.debts+" "+plural(u.debts,"задание","задания","заданий"):"пара заданий").replace(/\{red_line\}/g,red?red[0]:"Вода").replace(/\{red_tip\}/g,RED_TIP[red?red[0]:"Вода"])}
function pushModal(us){
 const bg=document.createElement("div");bg.className="modal-bg";
 const draw=(tpl,txt)=>{bg.innerHTML=`<div class="modal" role="dialog" aria-modal="true" style="width:min(680px,94vw)"><h2>Сообщение в приложение</h2><p class="mut">Получат ${us.length} ${plural(us.length,"человек","человека","человек")}: ${esc(us.slice(0,4).map(u=>u.name).join(", "))}${us.length>4?" и ещё "+(us.length-4):""}. Придёт пуш и сообщение в чат «Помощник».</p>
 <div class="row" style="margin:8px 0">${[["silent","Молчат"],["debts","Есть долги"],["red","Красная линия"],["cheer","Поддержка"]].map(([k,t])=>`<button class="chip ${tpl===k?"dark":"line"}" data-t="${k}">${ic("wand",12)}ИИ: ${t}</button>`).join("")}</div>
 <label class="f"><span>Текст. Переменные {name}, {day}, {debts}, {red_line}, {red_tip} подставятся каждому</span><textarea class="in" id="ptext" rows="4">${esc(txt)}</textarea></label>
 <div class="card tint s13"><span class="small mut">Так увидит ${esc(us[0].name)}</span><div class="pre" style="margin-top:6px">${esc(pushText(txt,us[0]))}</div></div>
 <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn sm ghost" id="mno">Отмена</button><button class="btn sm pri" id="mok">${ic("send",16)}Отправить ${us.length}</button></div></div>`};
 draw("",PUSH_TPL.cheer);document.body.appendChild(bg);
 bg.addEventListener("click",e=>{const t=e.target.closest("[data-t]");if(t){draw(t.dataset.t,PUSH_TPL[t.dataset.t]);return}if(e.target===bg||e.target.id==="mno"){bg.remove();return}
  if(e.target.closest("#mok")){const txt=bg.querySelector("#ptext").value.trim();if(!txt)return;us.forEach(u=>{let c=DB.chats.find(c=>c.uid===u.id&&c.kind==="Помощник");if(!c){c={id:"p"+u.id,uid:u.id,kind:"Помощник",unread:0,msgs:[]};DB.chats.push(c)}c.msgs.push({from:"me",t:pushText(txt,u),at:"сейчас",who:me().name})});DB.pushes.unshift({at:now(),who:me().name,to:us.length+" чел.",text:txt,ai:false});save();log(`Отправил(а) сообщение в приложение: ${us.length} чел.`);bg.remove();toast("Отправлено "+us.length);UI.sel=new Set();render()}});
 bg.addEventListener("input",e=>{if(e.target.id==="ptext"){bg.querySelector(".pre").textContent=pushText(e.target.value,us[0])}});
}
render();
})();
