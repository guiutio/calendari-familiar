import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const sandbox={window:{}};
for(const file of ['featured-events.js','day-timeline.js'])vm.runInNewContext(read(file),sandbox);
const {featuredEvents:events,dayTimelineUI:timeline}=sandbox.window;
const fields=values=>new Map(Object.entries(values));
const timed={name:'Cursa',notes:'Arribada <b>10:00</b>',color:'#c38644',startDate:'2026-12-23',endDate:'2026-12-23',startTime:'16:00',endTime:'16:00'};
const plain=value=>JSON.parse(JSON.stringify(value));

test('alta, edició i eliminació sense fills, amb importació d’esdeveniments i còpies antigues',()=>{
 const state={children:[]};
 assert.deepEqual(plain(events.clean(undefined)),[]);
 assert.equal(events.save(state,'',fields(timed),()=> 'cursa'),'');
 assert.equal(state.featuredEvents[0].startTime,state.featuredEvents[0].endTime);
 const before=JSON.stringify(state);
 assert.match(events.save(state,'cursa',fields({...timed,endTime:'15:00'})),/posterior/);
 assert.equal(JSON.stringify(state),before);
 assert.equal(events.save(state,'cursa',fields({...timed,allDay:'on',endDate:'2026-12-24'})),'');
 assert.equal(state.featuredEvents[0].startTime,undefined);
 assert.deepEqual(plain(events.clean(plain(state.featuredEvents))),plain(state.featuredEvents));
 assert.throws(()=>events.clean([{...state.featuredEvents[0],startDate:'2027-02-29'}]));
 assert.throws(()=>events.clean([{...state.featuredEvents[0],color:'#fffff0;style'}]));
 assert.equal(events.remove(state,'cursa'),true);
 assert.equal(events.remove(state,'cursa'),false);
});

test('segmentació d’un viatge amb hores, final a mitjanit, instant i tot el dia',()=>{
 const state={};
 const start='2026-12-23',last='2026-12-26';
 const save=(id,change)=>assert.equal(events.save(state,'',fields({...timed,...change}),()=>id),'');
 save('viatge',{startTime:'18:00',endDate:'2026-12-25',endTime:'07:00'});
 save('mitjanit',{endDate:'2026-12-24',endTime:'00:00'});
 save('instant',{startTime:'22:00',endTime:'22:00'});
 save('festa',{allDay:'on',startDate:'2026-12-25',endDate:last});
 const days=events.index(state.featuredEvents,start,last);
 const spans=date=>Array.from(days.get(date),({event,start,end})=>[event.id,start,end]);
 assert.deepEqual(spans(start),[['mitjanit',960,1440],['viatge',1080,1440],['instant',1320,1320]]);
 assert.deepEqual(spans('2026-12-24'),[['viatge',0,1440]]);
 assert.deepEqual(spans('2026-12-25'),[['festa',0,1440],['viatge',0,420]]);
 assert.deepEqual(spans(last),[['festa',0,1440]]);
 assert.match(events.marks(days.get(last)).html,/--featured-top:0%;--featured-size:100%/);
 assert.match(events.marks(days.get(start)).html,/--featured-top:75%;--featured-size:25%/);
});

test('la setmana afegeix una columna només al dia amb esdeveniments, sense barrejar els fills',()=>{
 const date=timed.startDate,other='2026-12-24';
 const state={};
 events.save(state,'',fields(timed),()=> 'cursa');
 events.save(state,'',fields({...timed,name:'Festa',allDay:'on'}),()=> 'festa');
 const indexed=events.index(state.featuredEvents,date,other);
 const days=[date,other].map(date=>({date,label:date,activities:[],nightSegments:{},featuredEvents:indexed.get(date)}));
 const week=timeline.renderWeek(date,days,[{id:'a',name:'A'}]);
 assert.match(week,/class="week-date-columns has-featured-events" data-date="2026-12-23"/);
 assert.match(week,/class="week-date-columns" data-date="2026-12-24"/);
 assert.match(week,/class="featured-week-all-day".*data-event="festa"/);
 assert.match(week,/class="day-time-column featured-week-column".*data-event="cursa"/);
 assert.doesNotMatch(week,/<b>10:00<\/b>/);
 assert.match(timeline.renderWeek(date,days,[]),/week-date-columns has-featured-events featured-only/);
});

test('l’edició amaga i desactiva les hores quan l’esdeveniment és de tot el dia',()=>{
 const date=timed.startDate;
 const draft=events.form(undefined,date,'16:00');
 assert.match(draft,/name="startTime" value="16:00"/);
 assert.match(draft,/name="endTime" value="16:00"/);
 const full=events.form({...timed,allDay:true},date,'16:00');
 assert.equal((full.match(/data-featured-time hidden/g)||[]).length,2);
 assert.equal((full.match(/type="time"[^>]+ disabled/g)||[]).length,2);
 assert.match(full,/Arribada &lt;b&gt;10:00&lt;\/b&gt;/);
});
