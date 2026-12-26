'use strict';
const paths={
 factory:'M3 21V9l6 3V8l6 4 1-9h4l1 18H3ZM7 16v1m5-1v1m5-1v1',
 board:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 edit:'M12 4H5Q3 4 3 6v13q0 2 2 2h13q2 0 2-2v-7M17 3l4 4-10 10-5 1 1-5zM15 5l4 4',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 history:'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2',
 chart:'M3 3v18h18M8 16v-5m5 5V5m5 11V9',
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 gear:'M10 3h4l.6 2.4 2 .9 2.3-1.1 2 3.5-1.9 1.8v3l1.9 1.8-2 3.5-2.3-1.1-2 .9L14 21h-4l-.6-2.4-2-.9-2.3 1.1-2-3.5L5 13.5v-3L3.1 8.7l2-3.5 2.3 1.1 2-.9zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.1',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',next:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',down:'m6 9 6 6 6-6',
 bell:'M5 10a7 7 0 1 1 14 0c0 4 1 5 2 7H3c1-2 2-3 2-7m5 10q2 2 4 0',
 date:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18',
 time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 list:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4',
 alert:'M10.4 4a1.8 1.8 0 0 1 3.2 0l8.2 14q1 2-2 2H4.2q-3 0-2-2zM12 9v4m0 3v.3',
 loader:'M21 12a9 9 0 1 1-9-9m5 1 1 .6m2.5 3 .5 1M8 12l3 3 5-6',
 check:'m4 12 5 5L20 6',close:'M5 5l14 14M5 19 19 5',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',upload:'M12 15V3m-5 5 5-5 5 5M3 15v5h18v-5',
 image:'M3 4h18v16H3zM3 17l6-6 6 6 3-3 3 3M17 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 mic:'M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0zM5 10v2a7 7 0 1 0 14 0v-2M12 19v3',
 menu:'M3 5h18M3 12h18M3 19h18',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h6',
 pin:'M12 22S4 15 4 10a8 8 0 1 1 16 0q0 5-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 shield:'m12 2 9 4v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6',
 route:'M7 6h10q6 0 4 4t-5 2H8q-5 0-5 4t5 3h9M7 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 logout:'M9 21H5q-2 0-2-2V5q0-2 2-2h4M16 17l5-5-5-5M21 12H9'
};
function icon(n,size=18){
 return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
}
const colors=['#316df4','#16b9ae','#ffad3b','#8c71ee','#b4c2d7'];
function spark(values,color){
 const high=Math.max(...values,1),low=Math.min(...values);
 const points=values.map((v,i)=>[i*100/(values.length-1),34-(v-low)*27/(high-low||1)]);
 let line='M'+points[0];
 points.slice(1).forEach(([x,y],i)=>{const [u,v]=points[i],m=(x+u)/2;line+=' C'+[m,v,m,y,x,y]});
 const id='fill'+color.slice(1);
 return `<svg class="spark" viewBox="0 0 100 43" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".24"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs><path d="${line}V43H0Z" fill="url(#${id})"/><path d="${line}" stroke="${color}" fill="none" stroke-width="2.1" vector-effect="non-scaling-stroke"/></svg>`;
}
// 斜投影厂区，建筑、道路和可交互区域共用同一套坐标。
function campus(){
 let art='';
 const p=(x,y,h=0)=>[370+x-.78*y,158+.26*x+.39*y-h];
 function poly(pts,fill){art+='<polygon points="'+pts.join(' ')+'" fill="'+fill+'"/>'}
 function rect(x,y,w,d,h,c){poly([p(x,y,h),p(x+w,y,h),p(x+w,y+d,h),p(x,y+d,h)],c)}
 function box(x,y,w,d,h,z=0,top='#fcfeff',front='#c3d9f5',side='#91b3e1'){
   const a=x+w,b=y+d,t=h+z;
   poly([p(x,b,z),p(a,b,z),p(a,b,t),p(x,b,t)],front);
   poly([p(a,y,z),p(a,b,z),p(a,b,t),p(a,y,t)],side);
   rect(x,y,w,d,t,top);
 }
 function tree(x,y,s=1){
   const [a,b]=p(x,y);
   art+=`<g transform="translate(${a} ${b}) scale(${s})"><ellipse rx="8" ry="2.4" fill="#a1c3da"/><path d="M0 0v-9" stroke="#539096" stroke-width="2"/><ellipse cy="-10" rx="5" ry="8" fill="#47b9a6"/><ellipse cx="-1.6" cy="-12" rx="3.6" ry="6.2" fill="#80d7bb"/></g>`;
 }
 function factory(x,y,w,d,h,kind){
   rect(x+7,y+4,w+5,d+5,0,'#a7bfdc');
   box(x,y,w,d,h);
   for(let z=6;z<h-5;z+=12){
     for(let a=6;a<w-5;a+=9)box(x+a,y+d,7,.6,6,z,'#d8efff','#6396d3');
     for(let b=4;b<d-5;b+=9)box(x+w,y+b,.8,7,6,z,'#d8efff','#477cb9','#5184be');
   }
   box(x-2,y-2,w+4,d+4,3,h,'#ffffff','#f7fbff','#cedff2');
   box(x+4,y+4,w-8,d-8,1,h+3,kind===1?'#8dbaf7':'#deedff');
   if(kind===1){
     for(let a=7;a<w-6;a+=7)rect(x+a,y+4,2,d-8,h+4,'#72a6ec');
   }else{
     for(let a=9;a<w-24;a+=32){
       box(x+a,y+11,18,d-24,3,h+4,'#f8fcff','#9ebde0');
       rect(x+a+3,y+13,12,d-28,h+7,kind===2?'#72a4ed':'#bbd3f0');
     }
   }
   for(let a=8;a<w-20;a+=32){
     box(x+a,y+d,17,1,15,0,'#e9f6ff','#628abb');
     box(x+a-2,y+d,21,7,2,15,'#609cfc','#2f72d7','#4c83cd');
     for(let z=3;z<14;z+=3)box(x+a,y+d+1,17,.2,.6,z,'#91b4db','#91b4db');
   }
 }
 function truck(x,y,c){
   box(x,y,24,11,2,1,'#7193bb','#466182');
   box(x,y,17,11,10,3);
   box(x+18,y,7,11,7,3,c,'#407ada','#5289cf');
   for(const a of [4,20]){const [u,v]=p(x+a,y+11,2);art+='<circle cx="'+u+'" cy="'+v+'" r="2.4" fill="#466182"/>'}
 }
 rect(-520,-470,1040,940,0,'#eaf3ff');
 rect(-485,-17,970,34,0,'#c2d6ee');rect(-20,-440,40,880,0,'#c2d6ee');
 for(let i=-480;i<480;i+=21)if(Math.abs(i)>22){rect(i,0,11,1.6,0,'white');rect(0,i,1.6,11,0,'white')}
 for(const x of [-248,26])for(const y of [-180,24]){
   box(x,y,222,156,3,0,'#d5e6fa','#aac8e9','#b7d2ed');
   rect(x+5,y+5,212,146,3,'#e3effc');
   for(let j=0;j<7;j++)rect(x+141+10*j,y+129,1,17,3,'white');
 }
 for(let i=0;i<6;i++){rect(25,-15+i*5,8,2.6,0,'white');rect(-34,-15+i*5,8,2.6,0,'white')}
 for(let x=-320;x<=300;x+=22)tree(x,-201,1.1);
 factory(-225,-158,166,91,36,1);truck(-165,-52,'#3485ee');
 for(let i=0;i<5;i++)tree(-235+19*i,-34,.85);
 factory(56,-159,146,88,40,2);factory(173,-104,57,47,23,0);
 for(let i=0;i<5;i++)tree(48+i*18,-35,.85);
 for(let i=0;i<4;i++)tree(-235,45+i*26);
 factory(-206,43,135,88,32,0);
 for(let i=0;i<3;i++)box(-190+23*i,147,18,14,10,2,'#91bbf8','#548ee4','#457fcc');
 for(let i=0;i<4;i++)tree(-94+i*18,166,.9);
 truck(55,-7,'#4f95ff');truck(-113,-6,'#4089e4');
 factory(48,40,162,91,34,2);factory(175,88,51,52,22,1);
 truck(100,150,'#468af0');
 for(let i=0;i<6;i++)tree(144+i*18,171,.9);
 for(let y=35;y<175;y+=22)tree(35,y,.9);
 for(let i=0;i<5;i++)tree(266,-150+i*22,1.15);
 for(let i=0;i<5;i++)tree(-269,12+i*22,1.15);
 return `<svg viewBox="0 -13 740 316" preserveAspectRatio="none" class="campus" aria-hidden="true">${art}</svg>`;
}
const campusArt=campus();
