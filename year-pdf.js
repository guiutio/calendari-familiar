/* Dibuixa el resum anual en PDF amb les mateixes dades i la llegenda de la vista Any. */
(() => {
  const MARGIN=34, GAP=16, COLUMN_GAP=16, ROW_HEIGHT=22;
  const INK='#1c1c1e', MUTED='#53535b', RULE='#c7c7cc';
  const percent=(node,property)=>Math.max(0,Math.min(1,(parseFloat(node.style.getPropertyValue(property))||0)/100));
  const select=(root,selector)=>Array.from(root.querySelectorAll(selector));

  function colorReader(rgb){
    const cache=new Map();
    return value=>{
      if(!cache.has(value)){
        const hex=/^#([0-9a-f]{6})$/i.exec(value)?.[1];
        const channels=hex?hex.match(/../g).map(pair=>parseInt(pair,16)):
          /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\s*\)$/.exec(value)?.slice(1).map(Number);
        cache.set(value,channels?rgb(...channels.map(part=>Math.min(255,part)/255)):rgb(0.11,0.11,0.12));
      }
      return cache.get(value);
    };
  }

  function drawCalendar(draw,year,root){
    const {width,text,rect,line}=draw;
    const monthWidth=(width-2*MARGIN-2*GAP)/3,dayWidth=monthWidth/7;
    text(String(year),MARGIN,34,32,{bold:true});line(MARGIN,73,width-MARGIN,73,RULE,.65);
    const sideColor=node=>{
      const color=node.style.getPropertyValue('--pto-color').trim();
      return color==='var(--holy-week-color)'?'#c29712':color;
    };

    function drawDay(cell,x,top){
      const number=cell.querySelector('.year-day-number');
      if(!number)return;
      const outlines=select(cell,'.personal-outline');
      if(outlines.length)rect(x,top,dayWidth,ROW_HEIGHT,sideColor(outlines[0]),.18);
      for(const outline of outlines){
        const inset=.4+Number(outline.dataset.outlineLayer??0)*.75;
        const left=x+inset,right=x+dayWidth-inset,y=top+inset,bottom=top+ROW_HEIGHT-inset;
        const color=sideColor(outline);
        if(outline.classList.contains('pto-top'))line(left,y,right,y,color,.7);
        if(outline.classList.contains('pto-right'))line(right,y,right,bottom,color,.7);
        if(outline.classList.contains('pto-bottom'))line(left,bottom,right,bottom,color,.7);
        if(outline.classList.contains('pto-left'))line(left,y,left,bottom,color,.7);
      }
      text(number.textContent,x+dayWidth/2,top+2.6,9,{bold:true,center:true,color:number.classList.contains('is-day-off')?MUTED:INK});
      const miniatures=select(cell,'.month-mini-column'),marks=select(cell,'.featured-event-mark');
      const gutter=marks.length?4:1.6;
      const miniWidth=(dayWidth-gutter-2-(miniatures.length-1)*.8)/Math.max(1,miniatures.length);
      miniatures.forEach((column,index)=>{
        const columnX=x+gutter+index*(miniWidth+.8),columnTop=top+13.2,columnHeight=6.6;
        rect(columnX,columnTop,miniWidth,columnHeight,'#e5e5ea');
        const schoolInset=percent(column,'--schedule-inset');
        const bars=Array.from(column.children);
        bars.sort((a,b)=>Number(a.classList.contains('month-mini-school'))-Number(b.classList.contains('month-mini-school')));
        for(const bar of bars){
          const inset=bar.classList.contains('month-mini-school')?schoolInset:
            bar.classList.contains('month-mini-extra')&&!bar.classList.contains('with-guardian')&&!bar.classList.contains('with-activity') ? .23 : 0;
          rect(columnX+miniWidth*inset,columnTop+columnHeight*percent(bar,'top'),miniWidth*(1-inset),
            columnHeight*percent(bar,'height'),bar.style.backgroundColor);
        }
      });
      const lanes=Number(cell.querySelector('.featured-event-marks')?.style.getPropertyValue('--featured-lanes'))||1;
      for(const mark of marks){
        const track=ROW_HEIGHT-13.2,h=Math.max(2.2,track*percent(mark,'--featured-size'));
        const lane=Number(mark.style.getPropertyValue('--featured-lane'))||0;
        rect(x+1.1+lane*2.7/lanes,top+13.2+Math.min(track-h,track*percent(mark,'--featured-top')),2.7/lanes,h,
          mark.style.getPropertyValue('--featured-color').trim());
      }
    }

    select(root,'.year-month').forEach((month,index)=>{
      const x=MARGIN+(index%3)*(monthWidth+GAP),top=87+Math.floor(index/3)*173;
      const name=month.querySelector('.year-month-title').textContent;
      text(name[0].toUpperCase()+name.slice(1),x,top,13,{bold:true});
      select(month,'.year-print-weekdays > span').forEach((day,i)=>text(day.textContent,x+dayWidth*(i+.5),top+20,7.8,{color:MUTED,center:true}));
      line(x,top+32,x+monthWidth,top+32,RULE,.5);
      Array.from(month.querySelector('.year-days').children).forEach((cell,i)=>drawDay(cell,x+(i%7)*dayWidth,top+35+Math.floor(i/7)*ROW_HEIGHT));
    });
  }

  async function drawLegend(doc,root,year,makePage){
    let draw=makePage(doc.addPage()),top;
    function header(){
      draw.text('Llegenda · '+year,MARGIN,36,23,{bold:true});
      draw.line(MARGIN,69,draw.width-MARGIN,69,RULE,.65);
      top=86;
    }
    header();
    const groups=[
      {selector:'.year-print-legend > .legend > .legend-entry',title:'',marks:false},
      {selector:'.year-print-events .legend-entry',title:'Esdeveniments destacats',marks:true}
    ];
    for(const group of groups){
      const entries=select(root,group.selector);
      if(!entries.length)continue;
      const colWidth=(draw.width-MARGIN*2-COLUMN_GAP)/2;
      for(let i=0;i<entries.length;i+=2){
        const row=entries.slice(i,i+2).map(entry=>{
          const swatch=entry.firstElementChild,outline=swatch.classList.contains('personal-legend');
          const color=swatch.classList.contains('holy-week')?'#c29712':swatch.classList.contains('legend-empty')?'#e5e5ea':
            (outline?swatch.style.borderColor:swatch.style.backgroundColor);
          const name=entry.querySelector('.year-event-name')?.textContent??entry.textContent;
          const details=entry.querySelector('.year-event-details')?.textContent;
          return {lines:draw.wrap(name.trim(),colWidth-14,10.5),details:details?draw.wrap(details,colWidth-14,9):[],color,outline};
        });
        const height=Math.max(...row.map(item=>item.lines.length*14+item.details.length*12))+9;
        const showHeading=i===0&&Boolean(group.title);
        if(top+height+(showHeading?32:0)>draw.height-MARGIN){draw=makePage(doc.addPage());header();}
        if(showHeading){top+=10;draw.text(group.title,MARGIN,top,13,{bold:true});top+=22;}
        for(const [col,item] of row.entries()){
          const x=MARGIN+col*(colWidth+COLUMN_GAP);
          if(item.outline)draw.outline(x,top+1.8,7.4,7.4,item.color);
          else draw.rect(x,top+1.8,group.marks?4:7.4,group.marks?10:7.4,item.color);
          for(const [n,value] of item.lines.entries())await draw.legendText(value,x+13,top+n*14,10.5);
          for(const [n,value] of item.details.entries())await draw.legendText(value,x+13,top+item.lines.length*14+n*12,9,MUTED);
        }
        top+=height;
      }
    }
  }

  async function create(year,root){
    await import('./vendor/pdf-lib-1.17.1.min.js');
    const {PDFDocument,PageSizes,StandardFonts,rgb}=window.PDFLib;
    const doc=await PDFDocument.create();
    doc.setTitle('Calendari Familiar - '+year);
    const font=await doc.embedFont(StandardFonts.Helvetica),boldFont=await doc.embedFont(StandardFonts.HelveticaBold);
    const characters=new Set(font.getCharacterSet());
    const canEncode=text=>Array.from(text).every(char=>characters.has(char.codePointAt(0)));
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    const pdfColor=colorReader(rgb);
    const measure=(text,size)=>{
      if(canEncode(text))return font.widthOfTextAtSize(text,size);
      context.font=size+'px sans-serif';return context.measureText(text).width;
    };
    function wrap(text,width,size){
      const lines=[];
      let line='';
      for(const word of text.split(/\s+/)){
        const joined=line?line+' '+word:word;
        if(measure(joined,size)<=width){line=joined;continue;}
        if(line){lines.push(line);line='';}
        for(const char of word){
          if(line&&measure(line+char,size)>width){lines.push(line);line='';}
          line+=char;
        }
      }
      if(line)lines.push(line);
      return lines.length?lines:[''];
    }
    const makePage=page=>{
      page.setSize(...PageSizes.A4);
      const {width,height}=page.getSize();
      function text(value,x,top,size,{bold=false,center=false,color=INK}={}){
        const chosen=bold?boldFont:font;
        page.drawText(value,{x:center?x-chosen.widthOfTextAtSize(value,size)/2:x,y:height-top-size,size,font:chosen,color:pdfColor(color)});
      }
      async function legendText(value,x,top,size,color=INK){
        if(canEncode(value)){text(value,x,top,size,{color});return;}
        const w=Math.ceil(measure(value,size))+3,h=Math.ceil(size*1.5);
        canvas.width=w*3;canvas.height=h*3;context.scale(3,3);
        context.font=size+'px sans-serif';context.textBaseline='top';context.fillStyle=color;context.fillText(value,0,1.3);
        const bitmap=await doc.embedPng(canvas.toDataURL('image/png'));
        page.drawImage(bitmap,{x,y:height-top-h,width:w,height:h});
      }
      function rect(x,top,w,h,color,opacity=1){
        if(w>0&&h>0)page.drawRectangle({x,y:height-top-h,width:w,height:h,color:pdfColor(color),opacity});
      }
      function outline(x,top,w,h,color){
        page.drawRectangle({x,y:height-top-h,width:w,height:h,borderColor:pdfColor(color),borderWidth:1});
      }
      function line(x1,top1,x2,top2,color,thickness){
        page.drawLine({start:{x:x1,y:height-top1},end:{x:x2,y:height-top2},color:pdfColor(color),thickness});
      }
      return {width,height,text,legendText,wrap,rect,outline,line};
    };
    drawCalendar(makePage(doc.addPage()),year,root);
    await drawLegend(doc,root,year,makePage);
    return new Blob([await doc.save()],{type:'application/pdf'});
  }
  window.yearPdf={create};
})();
