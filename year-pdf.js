/* Dibuixa els calendaris i les llegendes d’Any i Mes en PDF. */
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

  async function drawDay(draw,cell,x,top,dayWidth,rowHeight,monthly=false){
    const {text,rect,line}=draw;
    const number=cell.querySelector('.year-day-number,.day-number');
    if(!number)return;
    const sideColor=node=>{
      const color=node.style.getPropertyValue('--pto-color').trim();
      return color==='var(--holy-week-color)'?'#c29712':color;
    };
    const outlines=select(cell,'.personal-outline');
    if(outlines.length)rect(x,top,dayWidth,rowHeight,sideColor(outlines[0]),.18);
    for(const outline of outlines){
      const inset=.4+Number(outline.dataset.outlineLayer??0)*.75;
      const left=x+inset,right=x+dayWidth-inset,y=top+inset,bottom=top+rowHeight-inset;
      const color=sideColor(outline);
      if(outline.classList.contains('pto-top'))line(left,y,right,y,color,.7);
      if(outline.classList.contains('pto-right'))line(right,y,right,bottom,color,.7);
      if(outline.classList.contains('pto-bottom'))line(left,bottom,right,bottom,color,.7);
      if(outline.classList.contains('pto-left'))line(left,y,left,bottom,color,.7);
    }

    text(number.textContent,x+dayWidth/2,top+(monthly?4:2.6),monthly?13:9,
      {bold:true,center:true,color:number.classList.contains('is-day-off')?MUTED:INK});
    if(monthly&&cell.querySelector('.mini-birthday'))text('Aniv.',x+4,top+6,7.5,{color:MUTED});
    if(monthly&&cell.querySelector('.change-dot'))rect(x+dayWidth-7,top+9,3,3,MUTED);

    const miniatures=select(cell,'.month-mini-column'),marks=select(cell,'.featured-event-mark');
    const symbols=monthly?select(cell,'.month-mini-child'):[];
    const gutter=marks.length?(monthly?8:4):1.6;
    const gap=monthly?1.5:.8,trackTop=monthly?29:13.2,trackHeight=rowHeight-trackTop-(monthly?4:2.2);
    const miniWidth=Math.max(0,(dayWidth-gutter-2-(miniatures.length-1)*gap)/Math.max(1,miniatures.length));
    for(const [index,column] of miniatures.entries()){
      const columnX=x+gutter+index*(miniWidth+gap),columnTop=top+trackTop;
      rect(columnX,columnTop,miniWidth,trackHeight,'#e5e5ea');
      const schoolInset=percent(column,'--schedule-inset');
      const bars=Array.from(column.children);
      bars.sort((a,b)=>Number(a.classList.contains('month-mini-school'))-Number(b.classList.contains('month-mini-school')));
      for(const bar of bars){
        const inset=bar.classList.contains('month-mini-school')?schoolInset:
          bar.classList.contains('month-mini-extra')&&!bar.classList.contains('with-guardian')&&!bar.classList.contains('with-activity') ? .23 : 0;
        rect(columnX+miniWidth*inset,columnTop+trackHeight*percent(bar,'top'),miniWidth*(1-inset),
          trackHeight*percent(bar,'height'),bar.style.backgroundColor);
      }
      const symbol=symbols[index]?.textContent?.trim();
      if(symbol&&miniWidth>=7){
        const fitted=draw.wrap(symbol,miniWidth,7.3)[0];
        await draw.legendText(fitted,columnX+miniWidth/2,top+19,7.3,MUTED,true);
      }
    }
    const lanes=Number(cell.querySelector('.featured-event-marks')?.style.getPropertyValue('--featured-lanes'))||1;
    const railTop=monthly?20:13.2,railHeight=rowHeight-railTop,railWidth=monthly?5.4:2.7;
    for(const mark of marks){
      const h=Math.max(2.2,railHeight*percent(mark,'--featured-size'));
      const lane=Number(mark.style.getPropertyValue('--featured-lane'))||0;
      rect(x+1.1+lane*railWidth/lanes,top+railTop+Math.min(railHeight-h,railHeight*percent(mark,'--featured-top')),railWidth/lanes,h,
        mark.style.getPropertyValue('--featured-color').trim());
    }
  }

  async function drawCalendar(draw,year,root){
    const {width,text,line}=draw;
    const monthWidth=(width-2*MARGIN-2*GAP)/3,dayWidth=monthWidth/7;
    text(String(year),MARGIN,34,32,{bold:true});line(MARGIN,73,width-MARGIN,73,RULE,.65);
    for(const [index,month] of select(root,'.year-month').entries()){
      const x=MARGIN+(index%3)*(monthWidth+GAP),top=87+Math.floor(index/3)*173;
      const name=month.querySelector('.year-month-title').textContent;
      text(name[0].toUpperCase()+name.slice(1),x,top,13,{bold:true});
      select(month,'.year-print-weekdays > span').forEach((day,i)=>text(day.textContent,x+dayWidth*(i+.5),top+20,7.8,{color:MUTED,center:true}));
      line(x,top+32,x+monthWidth,top+32,RULE,.5);
      const cells=Array.from(month.querySelector('.year-days').children);
      for(const [i,cell] of cells.entries())await drawDay(draw,cell,x+(i%7)*dayWidth,top+35+Math.floor(i/7)*ROW_HEIGHT,dayWidth,ROW_HEIGHT);
    }
  }

  async function drawMonth(draw,title,root){
    const {width,text,line}=draw;
    const dayWidth=(width-2*MARGIN)/7,top=102,rowHeight=54;
    const cells=Array.from(root.querySelector('.month-grid').children),rows=Math.ceil(cells.length/7),bottom=top+rows*rowHeight;
    text(title,MARGIN,34,29,{bold:true});line(MARGIN,73,width-MARGIN,73,RULE,.65);
    ['dl.','dt.','dc.','dj.','dv.','ds.','dg.'].forEach((day,i)=>text(day,MARGIN+dayWidth*(i+.5),84,9,{color:MUTED,center:true}));
    for(const [i,cell] of cells.entries())await drawDay(draw,cell,MARGIN+(i%7)*dayWidth,top+Math.floor(i/7)*rowHeight,dayWidth,rowHeight,true);
    for(let i=0;i<=rows;i++)line(MARGIN,top+i*rowHeight,width-MARGIN,top+i*rowHeight,RULE,.45);
    for(let i=0;i<=7;i++)line(MARGIN+i*dayWidth,top,MARGIN+i*dayWidth,bottom,RULE,.45);
    return bottom+14;
  }

  async function drawLegend(doc,root,heading,makePage,draw=null,top=0){
    const groups=select(root,'.year-legend-group');
    if(!groups.length)return;
    const compact=Boolean(draw);
    function newPage(){
      draw=makePage(doc.addPage());
      draw.text('Llegenda · '+heading,MARGIN,36,23,{bold:true});
      draw.line(MARGIN,69,draw.width-MARGIN,69,RULE,.65);
      top=86;
    }
    if(compact){draw.text('Llegenda',MARGIN,top,14,{bold:true});top+=18;}
    else newPage();
    const columns=compact?3:2,colWidth=(draw.width-MARGIN*2-(columns-1)*COLUMN_GAP)/columns;
    const size=compact?9.5:10.5,detailsSize=compact?8.2:9,lineHeight=compact?12:14,detailsHeight=compact?10:12;
    const headingHeight=compact?22:32;
    for(const group of groups){
      const title=group.querySelector('h3').textContent;
      const entries=select(group,'.legend-entry');
      for(let i=0;i<entries.length;i+=columns){
        const row=entries.slice(i,i+columns).map(entry=>{
          const swatch=entry.firstElementChild,outline=swatch.classList.contains('personal-legend');
          const color=swatch.classList.contains('holy-week')?'#c29712':swatch.classList.contains('legend-empty')?'#e5e5ea':
            (outline?swatch.style.borderColor:swatch.style.backgroundColor);
          const symbol=swatch.classList.contains('legend-child-symbol')?swatch.textContent:'';
          const name=entry.querySelector('.year-event-name,.legend-child-name')?.textContent??entry.textContent;
          const details=entry.querySelector('.year-event-details')?.textContent;
          const inset=symbol?17:13;
          return {lines:draw.wrap(name.trim(),colWidth-inset-1,size),details:details?draw.wrap(details,colWidth-inset-1,detailsSize):[],color,outline,symbol,inset};
        });
        const height=Math.max(...row.map(item=>item.lines.length*lineHeight+item.details.length*detailsHeight))+(compact?5:9);
        let showHeading=i===0;
        if(top+height+(showHeading?headingHeight:0)>draw.height-MARGIN){newPage();showHeading=true;}
        if(showHeading){
          draw.text(title,MARGIN,top+(compact?5:10),compact?11:13,{bold:true});
          top+=headingHeight;
        }
        for(const [col,item] of row.entries()){
          const x=MARGIN+col*(colWidth+COLUMN_GAP);
          if(item.symbol)await draw.legendText(item.symbol,x+6,top,size,INK,true);
          else if(item.outline)draw.outline(x,top+1.8,7.4,7.4,item.color);
          else draw.rect(x,top+1.8,item.details.length?4:7.4,item.details.length?10:7.4,item.color);
          for(const [n,value] of item.lines.entries())await draw.legendText(value,x+item.inset,top+n*lineHeight,size);
          for(const [n,value] of item.details.entries())await draw.legendText(value,x+item.inset,top+item.lines.length*lineHeight+n*detailsHeight,detailsSize,MUTED);
        }
        top+=height;
      }
    }
  }

  async function create(year,root,monthly=false){
    await import('./vendor/pdf-lib-1.17.1.min.js');
    const {PDFDocument,PageSizes,StandardFonts,rgb}=window.PDFLib;
    const doc=await PDFDocument.create();
    doc.setTitle('Calendari Familiar - '+year);
    const font=await doc.embedFont(StandardFonts.Helvetica),boldFont=await doc.embedFont(StandardFonts.HelveticaBold);
    const characters=new Set(font.getCharacterSet());
    const canEncode=text=>Array.from(text).every(char=>characters.has(char.codePointAt(0)));
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d'),bitmaps=new Map();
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
      async function legendText(value,x,top,size,color=INK,center=false){
        if(canEncode(value)){text(value,x,top,size,{color,center});return;}
        const key=JSON.stringify([value,size,color]);
        let cached=bitmaps.get(key);
        if(!cached){
          const w=Math.ceil(measure(value,size))+3,h=Math.ceil(size*1.5);
          canvas.width=w*3;canvas.height=h*3;context.scale(3,3);
          context.font=size+'px sans-serif';context.textBaseline='top';context.fillStyle=color;context.fillText(value,0,1.3);
          cached={bitmap:await doc.embedPng(canvas.toDataURL('image/png')),w,h};bitmaps.set(key,cached);
        }
        page.drawImage(cached.bitmap,{x:center?x-cached.w/2:x,y:height-top-cached.h,width:cached.w,height:cached.h});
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
    if(monthly){
      for(const month of select(root,'.month-pdf-page')){
        const draw=makePage(doc.addPage()),title=month.dataset.monthTitle;
        const top=await drawMonth(draw,title,month);
        await drawLegend(doc,month,title,makePage,draw,top);
      }
    }else{
      await drawCalendar(makePage(doc.addPage()),year,root);
      await drawLegend(doc,root,year,makePage);
    }
    return new Blob([await doc.save()],{type:'application/pdf'});
  }
  window.yearPdf={create};
})();
