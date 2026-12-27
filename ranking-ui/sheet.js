/* 検索結果のカタログPDF（自社 ranking・メーカー supplier-ranking 共通。見た目は sheet.css）。
   商品は見出しごとに売れた順（または品番順）で1回だけ載せ、順位・画像・販売数・品番をまとめて読めるようにする。
   小さいカテゴリは同じ行に並べ、行の高さはその行の画像に合わせる（空白を減らして1枚の情報量を保つ）。

   SHEET.open(model, show)
     model = {q, sub:[期間, 店舗…], n, qty, amount, metric:'qty'|'amount', cols:1行の商品数の標準, maxH:縦長の画像の高さの上限, extra:['amount']（個数の横に金額も出す）, so:欠品の行を出すか, cmp(a,b)=品番順,
              cats:[{name, n, qty, amount, tail:後ろにまとめるか（手帳）, series:[{label, items:[{code,name,v,maker,price,qty,amount,rank,so,img:{thumb,full,w,h}}]}]}]}
     show(render) = アプリのプレビューを開き、render(入れ物) でページを作らせる関数 */
const SHEET=(()=>{
  const GAP=9, ROWW=281/25.4*96, KEY='ec_sheet_order_v1';
  let order='rank', cur=null;
  try{if(localStorage.getItem(KEY)==='code')order='code';}catch(e){}
  const num=v=>Math.round(v).toLocaleString();
  const el=h=>{const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild;};

  function open(model,show){cur={model,show};show(render);}
  function setOrder(o){order=o;try{localStorage.setItem(KEY,o);}catch(e){} if(cur)cur.show(render);}

  // 見出しごとの商品を、行（最大 cols 点）に割り付ける。いまの行の残りに丸ごと入る見出しだけ同じ行に続け、入らなければ次の行から始める。
  // 右側が空くときは、後ろにある小さい見出しのうち、そこに丸ごと入るものを先に置いて埋める（tail の違うもの＝手帳の前後は入れ替えない）
  function layout(m,cols){
    const rows=[]; let row=null, left=0;
    const next=()=>{row=[];rows.push(row);left=cols;};
    const take=(list,size,ok)=>{   // 次に置くもの。先頭が入ればそれ、入らなければ残りに一番ぴったり入るもの
      if(left<cols&&size(list[0])>left){let k=-1;list.forEach((c,n)=>{if(size(c)<=left&&ok(c,list[0])&&(k<0||size(c)>size(list[k])))k=n;});if(k>0)return list.splice(k,1)[0];}
      return list.shift();
    };
    const cats=[...m.cats];
    while(cats.length){
      const c=take(cats,c=>c.items,(a,b)=>!a.tail===!b.tail);
      if(!row||c.items>left)next();
      const ser=[...c.series]; let head=true;
      while(ser.length){
        const s=take(ser,s=>s.items.length,a=>a.label!=='その他');
        const list=order==='code'?[...s.items].sort(m.cmp):[...s.items].sort((a,b)=>a.rank-b.rank);
        if(list.length>left)next();
        for(let i=0;i<list.length;){
          if(!left)next();
          const part=list.slice(i,i+left);
          row.push({c,s,items:part,catHead:head,serHead:!!s.label&&i===0}); head=false;
          i+=part.length; left-=part.length;
        }
      }
    }
    return rows;
  }
  // 画像の大きさ。幅いっぱいを基本に、縦長は高さの上限で止める
  const fit=(im,w,maxH)=>{const r=im.w&&im.h?im.h/im.w:1.4, k=Math.min(w,maxH/r);return {w:Math.round(k),h:Math.round(k*r)};};
  // 商品番号は、長いものだけ字を少し小さくして1行に収める（それでも入らないほど長いものは折り返す）
  const codeHtml=(c,w)=>{const z=Math.max(6.3,Math.min(7.5,w/(String(c).length*.6)));return `<span${z<7.5?` style="font-size:${z.toFixed(1)}px"`:''}>${x(c)}</span>`;};
  function card(it,s,c,m,W){
    const amt=m.metric==='amount', v=amt?it.amount:it.qty, z=it.z;
    const main=amt?`<b>¥${num(it.amount)}</b>`:`<b>${num(it.qty)}<small>個</small></b>`, sub=!m.extra.includes('amount')?'':amt?`<em>${num(it.qty)}個</em>`:`<em>¥${num(it.amount)}</em>`, len=sub?(num(it.qty)+num(it.amount)).length+(it.rank>99?1:0)+(amt?1.5:0):0, tight=len>11?' tt t2':len>8?' tt':'';
    // メーカー名は、カテゴリの中がすべて同じメーカーなら見出しに1回だけ書く。単価は、カテゴリの商品番号が短ければその横、長ければメーカー名（無ければバリエーション名）の横
    const mk=c.maker?'':it.maker, at=!it.maker||!c.long?'c':mk?'m':it.v?'v':'c', price=`<span>¥${num(it.price||0)}</span>`;
    return `<div class="sh-p" style="width:${W}px"><div class="sh-im">${z?`<img data-src="${it.img.thumb}" width="${z.w}" height="${z.h}" alt="" onerror="this.onerror=null;this.src='${it.img.full}'">`:'<span class="sh-no">画像なし</span>'}</div>`
      +`<div class="sh-bar${c.n>1?'':' one'}"><i style="width:${Math.max(v>0?2:0,v/(c.max||1)*100).toFixed(1)}%"></i></div>`
      +`<div class="sh-q${amt?' am':''}${tight}">${s.items.length>1?`<span class="sh-r r${it.rank}">${it.rank}</span>`:''}${main}${sub}</div>`
      +`<div class="sh-tx"><div class="sh-n">${x(UI.disp(it.name))}</div>`
      +(it.v?`<div class="sh-v"><span>${x(UI.disp(it.v))}</span>${at==='v'?price:''}</div>`:'')+'</div>'
      +(mk?`<div class="sh-cd"><span>${x(mk)}</span>${at==='m'?price:''}</div>`:'')+`<div class="sh-cd">${codeHtml(it.code,at==='c'?W-28:W)}${at==='c'?price:''}</div>`
      +(m.so?`<div class="sh-so">${it.so?'欠品 '+x(it.so):''}</div>`:'')+'</div>';
  }
  // 幅の狭い見出し（1〜2点）は、手帳の「ダイアリー」を省き、はみ出す長さなら字を少し小さくする
  const headName=(c,n)=>n<3?UI.disp(c.name).replace(/ダイアリー$/,''):UI.disp(c.name);
  const headSize=(c,w)=>{const l=[...headName(c,1)].reduce((t,ch)=>t+(ch.charCodeAt(0)<256?.58:1.02),0);return l*10>w?` style="font-size:${Math.max(8,w/l).toFixed(1)}px"`:'';};
  function rowHtml(row,m,W,maxH,cont){
    const span=n=>n*W+(n-1)*GAP; let ih=34;
    for(const g of row)for(const it of g.items){it.z=it.img?fit(it.img,W-4,maxH):null;if(it.z)ih=Math.max(ih,it.z.h);}
    // 同じカテゴリの見出しが続くところは、カテゴリの線を1本につなげる
    const cats=[]; for(const g of row){const l=cats[cats.length-1];if(l&&l[0].c===g.c)l.push(g);else cats.push([g]);}
    const more='<span>（続き）</span>';
    return `<div class="sh-row" style="--ih:${ih}px;gap:${GAP}px">${cats.map((gs,ci)=>{
      const c=gs[0].c, n=gs.reduce((t,g)=>t+g.items.length,0), ct=cont&&ci===0&&!gs[0].catHead;
      const ch=gs[0].catHead||ct?`<div class="sh-ch${n<3?' sm':''}"><b${n<3?headSize(c,span(n)):''}>${x(headName(c,n))}</b>${ct?more:n>2?`<span>${c.n.toLocaleString()}種</span><span>${num(c.qty)}個</span><span>¥${num(c.amount)}</span>${c.maker?`<span>${x(c.maker)}</span>`:''}`:c.n>1?`<span>${num(c.qty)}個</span>`:''}</div>`:'';
      return `<div class="sh-c" style="width:${span(n)}px">${m.cats.length>1||c.name!==m.q?ch:''}<div class="sh-in" style="gap:${GAP}px">${gs.map((g,gi)=>{
        const k=g.items.length, sc=ct&&gi===0&&g.s.label&&!g.serHead;
        const sh=g.serHead||sc?`<div class="sh-sh"><b>${x(UI.disp(g.s.label))}</b>${sc?more:k>2?`<span>${g.s.items.length}種</span><span>${num(g.s.items.reduce((t,i)=>t+i.qty,0))}個</span>`:''}</div>`:'';
        return `<div class="sh-s" style="width:${span(k)}px">${sh}<div class="sh-in" style="gap:${GAP}px">${g.items.map(it=>card(it,g.s,c,m,W)).join('')}</div></div>`;}).join('')}</div></div>`;}).join('')}</div>`;
  }
  function render(box){
    const m=cur.model, C=m.cols, H=m.maxH;
    m.cats.forEach(c=>{const mks=new Set(c.series.flatMap(s=>s.items.map(i=>i.maker||'')));c.items=c.series.reduce((t,s)=>t+s.items.length,0);c.maker=mks.size===1&&c.items>2?[...mks][0]:'';c.long=c.series.some(s=>s.items.some(i=>String(i.code).length>13));c.max=Math.max(1,...c.series.flatMap(s=>s.items.map(i=>m.metric==='amount'?i.amount:i.qty)));});
    // 点数が少なく1枚に収まるときは、画像を大きくして紙いっぱいに使う。
    // 多いときは、画像の高さと1行の点数を少しずつ変えて組んでみて、紙の下が一番空かないものにする（小さくする分は少し不利にして、必要なときだけ縮める。点数がとても多いときは試さない）
    let best=[C,H-12], min=1e9, area=0;
    if(m.n<=C*4)for(let c=Math.max(C-5,8);c<=C;c++)for(const k of [1.8,1.6,1.4,1.2,1]){
      if(pages(box,m,c,H*k)>1)continue;
      const a=m.cats.reduce((t,c)=>t+c.series.reduce((u,s)=>u+s.items.reduce((v,i)=>v+(i.z?i.z.w*i.z.h:0),0),0),0);
      if(a>area){area=a;best=[c,H*k];} break;
    }
    if(!area&&m.n<=600)[[C,H],[C,H-6],[C,H-12],[C,H-18],[C+1,H-6],[C+1,H-14]].forEach((b,i)=>{const n=pages(box,m,...b)+i*.05;if(n<min){min=n;best=b;}});
    pages(box,m,...best);
    box.querySelectorAll('img[data-src]').forEach(i=>{i.src=i.dataset.src;});
  }
  // 1行の点数と画像の高さを決めて全ページを組み、使った枚数（最後のページは埋まった割合）を返す
  function pages(box,m,cols,maxH){
    const W=Math.floor((ROWW-GAP*(cols-1))/cols*100)/100, rows=layout(m,cols);
    box.innerHTML=''; const pg=[]; let body=null;
    m.cats.forEach(c=>{c.page=0;});
    const newPage=()=>{
      const first=!pg.length, p=el(`<div class="sh-page">${first?`<div class="sh-top"><div class="sh-t"><small>検索結果</small><b>${x(m.q)}</b></div>
        <div class="sh-k"><b>${m.n.toLocaleString()}<i>種</i></b>商品</div><div class="sh-k"><b>${num(m.qty)}<i>個</i></b>個数</div><div class="sh-k"><b>¥${num(m.amount)}</b>税抜金額</div></div>${indexHtml(m)}`
        :`<div class="sh-run"><span>検索結果　<b>${x(m.q)}</b></span><span>${m.sub.map(x).join('　')}</span></div>`}<div class="sh-body"></div>
        <div class="sh-foot"><span>${first?m.sub.map(x).join('　')+'　　':''}順位は見出しごと。画像の下の線は、カテゴリで一番売れた商品と比べた${m.metric==='amount'?'金額':'個数'}</span><span class="sh-pn"></span></div></div>`);
      box.appendChild(p); pg.push(p); body=p.querySelector('.sh-body');
    };
    const tall=(nd,q)=>Math.max(...[...nd.querySelectorAll(q)].map(e=>e.offsetHeight))+'px';
    // 商品名は途中で切らず、行の中で一番行数の多い名前に高さをそろえる
    const put=(row,cont)=>{const nd=el(rowHtml(row,m,W,maxH,cont)); body.appendChild(nd);
      nd.style.setProperty('--th',tall(nd,'.sh-tx')); nd.style.setProperty('--ph',tall(nd,'.sh-p')); return nd;};
    // 余った高さは行の間に少しずつ配る
    const spread=()=>{const n=body.childElementCount, free=body.clientHeight-body.scrollHeight+(body.lastElementChild?Math.max(0,body.getBoundingClientRect().bottom-body.lastElementChild.getBoundingClientRect().bottom):0);
      if(n>1&&free>0)body.style.setProperty('--rg',(11+Math.min(15,free/(n-1)-.5))+'px');};
    newPage();
    for(const row of rows){
      const nd=put(row,!body.childElementCount&&pg.length>1);
      if(body.scrollHeight>body.clientHeight+1&&body.childElementCount>1){nd.remove();spread();newPage();put(row,true);}
      row.forEach(g=>{if(!g.c.page)g.c.page=pg.length;});
    }
    pg.forEach((p,i)=>{p.querySelector('.sh-pn').textContent=`${i+1} ／ ${pg.length}`;});
    pg[0].querySelectorAll('.sh-ix q').forEach((q,i)=>{q.textContent='p.'+m.cats[i].page;});
    return pg.length-1+(body.lastElementChild.offsetTop+body.lastElementChild.offsetHeight-body.offsetTop)/body.clientHeight;
  }
  function indexHtml(m){
    if(m.cats.length<2)return '';
    const v=c=>m.metric==='amount'?c.amount:c.qty, max=Math.max(...m.cats.map(v)), cols=5, rows=Math.ceil(m.cats.length/cols);
    return `<div class="sh-idx" style="grid-template-rows:repeat(${rows},14px);grid-template-columns:repeat(${cols},minmax(0,1fr))">${m.cats.map(c=>`<div class="sh-ix"><span>${x(UI.disp(c.name).replace(/ダイアリー$/,''))}</span><u><i style="width:${(v(c)/max*100).toFixed(1)}%"></i></u><em>${m.metric==='amount'?'¥'+num(c.amount):num(c.qty)+'個'}</em><q></q></div>`).join('')}</div>`;
  }
  // プレビューの上の帯（tools＝ボタンの並び）に、並び順の切り替えを出す。検索結果のカタログ以外では消す
  function bar(tools,on,codeLabel){
    let o=tools.querySelector('.sh-ord'); if(o)o.remove(); if(!on)return;
    o=el(`<span class="sh-ord" role="group" aria-label="商品の並び順"><button type="button" data-o="rank">売れた順</button><button type="button" data-o="code">${codeLabel}順</button></span>`);
    o.querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.o===order);b.addEventListener('click',()=>{if(b.dataset.o!==order)setOrder(b.dataset.o);});});
    tools.insertBefore(o,tools.querySelector('button'));
  }
  return {open,bar};
})();
