'use strict';
/* 方块图标：13×13 调色板网格（或绘制函数）→ 立体方块小图：
   正面（含顶 / 左亮边、底 / 右暗边）+ 向右下挤出的方块厚度 + 墨色外轮廓。
   画布固定为 16 的整数倍（16 / 32 / 48 / 96…），界面与场景都按整数倍取用，保证像素不糊。 */

const iconInk = '#1B1230';
const iconDataByKey = Object.create(null);
const ICON_KEYS = [];
const ICON_GRID = 13;

function iconHex(c){
  let s=String(c||'#000000').trim();
  if(s[0]!=='#') s='#'+s;
  if(s.length===4) s='#'+s[1]+s[1]+s[2]+s[2]+s[3]+s[3];
  return /^#[0-9a-fA-F]{6}$/.test(s)?s.toLowerCase():'#000000';
}
function iconMix(a,b,t){
  a=iconHex(a); b=iconHex(b);
  const ar=parseInt(a.slice(1,3),16), ag=parseInt(a.slice(3,5),16), ab=parseInt(a.slice(5,7),16);
  const br=parseInt(b.slice(1,3),16), bg=parseInt(b.slice(3,5),16), bb=parseInt(b.slice(5,7),16);
  const rr=Math.round(ar+(br-ar)*t).toString(16).padStart(2,'0');
  const rg=Math.round(ag+(bg-ag)*t).toString(16).padStart(2,'0');
  const rb=Math.round(ab+(bb-ab)*t).toString(16).padStart(2,'0');
  return '#'+rr+rg+rb;
}
function iconShade(c,f){ return f<=1?iconMix(iconInk,c,Math.max(0,f)):iconMix(c,'#ffffff',Math.min(1,f-1)); }
function defineIcon(key,palette,rows){
  const h=rows.length, w=rows[0].length, cells=[];
  for(const row of rows) if(row.length!==w) throw new Error('Icon row width mismatch: '+key+' ('+row+')');
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const ch=rows[y][x];
    if(ch==='.'||ch===' ') continue;
    if(!palette[ch]) throw new Error('Icon palette missing "'+ch+'": '+key);
    cells.push({x,y,color:iconHex(palette[ch])});
  }
  iconDataByKey[key]={key,palette,rows,cells,w,h};
  ICON_KEYS.push(key);
}
/* 左右对称图标：每行只写左半（含中轴共 7 格），自动镜像成 13 格 */
function iconHalf(rows){ return rows.map(r=>r+[...r.slice(0,6)].reverse().join('')); }
/* 绘制式图标：在 13×13 字符网格上画点 / 线 / 圆 / 贴字符块 */
function iconPaint(fn,w=ICON_GRID,h=ICON_GRID){
  const g=Array.from({length:h},()=>Array(w).fill('.'));
  const inb=(x,y)=>x>=0&&y>=0&&x<w&&y<h;
  const a={
    w,h,
    px(x,y,c){ x=Math.round(x); y=Math.round(y); if(inb(x,y)) g[y][x]=c; return a; },
    get(x,y){ return inb(x,y)?g[y][x]:'.'; },
    pts(c,...xy){ for(let i=0;i<xy.length;i+=2) a.px(xy[i],xy[i+1],c); return a; },
    rect(x,y,rw,rh,c){ for(let j=0;j<rh;j++) for(let i=0;i<rw;i++) a.px(x+i,y+j,c); return a; },
    line(x0,y0,x1,y1,c){
      const dx=Math.abs(x1-x0), dy=Math.abs(y1-y0), sx=x0<x1?1:-1, sy=y0<y1?1:-1; let e=dx-dy;
      for(;;){ a.px(x0,y0,c); if(x0===x1&&y0===y1) break; const e2=2*e; if(e2>-dy){ e-=dy; x0+=sx; } if(e2<dx){ e+=dx; y0+=sy; } }
      return a;
    },
    disc(cx,cy,r,c){ for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(Math.hypot(x-cx,y-cy)<=r) g[y][x]=c; return a; },
    each(fn2){ for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const c=fn2(x,y,g[y][x]); if(c) g[y][x]=c; } return a; },
    stamp(x,y,rows){ rows.forEach((row,j)=>{ for(let i=0;i<row.length;i++){ const ch=row[i]; if(ch!=='.'&&ch!==' ') a.px(x+i,y+j,ch); } }); return a; },
    mirror(){ for(let y=0;y<h;y++) for(let x=0;x<Math.floor(w/2);x++) g[y][w-1-x]=g[y][x]; return a; },
  };
  fn(a);
  return g.map(r=>r.join(''));
}

/* ---------- 武器 ---------- */
defineIcon('swatter',{ w:'#ffffff', y:'#ffd23f', c:'#8ff0ff', m:'#3bb8ea', h:'#8a5a36', d:'#5a3820', z:'#fff27a' },[
  '...yyyyyyy.z.',
  '..yycmcmcyy..',
  '.yycmcmcmcyyz',
  '.ycmwmcmcmcy.',
  '.ymcmcmcmcmy.',
  '.ycmcmcwmcmy.',
  '..yymcmcmyy..',
  '...yyyyyyy...',
  '.....yyy.....',
  '.....hdh.....',
  '.....hdh.....',
  '.....hdh.....',
  '.....zzz.....',
]);
defineIcon('coil',{ g:'#63b45a', l:'#b4ec82', d:'#2f5e3c', e:'#ff6a2e', y:'#ffe27a', s:'#d3d9e8' },iconPaint(a=>{
  const cx=5, cy=7.5, R=5.2;
  a.each((x,y)=>{
    const dx=x-cx, dy=y-cy, r=Math.hypot(dx,dy);
    if(r>R) return null;
    const th=Math.atan2(dy,dx)/(Math.PI*2);
    const v=(((r-th*3.2)%3.2)+3.2)%3.2;
    return v<1.1?'d':v<2.1?'l':'g';
  });
  a.pts('e',9,6,9,7,8,6).pts('y',9,6).pts('s',10,4,9,3,10,2,9,1,10,0);
}));
defineIcon('frost',{ b:'#7fd6ff', c:'#4fa8ee', w:'#ffffff' },iconPaint(a=>{
  const cx=6, cy=6;
  a.each((x,y)=>{
    const dx=Math.abs(x-cx), dy=Math.abs(y-cy), m=dx+dy;
    if(m<=1) return 'w';
    if(m<=3) return 'b';
    if(dy===0&&dx<=6) return 'b';
    if(dx===0&&dy<=6) return 'b';
    if((dx===5&&dy<=1)||(dy===5&&dx<=1)) return 'b';
    if(dx===dy&&dx<=5) return 'c';
    return null;
  });
  a.pts('w',6,0,6,12,0,6,12,6);
}));
defineIcon('spray',{ n:'#555b73', r:'#ff5a5a', a:'#d9e2ee', w:'#ffffff', g:'#4ec24a', d:'#8d9ab0', p:'#d8ff8a', q:'#8ce85f' },[
  '..nn.....pp..',
  '.rrrrr..pqqp.',
  '.rwrrr.pqqqqp',
  '.rrrrr.pqqppq',
  '.aaaaa.ppqp..',
  '.awaaa.q.ppp.',
  '.aggga...q...',
  '.aggga.......',
  '.aggga.......',
  '.aaaaa.......',
  '.aaaaa.......',
  '.aaaaa.......',
  '.ddddd.......',
]);
defineIcon('block',{ t:'#ffd978', f:'#ff9f3d', r:'#d9701f', w:'#fff3c4', k:'#a8501a', o:'#e07a2a' },[
  '...ttttttttt.',
  '..twwttttttr.',
  '.tttttttttrr.',
  'fffffffffrrr.',
  'fwwffffffrrr.',
  'fwfffffffrrr.',
  'fffooofffrrr.',
  'fffooofffrrr.',
  'fffooofffrrr.',
  'fffffffffrrr.',
  'fffffffffrr..',
  'kkkkkkkkkr...',
  'kkkkkkkkk....',
]);
defineIcon('dragon',{ g:'#2fd4b0', e:'#ff7a45', b:'#168a7a', w:'#e4fcff', v:'#6fd3ff' },iconHalf([
  '...eegg',
  '....egg',
  'vwwwwgg',
  '.vvvvgg',
  '.....gg',
  '.wwwwgg',
  '..vvvgg',
  '.....gg',
  '......g',
  '......b',
  '......g',
  '......b',
  '......g',
]));
defineIcon('thunder',{ p:'#8d7bff', q:'#c7bcff', y:'#ffe66d', z:'#ffb300', w:'#ffffff' },iconPaint(a=>{
  a.each((x,y)=>{
    const dx=x-6, dy=y-6, r=Math.hypot(dx,dy);
    if(r>=4.8&&r<=6.3) return dx+dy<0?'q':'p';
    return null;
  });
  a.pts('w',6,0,0,6,12,6,6,12);
  a.stamp(4,3,[
    '...yy',
    '..yy.',
    '.yy..',
    'yyyyz',
    '..zz.',
    '.zz..',
    'zz...',
  ]);
}));
defineIcon('flame',{ r:'#ff4a2e', o:'#ff9838', y:'#ffe36a', w:'#fff7c8' },iconHalf([
  '......r',
  '.....rr',
  '....rrr',
  '...rroo',
  '...rooo',
  '..rrooo',
  '.rrooyy',
  '.rooyyy',
  '.rooyyw',
  '.rooyyw',
  '..rooyy',
  '...rrrr',
  '....rrr',
]));
defineIcon('bat',{ p:'#8d6bff', q:'#c8b2ff', r:'#ff5a7a', k:'#4a2f99' },iconHalf([
  '.....p.',
  '.....pp',
  '.p..prp',
  '.pp.ppp',
  'pppqppp',
  'pqpqppp',
  'pqqpppk',
  'p.qp.pk',
  '..p..pk',
  '.....p.',
  '.......',
  '.......',
  '.......',
]));
defineIcon('web',{ w:'#f3fbff', b:'#9fc4ff', k:'#2b2d46', r:'#ff5a5a' },iconPaint(a=>{
  const cx=6, cy=6;
  a.each((x,y)=>{
    const dx=Math.abs(x-cx), dy=Math.abs(y-cy);
    const d8=Math.round(Math.max(dx,dy,(dx+dy)*.7));
    if(dx===0||dy===0||dx===dy) return d8<=6?'w':null;
    if(d8===2||d8===4||d8===6) return 'b';
    return null;
  });
  a.rect(9,9,3,2,'k').pts('r',10,9);
}));
defineIcon('gust',{ b:'#b9efff', c:'#5fc8ff', w:'#ffffff' },iconHalf([
  'wbbbbbb',
  '.ccccww',
  '..bbbbb',
  '...cccw',
  '...bbbb',
  '....ccc',
  '....bbb',
  '.....cc',
  '.....cc',
  '......c',
  '.......',
  '.......',
  '.......',
]));
defineIcon('cluster',{ k:'#3b3552', h:'#9a92c8', f:'#8a5a36', y:'#ffe66d', r:'#ff5a3a', o:'#ff9838' },iconPaint(a=>{
  a.disc(4.5,8.5,4.3,'k').pts('h',2,6,3,6,2,7,3,5).pts('h',2,8);
  a.line(7,5,9,3,'f').pts('r',10,2,9,1,11,1,10,0,10,3).pts('y',10,1);
  a.disc(10.5,9.5,1.6,'o').pts('y',10,9);
  a.disc(10.5,5.5,1.0,'r');
}));
defineIcon('cracker',{ r:'#ff4d4d', d:'#b02030', w:'#ffd0d0', g:'#ffd23f', f:'#7a4a2a', y:'#fff27a' },[
  '..y...y...y..',
  '..f...f...f..',
  '.rrr.rrr.rrr.',
  '.rwr.rwr.rwr.',
  '.rrd.rrd.rrd.',
  '.ggggggggggg.',
  '.rrd.rrd.rrd.',
  '.rwr.rwr.rwr.',
  '.rrd.rrd.rrd.',
  '.ggggggggggg.',
  '.rrd.rrd.rrd.',
  '.rrd.rrd.rrd.',
  '.ddd.ddd.ddd.',
]);
defineIcon('laser',{ g:'#d9f6ff', e:'#8fd8ff', w:'#ffffff', r:'#ff5a5a', o:'#ff9f40', y:'#ffe66d', n:'#6ee26a', c:'#5ad8ff', b:'#7a7bff' },iconPaint(a=>{
  for(let y=1;y<=11;y++){
    const hw=Math.round((y-1)*.5);
    for(let x=6-hw;x<=6+hw;x++) a.px(x,y,x===6-hw?'w':(x===6+hw||y===11)?'e':'g');
  }
  a.line(0,8,4,8,'w').line(0,8,3,7,'w');
  a.line(9,8,12,4,'r').line(9,8,12,6,'o').line(9,8,12,8,'y').line(9,8,12,10,'n').line(9,9,12,12,'b').line(9,8,12,11,'c');
}));
defineIcon('fence',{ b:'#4aa3ff', d:'#1f5fb0', e:'#9fd8ff', w:'#e8f6ff', y:'#ffe468' },iconPaint(a=>{
  a.rect(0,0,2,13,'b').rect(11,0,2,13,'b').rect(0,12,13,1,'d').rect(2,1,9,1,'b');
  a.each((x,y,c)=>{
    if(x<2||x>10||y<2||y>11) return null;
    return ((x+y)%4===0||(((x-y)%4)+4)%4===0)?'e':null;
  });
  a.pts('w',0,0,1,0,11,0,12,0).pts('y',6,6,5,5,7,7,3,4,9,8,7,5,5,7);
}));
/* ---------- 永久增益 / 限时增益 ---------- */
defineIcon('dmg',{ r:'#ff5a3a', o:'#ffb067', c:'#ffd9c8', y:'#ffd23f', h:'#7a4a2a' },iconPaint(a=>{
  a.line(11,1,4,8,'r').line(12,2,5,9,'r').line(10,1,3,8,'o').line(12,1,12,2,'c');
  a.pts('c',12,0,11,0).pts('o',11,2,10,3,9,4,8,5);
  a.line(2,6,6,10,'y').line(3,6,7,10,'y');
  a.line(3,9,1,11,'h').line(4,9,2,11,'h').pts('y',0,12,1,12);
  a.pts('y',2,0,1,1,3,1,0,2,4,2);
}));
defineIcon('aspd',{ o:'#ffa43a', y:'#ffd972', w:'#fff9e0', r:'#ff4a3a', k:'#6b3b10' },iconPaint(a=>{
  a.disc(6,7,5.4,'o').disc(6,7,4.2,'w');
  a.rect(5,0,3,2,'y').rect(10,2,2,2,'y');
  a.pts('y',6,3,6,11,2,7,10,7);
  a.line(6,7,6,4,'r').line(6,7,8,8,'r').pts('k',6,7);
}));
defineIcon('aoe',{ o:'#ff9a3c', y:'#ffd96a', r:'#ff5a3a', c:'#7fe7ff' },iconPaint(a=>{
  a.each((x,y)=>{
    const r=Math.hypot(x-6,y-6);
    if(r<=1.6) return 'r';
    if(r>=3.3&&r<=4.5) return 'o';
    return null;
  });
  a.pts('y',6,6);
  a.pts('c',6,0,5,1,6,1,7,1);
  a.pts('c',6,12,5,11,6,11,7,11);
  a.pts('c',0,6,1,5,1,6,1,7);
  a.pts('c',12,6,11,5,11,6,11,7);
}));
defineIcon('crit',{ r:'#ff4a3a', o:'#ff9838', y:'#ffe66d', w:'#fff7c8' },iconPaint(a=>{
  a.each((x,y)=>{
    const dx=Math.abs(x-6), dy=Math.abs(y-6), m=Math.hypot(dx,dy);
    if(m<=1.6) return 'y';
    if(m<=3.1) return 'r';
    if(dx<=Math.max(0,(6-dy)*.34)&&dy>=3) return 'r';
    if(dy<=Math.max(0,(6-dx)*.34)&&dx>=3) return 'r';
    if(dx===dy&&dx>=3&&dx<=4) return 'o';
    return null;
  });
  a.pts('w',6,6,5,5);
}));
defineIcon('move',{ b:'#4a9dff', c:'#2f6fd8', y:'#ffd23f', w:'#ffffff', k:'#2a3c6a' },[
  '...yyyyy.....',
  '...yyyyy.....',
  '..wbbbbb.....',
  '.wwbwbbb.....',
  '..wbbbbb.....',
  '..wbbbbbb....',
  '...bbbbbbb...',
  'w..bbbbbbbbb.',
  'ww.bbbbbbbbbb',
  'w..ccccccccck',
  '...kkkkkkkkk.',
  '.............',
  '.............',
]);
defineIcon('hp',{ r:'#ff4a5e', d:'#c42040', w:'#ffd0d8' },iconHalf([
  '.rrrrr.',
  'rwwrrrr',
  'rwrrrrr',
  'rrrrrrr',
  'rrrrrrr',
  '.rrrrrr',
  '..rrrrd',
  '...rrdd',
  '....rdd',
  '.....rd',
  '......d',
  '.......',
  '.......',
]));
defineIcon('magnet',{ r:'#ff4a4a', h:'#ff9a9a', w:'#e8f2ff', b:'#4a9dff', d:'#b02030' },iconHalf([
  '.wwwb..',
  '.wwwb..',
  '.bbbb..',
  '.rhrr..',
  '.rhrr..',
  '.rrrr..',
  '.rrrrrr',
  '.rrrrrr',
  '..rrrrr',
  '...rrrr',
  '....rrd',
  '.......',
  '.......',
]));
defineIcon('shield',{ b:'#3f9bff', c:'#8fe9ff', a:'#c9f6ff', w:'#ffffff' },iconPaint(a=>{
  a.disc(6,6,5.9,'b').disc(6,6,4.7,'c').disc(6,6,3.2,'a');
  a.pts('w',3,3,4,2,5,2,3,4,2,5);
  a.pts('w',10,9,9,10);
  a.pts('b',6,0,6,12,0,6,12,6);
}));
defineIcon('rage',{ r:'#ff4a3a', o:'#ff9a38', k:'#3a0f18', y:'#ffe06c', w:'#ffffff', d:'#b0202e' },iconHalf([
  '..ooooo',
  '.orrrrr',
  'rkrrrrr',
  'rrkkrrr',
  'ryykkkr',
  'ryykrrr',
  'rrrrrrr',
  'rkwkwkw',
  'rkkkkkk',
  '.rrrrrr',
  '..ddddd',
  '.......',
  '.......',
]));
defineIcon('regen',{ g:'#5fd86a', l:'#b8f59a', d:'#2f8a3c', w:'#ffffff' },iconHalf([
  '......w',
  '.....ww',
  '......w',
  '.gg...d',
  'glggg.d',
  'gllgggd',
  '.gggggd',
  '..ggggd',
  '.....gd',
  '......d',
  '......d',
  '....ddd',
  '.......',
]));
defineIcon('xp2',{ b:'#3f9bff', c:'#8fd8ff', x:'#2d62d8', w:'#ffffff', y:'#ffe66d', k:'#1b2a5a' },iconPaint(a=>{
  a.each((x,y)=>{
    const dx=x-5, dy=y-5, m=Math.abs(dx)+Math.abs(dy);
    if(m>5) return null;
    if(m<=1) return 'w';
    return dx+dy<0?'c':dx>=0&&dy>=0?'x':'b';
  });
  a.pts('w',3,2,2,3);
  a.rect(8,7,5,6,'k');
  a.stamp(9,8,['yyy','..y','yyy','y..','yyy']);
}));
defineIcon('freeze',{ b:'#7fd6ff', c:'#c9f1ff', w:'#ffffff', d:'#4a9de8' },iconHalf([
  '......w',
  '.....cw',
  '.....cw',
  '....cbw',
  '..c.cbw',
  '.cb.cbw',
  '.cbbcbw',
  '.cbbbbb',
  '.bbbbbb',
  '.bbdbbb',
  '.bddbbd',
  '.dddddd',
  '.......',
]));
defineIcon('smite',{ g:'#a9b4d8', d:'#6b76a0', w:'#e8ecff', y:'#ffe067', z:'#ffb300' },iconPaint(a=>{
  a.stamp(0,0,[
    '...gggg......',
    '.gggwwgggg...',
    'ggwwgggggggg.',
    'gggggggggggg.',
    '.dddddddddd..',
  ]);
  a.stamp(1,5,['.yy','yy.','.zz','zz.','z..']);
  a.stamp(5,5,['..yy','.yy.','yyyy','.zz.','zz..','z...']);
  a.stamp(9,5,['.yy','yy.','.zz','zz.','z..']);
}));
defineIcon('swap',{ c:'#85d7ff', y:'#ffe082', b:'#5b8cff' },iconPaint(a=>{
  a.line(1,4,9,4,'c').line(1,3,9,3,'c');
  a.stamp(9,1,['y..','yy.','yyy','yyyy','yyy','yy.','y..']);
  a.line(3,9,11,9,'b').line(3,10,11,10,'b');
  a.stamp(0,6,['..y','.yy','yyy','yyy','yyy','.yy','..y']);
}));
defineIcon('ult',{ o:'#ff9d2e', y:'#ffd93a', w:'#fff3a8', s:'#d9dff2', n:'#6b3b10' },iconPaint(a=>{
  a.rect(4,0,5,2,'s').rect(2,2,9,11,'o').rect(3,3,7,9,'y').pts('w',3,3,4,3,3,4);
  a.stamp(4,3,[
    '...nn',
    '..nn.',
    '.nn..',
    'nnnnn',
    '..nn.',
    '.nn..',
    'nn...',
  ]);
}));
defineIcon('wult',{ y:'#ffe066', o:'#ff9d2e', w:'#ffffff', r:'#ff5a3a' },iconPaint(a=>{
  a.line(6,0,6,12,'y').line(0,6,12,6,'y').line(1,1,11,11,'o').line(11,1,1,11,'o');
  a.disc(6,6,3.4,'r').disc(6,6,2.6,'o').disc(6,6,1.6,'y').px(6,6,'w');
}));
defineIcon('lifesteal',{ r:'#ff3a52', d:'#b01e3c', w:'#ffd0d8' },iconHalf([
  '......r',
  '......r',
  '.....rr',
  '.....rr',
  '....rrr',
  '...rrrr',
  '..rwrrr',
  '..rwrrr',
  '.rwrrrr',
  '.rrrrrd',
  '.rrrrdd',
  '..rrddd',
  '...dddd',
]));
defineIcon('heal',{ g:'#4ed87a', d:'#1f8a4a', w:'#ffffff', l:'#a8f5c0' },iconPaint(a=>{
  a.rect(4,0,5,2,'d').rect(1,2,11,11,'g').rect(1,2,11,1,'l').rect(1,12,11,1,'d');
  a.rect(5,4,3,7,'w').rect(3,6,7,3,'w');
}));
defineIcon('armor',{ m:'#6f819c', s:'#c9d5e5', w:'#ffffff', b:'#8ec8ff', k:'#2a2f45', r:'#ff5a4a' },iconHalf([
  '......r',
  '.....rr',
  '..mmmrr',
  '.msssrr',
  'msswsss',
  'mssssss',
  'mkkkkkk',
  'mkbbkbk',
  'msssmmm',
  'msssm..',
  '.mssm..',
  '..mmm..',
  '.......',
]));

/* ---------- 杂项 ---------- */
defineIcon('bug',{ k:'#5a5478', h:'#e4d6c2', e:'#ff4a4a', g:'#c4b8a6', s:'#f8efe0', w:'#d8f6ff', v:'#7fd3ff', p:'#d8d4ee' },iconHalf([
  '......p',
  '......p',
  '.....eh',
  '....wgg',
  '...wvgg',
  '..wv.gg',
  '.wv..gg',
  'wv..pgk',
  'v..p.gs',
  '..p..gk',
  '.p...gs',
  '......k',
  '......s',
]));
defineIcon('wave',{ b:'#3f9bff', c:'#9fe3ff', w:'#ffffff' },iconPaint(a=>{
  for(let i=0;i<2;i++){
    const base=2+i*6;
    for(let x=0;x<13;x++){
      const y=base+Math.round(Math.sin(x*.8+i*1.5)*1.5);
      a.px(x,y,'c'); a.px(x,y+1,'b'); a.px(x,y+2,'b');
    }
  }
  a.pts('w',3,0,10,6,2,6);
}));
defineIcon('skull',{ w:'#f5f7ff', b:'#b7c3ee', k:'#2a1f45', r:'#ff4a4a' },iconHalf([
  '..wwwww',
  '.wwwwww',
  'wwwwwww',
  'wwwwwww',
  'wkkkwww',
  'wkrkwww',
  'wwkkwwk',
  '.wwwwww',
  '..wwbww',
  '..wbwbw',
  '..wwwww',
  '.......',
  '.......',
]));
defineIcon('dash',{ c:'#5ad8ff', w:'#e8fbff', y:'#ffe071', d:'#2f9de0' },iconPaint(a=>{
  [[2,'c'],[7,'w']].forEach(([ox,col])=>{
    for(let j=0;j<5;j++){
      a.px(ox+j,2+j,col); a.px(ox+j+1,2+j,col); a.px(ox+j,10-j,col); a.px(ox+j+1,10-j,col);
    }
  });
  a.pts('d',0,4,0,6,1,6,0,8);
}));
defineIcon('bolt',{ y:'#ffe94a', z:'#ffa800', w:'#fffbd0', o:'#ff7a1a' },[
  '.......yyyy..',
  '......ywyy...',
  '.....ywyy....',
  '....ywyy.....',
  '...yyyyyyyy..',
  '...yyyyyyzz..',
  '.......yyzz..',
  '......yyzz...',
  '.....yyzz....',
  '....yyzz.....',
  '...yzzo......',
  '..yzoo.......',
  '..zo.........',
]);
defineIcon('sword',{ b:'#b9ecff', c:'#6fb8ee', y:'#ffd23f', h:'#8a5a36', w:'#ffffff' },iconHalf([
  '......w',
  '.....bw',
  '.....bw',
  '.....bw',
  '.....bc',
  '.....bc',
  '.....bc',
  '.....bc',
  '.yyyyyy',
  '.....hh',
  '.....hh',
  '....yyy',
  '.......',
]));
defineIcon('warn',{ y:'#ffd23f', o:'#ff9a2e', k:'#3a2410' },[
  '......y......',
  '.....yyy.....',
  '.....yky.....',
  '....yykyy....',
  '....yykyy....',
  '...yyykyyy...',
  '...yyykyyy...',
  '..yyyyyyyyy..',
  '..yyyykyyyy..',
  '.yyyyyyyyyyy.',
  '.yyyyyyyyyyo.',
  'yyyyyyyyyyyoo',
  'ooooooooooooo',
]);
defineIcon('crown',{ y:'#ffd93a', o:'#ff9d2e', w:'#fff3b0', r:'#ff4a5e', c:'#4ad8ff' },[
  '.............',
  '.y....y....y.',
  '.yy..yyy..yy.',
  '.yyy.yyy.yyy.',
  '.yyyyyyyyyyy.',
  '.ywyyyryyyyy.',
  '.yyyyyyyyyyy.',
  '.yyyyyyyyyyy.',
  '.ooooooooooo.',
  '.oyocoyocoyo.',
  '.ooooooooooo.',
  '.............',
  '.............',
]);
defineIcon('trophy',{ y:'#ffd93a', o:'#ff9d2e', w:'#fff3b0', b:'#7a4d24', d:'#c97a1a' },iconHalf([
  'yyyyyyy',
  'ywwyyyy',
  'ywyyyyy',
  'o.yyyyy',
  'o.yyyyy',
  '.oyyyyy',
  '..oyyyy',
  '....yyy',
  '.....dd',
  '.....dd',
  '...bbbb',
  '..bbbbb',
  '.......',
]));
defineIcon('crate',{ w:'#c88a45', d:'#8d5c30', m:'#f0d07d', k:'#6b4220' },[
  'kkkkkkkkkkkkk',
  'kwwwwwwwwwwwk',
  'kwdwwwwwwwdwk',
  'kwwdwwwwwdwwk',
  'kwwwdwwwdwwwk',
  'kwwwwdmdwwwwk',
  'kwwwwmmmwwwwk',
  'kwwwwdmdwwwwk',
  'kwwwdwwwdwwwk',
  'kwwdwwwwwdwwk',
  'kwdwwwwwwwdwk',
  'kwwwwwwwwwwwk',
  'kkkkkkkkkkkkk',
]);
defineIcon('star',{ y:'#ffd93a', o:'#ff9d2e', w:'#fff7c8' },iconHalf([
  '......y',
  '......y',
  '.....yy',
  '.....yw',
  'yyyyyyw',
  '.yyyyyy',
  '..yyyyy',
  '..yyyyy',
  '.yyyoyy',
  '.yyo.yy',
  '.yo...y',
  '.......',
  '.......',
]));

/* ---------- 渲染 ---------- */
const iconCanvasCache = new Map();
const iconUrlCache = new Map();
const iconTextureCache = new Map();
let iconBlankUrl = '';

function iconScaleFor(px){ return Math.max(1,Math.round((px||48)/16)); }
function iconBlankDataURL(){
  if(!iconBlankUrl&&typeof document!=='undefined'){
    const c=document.createElement('canvas');
    c.width=c.height=2;
    iconBlankUrl=c.toDataURL();
  }
  return iconBlankUrl;
}
/* 把一个图标渲染成 16s×16s 的像素数组（颜色字符串或 null） */
function iconBitmap(data,s){
  const N=16*s, e=Math.max(1,Math.round(s*.6)), o=Math.max(1,Math.round(s*.45));
  const bw=data.w*s+e+2*o, bh=data.h*s+e+2*o;
  const ox=Math.floor((N-bw)/2)+o, oy=Math.floor((N-bh)/2)+o;
  const front=new Array(N*N).fill(null), body=new Array(N*N).fill(null);
  const at=(x,y)=>x>=0&&y>=0&&x<N&&y<N?y*N+x:-1;
  for(const cell of data.cells){
    for(let j=0;j<s;j++) for(let i=0;i<s;i++){
      const k=at(ox+cell.x*s+i,oy+cell.y*s+j);
      if(k>=0) front[k]=cell.color;
    }
  }
  const isFront=(x,y)=>{ const k=at(x,y); return k>=0&&front[k]!==null; };
  const base=front.slice();
  if(s>=3){
    const bevel=s>=6?2:1;
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){
      const c=base[y*N+x]; if(c===null) continue;
      let top=false,left=false,bottom=false,right=false;
      for(let d=1;d<=bevel;d++){
        if(!isFront(x,y-d)) top=true;
        if(!isFront(x-d,y)) left=true;
        if(!isFront(x,y+d)) bottom=true;
        if(!isFront(x+d,y)) right=true;
      }
      if(top||left) front[y*N+x]=iconShade(c,1.3);
      else if(bottom||right) front[y*N+x]=iconShade(c,.72);
    }
  }
  for(let i=0;i<N*N;i++) body[i]=front[i];
  for(let k=1;k<=e;k++){
    for(let y=N-1-k;y>=0;y--) for(let x=N-1-k;x>=0;x--){
      const c=base[y*N+x]; if(c===null) continue;
      const t=(y+k)*N+(x+k);
      if(body[t]===null) body[t]=iconShade(c,.5);
    }
  }
  let mask=body.map(c=>c!==null);
  const outline=new Array(N*N).fill(false);
  for(let r=0;r<o;r++){
    const next=mask.slice();
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){
      if(mask[y*N+x]) continue;
      if((x>0&&mask[y*N+x-1])||(x<N-1&&mask[y*N+x+1])||(y>0&&mask[(y-1)*N+x])||(y<N-1&&mask[(y+1)*N+x])){ next[y*N+x]=true; outline[y*N+x]=true; }
    }
    mask=next;
  }
  for(let i=0;i<N*N;i++) if(outline[i]) body[i]=iconInk;
  return {N,pixels:body};
}
function iconCanvas(key,px){
  const data=iconDataByKey[key];
  if(!data||typeof document==='undefined') return null;
  const s=iconScaleFor(px), ck=key+'@'+s;
  let cached=iconCanvasCache.get(ck);
  if(cached) return cached;
  const {N,pixels}=iconBitmap(data,s);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=N;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  for(let y=0;y<N;y++){
    let x=0;
    while(x<N){
      const c=pixels[y*N+x];
      if(c===null){ x++; continue; }
      let x2=x+1;
      while(x2<N&&pixels[y*N+x2]===c) x2++;
      ctx.fillStyle=c;
      ctx.fillRect(x,y,x2-x,1);
      x=x2;
    }
  }
  iconCanvasCache.set(ck,canvas);
  return canvas;
}
function iconURL(key,px=48){
  const ck=key+'@'+iconScaleFor(px);
  let url=iconUrlCache.get(ck);
  if(url!==undefined) return url;
  const canvas=iconCanvas(key,px);
  url=canvas?canvas.toDataURL():iconBlankDataURL();
  iconUrlCache.set(ck,url);
  return url;
}
function iconHTML(key,px=32){
  const size=iconScaleFor(px)*16;
  return `<img class="bico" src="${iconURL(key,px)}" width="${size}" height="${size}" alt="" draggable="false" style="image-rendering:pixelated;vertical-align:middle">`;
}
function iconTexture(key){
  if(iconTextureCache.has(key)) return iconTextureCache.get(key);
  const canvas=iconCanvas(key,64);
  if(!canvas||typeof PIXI==='undefined') return null;
  try{
    const tex=PIXI.Texture.from(canvas);
    if(tex&&tex.source&&tex.source.scaleMode!==undefined) tex.source.scaleMode='linear';
    if(tex&&tex.baseTexture&&PIXI.SCALE_MODES) tex.baseTexture.scaleMode=PIXI.SCALE_MODES.LINEAR;
    iconTextureCache.set(key,tex);
    if(typeof scene!=='undefined'&&scene.textures) scene.textures['icon_'+key]=tex;
    return tex;
  }catch(err){
    iconTextureCache.set(key,null);
    return null;
  }
}
function iconSprite(l,key,x,y,size,alpha=1,rot=0){
  const tex=iconTexture(key);
  if(!l||!tex) return;
  const s=nextSprite(l,tex);
  setAnchor(s,.5,.5);
  s.position.set(x,y);
  s.width=size;
  s.height=size;
  s.tint=0xffffff;
  s.alpha=Math.max(0,Math.min(1,alpha));
  setRot(s,rot||0);
  setBlend(s,'normal');
  return s;
}
function buildIconTextures(){
  for(const key of ICON_KEYS){
    try{ iconTexture(key); }
    catch(err){ /* 渲染器尚未就绪或单个图标失败时静默跳过 */ }
  }
}
