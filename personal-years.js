/* Festius, vacances i altres absències per any; les dates antigues es conserven. */
(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const yearOK=y=>Number.isInteger(y)&&y>=100&&y<=9999;
 const stamp=y=>String(y).padStart(4,'0'),yearOf=d=>Number(d.slice(0,4));
 const valid=d=>window.personalTimeOff.valid(d),person=(s,k)=>window.personalTimeOff.person(s,k);
 const data=(s,k)=>s.personTimeOff?.[k]??{holidays:[],vacations:[]};
 const ordinal=d=>Date.parse(d+'T12:00:00Z')/86400000;
 const date=n=>new Date(n*86400000).toISOString().slice(0,10);
 const bounds=y=>[stamp(y)+'-01-01',stamp(y)+'-12-31'];
 const daysLabel=n=>n===1?'1 dia':n+' dies';
 const fmt=d=>d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
 const MAX_COMMENT_LENGTH=500;
 const kinds={holiday:'Festius',vacation:'Vacances',other:'Altres absències'};
 const dayLists={holiday:'holidays',vacation:'vacations',other:'others'};
 const commentField=kind=>kind+'Comments';
 const profile=(s,k,y)=>(data(s,k).years??[]).find(p=>p.year===y);
 const unique=dates=>[...new Set(dates)].sort();
 function years(s,k){
  const current=data(s,k),out=new Set((current.years??[]).map(p=>p.year));
  for(const d of current.holidays)out.add(yearOf(d));
  for(const p of current.vacations)for(let y=yearOf(p.startDate);y<=yearOf(p.endDate);y++)out.add(y);
  return [...out].sort((a,b)=>b-a);
 }
 function vacationRanges(current,y){
  const [first,last]=bounds(y);
  return window.personalTimeOff.mergeRanges(current.vacations.filter(p=>p.startDate<=last&&p.endDate>=first).map(p=>({startDate:p.startDate<first?first:p.startDate,endDate:p.endDate>last?last:p.endDate})));
 }
 const used=(s,k,y)=>vacationRanges(data(s,k),y).reduce((n,r)=>n+ordinal(r.endDate)-ordinal(r.startDate)+1,0);
 function get(s,k,y){
  const current=data(s,k),p=profile(s,k,y),vacations=[];
  for(const r of vacationRanges(current,y))for(let n=ordinal(r.startDate);n<=ordinal(r.endDate);n++)vacations.push(date(n));
  return {year:y,vacationAllowance:p?.vacationAllowance??null,holidays:current.holidays.filter(d=>yearOf(d)===y),vacations,others:p?.others??[],vacationComments:p?.vacationComments??{},holidayComments:p?.holidayComments??{},otherComments:p?.otherComments??{}};
 }
 function cleanYears(raw){
  if(!Array.isArray(raw)||raw.length>1000)throw Error('Anys del calendari personal incorrectes');
  const seen=new Set();return raw.map(p=>{
   if(!p||!yearOK(p.year)||seen.has(p.year)||(p.vacationAllowance!==null&&(!Number.isInteger(p.vacationAllowance)||p.vacationAllowance<0||p.vacationAllowance>366))||!Array.isArray(p.others)||p.others.length>366||p.others.some(d=>!valid(d)||yearOf(d)!==p.year))throw Error('Any del calendari personal incorrecte');
   const year={year:p.year,vacationAllowance:p.vacationAllowance,others:unique(p.others)};
   for(const kind of Object.keys(kinds)){
    const field=commentField(kind), comments=p[field];
    if(comments===undefined)continue;
    if(!comments||typeof comments!=='object'||Array.isArray(comments)||Object.keys(comments).length>366)throw Error('Comentaris de dies incorrectes');
    const entries=Object.entries(comments);
    if(entries.some(([d,value])=>!valid(d)||yearOf(d)!==p.year||typeof value!=='string'||value.length>MAX_COMMENT_LENGTH))throw Error('Comentari de dia incorrecte');
    year[field]=Object.fromEntries(entries.map(([d,value])=>[d,value.trim()]).filter(([,value])=>value));
   }
   seen.add(p.year);
   return year;
  }).sort((a,b)=>b.year-a.year);
 }
 function validate(current){
  for(const p of current.years??[])if(p.vacationAllowance!==null&&vacationRanges(current,p.year).reduce((n,r)=>n+ordinal(r.endDate)-ordinal(r.startDate)+1,0)>p.vacationAllowance)throw Error('Les vacances superen el límit anual');
 }
 function commit(s,k,next){
  s.personTimeOff??={};s.preferences.visibleTimeOffPeople??=[];
  if(!Object.hasOwn(s.personTimeOff,k)&&!s.preferences.visibleTimeOffPeople.includes(k))s.preferences.visibleTimeOffPeople.push(k);
  s.personTimeOff[k]=next;
 }
 function saveYear(s,k,original,fields){
  if(!person(s,k))return 'Persona no disponible';
  const rawYear=String(fields.get('year')??'').trim(),rawLimit=String(fields.get('vacationAllowance')??'').trim(),y=Number(rawYear),limit=Number(rawLimit);
  if(!rawYear||!yearOK(y))return 'Indica un any vàlid';
  if(original!==undefined&&(!years(s,k).includes(original)||original!==y))return 'Aquest any ja no està disponible';
  if(original===undefined&&years(s,k).includes(y))return 'Aquest any ja existeix. Obre’l per editar-lo.';
  if(!rawLimit||!Number.isInteger(limit)||limit<0||limit>366)return 'Indica entre 0 i 366 dies de vacances anuals';
  const assigned=used(s,k,y);if(limit<assigned)return `Ja hi ha ${assigned} dies de vacances assignats. El límit no pot ser inferior.`;
  const current=data(s,k),list=current.years??[];
  if(!profile(s,k,y)&&list.length>=1000)return 'No es poden afegir més anys';
  commit(s,k,{...current,years:[...list.filter(p=>p.year!==y),{others:[],...profile(s,k,y),year:y,vacationAllowance:limit}].sort((a,b)=>b.year-a.year)});return '';
 }
 function runs(dates){
  const out=[];for(const d of unique(dates)){const last=out.at(-1);if(last&&ordinal(d)===ordinal(last.endDate)+1)last.endDate=d;else out.push({startDate:d,endDate:d});}return out;
 }
 // Retallem només l’any editat; noms, ids i dies dels altres anys es mantenen.
 function replaceVacations(current,y,dates,newId){
  const [first,last]=bounds(y),selected=new Set(dates),covered=new Set(),out=[];
  const ids=new Set(current.vacations.map(p=>p.id));
  const fresh=()=>{let id=newId();while(ids.has(id))id=newId();ids.add(id);return id;};
  for(const p of current.vacations){
   if(p.endDate<first||p.startDate>last){out.push({...p});continue;}
   const pieces=[];
   if(p.startDate<first)pieces.push({startDate:p.startDate,endDate:date(ordinal(first)-1)});
   const kept=dates.filter(d=>d>=p.startDate&&d<=p.endDate);for(const d of kept)covered.add(d);pieces.push(...runs(kept));
   if(p.endDate>last)pieces.push({startDate:date(ordinal(last)+1),endDate:p.endDate});
   window.personalTimeOff.mergeRanges(pieces).forEach((range,index)=>out.push({...p,...range,id:index?fresh():p.id}));
  }
  for(const range of runs([...selected].filter(d=>!covered.has(d))))out.push({id:fresh(),name:'Vacances',...range});
  return out.sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.endDate.localeCompare(b.endDate));
 }
 function setDays(s,k,y,kind,dates,newId){
  if(!person(s,k)||!yearOK(y)||!years(s,k).includes(y)||!Object.hasOwn(kinds,kind))return 'Any o persona no disponible';
  if(!Array.isArray(dates)||dates.length>366||dates.some(d=>!valid(d)||yearOf(d)!==y))return 'Tria només dies d’aquest any';
  dates=unique(dates);const current=data(s,k),p=get(s,k,y),next={...current};
  if(kind==='vacation'){
   if(p.vacationAllowance===null&&dates.some(d=>!p.vacations.includes(d)))return 'Defineix primer quants dies de vacances té aquest any';
   if(p.vacationAllowance!==null&&dates.length>p.vacationAllowance)return `El màxim anual és de ${p.vacationAllowance} dies de vacances`;
   next.vacations=replaceVacations(current,y,dates,newId);if(next.vacations.length>10000)return 'Hi ha massa franges de vacances';
  }else if(kind==='holiday'){
   next.holidays=unique([...current.holidays.filter(d=>yearOf(d)!==y),...dates]);if(next.holidays.length>5000)return 'Hi ha massa festius personals';
  }
  const year={...profile(s,k,y),year:y,vacationAllowance:p.vacationAllowance,others:kind==='other'?dates:[...p.others]};
  const field=commentField(kind);
  if(year[field]){
   const selected=new Set(dates);
   year[field]=Object.fromEntries(Object.entries(year[field]).filter(([date])=>selected.has(date)));
  }
  next.years=[...(current.years??[]).filter(p=>p.year!==y),year].sort((a,b)=>b.year-a.year);
  if(next.years.length>1000)return 'No es poden afegir més anys';
  commit(s,k,next);return '';
 }
 function saveComment(s,k,y,kind,date,value){
  if(!person(s,k)||!yearOK(y)||!valid(date)||yearOf(date)!==y||!Object.hasOwn(kinds,kind)||!get(s,k,y)[dayLists[kind]].includes(date))return 'Aquest dia ja no està disponible';
  if(typeof value!=='string'||value.length>MAX_COMMENT_LENGTH)return `El comentari pot tenir fins a ${MAX_COMMENT_LENGTH} caràcters`;
  const current=data(s,k),p=profile(s,k,y),field=commentField(kind),comments={...p?.[field]};
  const comment=value.trim();
  if(comment)comments[date]=comment;else delete comments[date];
  const years=[...(current.years??[]).filter(p=>p.year!==y),{vacationAllowance:null,others:[],...p,year:y,[field]:comments}].sort((a,b)=>b.year-a.year);
  if(years.length>1000)return 'No es poden afegir més anys';
  commit(s,k,{...current,years});return '';
 }
 function commentForm(s,k,y,kind,date){
  const p=person(s,k),item=get(s,k,y);
  if(!p||!Object.hasOwn(kinds,kind)||!item[dayLists[kind]].includes(date))return '';
  const title={holiday:'Comentari del festiu',vacation:'Comentari de vacances',other:'Comentari de l’absència'}[kind];
  return heading(title,p.name+' · '+fmt(date))+`<form class="person-day-comment-form" data-person-day-comment-form="true">
   <div class="field"><label for="person-day-comment">Comentari (opcional)</label><textarea id="person-day-comment" name="comment" rows="4" maxlength="${MAX_COMMENT_LENGTH}">${esc(item[commentField(kind)][date]??'')}</textarea></div>
   <div class="action-row"><button type="submit" class="primary-btn">Desa el comentari</button><button type="button" class="soft-btn" data-action="person-days-comment-cancel" ${identity(k,y)}>Cancel·la</button></div>
  </form>`;
 }
 function paintForm(s,k,date,label){
  const y=yearOf(date), item=get(s,k,y);
  const assigned=Object.keys(kinds).filter(kind=>item[dayLists[kind]].includes(date));
  const selected=assigned[0]??'none', canAddVacation=item.vacationAllowance===null||item.vacations.includes(date)||item.vacations.length<item.vacationAllowance;
  const choices={vacation:'Vacances',holiday:'Festiu',other:'Altres absències',none:'Res'};
  return heading('Edita el dia',label)+`<form class="person-paint-form person-day-comment-form" data-person-paint-form="true" novalidate>
   <fieldset class="person-paint-choices"><legend>Tipus de dia</legend>${Object.entries(choices).map(([kind,name])=>`<label class="option"><input type="radio" name="kind" value="${kind}" ${kind===selected?'checked':''} ${kind==='vacation'&&!canAddVacation?'disabled':''}>${kind==='none'?'':`<span class="legend-color" style="background:${window.personalTimeOff.color(s,k,kind)}" aria-hidden="true"></span>`}${name}</label>`).join('')}</fieldset>
   <p class="settings-note">${item.vacationAllowance===null?`Límit de vacances de ${y} pendent de definir.`:`${daysLabel(item.vacationAllowance-item.vacations.length)} de vacances per assignar el ${y}.`}</p>
   ${assigned.length>1?'<p class="settings-note">Aquest dia té més d’un tipus. En desar es conservarà el tipus seleccionat.</p>':''}
   ${item.vacationAllowance===null&&!item.vacations.includes(date)?`<div class="field person-paint-limit"><label for="person-paint-allowance">Dies de vacances anuals del ${y}</label><input id="person-paint-allowance" name="vacationAllowance" type="number" min="${item.vacations.length+1}" max="366" step="1" inputmode="numeric"></div>`:''}
   <div class="field person-paint-comment"><label for="person-paint-comment">Comentari (opcional)</label><textarea id="person-paint-comment" name="comment" rows="3" maxlength="${MAX_COMMENT_LENGTH}">${esc(selected==='none'?'':item[commentField(selected)][date]??'')}</textarea></div>
   <div class="action-row"><button type="submit" class="primary-btn">Desa el dia</button><button type="button" class="soft-btn" data-action="close-sheet">Cancel·la</button></div>
  </form>`;
 }
 function paintDay(s,k,date,fields,newId){
  if(k!==s.preferences.mePerson||!person(s,k)||!valid(date))return 'Tria primer qui ets';
  const kind=fields.get('kind'), comment=String(fields.get('comment')??''), y=yearOf(date);
  if(kind!=='none'&&!Object.hasOwn(kinds,kind))return 'Tria un tipus de dia';
  if(kind!=='none'&&comment.length>MAX_COMMENT_LENGTH)return `El comentari pot tenir fins a ${MAX_COMMENT_LENGTH} caràcters`;
  const current=data(s,k),item=get(s,k,y),assigned=Object.keys(kinds).filter(type=>item[dayLists[type]].includes(date));
  if(kind==='none'&&!assigned.length)return '';
  // Preparem els canvis en un estat temporal. Un error de saldo o de validació conserva el dia original.
  const staging={...s,preferences:{...s.preferences,visibleTimeOffPeople:[...(s.preferences.visibleTimeOffPeople??[])]},personTimeOff:{...s.personTimeOff,[k]:current}};
  let allowance=item.vacationAllowance;
  if(kind==='vacation'&&!item.vacations.includes(date)&&allowance===null){
   const raw=String(fields.get('vacationAllowance')??'').trim();allowance=Number(raw);
   if(!raw||!Number.isInteger(allowance)||allowance<=item.vacations.length||allowance>366)return `Indica un límit anual entre ${item.vacations.length+1} i 366 dies`;
  }
  if(!profile(s,k,y)||allowance!==item.vacationAllowance){
   const years=[...(current.years??[]).filter(p=>p.year!==y),{others:[],...profile(s,k,y),year:y,vacationAllowance:allowance}].sort((a,b)=>b.year-a.year);
   if(years.length>1000)return 'No es poden afegir més anys';
   staging.personTimeOff[k]={...current,years};
  }
  for(const type of assigned){
   if(type===kind)continue;
   const error=setDays(staging,k,y,type,item[dayLists[type]].filter(d=>d!==date),newId);
   if(error)return error;
  }
  if(kind!=='none'){
   if(!assigned.includes(kind)){
    const error=setDays(staging,k,y,kind,[...item[dayLists[kind]],date],newId);
    if(error)return error;
   }
   const error=saveComment(staging,k,y,kind,date,comment);
   if(error)return error;
  }
  commit(s,k,staging.personTimeOff[k]);
  return '';
 }
 function removeYear(s,k,y,newId){
  if(!person(s,k)||!yearOK(y)||!years(s,k).includes(y))return false;
  const current=data(s,k);commit(s,k,{...current,holidays:current.holidays.filter(d=>yearOf(d)!==y),vacations:replaceVacations(current,y,[],newId),years:(current.years??[]).filter(p=>p.year!==y)});return true;
 }
 const otherDates=(s,k)=>(data(s,k).years??[]).flatMap(p=>p.others);
 const isOther=(s,k,d)=>profile(s,k,yearOf(d))?.others.includes(d)??false;
 const identity=(k,y)=>`data-person="${esc(k)}" data-year="${y}"`;
 const heading=(title,subtitle)=>`<div class="sheet-heading"><div><h2 class="sheet-title">${esc(title)}</h2><p class="sheet-subtitle">${esc(subtitle)}</p></div><button type="button" class="sheet-close" data-action="close-sheet" aria-label="Tanca">×</button></div>`;
 function sections(s,k){
  const p=person(s,k);if(!p)return '';
  const list=years(s,k),colors=Object.entries(kinds).map(([kind,label])=>`<label class="personal-year-color"><input class="color-input" type="color" value="${window.personalTimeOff.color(s,k,kind)}" data-action="person-off-color" data-person="${esc(k)}" data-kind="${kind}" aria-label="Color de ${label.toLowerCase()} de ${esc(p.name)}">${label}</label>`).join('');
  const rows=list.map(y=>{
   const n=used(s,k,y),limit=profile(s,k,y)?.vacationAllowance,attrs=identity(k,y);
   return `<li class="person-list-row">
    <button type="button" class="person-list-open" data-action="person-year-open" ${attrs}><span class="person-list-name">${y}<small>${daysLabel(n)} de vacances${limit==null?' · límit pendent de definir':' · '+(limit-n)+' per assignar'}</small></span><span aria-hidden="true">›</span></button>
    <button type="button" class="danger-btn personal-year-delete" data-action="person-year-delete" ${attrs} aria-label="Elimina l’any ${y}" title="Elimina l’any ${y}">×</button>
   </li>`;
  }).join('');
  return (window.workSchedule?.listMarkup(s,k)??'')+`<div class="school-period"><div class="panel-header"><strong>Calendaris anuals</strong><button type="button" class="secondary-btn" data-action="person-year-add" data-person="${esc(k)}">+ Any</button></div>${rows?`<ol class="people-list" aria-label="Anys del calendari laboral, de més recent a més antic">${rows}</ol>`:'<p class="settings-note">Afegeix un any per gestionar festius, vacances i altres absències.</p>'}</div><div class="school-period"><strong>Colors del calendari</strong><div class="personal-year-colors">${colors}</div><p class="settings-note">S’apliquen als contorns de tots els anys.</p></div>`;
 }
 function daySection(key,year,kind,item,expanded){
  const label=kinds[kind], dates=item[dayLists[kind]], comments=item[commentField(kind)];
  const attrs=identity(key,year)+` data-kind="${kind}"`;
  const selectLabel=kind==='other'?'Tria altres absències':'Tria dies de '+label.toLowerCase();
  const list=dates.map(date=>{
   const comment=comments[date], dayLabel=fmt(date);
   return `<li class="person-list-row">
    <button type="button" class="person-list-open" data-action="person-days-comment" ${attrs} data-date="${date}"><span class="person-list-name">${dayLabel}<small class="person-day-comment">${comment?esc(comment):'Afegeix un comentari'}</small></span><span aria-hidden="true">›</span></button>
    <button type="button" class="delete-icon" data-action="person-days-remove" ${attrs} data-date="${date}" aria-label="Suprimeix ${dayLabel} de ${label.toLowerCase()}">×</button>
   </li>`;
  }).join('');
  return `<section class="school-period personal-day-section">
   <div class="panel-header"><strong>${label} (${dates.length})</strong><button type="button" class="secondary-btn" data-action="person-days-open" ${attrs} aria-label="${selectLabel}">Tria dies</button></div>
   ${dates.length?`<details class="personal-day-list" data-kind="${kind}"${expanded?' open':''}>
    <summary aria-label="Llista de dies de ${label.toLowerCase()}">Llista de dies</summary><ul class="people-list">${list}</ul>
   </details>`:''}
  </section>`;
 }
 function yearPage(s,k,y,expandedKind){
  const p=person(s,k);if(!p||!years(s,k).includes(y))return '';
  const item=get(s,k,y),assigned=item.vacations.length;
  const remaining=item.vacationAllowance===null?null:item.vacationAllowance-assigned;
  const balance=remaining===null
   ?`<strong>${daysLabel(assigned)} de vacances assignats</strong><p>Defineix el límit anual abans d’afegir-ne més.</p>`
   :`<strong>${daysLabel(remaining)} de vacances per assignar</strong><p>${assigned} ${assigned===1?'assignat':'assignats'} de ${daysLabel(item.vacationAllowance)} ${item.vacationAllowance===1?'anual':'anuals'}.</p>`;
  return heading(String(y),p.name)+`<div class="action-row"><button type="button" class="soft-btn" data-action="person-year-back" data-person="${esc(k)}">‹ Persona</button><button type="button" class="soft-btn" data-action="person-year-edit" ${identity(k,y)}>Edita l’any</button></div>
   <div class="personal-year-budget" role="status">${balance}<p class="settings-note">Cada dia marcat com a vacances compta un dia, també els caps de setmana.</p></div>
   ${Object.keys(kinds).map(kind=>daySection(k,y,kind,item,kind===expandedKind)).join('')}`;
 }
 function yearForm(s,k,y,today){
  const p=person(s,k);if(!p)return '';const old=y!==undefined,d=old?get(s,k,y):null;
  return heading(old?'Edita l’any':'Afegeix un any',p.name)+`<form data-person-year-form="true" data-person="${esc(k)}" ${old?`data-year="${y}"`:''}><div class="form-row"><div class="field"><label for="person-year-number">Any</label><input id="person-year-number" type="number" name="year" min="100" max="9999" step="1" value="${old?y:yearOf(today)}" ${old?'readonly':''} required></div><div class="field"><label for="person-year-allowance">Dies de vacances anuals</label><input id="person-year-allowance" type="number" name="vacationAllowance" min="0" max="366" step="1" value="${d?.vacationAllowance??''}" required></div></div><p class="settings-note">${old?daysLabel(used(s,k,y))+' de vacances ja assignats. ':''}Festius i «Altres absències» no consumeixen aquest límit.</p><div class="action-row"><button type="submit" class="primary-btn">Desa l’any</button><button type="button" class="soft-btn" data-action="person-year-cancel" ${identity(k,old?y:'')}>Cancel·la</button>${old?`<button type="button" class="danger-btn" data-action="person-year-delete" ${identity(k,y)}>Elimina l’any</button>`:''}</div></form>`;
 }
 const months=['gener','febrer','març','abril','maig','juny','juliol','agost','setembre','octubre','novembre','desembre'];
 function picker(s,draft){
  const p=person(s,draft.personKey);if(!p)return '';
  const {year:y,kind,dates}=draft,d=get(s,p.key,y),selected=new Set(dates),month=Number(draft.month.slice(5,7)),offset=(new Date(Date.UTC(y,month-1,1)).getUTCDay()+6)%7,count=new Date(Date.UTC(y,month,0)).getUTCDate(),remaining=d.vacationAllowance===null?null:d.vacationAllowance-dates.length;
  const cells=Array.from({length:offset},()=>'<span aria-hidden="true"></span>');
  for(let n=1;n<=count;n++){const date=draft.month+'-'+String(n).padStart(2,'0'),on=selected.has(date),blocked=kind==='vacation'&&!on&&(remaining===null||remaining<=0);cells.push(`<button type="button" class="school-date-cell ${on?'selected':''}" data-action="person-days-toggle" data-date="${date}" aria-label="${date}" aria-pressed="${on}" ${blocked?'disabled':''}>${n}</button>`);}
  return heading(kind==='other'?'Tria altres absències':'Tria dies de '+kinds[kind].toLowerCase(),p.name+' · '+y)+`<p class="settings-note">Marca o desmarca dies dels mesos d’aquest any.</p>${kind==='vacation'?`<p class="personal-year-budget" role="status">${remaining===null?'Defineix primer el límit anual. Pots treure dies ja assignats.':daysLabel(remaining)+' de vacances per assignar'} · ${daysLabel(dates.length)} ${dates.length===1?'marcat':'marcats'}</p>`:''}<div class="school-date-picker personal-holidays" style="--personal-holiday-color:${window.personalTimeOff.color(s,p.key,kind)}"><div class="school-date-nav"><button type="button" class="soft-btn" data-action="person-days-month" data-step="-1" aria-label="Mes anterior" ${month===1?'disabled':''}>‹</button><h3>${months[month-1]} ${y}</h3><button type="button" class="soft-btn" data-action="person-days-month" data-step="1" aria-label="Mes següent" ${month===12?'disabled':''}>›</button></div><div class="school-date-weekdays" aria-hidden="true">${['Dl','Dt','Dc','Dj','Dv','Ds','Dg'].map(d=>`<span>${d}</span>`).join('')}</div><div class="school-date-grid" role="group" aria-label="${months[month-1]} ${y}">${cells.join('')}</div></div><p class="school-date-count" role="status">${daysLabel(dates.length)} ${dates.length===1?'seleccionat':'seleccionats'}${kind==='other'?' · no descompten vacances':''}</p><div class="action-row"><button type="button" class="primary-btn" data-action="person-days-save">Desa els dies</button><button type="button" class="soft-btn" data-action="person-year-open" ${identity(p.key,y)}>Cancel·la</button></div>`;
 }
 function click(s,sheet,d,today,newId,confirm){
  const key=d.person??sheet?.personKey,y=d.year==null||d.year===''?sheet?.year:Number(d.year),action=d.action;
  if(!person(s,key))return null;
  if(action==='person-year-add')return {sheet:{type:'personYearForm',personKey:key}};
  if(action==='person-year-back')return {sheet:{type:'personDetails',personKey:key}};
  if(action==='person-year-cancel')return {sheet:yearOK(y)?{type:'personYear',personKey:key,year:y}:{type:'personDetails',personKey:key}};
  if(!yearOK(y)||!years(s,key).includes(y))return null;
  if(action==='person-year-open')return {sheet:{type:'personYear',personKey:key,year:y}};
  if(action==='person-year-edit')return {sheet:{type:'personYearForm',personKey:key,year:y}};
  if(action==='person-year-delete'){
   if(!confirm(`Vols eliminar el calendari de ${y} i tots els seus festius, dies de vacances, altres absències i comentaris?`))return null;
   return removeYear(s,key,y,newId)?{sheet:{type:'personDetails',personKey:key},changed:true,message:'Any eliminat'}:null;
  }
  if(action==='person-days-comment'){
   const kind=d.kind;
   if(!Object.hasOwn(kinds,kind)||!get(s,key,y)[dayLists[kind]].includes(d.date))return null;
   return {sheet:{type:'personDayComment',personKey:key,year:y,kind,date:d.date}};
  }
  if(action==='person-days-comment-cancel'&&sheet?.type==='personDayComment'){
   return {sheet:{type:'personYear',personKey:key,year:y,expandedKind:sheet.kind}};
  }
  if(action==='person-days-open'){
   const kind=d.kind;if(!Object.hasOwn(kinds,kind))return null;const item=get(s,key,y);
   return {sheet:{type:'personDays',personKey:key,year:y,kind,month:yearOf(today)===y?today.slice(0,7):stamp(y)+'-01',dates:[...item[dayLists[kind]]]}};
  }
  if(action==='person-days-remove'){
   if(!Object.hasOwn(kinds,d.kind))return null;const list=get(s,key,y)[dayLists[d.kind]];
   const error=setDays(s,key,y,d.kind,list.filter(date=>date!==d.date),newId);return error?{error}:{sheet:{type:'personYear',personKey:key,year:y,expandedKind:d.kind},changed:true,message:'Dia eliminat'};
  }
  if(sheet?.type!=='personDays')return null;
  if(action==='person-days-month'){
   const step=Number(d.step),month=Number(sheet.month.slice(5,7))+step;if(![-1,1].includes(step)||month<1||month>12)return null;
   return {sheet:{...sheet,month:stamp(y)+'-'+String(month).padStart(2,'0')}};
  }
  if(action==='person-days-toggle'){
   if(!valid(d.date)||yearOf(d.date)!==y)return null;
   const dates=sheet.dates.includes(d.date)?sheet.dates.filter(date=>date!==d.date):unique([...sheet.dates,d.date]),limit=get(s,key,y).vacationAllowance;
   if(sheet.kind==='vacation'&&dates.length>sheet.dates.length&&(limit===null||dates.length>limit))return {error:limit===null?'Defineix primer el límit anual de vacances':'No queden dies de vacances per assignar'};
   return {sheet:{...sheet,dates}};
  }
  if(action==='person-days-save'){
   const error=setDays(s,key,y,sheet.kind,sheet.dates,newId);return error?{error}:{sheet:{type:'personYear',personKey:key,year:y},changed:true,message:'Dies desats'};
  }
  return null;
 }
 window.personalYears={years,get,used,cleanYears,validate,saveYear,setDays,saveComment,commentForm,paintForm,paintDay,removeYear,otherDates,isOther,sections,yearPage,yearForm,picker,click};
})();
