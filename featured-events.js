/* Esdeveniments del calendari familiar, independents dels fills. */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const validDate = date => typeof date==='string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) &&
    date>='0100-01-01' && Number.isFinite(Date.parse(date+'T00:00:00Z')) && new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
  const validTime = time => typeof time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const minutes = time => Number(time.slice(0,2))*60+Number(time.slice(3));
  const dayMinutes = 1440;
  const nextDate = date => new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const timeLabel = minute => String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
  const maxEvents = 5000;
  const maxName = 120;
  const maxNotes = 2000;
  const defaultColor = '#b25422';

  function validate(event){
    if(!event||typeof event.name!=='string'||!event.name.trim()||event.name.length>maxName)return 'Indica un nom per a l’esdeveniment';
    if(typeof event.notes!=='string'||event.notes.length>maxNotes)return 'Les notes poden tenir fins a '+maxNotes+' caràcters';
    if(typeof event.color!=='string'||!/^#[0-9a-f]{6}$/i.test(event.color))return 'Tria un color vàlid';
    if(typeof event.allDay!=='boolean'||!validDate(event.startDate)||!validDate(event.endDate))return 'Indica les dates d’inici i de fi';
    if(!event.allDay&&(!validTime(event.startTime)||!validTime(event.endTime)))return 'Indica les hores d’inici i de fi';
    if(event.endDate<event.startDate||!event.allDay&&event.endDate===event.startDate&&event.endTime<event.startTime)return 'La fi ha de ser igual o posterior a l’inici';
    return '';
  }

  function record(event){
    const {id,name,notes,color,allDay,startDate,endDate,startTime,endTime}=event;
    return {id,name:name.trim(),notes:notes.trim(),color:color.toLowerCase(),allDay,startDate,endDate,...(allDay?{}:{startTime,endTime})};
  }

  function clean(raw){
    if(raw===undefined)return [];
    if(!Array.isArray(raw)||raw.length>maxEvents)throw Error('La còpia conté esdeveniments incorrectes');
    const ids=new Set();
    return raw.map(event=>{
      const error=validate(event);
      if(error)throw Error(error);
      if(typeof event.id!=='string'||!event.id||event.id.length>120||ids.has(event.id))throw Error('Identificador d’esdeveniment incorrecte');
      ids.add(event.id);
      return record(event);
    });
  }

  function find(events,id){return events?.find(event=>event.id===id);}
  function save(state,id,fields,newId){
    const entries=state.featuredEvents??[],existing=find(entries,id);
    if(id&&!existing)return 'Aquest esdeveniment ja no existeix';
    if(!existing&&entries.length>=maxEvents)return 'Hi ha massa esdeveniments desats';
    const value=key=>String(fields.get(key)??'').trim();
    const event={name:value('name'),notes:value('notes'),color:value('color'),allDay:fields.get('allDay')==='on',
      startDate:value('startDate'),endDate:value('endDate'),startTime:value('startTime'),endTime:value('endTime')};
    const error=validate(event);
    if(error)return error;
    const saved=record({...event,id:existing?.id??newId()});
    state.featuredEvents=existing?entries.map(item=>item===existing?saved:item):[...entries,saved];
    return '';
  }

  function remove(state,id){
    if(!find(state.featuredEvents,id))return false;
    state.featuredEvents=state.featuredEvents.filter(event=>event.id!==id);
    return true;
  }

  // Els intervals amb hora exclouen el minut final. Una cita instantània conserva la seva posició.
  function index(events,first,last){
    const days=new Map();
    for(const event of events??[]){
      if(event.endDate<first||event.startDate>last)continue;
      const end=event.endDate<last?event.endDate:last;
      const point=!event.allDay&&event.startDate===event.endDate&&event.startTime===event.endTime;
      for(let date=event.startDate>first?event.startDate:first;date<=end;date=nextDate(date)){
        const start=!event.allDay&&date===event.startDate?minutes(event.startTime):0;
        const finish=!event.allDay&&date===event.endDate?minutes(event.endTime):dayMinutes;
        if(start<finish||point){
          const segment={event,start,end:finish};
          if(days.has(date))days.get(date).push(segment);else days.set(date,[segment]);
        }
        if(date===end)break;
      }
    }
    for(const items of days.values())items.sort((a,b)=>a.start-b.start||b.end-a.end||a.event.name.localeCompare(b.event.name));
    return days;
  }

  function label({event,start,end}){
    return event.allDay?event.name+' · Tot el dia':event.name+' · '+timeLabel(start)+(end===start?'':'–'+timeLabel(end));
  }

  function marks(items){
    if(!items?.length)return {html:'',label:''};
    const occupied=[];
    const bars=items.map(item=>{
      const {event,start,end}=item;
      let lane=occupied.findIndex(finish=>finish<=start);
      if(lane===-1)lane=occupied.length;
      occupied[lane]=Math.max(end,start+1);
      const top=start/dayMinutes*100, size=(end-start)/dayMinutes*100;
      return `<span class="featured-event-mark" data-featured-mark style="--featured-color:${event.color};--featured-top:${top}%;--featured-size:${size}%;--featured-lane:${lane}" title="${esc(label(item))}"></span>`;
    });
    return {html:`<span class="featured-event-marks" aria-hidden="true" style="--featured-lanes:${occupied.length}">${bars.join('')}</span>`,label:items.map(label).join('. ')};
  }

  function list(items,date){
    if(!items?.length)return '';
    return `<h3 class="sheet-section-label">Esdeveniments destacats</h3><div>${items.map(item=>`<button type="button" class="option" data-action="featured-event-open" data-event="${esc(item.event.id)}" data-date="${date}" data-origin="day"><span class="legend-color" style="background:${item.event.color}" aria-hidden="true"></span>${esc(label(item))}</button>`).join('')}</div>`;
  }

  function form(event,date,defaultTime){
    const item=event??{name:'',notes:'',color:defaultColor,startDate:date,endDate:date,startTime:defaultTime,endTime:defaultTime,allDay:false};
    const dateTime=(label,key)=>`<div class="featured-date-time">
      <div class="field"><label for="featured-${key}-date">${label}</label><input id="featured-${key}-date" type="date" name="${key}Date" value="${item[key+'Date']}" min="0100-01-01" max="9999-12-31" required${key==='start'?' data-featured-follow="endDate"':''}></div>
      <div class="field" data-featured-time${item.allDay?' hidden':''}><label for="featured-${key}-time">Hora ${key==='start'?'d’inici':'de fi'}</label><input id="featured-${key}-time" type="time" name="${key}Time" value="${item[key+'Time']??defaultTime}" required${item.allDay?' disabled':''}${key==='start'?' data-featured-follow="endTime"':''}></div>
    </div>`;
    return `<div class="sheet-heading"><h2 class="sheet-title">${event?'Edita l’esdeveniment':'Nou esdeveniment destacat'}</h2><button type="button" class="sheet-close" data-action="featured-event-back" aria-label="Tanca">×</button></div>
      <form class="featured-event-form person-day-comment-form" data-featured-event-form="true">
        <div class="field"><label for="featured-name">Nom</label><input id="featured-name" name="name" type="text" maxlength="${maxName}" value="${esc(item.name)}" required></div>
        <label class="featured-all-day"><span>Tot el dia</span><input type="checkbox" name="allDay" role="switch" data-action="featured-event-all-day" ${item.allDay?'checked':''}></label>
        ${dateTime('Data d’inici','start')}${dateTime('Data de fi','end')}
        <div class="field"><label for="featured-color">Color al calendari</label><input id="featured-color" name="color" type="color" value="${item.color}"></div>
        <div class="field"><label for="featured-notes">Notes (opcional)</label><textarea id="featured-notes" name="notes" rows="3" maxlength="${maxNotes}">${esc(item.notes)}</textarea></div>
        <div class="action-row"><button type="submit" class="primary-btn">Desa</button><button type="button" class="soft-btn" data-action="featured-event-back">Cancel·la</button>${event?'<button type="button" class="danger-btn" data-action="featured-event-remove">Elimina</button>':''}</div>
      </form>`;
  }

  window.featuredEvents={clean,find,save,remove,index,marks,label,list,form};
})();
