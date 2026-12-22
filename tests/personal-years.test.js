import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function setup(){
 const ctx=vm.createContext({window:{},Date,Intl});for(const file of ['work-schedule.js','personal-time-off.js','personal-years.js','view-filters.js'])vm.runInContext(read(file),ctx);
 const key='guardian:g',state={children:[],guardians:[{id:'g',name:'Guiu <prova>',color:'#112233'},{id:'r',name:'Rebeca',color:'#445566'}],schools:[],personTimeOff:{},preferences:{mePerson:key,visibleTimeOffPeople:[],showPersonalHolidays:true,showPersonalVacations:true,showPersonalOthers:true,showWorkSchedules:true}};
 const api=ctx.window.personalYears,personal=ctx.window.personalTimeOff,work=ctx.window.workSchedule;let serial=0;const id=()=> 'new-'+(++serial),values=o=>new Map(Object.entries(o));
 const year=(y=2026,limit=22)=>api.saveYear(state,key,api.years(state,key).includes(y)?y:undefined,values({year:String(y),vacationAllowance:String(limit)}));
 const days=(kind,dates,y=2026)=>api.setDays(state,key,y,kind,dates,id);
 const click=(action,sheet,extra={})=>api.click(state,sheet,{action,person:key,...extra},'2026-12-22',id,()=>true);
 return {ctx,state,key,api,personal,work,id,values,year,days,click};
}
const oldLeave={id:'legacy',name:'Nadal <especial>',startDate:'2026-12-22',endDate:'2027-01-07'};
test('els anys antics es deriven sense mutar ni perdre vacances que travessen Cap d’Any',()=>{
 const s=setup();s.state.personTimeOff[s.key]={holidays:['2025-01-01'],vacations:[{...oldLeave}],vacationColor:'#126534'};const before=JSON.stringify(s.state);
 assert.deepEqual(plain(s.api.years(s.state,s.key)),[2027,2026,2025]);assert.equal(s.api.used(s.state,s.key,2026),10);assert.equal(s.api.used(s.state,s.key,2027),7);assert.equal(s.api.get(s.state,s.key,2026).vacationAllowance,null);
 assert.match(s.api.sections(s.state,s.key),/límit pendent de definir/);assert.equal(JSON.stringify(s.state),before);
 assert.deepEqual(plain(s.personal.clean(plain(s.state.personTimeOff),s.state.children,s.state.guardians)),plain(s.state.personTimeOff));
});
test('crear i editar anys valida quotes, duplicats i saldo de forma atòmica',()=>{
 const s=setup();for(const fields of [{year:'2026',vacationAllowance:''},{year:'2026',vacationAllowance:'1.5'},{year:'10000',vacationAllowance:'22'},{year:'2026',vacationAllowance:'-1'},{year:'2026',vacationAllowance:'367'}])assert.ok(s.api.saveYear(s.state,s.key,undefined,s.values(fields)));
 assert.deepEqual(s.state.personTimeOff,{});assert.equal(s.year(2026,0),'');assert.ok(s.api.saveYear(s.state,s.key,undefined,s.values({year:'2026',vacationAllowance:'22'})));
 assert.ok(s.days('vacation',['2026-11-02']));assert.ok(s.api.saveYear(s.state,s.key,2026,s.values({year:'2027',vacationAllowance:'22'})));
 assert.equal(s.year(2026,2),'');assert.equal(s.days('vacation',['2026-11-02','2026-11-03']),'');const before=JSON.stringify(s.state);assert.ok(s.year(2026,1));assert.equal(JSON.stringify(s.state),before);
});
test('cada dia marcat compta un dia, també caps de setmana, i no es compten duplicats',()=>{
 const s=setup();s.year(2026,2);assert.equal(s.days('vacation',['2026-11-07','2026-11-07','2026-11-08']),'');assert.equal(s.api.used(s.state,s.key,2026),2);
 const before=JSON.stringify(s.state);assert.ok(s.days('vacation',['2026-11-07','2026-11-08','2026-11-09']));assert.equal(JSON.stringify(s.state),before);
 assert.equal(s.days('vacation',['2026-11-07']),'');s.state.personTimeOff[s.key].vacations.push({id:'overlap',name:'Coincident',startDate:'2026-11-07',endDate:'2026-11-07'});assert.equal(s.api.used(s.state,s.key,2026),1);
});
test('festius i altres no consumeixen vacances i es validen any, dates i anys de traspàs',()=>{
 const s=setup();s.year(2026,1);s.year(2027,3);s.days('vacation',['2026-11-02']);assert.equal(s.days('other',['2026-11-03','2026-11-04']),'');assert.equal(s.days('holiday',['2026-11-05']),'');
 assert.equal(s.api.used(s.state,s.key,2026),1);assert.deepEqual(plain(s.api.get(s.state,s.key,2027).others),[]);
 const before=JSON.stringify(s.state);assert.ok(s.days('other',['2027-01-01']));assert.ok(s.days('holiday',['2026-02-30']));assert.equal(JSON.stringify(s.state),before);
 s.year(2028,2);assert.equal(s.days('vacation',['2028-02-29'],2028),'');assert.ok(s.days('vacation',['2027-02-29'],2027));
});
test('editar un any conserva vacances, noms i ids dels altres anys',()=>{
 const s=setup();s.state.personTimeOff[s.key]={holidays:['2027-01-01'],vacations:[{...oldLeave}]};s.year(2026,10);s.year(2027,7);
 assert.equal(s.days('vacation',['2026-12-22','2026-12-24']),'');const current=s.state.personTimeOff[s.key];
 assert.ok(current.vacations.every(p=>p.name===oldLeave.name));assert.equal(current.vacations.find(p=>p.startDate==='2026-12-22').id,'legacy');assert.equal(s.api.used(s.state,s.key,2027),7);assert.equal(s.api.used(s.state,s.key,2026),2);assert.deepEqual(current.holidays,['2027-01-01']);assert.equal(new Set(current.vacations.map(p=>p.id)).size,current.vacations.length);
});
test('sense quota es poden reduir dies antics però no afegir-ne fins a definir-la',()=>{
 const s=setup();s.state.personTimeOff[s.key]={holidays:[],vacations:[{...oldLeave}]};const before=JSON.stringify(s.state);
 assert.ok(s.days('vacation',['2026-12-21','2026-12-22']));assert.equal(JSON.stringify(s.state),before);assert.equal(s.days('vacation',['2026-12-22']),'');assert.equal(s.api.get(s.state,s.key,2026).vacationAllowance,null);assert.equal(s.api.used(s.state,s.key,2027),7);
 assert.equal(s.year(2026,2),'');assert.equal(s.days('vacation',['2026-12-21','2026-12-22']),'');
});
test('el selector no surt de l’any, bloqueja vacances sense saldo i permet desmarcar',()=>{
 const s=setup();s.year(2026,1);let draft=s.click('person-days-open',null,{year:'2026',kind:'vacation'}).sheet;assert.equal(draft.month,'2026-12');assert.equal(s.click('person-days-month',draft,{step:'1'}),null);
 draft={...draft,month:'2026-01'};assert.equal(s.click('person-days-month',draft,{step:'-1'}),null);assert.equal(s.click('person-days-toggle',draft,{date:'2027-01-01'}),null);
 draft=s.click('person-days-toggle',draft,{date:'2026-01-03'}).sheet;assert.match(s.api.picker(s.state,draft),/0 dies de vacances per assignar/);assert.match(s.api.picker(s.state,draft),/data-date="2026-01-04"[^>]+disabled/);assert.doesNotMatch(s.api.picker(s.state,draft).match(/<button[^>]+data-date="2026-01-03"[^>]*>/)[0],/disabled/);
 assert.ok(s.click('person-days-toggle',draft,{date:'2026-01-04'}).error);assert.equal(s.api.used(s.state,s.key,2026),0);assert.equal(s.click('person-days-save',draft).changed,true);assert.equal(s.api.used(s.state,s.key,2026),1);assert.equal(s.click('person-days-toggle',draft,{date:'2026-01-03'}).sheet.dates.length,0);
});
test('el límit es revalida en desar i també a través de l’API antiga de períodes',()=>{
 const s=setup();s.year(2026,1);const draft={type:'personDays',personKey:s.key,year:2026,kind:'vacation',month:'2026-11',dates:['2026-11-02','2026-11-03']},before=JSON.stringify(s.state);
 assert.ok(s.click('person-days-save',draft).error);assert.equal(JSON.stringify(s.state),before);assert.ok(s.personal.saveVacation(s.state,s.key,'',s.values({name:'Període antic',startDate:'2026-11-01',endDate:'2026-11-05'}),s.id));assert.equal(JSON.stringify(s.state),before);
});
test('JSON conserva anys, dies, quotes i colors i rebutja dades incoherents sense mutar',()=>{
 const s=setup();s.year(2026,2);s.days('vacation',['2026-11-02']);s.days('other',['2026-11-03']);s.personal.setColor(s.state,s.key,'other','#8855aa');const raw=plain(s.state.personTimeOff);
 assert.deepEqual(plain(s.personal.clean(raw,s.state.children,s.state.guardians)),raw);
 for(const changed of [{year:2027},{vacationAllowance:0},{vacationAllowance:-1},{others:['2026-02-30']},{year:'2026'},{others:['2027-01-01']}]){const bad=plain(raw);Object.assign(bad[s.key].years[0],changed);assert.throws(()=>s.personal.clean(bad,s.state.children,s.state.guardians));}
 assert.throws(()=>s.api.cleanYears([{year:2026,vacationAllowance:2,others:[]},{year:2026,vacationAllowance:2,others:[]}]));assert.deepEqual(plain(s.state.personTimeOff),raw);
});
test('eliminar un any conserva els altres anys i els horaris de feina',()=>{
 const s=setup();s.state.personTimeOff[s.key]={holidays:['2026-01-01','2027-01-01'],vacations:[{...oldLeave}],workRotations:[]};s.year(2026,10);s.year(2027,7);s.days('other',['2026-11-02']);s.days('other',['2027-01-02'],2027);
 const button={action:'person-year-delete',person:s.key,year:'2026'};
 const detail={type:'personDetails',personKey:s.key};
 const before=JSON.stringify(s.state);let confirmation='';
 assert.equal(s.api.click(s.state,detail,button,'2026-12-22',s.id,message=>{confirmation=message;return false;}),null);
 assert.match(confirmation,/calendari de 2026/);assert.equal(JSON.stringify(s.state),before);
 assert.deepEqual(plain(s.api.click(s.state,detail,button,'2026-12-22',s.id,()=>true).sheet),detail);assert.deepEqual(plain(s.api.years(s.state,s.key)),[2027]);assert.equal(s.api.used(s.state,s.key,2027),7);assert.deepEqual(plain(s.state.personTimeOff[s.key].holidays),['2027-01-01']);assert.deepEqual(plain(s.api.get(s.state,s.key,2027).others),['2027-01-02']);assert.deepEqual(s.state.personTimeOff[s.key].workRotations,[]);
});
test('altres anul·la feina i té contorns i filtre propis sense descomptar vacances',()=>{
 const s=setup();s.year(2026,1);const work=s.work.draft(s.state,s.key,undefined,'2026-01-01');for(let i=0;i<5;i++)work.days[i]=[{startTime:'09:00',endTime:'17:00'}];assert.equal(s.work.save(s.state,s.key,work,s.id),'');s.days('other',['2026-11-02']);
 assert.equal(s.work.absence(s.state,s.key,'2026-11-02'),'Altres absències');assert.equal(s.work.slots(s.state,s.key,'2026-11-02').length,0);assert.equal(s.work.scheduledSlots(s.state,s.key,'2026-11-02').length,1);assert.equal(s.work.isDayOff(s.state,'2026-11-02'),true);assert.equal(s.api.used(s.state,s.key,2026),0);
 const marks=s.personal.marks(s.personal.visibleEntries(s.state),'2026-11-02','2026-11-01','2026-11-30');assert.equal(marks.items[0].kind,'other');assert.match(marks.label,/Altres absències de/);assert.match(marks.html,/data-personal-kind="other"/);assert.match(s.personal.legendMarkup(s.state),/Altres absències/);
 s.state.preferences.showPersonalOthers=false;assert.equal(s.personal.visibleEntries(s.state).length,0);assert.equal(s.work.slots(s.state,s.key,'2026-11-02').length,0);
});
test('llista d’anys inversa i tres selectors de dies amb saldo visible i contingut escapat',()=>{
 const s=setup();s.year(2026,2);s.year(2027,3);s.days('vacation',['2026-11-02']);const html=s.personal.sections(s.state,s.key);assert.ok(html.indexOf('data-year="2027"')<html.indexOf('data-year="2026"'));assert.doesNotMatch(html,/person-vacation-add|person-holidays"/);assert.match(html,/data-action="person-year-add"/);
 assert.deepEqual([...html.matchAll(/data-action="person-year-delete"[^>]+aria-label="Elimina l’any (\d+)"/g)].map(match=>match[1]),['2027','2026']);
 const page=s.api.yearPage(s.state,s.key,2026);assert.equal((page.match(/data-action="person-days-open"/g)||[]).length,3);assert.match(page,/1 dia de vacances per assignar/);assert.match(page,/Guiu &lt;prova&gt;/);assert.match(page,/Altres absències/);assert.match(s.api.yearForm(s.state,s.key,2026,'2026-12-22'),/name="year"[^>]+readonly/);
 const before=JSON.stringify(s.state);assert.equal(s.api.saveYear(s.state,'child:g',undefined,s.values({year:'2026',vacationAllowance:'22'})),'Persona no disponible');assert.equal(JSON.stringify(s.state),before);
});
test('l’app integra la gestió anual i el filtre d’altres a la PWA',()=>{
 const app=read('app.js'),version=JSON.parse(read('package.json')).version;for(const file of ['index.html','sw.js'])assert.ok(read(file).includes('personal-years.js?v='+version));assert.match(app,/form.dataset.personYearForm/);assert.match(app,/personalYears\.saveYear/);assert.match(read('view-filters.js'),/showPersonalOthers:true/);
});

test('la integració real obre un any, desa la quota, selecciona dies i torna al detall anual',()=>{
 const s=setup(),app=read('app.js'),section=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert.ok(i>=0&&j>i,a);return app.slice(i,j);};
 const messages=[];Object.assign(s.ctx,{state:s.state,sheet:null,tab:'people',calendarView:'month',personalTimeOff:s.personal,localDate:()=> '2026-12-22',newId:s.id,render:()=>{},update:()=>{},notify:m=>messages.push(m),confirm:()=>true,FormData:class{constructor(form){return new Map(Object.entries(form.fields));}}});
 vm.runInContext(section('function clickAction(button)',"document.addEventListener('click'"),s.ctx);
 vm.runInContext('function submitYear(form,event){'+section('if (form.dataset.personYearForm)', 'if (form.dataset.personVacationForm)')+'}',s.ctx);
 const click=(action,extra={})=>s.ctx.clickAction({dataset:{action,person:s.key,...extra}});
 click('person-year-add');assert.equal(s.ctx.sheet.type,'personYearForm');
 s.ctx.submitYear({dataset:{personYearForm:'true',person:s.key},fields:{year:'2027',vacationAllowance:'2'}},{preventDefault(){}});assert.deepEqual(plain(s.ctx.sheet),{type:'personYear',personKey:s.key,year:2027});
 click('person-days-open',{year:'2027',kind:'vacation'});assert.equal(s.ctx.sheet.month,'2027-01');click('person-days-toggle',{date:'2027-01-02'});click('person-days-toggle',{date:'2027-01-03'});assert.equal(s.api.used(s.state,s.key,2027),0);
 click('person-days-toggle',{date:'2027-01-04'});assert.match(messages.at(-1),/No queden/);assert.equal(s.ctx.sheet.dates.length,2);
 click('person-days-save');assert.equal(s.ctx.sheet.type,'personYear');assert.equal(s.api.used(s.state,s.key,2027),2);
 click('person-days-open',{year:'2027',kind:'other'});click('person-days-toggle',{date:'2027-01-04'});click('person-year-open',{year:'2027'});assert.deepEqual(plain(s.api.get(s.state,s.key,2027).others),[],'cancel·lar no desa l’esborrany');
 click('person-days-open',{year:'2027',kind:'other'});click('person-days-toggle',{date:'2027-01-04'});click('person-days-save');assert.equal(s.api.used(s.state,s.key,2027),2);assert.deepEqual(plain(s.api.get(s.state,s.key,2027).others),['2027-01-04']);
});

test('els comentaris s’assignen a un dia concret de vacances i es conserven en editar l’any i en JSON',()=>{
 const s=setup();s.year(2026,1);s.year(2027,3);s.days('vacation',['2026-12-31']);s.days('vacation',['2027-01-01'],2027);
 assert.equal(s.api.saveComment(s.state,s.key,2026,'vacation','2026-12-31','  <viatge>\nConfirmat  '),'');
 assert.equal(s.api.saveComment(s.state,s.key,2027,'vacation','2027-01-01','Tornada'),'');
 assert.equal(s.api.used(s.state,s.key,2026),1);assert.equal(s.api.used(s.state,s.key,2027),1);
 assert.equal(s.year(2026,1),'');assert.equal(s.days('holiday',['2026-12-25']),'');
 const stored=plain(s.state.personTimeOff);assert.deepEqual(plain(s.personal.clean(stored,s.state.children,s.state.guardians)),stored);
 assert.match(s.api.yearPage(s.state,s.key,2026),/&lt;viatge&gt;\nConfirmat/);
 assert.match(s.api.commentForm(s.state,s.key,2026,'vacation','2026-12-31'),/textarea[^>]*name="comment"[^>]*>&lt;viatge&gt;/);
 assert.equal(s.click('person-days-comment',null,{year:'2026',kind:'vacation',date:'2026-12-31'}).sheet.type,'personDayComment');
 assert.ok(s.api.saveComment(s.state,s.key,2026,'vacation','2026-12-30','Sense vacances'));
 assert.ok(s.api.saveComment(s.state,s.key,2026,'vacation','2027-01-01','Any incorrecte'));
 assert.ok(s.api.saveComment(s.state,s.key,2026,'vacation','2026-12-31','a'.repeat(501)));
 assert.deepEqual(plain(s.state.personTimeOff),stored);
 assert.equal(s.api.saveComment(s.state,s.key,2026,'vacation','2026-12-31',''),'');
 assert.deepEqual(plain(s.api.get(s.state,s.key,2026).vacationComments),{});
 assert.equal(s.api.saveComment(s.state,s.key,2026,'vacation','2026-12-31','Canviat'),'');s.days('vacation',[]);
 assert.deepEqual(plain(s.api.get(s.state,s.key,2026).vacationComments),{});
 assert.deepEqual(plain(s.api.get(s.state,s.key,2027).vacationComments),{'2027-01-01':'Tornada'});
});

test('les altres absències es marquen en violeta encara que no hi hagi horari o siguin en cap de setmana',()=>{
 const s=setup();s.year(2026,1);s.days('other',['2026-11-07']);
 const entries=s.personal.calendarEntries(s.state,2026,'2026-11-01','2026-11-30');
 const marks=s.personal.marks(entries,'2026-11-07','2026-11-01','2026-11-30');
 assert.equal(marks.items[0].kind,'other');assert.equal(marks.items[0].color,'#8e55aa');
 s.state.preferences.showPersonalOthers=false;assert.equal(s.personal.visibleEntries(s.state).length,0);
});

test('la mateixa data pot tenir un comentari independent per categoria i es conserven en JSON',()=>{
 const s=setup(),date='2026-06-02';s.year(2026,1);
 for(const kind of ['holiday','vacation','other']){
  assert.equal(s.days(kind,[date]),'');
  assert.equal(s.api.saveComment(s.state,s.key,2026,kind,date,'Nota '+kind),'');
  assert.match(s.api.commentForm(s.state,s.key,2026,kind,date),new RegExp('>Nota '+kind+'</textarea>'));
 }
 assert.equal(s.api.used(s.state,s.key,2026),1);
 const stored=plain(s.state.personTimeOff);
 assert.deepEqual(plain(s.personal.clean(stored,s.state.children,s.state.guardians)),stored);
 const invalid=plain(stored);invalid[s.key].years[0].otherComments={'2027-01-01':'Any incorrecte'};
 assert.throws(()=>s.personal.clean(invalid,s.state.children,s.state.guardians),/Comentari/);
 assert.equal(s.days('holiday',[]),'');
 const year=s.api.get(s.state,s.key,2026);
 assert.deepEqual(plain(year.holidayComments),{});
 assert.equal(year.vacationComments[date],'Nota vacation');assert.equal(year.otherComments[date],'Nota other');
 assert.ok(s.api.saveComment(s.state,s.key,2026,'holiday',date,'Sense festiu'));
});

test('les llistes de cada categoria són plegades en obrir l’any i es reobre la del comentari editat',()=>{
 const s=setup(),date='2026-06-02';s.year(2026,1);
 for(const kind of ['holiday','vacation','other'])s.days(kind,[date]);
 const page=s.api.yearPage(s.state,s.key,2026);
 for(const kind of ['holiday','vacation','other']){
  assert.match(page,new RegExp(`<details class="personal-day-list" data-kind="${kind}">\\s*<summary`));
 }
 assert.equal((page.match(/<summary/g)||[]).length,3);
 const draft=s.click('person-days-comment',null,{year:'2026',kind:'other',date}).sheet;
 const cancel=s.click('person-days-comment-cancel',draft).sheet;
 assert.equal(cancel.expandedKind,'other');
 const restored=s.api.yearPage(s.state,s.key,cancel.year,cancel.expandedKind);
 assert.deepEqual([...restored.matchAll(/<details class="personal-day-list" data-kind="([^"]+)" open>/g)].map(m=>m[1]),['other']);
 const app=read('app.js'),a=app.indexOf('if (form.dataset.personDayCommentForm)'),b=app.indexOf('if (form.dataset.personYearForm)',a);
 Object.assign(s.ctx,{state:s.state,sheet:draft,notify:()=>{},update:()=>{},FormData:class{get(){return 'Comentari desat';}}});
 vm.runInContext('function submitComment(form,event){'+app.slice(a,b)+'}',s.ctx);
 s.ctx.submitComment({dataset:{personDayCommentForm:'true'}},{preventDefault(){}});
 assert.equal(s.ctx.sheet.expandedKind,'other');
 assert.equal(s.api.get(s.state,s.key,2026).otherComments[date],'Comentari desat');
 assert.equal(s.api.get(s.state,s.key,2026).vacationComments[date],undefined);
});

test('pintar un dia només edita la persona identificada i comparteix el saldo anual',()=>{
 const s=setup(),day='2026-12-19',next='2026-12-20';
 const paint=(date,kind,fields={},key=s.key)=>s.api.paintDay(s.state,key,date,s.values({kind,...fields}),s.id);
 assert.ok(paint(day,'holiday',{},'guardian:r'));
 assert.ok(paint(day,'vacation'));
 assert.deepEqual(s.state.personTimeOff,{});
 assert.equal(paint(day,'vacation',{vacationAllowance:'1',comment:'Cap de setmana'}),'');
 assert.equal(s.api.used(s.state,s.key,2026),1);
 assert.equal(s.api.get(s.state,s.key,2026).vacationComments[day],'Cap de setmana');
 assert.equal(paint(next,'holiday',{comment:'Festiu local'}),'');
 const before=JSON.stringify(s.state);
 assert.match(paint(next,'vacation'),/màxim anual/);
 assert.equal(JSON.stringify(s.state),before);
 assert.match(s.api.paintForm(s.state,s.key,next,'Diumenge'),/value="vacation"[^>]+disabled/);
 assert.equal(paint(day,'other',{comment:'Nota nova'}),'');
 assert.equal(s.api.used(s.state,s.key,2026),0);
 assert.equal(s.api.get(s.state,s.key,2026).otherComments[day],'Nota nova');
 assert.equal(s.api.get(s.state,s.key,2026).vacationComments[day],undefined);
 assert.equal(paint(day,'none'),'');
 assert.equal(s.api.get(s.state,s.key,2026).otherComments[day],undefined);
 assert.equal(s.api.get(s.state,s.key,2026).holidayComments[next],'Festiu local');
 assert.equal(paint('2027-01-02','vacation',{vacationAllowance:'3'}),'');
 assert.equal(s.api.get(s.state,s.key,2027).vacationAllowance,3);
 assert.equal(s.api.get(s.state,s.key,2026).vacationAllowance,1);
 assert.deepEqual(plain(s.personal.clean(plain(s.state.personTimeOff),s.state.children,s.state.guardians)),plain(s.state.personTimeOff));
});
