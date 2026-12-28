/* カタログPDF（自社 ranking・メーカー supplier-ranking 共通。検索結果・カテゴリ・メーカー・手帳のすべて。見た目は sheet.css）。
   標準の並びは、検索結果＝「売れた順」、カテゴリ・メーカー・手帳など＝「品番順の一覧＋売れ筋TOP10」（見出しごとに、上に細い売れ筋の帯、下に品番順の商品）。どちらも各商品に順位が付き、プレビューの上で切り替えられる。
   小さい見出しは同じ行に並べ、行の高さはその行の画像に合わせる（空白を減らして1枚の情報量を多くする）。

   SHEET.open(model, show)
     model = {sub:[期間, 店舗…], metric:'qty'|'amount', cols:1行の商品数の標準, maxH:縦長の画像の高さの上限, extra:['amount']（個数の横に金額も出す）, cmp(a,b)=品番順, sections:[…]}
     section（新しいページから始まる1まとまり）= {kind:'検索結果'|'カテゴリ'|'メーカー', title, cats:[…]}
     section.dense＝組み方の候補に足す [1行の点数の増減, 画像の高さの増減]（種類の多いカレンダーなど）
     cat = {name, tail:後ろにまとめるか（手帳）, flow:見出しが変わっても行を変えずに続けて並べ、売れ筋は先頭の表（見出しごと）にまとめるか（手帳の種類・カレンダーの年版）, series:[{label, items:[{code,name,v,maker,price,qty,amount,rank,so:欠品,img:{thumb,full,w,h}}]}]}
     show(render) = アプリのプレビューを開き、render(入れ物) でページを作らせる関数 */
const SHEET=(()=>{
  const GAP=8, ROWW=281/25.4*96, KEY='ec_sheet_order_v3_', TOP=10;
  let order='code', cur=null;
  // 手帳は始まり月で色を決める（冊子カタログのイメージカラーと同じ。1月＝赤、4月＝緑、10月＝青）。見出しの帯・棒・売れ筋の表・目次に使う
  // 同じ始まり月（カレンダーどうし）で違う年度が混ざるときは、同じ色のグラデーションにする（新しい年度ほど濃い）。[一番新しい年度, 1つ前, 2つ前, それより前]×[色, 帯の文字の色]
  const ED={
    1:{tint:'#FBEEEF',c:[['#C4222F','#fff'],['#D9656E','#fff'],['#E8979E','#7E121C'],['#F1C2C6','#7E121C']]},
    4:{tint:'#EBF5EF',c:[['#1F7A45','#fff'],['#549C72','#fff'],['#8FC3A4','#124A2A'],['#BFDDCB','#124A2A']]},
    10:{tint:'#ECF2F9',c:[['#1F5FA6','#fff'],['#5C8FC6','#fff'],['#97B9DE','#123C6C'],['#C4D8EC','#123C6C']]},
    cal:{tint:'#FDF0EA',c:[['var(--ac)','#fff'],['#F2A07C','#6E260C'],['#F6BCA2','#6E260C'],['#FAD5C5','#6E260C']]}};
  const edKey=name=>(String(name).match(/(\d+)月始まり/)||[])[1]||(/\d{4}年.*カレンダー/.test(name)?'cal':''), yearOf=name=>+(String(name).match(/(\d{4})年/)||[])[1]||0;
  // 返す値＝[色, 帯の文字の色, 売れ筋の表の地色]。年度が1つだけなら一番上の色。カレンダーは年版が混ざるときだけ
  const edOf=(name,m)=>{const k=edKey(name), E=ED[k]; if(!E)return null; const ys=m.years[k]||[]; return k==='cal'&&ys.length<2?null:[...E.c[Math.min(E.c.length-1,Math.max(0,ys.indexOf(yearOf(name))))],E.tint];};
  const edCss=d=>d?(d[0].startsWith('var')?'':`--ac:${d[0]};`)+`--on:${d[1]};--tint:${d[2]};`:'', edCls=d=>d?' ed':'';
  // 帯の見出しは、年の数字を大きくする
  const edText=(s,d)=>d?x(s).replace(/(\d{4})(年)/,'<i class="sh-y">$1</i>$2'):x(s);
  const num=v=>Math.round(v).toLocaleString();
  const el=h=>{const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild;};

  // 並び順の標準: 検索結果は売れた順、カテゴリ・メーカーなどは品番順＋売れ筋（切り替えた方を、それぞれ別に端末に覚える）
  const group=()=>cur.model.sections[0].kind==='検索結果'?'search':'list';
  function open(model,show){
    cur={model,show}; order=group()==='search'?'rank':'code';
    try{const s=localStorage.getItem(KEY+group());if(s==='rank'||s==='code')order=s;}catch(e){}
    show(render);
  }
  function setOrder(o){order=o;try{localStorage.setItem(KEY+group(),o);}catch(e){} if(cur)cur.show(render);}

  // 見出しごとの商品を、行（最大 cols 点）に割り付ける。いまの行の残りに丸ごと入る見出しだけ同じ行に続け、入らなければ次の行から始める。
  // 右側が空くときは、後ろにある小さい見出しのうち、そこに丸ごと入るものを先に置いて埋める（tail の違うもの＝手帳の前後は入れ替えない）
  function layout(m,cols){
    const rows=[]; let row=null, left=0;
    const next=()=>{if(row&&!row.length)return;row=[];rows.push(row);left=cols;};   // 空の行は作らない
    const take=(list,size,ok)=>{   // 次に置くもの。先頭が入ればそれ、入らなければ残りに一番ぴったり入るもの
      if(left<cols&&size(list[0])>left){let k=-1;list.forEach((c,n)=>{if(size(c)<=left&&ok(c,list[0])&&(k<0||size(c)>size(list[k])))k=n;});if(k>0)return list.splice(k,1)[0];}
      return list.shift();
    };
    const cats=[...m.cats];
    while(cats.length){
      const c=take(cats,c=>c.items,(a,b)=>!a.tail===!b.tail&&!a.flow);
      if(!row||c.items>left||c.flow)next();
      const ser=[...c.series]; let head=true;
      while(ser.length){
        const s=c.flow?ser.shift():take(ser,s=>s.items.length,a=>a.label!=='その他');
        const list=order==='code'?[...s.items].sort(m.cmp):[...s.items].sort((a,b)=>a.rank-b.rank);
        if(c.flow?left<Math.min(3,list.length):list.length>left)next();   // flow は3マス以上空いていれば、その行の途中から始める
        for(let i=0;i<list.length;){
          if(!left)next();
          const part=list.slice(i,i+left);
          row.push({c,s,items:part,catHead:head,serHead:!!s.label&&i===0,top:i===0&&order==='code'&&list.length>cols&&!c.flow}); head=false;
          i+=part.length; left-=part.length;
        }
      }
    }
    return rows;
  }
  // 画像の大きさ。幅いっぱいを基本に、縦長は高さの上限で止める
  const fit=(im,w,maxH)=>{const r=im.w&&im.h?im.h/im.w:1.4, k=Math.min(w,maxH/r);return {w:Math.round(k),h:Math.round(k*r)};};
  // 商品番号・メーカー名などは、長いものだけ字を少し小さくして1行に収める（それでも入らないほど長いものは、元の大きさで折り返す）
  const ctx=document.createElement('canvas').getContext('2d');
  const textW=(s,wt=400)=>{ctx.font=wt+" 100px 'Hanken Grotesk','Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Meiryo',sans-serif";return ctx.measureText(s).width/100;};   // 1pxの字での幅
  // 改行してよい言葉の切れ目に印（<wbr>）を付ける。「木製スタンド｜付き」「コンパクト｜マンスリー」。使えないブラウザでは印なし
  const seg=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('ja',{granularity:'word'}):null;
  const KEEP=/マン\nスリー|ウィー\nクリー|タン\nザック|マメ\nシバ|ダイ\nカット|ペン\nケース|サコッ\nシュ|キー\nリング|カー\nテン/g;   // 途中で分けない言葉
  const words=s=>{s=String(s); if(!seg||!/[ぁ-んァ-ヶ一-龠]/.test(s))return x(s); let o='';
    for(const {segment:w} of seg.segment(s))o+=(o&&!/[\s（(「【［[]$/.test(o)&&!/^[ぁ-んー\s、。・)）」】\]］｜|]/.test(w)&&/[ぁ-んァ-ヶー一-龠｜|]$/.test(o)&&/^[ァ-ヶ一-龠]/.test(w)?'\n':'')+w;
    return x(o.replace(KEEP,w=>w.replace('\n',''))).replace(/\n/g,'<wbr>');};
  const fitHtml=(c,w,min=5.8)=>{
    const n=(textW(String(c))-.015*String(c).length)*1.01, z=Math.min(7.5,w/n);   // 字間（-.015em）の分も引く
    return z>=min?`<span style="${z<7.5?`font-size:${z.toFixed(2)}px;`:''}white-space:nowrap">${x(c)}</span>`:`<span>${words(c)}</span>`;
  };
  // 売れ筋の行。lists＝列ごとの商品（1つの表の全部をまとめて渡す）、w＝1行の幅。返す値は列ごとの HTML。
  // 品番は必ず入れ、途中で切らない（2026-12-27 ユーザー指示）。two＝品番を商品名の下に置き、種類・色などをその横に書く
  // 字の大きさは1つの表の中でそろえる（2026-12-29 ユーザー指示：統一感は大事）。長い名前があれば表全体を 6.4px まで小さくし、それでも入らない名前だけをさらに小さくする
  function trRows(lists,m,two,pic,unit,w,big){
    const Z=7.5, C=two?7:7.5, all=lists.map(top=>{const nm=topNames(top);return top.map((i,k)=>{
      const v=i.v?UI.disp(i.v):'', q=m.metric==='amount'?'¥'+num(i.amount):num(i.qty)+unit, ps=two?14:big?16:12, room=w-(big?17:15)-(pic?ps+4:0)-textW(q,700)*(big?9:8)-8, name=two||!v?nm[k]:nm[k]+' '+v, v2=v&&two&&textW(i.code+'　'+v)*6*1.02>room?v.replace(/(ウィークリー|マンスリー)｜/,'｜'):v, under=two&&v?i.code+'　'+v2:String(i.code);   // 種類名が長すぎるときは「B6｜バーチカルノート」のように縮める
      return {i,q,name,under,fn:(room-(two?0:textW(under)*C+4))/(textW(name)*1.02), fc:two?room/(textW(under)*1.02):C};});});
    const flat=all.flat(), sn=Math.max(6.4,Math.min(Z,...flat.map(r=>r.fn))), sc=Math.max(6,Math.min(C,...flat.map(r=>r.fc))), px=(f,min,base)=>{const s=Math.max(min,Math.min(base,f));return `font-size:${s.toFixed(2)}px`;};
    return all.map(l=>l.map(({i,q,name,under,fn,fc})=>{
      const a=`<span class="sh-tn" style="${px(fn,5,sn)}">${x(name)}</span>`, b=`<span class="sh-tc" style="${px(fc,4.6,sc)}">${x(under)}</span>`;
      return `<div class="sh-tr${two?' two':''}"><span class="sh-r r${i.rank}">${i.rank}</span>${pic?i.img?`<img data-src="${i.img.thumb}" alt="">`:'<i></i>':''}${two?`<span class="sh-t2">${a}${b}</span>`:a+b}<b>${q}</b></div>`;}).join(''));
  }
  // 売れ筋の商品名。全部に共通する出だし（「FIT FRAME」「ワンポイント」など）は省いて、違いが見えるようにする
  function topNames(top){
    const nm=top.map(i=>UI.disp(i.name).trim()); let p=nm[0]; nm.forEach(n=>{while(!n.startsWith(p))p=p.slice(0,-1);});
    const kind=h=>/[A-Za-z0-9]/.test(h)?1:/[ァ-ヶー]/.test(h)?2:/[ぁ-ん一-龠]/.test(h)?3:0, cut=nm.some(n=>kind(p.slice(-1))&&kind(p.slice(-1))===kind(n[p.length]||''));   // 語の途中では切らない
    if(cut)p=p.slice(0,p.lastIndexOf(' ')+1); if(nm.length<2||nm.some(n=>n.trim()===p.trim()))p='';
    return nm.map(n=>n.slice(p.length));
  }
  // 見出しの売れ筋TOP10（2行以上になる見出しだけ。1行の見出しは、商品に付く順位の丸ですぐ分かる）
  function topHtml(s,m){
    const V=i=>m.metric==='amount'?i.amount:i.qty, top=[...s.items].filter(i=>V(i)>0).sort((a,b)=>a.rank-b.rank).slice(0,TOP);
    if(!top.length)return '';
    return `<div class="sh-top10"><span class="sh-tl">売れ筋<b>TOP${top.length}</b></span><div>${trRows([top],m,true,true,'個',(ROWW-16-46-14*4)/5,true)[0]}</div></div>`;
  }
  // 見出しごとの売れ筋を1つの表にまとめたもの（手帳の種類別・カレンダーの年版別。先頭に1回だけ）。見出しが4つまでならTOP10、多いときはTOP5
  function tableHtml(c,m){
    const V=i=>m.metric==='amount'?i.amount:i.qty, many=c.series.length>4, L=c.series.map(s=>({s,top:[...s.items].filter(i=>V(i)>0).sort((a,b)=>a.rank-b.rank).slice(0,many?5:TOP)})).filter(l=>l.top.length&&l.s.items.length>1);
    if(!L.length)return '';
    const n=L.length>10?Math.ceil(L.length/2):L.length, pic=n<=10, tw=(ROWW-16-12*(n-1))/n, one=!many&&(tw-14)/2<170, w=many||one?tw:(tw-14)/2, rows=trRows(L.map(l=>l.top),m,w<160,pic,'',w);   // one＝TOP10を2列に分けると狭すぎるとき（年版・種類が3つ以上）は、縦1列に並べる
    return `<div class="sh-t5${many?'':one?' t10 one':' t10'}" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${L.map(({s,top},k)=>`<div class="${edCls(edOf(s.label,m))}" style="${edCss(edOf(s.label,m))}"><b${many?labelSize(s.label,tw,8):''}>${x(UI.disp(s.label))}${many?'':'　売れ筋TOP'+top.length}</b><div>${rows[k]}</div></div>`).join('')}</div>`;
  }
  function card(it,s,c,m,W){
    const amt=m.metric==='amount', v=amt?it.amount:it.qty, z=it.z;
    const main=amt?`<b>¥${num(it.amount)}</b>`:`<b>${num(it.qty)}<small>個</small></b>`, sub=!m.extra.includes('amount')?'':amt?`<em>${num(it.qty)}個</em>`:`<em>¥${num(it.amount)}</em>`, big=num(v).length+(amt?1:0), sml=num(amt?it.qty:it.amount).length+1;
    // 個数と金額を横に並べて幅を超えるときは、はみ出す分だけ字を小さくする
    const room=W-(s.items.length>1?(it.rank>99?21:18):0)-(sub?4:0), need=big*(amt?6.6:7.4)+(amt?0:8.5)+(sub?sml*4.4+(amt?4:0):0), k=need>room?Math.max(.5,room/need-.02):1;
    // メーカー名は、カテゴリの中がすべて同じメーカーなら見出しに1回だけ書く。単価は、カテゴリの商品番号が短ければその横、長ければメーカー名（無ければバリエーション名）の横
    const mk=c.maker?'':it.maker, at=!c.long?'c':mk?'m':it.v?'v':'c', price=`<span>¥${num(it.price||0)}</span>`, pw=W-3-(num(it.price||0).length+1)*(W<66?3.6:4.3);
    return `<div class="sh-p${W<66?' nr':''}" style="width:${W}px"><div class="sh-im">${z?`<img data-src="${z.w>78||z.h>104?it.img.full:it.img.thumb}" width="${z.w}" height="${z.h}" alt="" onerror="this.onerror=null;this.src='${it.img.thumb}'">`:'<span class="sh-no">画像なし</span>'}</div>`
      +`<div class="sh-bar${c.n>1?'':' one'}"><i style="width:${Math.max(v>0?2:0,v/(c.max||1)*100).toFixed(1)}%"></i></div>`
      +`<div class="sh-q${amt?' am':''}"${k<1?` style="--k:${k.toFixed(2)}"`:''}>${s.items.length>1&&v>0?`<span class="sh-r r${it.rank}">${it.rank}</span>`:''}${main}${sub}</div>`
      +`<div class="sh-tx"><div class="sh-n${it.name.length>30?' ln':''}">${words(UI.disp(it.name))}</div>`
      +(it.v?`<div class="sh-v">${fitHtml(UI.disp(it.v),at==='v'?pw:W,6.3)}${at==='v'?price:''}</div>`:'')+'</div>'
      +(mk?`<div class="sh-cd">${fitHtml(mk,at==='m'?pw:W)}${at==='m'?price:''}</div>`:'')+`<div class="sh-cd">${fitHtml(it.code,at==='c'?pw+1:W)}${at==='c'?price:''}</div>`
      +(m.so?`<div class="sh-so">${it.so?'欠品 '+x(it.so):''}</div>`:'')+'</div>';
  }
  // 幅の狭い見出し（1〜2点）は、手帳の「ダイアリー」を省き、はみ出す長さなら字を少し小さくする
  // 帯の見出し（手帳・カレンダー）は、どれも同じ高さの1段にする。幅が足りないときは「ダイアリー」を省き、それでも足りなければ字を少し小さくする（1点だけのときは「始まり」も省く）
  const EDZ=11.5, subW=(c,n)=>n<2?0:10+textW(num(c.qty)+'個')*8.5;
  const headName=(c,n,w,d)=>{const s=UI.disp(c.name); return n<3||d&&textW(s,700)*EDZ*1.06+subW(c,n)+14>w?s.replace(d&&n<2?/(始まり)?ダイアリー$/:/ダイアリー$/,''):s;};
  const headSize=(c,w,d,n)=>{const z=d?EDZ:10, l=textW(headName(c,n,w,d),700)*1.02+(d?.5:0); if(d)w-=12+subW(c,n);return l*z>w?` style="font-size:${Math.max(7,w/l*.97).toFixed(1)}px"`:'';};
  const labelSize=(s,w,z=9.5)=>{const l=textW(UI.disp(s),700)*1.02;return l*z>w?` style="font-size:${Math.max(6,w/l*.98).toFixed(1)}px"`:'';};
  function rowHtml(row,m,W,maxH,cont){
    const span=n=>n*W+(n-1)*GAP; let ih=34;
    for(const g of row)for(const it of g.items){it.z=it.img?fit(it.img,W-4,maxH):null;if(it.z)ih=Math.max(ih,it.z.h);}
    // 同じカテゴリの見出しが続くところは、カテゴリの線を1本につなげる
    const cats=[]; for(const g of row){const l=cats[cats.length-1];if(l&&l[0].c===g.c)l.push(g);else cats.push([g]);}
    const more='<span>（続き）</span>';
    return `<div class="sh-row" style="--ih:${ih}px;gap:${GAP}px">${cats.map((gs,ci)=>{
      const c=gs[0].c, n=gs.reduce((t,g)=>t+g.items.length,0), ct=cont&&ci===0&&!gs[0].catHead;
      const e=edOf(c.name,m), ch=gs[0].catHead||ct?`<div class="sh-ch${n<3?' sm':''}"><b${n<3||e&&!ct?headSize(c,span(n),e,n):''}>${edText(headName(c,n,span(n),e),e)}</b>${ct?n>2?more:'':n>2&&!(e&&!c.flow)?`<span>${c.n.toLocaleString()}種</span><span>${num(c.qty)}個</span>${m.cats.length>1&&!c.flow?'':`<span>¥${num(c.amount)}</span>`}${c.maker?`<span>${x(c.maker)}</span>`:''}`:c.n>1?`<span>${num(c.qty)}個</span>`:''}</div>`:'';
      const tb=c.flow&&gs[0].catHead&&order==='code'?tableHtml(c,m):'';
      return `<div class="sh-c${edCls(e)}" style="${edCss(e)}width:${tb||e&&c.flow&&ch&&cats.length===1?Math.floor(ROWW):span(n)}px">${m.head?ch:''}${tb}<div class="sh-in" style="gap:${GAP}px">${gs.map((g,gi)=>{
        const k=g.items.length, sc=ct&&gi===0&&g.s.label&&!g.serHead, d=edOf(g.s.label,m), lb=d&&k<2?g.s.label.replace(/\s*カレンダー$/,''):g.s.label;   // 1点だけの帯は「2026年」だけにする
        const sh=g.serHead||sc?`<div class="sh-sh"><b${labelSize(lb,span(k)-(d?16:0),d?11:9.5)}>${edText(UI.disp(lb),d)}</b>${sc?k>2?more:'':k>2?`<span>${g.s.items.length}種</span><span>${num(g.s.items.reduce((t,i)=>t+i.qty,0))}個</span>`:''}</div>`:'';
        return `<div class="sh-s${edCls(d)}" style="${edCss(d)}width:${span(k)}px">${sh}${g.top?topHtml(g.s,m):''}<div class="sh-in" style="gap:${GAP}px">${g.items.map(it=>card(it,g.s,c,m,W)).join('')}</div></div>`;}).join('')}</div></div>`;}).join('')}</div>`;
  }
  // まとまりの中の合計・一番多い数などを先に求める
  function prep(sec,M){
    const m={...M,...sec}, sum=(l,k)=>l.reduce((s,i)=>s+i[k],0), V=i=>M.metric==='amount'?i.amount:i.qty;
    m.cats.forEach(c=>{
      const all=c.series.flatMap(s=>s.items), mks=new Set(all.map(i=>i.maker||''));
      c.items=c.n=all.length; c.qty=sum(all,'qty'); c.amount=sum(all,'amount'); c.max=Math.max(1,...all.map(V));
      c.maker=mks.size===1&&c.n>2?[...mks][0]:''; c.long=all.some(i=>String(i.code).length>13);
    });
    m.n=sum(m.cats,'n'); m.qty=sum(m.cats,'qty'); m.amount=sum(m.cats,'amount'); m.so=m.cats.some(c=>c.series.some(s=>s.items.some(i=>i.so)));
    m.years={}; m.cats.forEach(c=>[c.name,...c.series.map(s=>s.label)].forEach(n=>{const k=edKey(n), y=yearOf(n), l=m.years[k]||(m.years[k]=[]);if(k&&y&&!l.includes(y))l.push(y);}));
    Object.values(m.years).forEach(l=>l.sort((a,b)=>b-a));   // 始まり月ごとの年度（新しい順）
    m.head=m.cats.length>1||m.cats[0].name!==m.title;   // 題名と同じ見出しは繰り返さない
    if(!m.head)m.maker=m.cats[0].maker;
    return m;
  }
  function render(box){
    box.innerHTML=''; const secs=cur.model.sections.map(s=>prep(s,cur.model)), total=secs.reduce((t,m)=>t+m.n,0), pgs=[];
    for(const m of secs){
      const div=document.createElement('div'); div.className='sh-sec'; box.appendChild(div);
      compose(div,m,total<=1500);
      const base=pgs.length; pgs.push(...div.children);
      div.querySelectorAll('.sh-ix q').forEach((q,i)=>{q.textContent='p.'+(base+m.cats[i].page);});
    }
    pgs.forEach((p,i)=>{p.querySelector('.sh-pn').textContent=`${i+1} ／ ${pgs.length}`;});
    box.querySelectorAll('img[data-src]').forEach(i=>{i.src=i.dataset.src;});
  }
  // 1まとまりを、読みやすさと枚数のつり合いが一番よい大きさで組む
  function compose(box,m,tryAll){
    const C=m.cols, H=m.maxH; let best=[C+1,H-8], min=1e9, area=0;
    // 点数が少なく1枚に収まるときは、画像を大きくして紙いっぱいに使う
    if(m.n<=C*4)for(let c=Math.max(C-6,8);c<=C;c++)for(const k of [2,1.7,1.45,1.2,1]){
      if(pages(box,m,c,H*k)>1)continue;
      const a=m.cats.reduce((t,c)=>t+c.series.reduce((u,s)=>u+s.items.reduce((v,i)=>v+(i.z?i.z.w*i.z.h:0),0),0),0);
      if(a>area){area=a;best=[c,H*k];} break;
    }
    // 多いときは、画像の高さと1行の点数を少しずつ変えて組み、枚数が一番少ないものにする（同じ枚数なら大きい方。点数がとても多いときは試さず、詰めた大きさにする）
    if(!area&&tryAll)[[C-1,H+18],[C,H+14],[C,H+7],[C,H],[C,H-6],[C+1,H-2],[C+1,H-8],[C-1,H-16],[C+1,H-14],[C+2,H-8],[C+2,H-14],[C+1,H-20],[C+2,H-20],...(m.dense||[]).map(([a,b])=>[C+a,H+b])].forEach((b,i)=>{
      const n=pages(box,m,...b), s=Math.ceil(n)+(n%1)*.05+i*.03; if(s<min){min=s;best=b;}});
    pages(box,m,...best,true);
  }
  // 1行の点数と画像の高さを決めて全ページを組み、使った枚数（最後のページは埋まった割合）を返す。c.page＝見出しが載るページ（まとまりの中で何枚目か）
  function pages(box,m,cols,maxH,final){
    const W=Math.floor((ROWW-GAP*(cols-1))/cols*100)/100, rows=layout(m,cols);
    box.innerHTML=''; const pg=[]; let body=null;
    m.cats.forEach(c=>{c.page=0;}); const ed=m.head?null:edOf(m.title,m);   // 1つの年版だけのカタログは、ページの表題を帯にする
    const newPage=()=>{
      const first=!pg.length, p=el(`<div class="sh-page${ed?' ed':''}"${ed?` style="${edCss(ed)}"`:''}>${first?`<div class="sh-top"><div class="sh-t"><small>${x(m.kind)}</small><b>${x(UI.disp(m.title))}</b>${m.maker&&m.maker!==m.title?`<small>${x(m.maker)}</small>`:''}</div>
        <div class="sh-k"><b>${m.n.toLocaleString()}<i>種</i></b>商品</div><div class="sh-k"><b>${num(m.qty)}<i>個</i></b>個数</div><div class="sh-k"><b>¥${num(m.amount)}</b>税抜金額</div></div>${indexHtml(m)}`
        :`<div class="sh-run"><span>${x(m.kind)}　<b>${x(UI.disp(m.title))}</b></span><span>${m.sub.map(x).join('　')}</span></div>`}<div class="sh-body"></div>
        <div class="sh-foot"><span>${first?m.sub.map(x).join('　')+'　　':''}順位は見出しごと。画像の下の線は、カテゴリで一番売れた商品と比べた${m.metric==='amount'?'金額':'個数'}</span><span class="sh-pn"></span></div></div>`);
      box.appendChild(p); pg.push(p); body=p.querySelector('.sh-body');
    };
    const tall=(nd,q)=>Math.max(...[...nd.querySelectorAll(q)].map(e=>e.offsetHeight))+'px';
    // 商品名は途中で切らず、行の中で一番行数の多い名前に高さをそろえる
    const put=(row,cont)=>{const nd=el(rowHtml(row,m,W,maxH,cont)); body.appendChild(nd);
      // 仕上げ：行の高さが増えない範囲で、言葉の途中で折らない（ph）・1点だけ字が小さいカードを無くす（eq）。入りきらなければ、その行の名前をそろって少しだけ小さくして試す（sm）
      let th=tall(nd,'.sh-tx'); if(final)for(const c of ['ph eq','ph eq sm','eq','ph']){nd.classList.add(...c.split(' ')); const h=tall(nd,'.sh-tx'); if(parseFloat(h)<=parseFloat(th)){th=h;break;} nd.classList.remove('ph','eq','sm');}
      nd.style.setProperty('--th',th); nd.style.setProperty('--ph',tall(nd,'.sh-p')); return nd;};
    // 余った高さは行の間に少しずつ配る
    const spread=()=>{const n=body.childElementCount, free=body.clientHeight-body.scrollHeight+(body.lastElementChild?Math.max(0,body.getBoundingClientRect().bottom-body.lastElementChild.getBoundingClientRect().bottom):0);
      if(n>1&&free>0)body.style.setProperty('--rg',(7+Math.min(11,free/(n-1)-.5))+'px');};
    newPage();
    for(const row of rows){
      const nd=put(row,!body.childElementCount&&pg.length>1);
      if(body.scrollHeight>body.clientHeight+1&&body.childElementCount>1){nd.remove();spread();newPage();put(row,true);}
      row.forEach(g=>{if(!g.c.page)g.c.page=pg.length;});
    }
    return pg.length-1+(body.lastElementChild.offsetTop+body.lastElementChild.offsetHeight-body.offsetTop)/body.clientHeight;
  }
  function indexHtml(m){
    if(m.cats.length<2)return '';
    const v=c=>m.metric==='amount'?c.amount:c.qty, max=Math.max(...m.cats.map(v)), cols=4, rows=Math.ceil(m.cats.length/cols);
    return `<div class="sh-idx" style="grid-template-rows:repeat(${rows},14px);grid-template-columns:repeat(${cols},minmax(0,1fr))">${m.cats.map(c=>`<div class="sh-ix${edCls(edOf(c.name,m))}" style="${edCss(edOf(c.name,m))}"><span${labelSize(c.name.replace(/ダイアリー$/,''),(ROWW-72)/4-151-(edOf(c.name,m)?12:0),8.5)}>${x(UI.disp(c.name).replace(/ダイアリー$/,''))}</span><u><i style="width:${(v(c)/max*100).toFixed(1)}%"></i></u><em>${num(c.qty)}個</em><em>¥${num(c.amount)}</em><q></q></div>`).join('')}</div>`;
  }
  // プレビューの上の帯（tools＝ボタンの並び）に、並び順の切り替えを出す。on でないときは消す
  function bar(tools,on,codeLabel){
    let o=tools.querySelector('.sh-ord'); if(o)o.remove(); if(!on)return;
    o=el(`<span class="sh-ord" role="group" aria-label="商品の並び順"><button type="button" data-o="code">${codeLabel}順＋売れ筋</button><button type="button" data-o="rank">売れた順</button></span>`);
    o.querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.o===order);b.addEventListener('click',()=>{if(b.dataset.o!==order)setOrder(b.dataset.o);});});
    tools.insertBefore(o,tools.querySelector('button'));
  }
  // ── 印刷 ──
  // ブラウザの拡張機能が、ページの中に自分のメニュー（左のサイドバーなど）を差し込んでいると、それも一緒に印刷され、紙面が右にずれる（2026-12-28 ユーザー指摘）。
  // ボタンからは、カタログだけを入れた見えない別の紙面（iframe。拡張機能は入ってこない）を印刷する。iPhone・iPad は iframe だけの印刷ができないので、そのまま印刷する
  let frame=null;
  async function print(){
    const src=document.getElementById('catalog-print'), touch=/iP(hone|ad|od)|Android/.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.userAgent));
    if(!src||!src.querySelector('.sh-page')||touch)return window.print();
    if(frame)frame.remove();
    frame=document.createElement('iframe'); frame.setAttribute('aria-hidden','true'); frame.tabIndex=-1;
    frame.style.cssText='position:fixed;left:0;top:0;width:1123px;height:794px;border:0;opacity:0;pointer-events:none;z-index:-1';
    document.body.appendChild(frame);
    const d=frame.contentDocument, css=[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.href).filter(h=>/hanken-grotesk|sheet\.css/.test(h));
    d.open(); d.write(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><title></title><base href="${x(document.baseURI)}">${css.map(h=>`<link rel="stylesheet" href="${x(h)}">`).join('')}<style>@page{size:A4 landscape;margin:8mm}html,body{margin:0;padding:0;background:#fff}:root{--ac:${getComputedStyle(document.documentElement).getPropertyValue('--ac')}}</style></head><body></body></html>`); d.close();
    d.title=document.title; d.body.innerHTML=src.innerHTML;
    const late=ms=>new Promise(r=>setTimeout(r,ms)), w=frame.contentWindow;
    // 見た目・書体・画像がそろってから印刷する（最大15秒）
    await Promise.race([late(15000),(async()=>{
      await Promise.all([...d.querySelectorAll('link')].map(l=>l.sheet?0:new Promise(r=>{l.onload=l.onerror=r;})));
      await Promise.all([...d.images].map(i=>i.complete?0:new Promise(r=>{i.addEventListener('load',r,{once:true});i.addEventListener('error',r,{once:true});})));
      d.body.offsetHeight; await d.fonts.ready;
    })()]);
    w.focus(); w.print();
  }
  // Command+P などでページごと印刷したとき：差し込まれたメニューを隠し、ページをずらす余白を消す。印刷が終わったら元に戻す
  let undo=[];
  const force=(n,css)=>{for(const k in css){undo.push([n,k,n.style.getPropertyValue(k),n.style.getPropertyPriority(k)]);n.style.setProperty(k,css[k],'important');}};
  const restore=()=>{undo.reverse().forEach(([n,k,v,p])=>{if(v)n.style.setProperty(k,v,p);else n.style.removeProperty(k);});undo=[];};
  addEventListener('beforeprint',()=>{
    if(!document.body.classList.contains('catalog-open'))return; restore();
    const root=document.documentElement;
    for(const n of [...root.children,...document.body.children])if(n!==document.head&&n!==document.body&&n.id!=='catalog-modal'&&n.style)force(n,{display:'none'});
    for(const n of [root,document.body])force(n,{margin:'0',padding:'0',border:'0',width:'auto','min-width':'0','max-width':'none',height:'auto',position:'static',transform:'none',zoom:'1',overflow:'visible',display:'block'});
  });
  addEventListener('afterprint',restore);
  return {open,bar,print};
})();
