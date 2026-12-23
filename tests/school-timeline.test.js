import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ui=readFileSync(new URL('../school-timeline.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const context={window:{}};
vm.runInNewContext(ui,context);
const {collect,range,render}=context.window.schoolCalendarUI;
const children=[{id:'elna',name:'Elna'},{id:'blai',name:'Blai'}];
const group={childIds:['elna','blai']};
const school={id:'escola',name:'Escola',color:'#74c6a3',years:[{startDate:'2026-09-01',endDate:'2027-06-30',holidays:['2026-11-03'],groups:[group]}]};
const getSessions=(_s,_y,_g,id,_d)=>id==='elna'
 ? [{id:'s1',startTime:'08:30',endTime:'09:30',kind:'classe',label:'Matemàtiques'},
    {id:'s2',startTime:'10:30',endTime:'12:00',kind:'pati',label:''}]
 : [{id:'s3',startTime:'09:00',endTime:'10:00',kind:'menjador',label:''}];
test('només activitats reals dels centres activats i per fill',()=>{
 const activities=collect('2026-11-02',children,[school],['escola'],getSessions);
 assert.equal(activities.length,3);
 assert.equal(collect('2026-11-02',children,[school],[],getSessions).length,0);
 assert.equal(collect('2026-11-03',children,[school],['escola'],getSessions).length,0);
 assert.equal(collect('2027-07-01',children,[school],['escola'],getSessions).length,0);
});
test('la cronologia manté els minuts i el mateix origen setmanal',()=>{
 const activities=collect('2026-11-02',children,[school],['escola'],getSessions);
 assert.deepEqual(Array.from(range(activities)),[480,720]);
 const output=render('2026-11-02','2 de novembre',children,activities);
 assert.match(output,/top:27px;height:54px/); // 08:30, 60 minuts
 assert.match(output,/top:135px;height:81px/); // 10:30, 90 minuts
 assert.match(output,/08:30–09:30/);
 assert.match(output,/Matemàtiques/);
 assert.match(output,/school-timeline-details/);
 const shared=render('2026-11-02','2 de novembre',children,activities,[420,780]);
 assert.match(shared,/top:81px;height:54px/); // 08:30 respecte 07:00
});
test('evita HTML maliciós procedent de descripcions',()=>{
 const a=collect('2026-11-02',children,[school],['escola'],getSessions);
 a[0].description='<script>alert(1)</script>';
 const out=render('2026-11-02','2 de novembre',children,a);
 assert.doesNotMatch(out,/<script>/);
 assert.match(out,/&lt;script&gt;/);
});
test('els recursos s’inclouen a la PWA i el JS d’inici',()=>{
 assert.match(html,/school-timeline\.js\?v=0\.35\.0/);
 assert.match(sw,/school-timeline\.js\?v=0\.35\.0/);
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/schoolCalendarUI\?\.render/);
 assert.match(app,/dayTimelineUI\.renderWeek/);
 assert.match(app,/snapshot\.activities\.length/);
});

test('migra les associacions antigues als cursos i mostra cada fill al seu centre',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const block=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
 const clean=new Function(block('const SESSION_KINDS','const BANDS')+block('function localDate(', 'function emptyState(')+block('const SCHOOL_PALETTE', 'function cleanState(')+'return cleanSchools')();
 const next={id:'27-28',startDate:'2027-09-01',endDate:'2028-06-30',holidays:[],groups:[]};
 const past={...school.years[0],id:'26-27',groups:[{id:'comu',name:'Grup comú',childIds:['elna','blai'],weeklySchedule:[]}]};
 const old={...school,childIds:['elna','blai'],years:[past,next]};
 const moved={...school,id:'nou-centre',name:'Centre nou',color:'#f9a65a',years:[{...next,groups:[{id:'nou-grup',name:'Grup nou',childIds:['elna'],weeklySchedule:[]}]}]};
 const raw=[old,moved],before=JSON.stringify(raw),date='2027-09-08';
 const schools=clean(raw,children);
 assert.equal(JSON.stringify(raw),before);
 assert.ok(schools.every(s=>!Object.hasOwn(s,'childIds')));
 assert.deepEqual(schools[0].years[1].childIds,['blai']);
 assert.deepEqual(JSON.parse(JSON.stringify(clean(schools,children))),JSON.parse(JSON.stringify(schools)));
 const sessions=s=>[{id:'jornada',startTime:s.id===old.id?'09:00':'08:00',endTime:s.id===old.id?'16:30':'14:30'}];
 const events=(date,visible)=>collect(date,children,schools,visible,sessions);
 const assignments=(date,visible)=>Array.from(events(date,visible),a=>[a.childId,a.schoolId]);
 assert.deepEqual(assignments('2026-11-02',['escola','nou-centre']),[['blai','escola'],['elna','escola']]);
 assert.deepEqual(assignments(date,['escola','nou-centre']),[['elna','nou-centre'],['blai','escola']]);
 assert.deepEqual(assignments(date,['escola']),[['blai','escola']],'Ocultar el centre nou no ha de recuperar l’antic');
 vm.runInNewContext(readFileSync(new URL('../day-timeline.js',import.meta.url),'utf8'),context);
 const week=date=>context.window.dayTimelineUI.renderWeek(date,[{date,label:date,activities:events(date,['escola','nou-centre']),nightSegments:{}}],children,50);
 assert.match(week('2026-11-02'),/day-school-block day-shared-block/);
 assert.doesNotMatch(week(date),/day-school-block day-shared-block/);
 schools[1].years[0].holidays=[date];
 assert.deepEqual(assignments(date,['escola','nou-centre']),[['blai','escola']],'Un festiu al centre nou no és lectiu al centre antic');
});
