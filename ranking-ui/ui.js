/* 販売ランキング（自社 ranking・メーカー supplier-ranking）の共通の動き。
   ・表示の部品（アイコン、半角カナ→全角の表示、増減の書き方）
   ・販売推移グラフと店舗別の棒（以前は両アプリに同じものが2つあった）
   ・売れ筋の棚／伸びている商品、画像で並べる表示、商品の詳細パネル
   数字の集計は各アプリ側（UI.app に渡す関数）で行い、ここでは描くだけにする。
   先に読み込み、x()・trendMetric などアプリ側の関数・変数は呼ばれたときに参照する */

const UI=(()=>{
  // ── アイコン（24×24の線画） ──
  const IC={
    search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
    ai:'<path d="M11 4l1.700 4.800L17.500 10.500l-4.800 1.700L11 17l-1.700-4.800L4.500 10.500l4.800-1.700zM18.500 15l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>',
    book:'<path d="M12 6.5C10 5 7 4.6 4 5v13.5c3-.4 6 0 8 1.500 2-1.500 5-1.900 8-1.500V5c-3-.4-6 0-8 1.500zM12 6.500V20"/>',
    gear:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>',
    upload:'<path d="M12 15.500V4.500M7.500 9L12 4.500 16.500 9M4.500 15.500v4h15v-4"/>',
    download:'<path d="M12 4.500v11M7.500 11l4.500 4.500 4.500-4.500M4.500 15.500v4h15v-4"/>',
    catalog:'<rect x="4" y="4" width="16" height="16" rx="1.500"/><path d="M12 4v16M6.800 8h2.400M6.800 12h2.400M14.800 8h2.400M14.800 12h2.400"/>',
    chev:'<path d="M9 6l6 6-6 6"/>',
    left:'<path d="M15 6l-6 6 6 6"/>',
    close:'<path d="M6 6l12 12M18 6L6 18"/>',
    list:'<path d="M9 6.500h11M9 12h11M9 17.500h11M4 6.500h1.500M4 12h1.500M4 17.500h1.500"/>',
    grid:'<rect x="4" y="4" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1"/>',
    filter:'<path d="M4 6.500h16M7 12h10M10 17.500h4"/>',
    link:'<path d="M14 4.500h5.500V10M19 5l-8 8M17 13.500V19H5V7h5.500"/>',
    zoom:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500M11 8.500v5M8.500 11h5"/>'
  };
  const ic=n=>`<i class="ic" aria-hidden="true"><svg viewBox="0 0 24 24">${IC[n]||''}</svg></i>`;
  const $=id=>document.getElementById(id);

  // ── 表示だけの整形。データ・Excel・検索・カタログには使わない ──
  // 半角カタカナを全角にして読みやすくする（ﾀﾞｲｱﾘｰ → ダイアリー）
  const disp=s=>String(s==null?'':s).replace(/[\uFF61-\uFF9F]+/g,m=>m.normalize('NFKC'));
  // 増減率。両アプリとも「+8%」「−4%」「±0%」にそろえる（計算は四捨五入。以前と同じ）
  function delta(cur,base,cls){
    if(!base)return '';
    const d=Math.round((cur-base)/base*100), k=d>0?'up':d<0?'dn':'eq';
    cls=cls||'prev'; return `<span class="${cls} ${cls}-${k}">${d>0?'+':d<0?'−':'±'}${Math.abs(d).toLocaleString()}%</span>`;
  }

  // 画面に出す店舗名。販売データの Shopify・Qoo10 には「店」が無いので、表示のときだけ付けてほかの店舗とそろえる（データと集計は元の名前のまま）
  const STORE_NAME={'EL COMMUN Shopify':'EL COMMUN Shopify店','EL COMMUN Qoo10':'EL COMMUN Qoo10店'};
  const storeName=n=>STORE_NAME[n]||n;

  // ── 今期・前期の比較グラフ（詳細パネル用。販売推移と同じ描き方） ──
  function miniChart(keys,cur,prev,w){
    const series=[{key:'cur',label:'この1年',points:cur}];
    if(prev)series.unshift({key:'prev',label:prev.label,points:prev.points});
    return trendSvg(series,keys,{w,h:178,metric:'qty',gran:'month',small:true});
  }

  // ── 売れ筋の棚 ──
  const SCALE=[1,.9,.84,.79,.75,.72,.69,.67,.65,.63];
  let shelfMode='top', shelfTop=[], shelfIds=[];
  // items: 順位順の [{id,qty,amount}]。アプリが画面を描くたびに渡す
  function shelf(items){shelfTop=items.slice(0,10);drawShelf();}
  // 10点の画像の大きさを決める。広い画面では棚の幅に全部入るまで縮め、縮めすぎになるとき（3割以上）は横にスクロールさせる
  function shelfSizes(ids){
    const ph=window.innerWidth<=600, base=ph?150:186, maxW=ph?124:150, box=$('shelf-in');
    const im=ids.map((id,i)=>{const g=UI.app.brief(id).img, h=base*SCALE[i]-6; if(!g)return {w:74,h:100};
      const w=h*(g.w&&g.h?g.w/g.h:.7), k=Math.min(1,maxW/w); return {w:w*k,h:h*k};});
    const room=box.parentElement.clientWidth-ids.length*12, need=im.reduce((s,o)=>s+o.w,0), k=need>room&&room>need*.7?room/need:1;
    im.forEach(o=>{o.w=Math.floor(o.w*k);o.h=Math.floor(o.h*k);});
    box.style.setProperty('--shh',Math.max(110,...im.map(o=>o.h+6))+'px');
    return im;
  }
  function shelfItemHtml(it,i,tag,z){
    const g=UI.app.brief(it.id), im=g.img; let pic='<i></i>';
    if(im)pic=`<img src="${i<3||window.devicePixelRatio>1?im.full:im.thumb}" width="${z.w}" height="${z.h}" style="width:${z.w}px;height:${z.h}px" alt="" onerror="this.onerror=null;this.src='${im.thumb}'">`;
    return `<button type="button" class="shf k${i+1}" data-id="${x(it.id)}" title="${x(g.name)}"><span class="shf-img">${pic}</span>`
      +`<span class="shf-rail"><span class="shf-tag"><b>${i+1}</b><span>${tag}</span></span></span><span class="shf-nm">${x(g.short||g.name)}</span></button>`;
  }
  // マウスを乗せた商品が、棚の上で「ポンッ」と1回弾む（2026-12-28 ユーザー指示：可愛く、大げさでない程度に）。少し縮む → 跳ねる → 着地で少しつぶれる → ごく小さく弾んで止まる。途中でカーソルが外れても最後まで動かす
  function hop(im){
    if(!im||!im.animate||im.getAnimations().some(a=>a.id==='hop')||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const f=(offset,y,sx,sy,easing)=>({offset,transform:`translateY(${y}px) scale(${sx},${sy})`,easing}), up='cubic-bezier(.2,.7,.4,1)', down='cubic-bezier(.6,0,.8,.4)';
    im.animate([f(0,0,1,1,'ease-out'),f(.14,0,1.035,.955,up),f(.42,-11,.985,1.02,down),f(.66,0,1.025,.97,up),f(.82,-2.5,1,1.005,down),f(1,0,1,1)],{duration:520,id:'hop'});
  }
  function drawShelf(){
    const box=$('shelf-in'); if(!box||!box.parentElement.clientWidth)return;
    document.querySelectorAll('#shelf-tog button').forEach(b=>b.classList.toggle('on',b.dataset.m===shelfMode));
    const note=$('shelf-note');
    let html='';
    if(shelfMode==='top'){
      shelfIds=shelfTop.map(i=>i.id);
      const amt=UI.app.metric()==='amount';
      note.textContent=amt?'選んだ期間の金額が多い順':'選んだ期間の個数が多い順';
      const z=shelfSizes(shelfIds);
      html=shelfTop.map((it,i)=>shelfItemHtml(it,i,amt?tcFmtY(it.amount,'amount'):it.qty.toLocaleString()+'<small>個</small>',z[i])).join('');
    }else{
      const m=movers();
      shelfIds=m.items.map(i=>i.id);
      const f=d=>d.slice(5).replace(/^0/,'').replace('-0','/').replace('-','/');
      note.textContent=m.to?`直近28日（${f(m.from)}〜${f(m.to)}）の個数が、その前の28日より増えた順`:'';
      const z=shelfSizes(shelfIds);
      html=m.items.map((it,i)=>shelfItemHtml(it,i,'+'+it.diff.toLocaleString()+'<small>個</small>',z[i])).join('');
    }
    const sc=box.parentElement; sc.scrollLeft=0;
    box.hidden=!html; $('shelf-empty').hidden=!!html;
    $('shelf-empty').textContent=shelfMode==='top'?'この期間に売れた商品はありません':'前の28日より増えた商品はありません';
    box.innerHTML=html;
  }
  // 伸びている商品: 最新の販売日までの28日と、その前の28日の個数の差が大きい順に10点（店舗の絞り込みと、今見ているカテゴリに従う）
  const addDays=(d,n)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
  function movers(){
    const to=UI.app.latest(); if(!to)return {items:[]};
    const from=addDays(to,-27), pTo=addDays(from,-1), pFrom=addDays(from,-28);
    const a=UI.app.sumRange(from,to), b=UI.app.sumRange(pFrom,pTo);
    const items=Object.keys(a).map(id=>({id,qty:a[id],prev:b[id]||0,diff:a[id]-(b[id]||0)})).filter(i=>i.diff>0)
      .sort((p,q)=>q.diff-p.diff||q.qty-p.qty||(p.id<q.id?-1:1)).slice(0,10);
    return {items,from,to,pFrom,pTo};
  }

  // ── 表／画像の切り替え ──
  const VIEW_KEY='ec_rank_view_v1';
  function setView(v,save){
    document.body.classList.toggle('as-grid',v==='grid');
    document.querySelectorAll('.vw-tog button').forEach(b=>{const on=b.dataset.v===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
    if(save){try{localStorage.setItem(VIEW_KEY,v);}catch(e){}}
    sharpen();
    if(UI.app&&UI.app.onView)UI.app.onView(v);
  }
  // 高精細の画面で画像を大きく並べるときは、見えている分だけ原寸に差し替える
  const io=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting)return; const im=e.target; io.unobserve(im);
    if(im.dataset.full&&!im.dataset.sharp){im.dataset.sharp='1';im.src=im.dataset.full;}
  }),{rootMargin:'200px'});
  function sharpen(){
    if(!io||window.devicePixelRatio<1.5||!document.body.classList.contains('as-grid'))return;
    document.querySelectorAll('.tbl .prod-thumb:not([data-sharp])').forEach(i=>io.observe(i));
  }

  // ── 商品の詳細パネル ──
  // カテゴリ（メーカー）への道順のリンク。steps=[{kind,key,name}]（大分類→小分類）。押すと UI.app.goTo(kind,key) で左メニューと同じ画面を開く
  const crumb=steps=>`<span class="dt-crumb">${steps.map(s=>`<button type="button" class="dt-go" data-kind="${x(s.kind)}" data-key="${x(s.key)}">${x(s.name)}</button>`).join(ic('chev'))}</span>`;
  let dtIds=[], dtI=-1, dtBack=null;
  function openDetail(id,ids){
    dtIds=ids&&ids.length?ids:[id]; dtI=dtIds.indexOf(id);
    const d=$('dt'); if(!d.classList.contains('open'))dtBack=document.activeElement;
    drawDetail();
    d.classList.add('open');$('dt-bg').classList.add('open');
    $('dt-close').focus({preventScroll:true});
  }
  function closeDetail(){
    const d=$('dt'); if(!d.classList.contains('open'))return;
    d.classList.remove('open');$('dt-bg').classList.remove('open');
    if(dtBack&&dtBack.isConnected)dtBack.focus({preventScroll:true}); dtBack=null;
  }
  function stepDetail(n){const i=dtI+n;if(i<0||i>=dtIds.length)return;dtI=i;drawDetail();}
  function drawDetail(){
    const p=UI.app.detail(dtIds[dtI]), sc=$('dt-sc');
    $('dt-pos').textContent=dtIds.length>1?`${dtI+1} ／ ${dtIds.length.toLocaleString()}`:'';
    $('dt-prev').disabled=dtI<=0; $('dt-next').disabled=dtI>=dtIds.length-1;
    if(!p){sc.innerHTML='<div class="empty">この期間の販売がありません</div>';return;}
    const im=p.img, tot=p.stores.reduce((s,r)=>s+r.qty,0), max=Math.max(1,...p.stores.map(r=>r.qty));
    sc.innerHTML=`<div class="dt-top${im?'':' noimg'}">${im?`<button type="button" class="dt-im" id="dt-im" aria-label="画像を拡大"><img src="${im.full}" alt="" onerror="this.onerror=null;this.src='${im.thumb}'"></button>`:''}
      <div><div class="dt-nm">${x(p.name)}</div>${p.sub?`<div class="dt-var">${x(p.sub)}</div>`:''}<div class="dt-meta">${p.meta.filter(Boolean).join('<br>')}</div>${p.stockout?`<span class="dt-so">欠品 ${x(p.stockout)}</span>`:''}</div></div>
      <div class="dt-kpi"><div><b>${p.qty.toLocaleString()}<small>個</small></b>個数</div><div><b>¥${Math.round(p.amount).toLocaleString()}</b>金額</div><div><b>¥${p.price.toLocaleString()}</b>${x(p.priceLabel)}</div></div>
      <div class="dt-sec"><h3>月ごとの販売数</h3><p>${tcFmtKey(p.keys[0])}〜${tcFmtKey(p.keys[11])}　${p.cur.reduce((a,b)=>a+b,0).toLocaleString()}個（全店舗）</p>
        <div class="dt-chart" id="dt-chart"></div>
        <div class="tc-legend"><span class="tc-lg"><i></i>この1年</span>${p.prev?`<span class="tc-lg"><i class="pv"></i>${x(p.prev.label)} ${p.prev.points.reduce((a,b)=>a+b,0).toLocaleString()}個</span>`:''}</div></div>
      <div class="dt-sec"><h3>店舗別の個数</h3><p>${x(p.period)}</p>${p.stores.length?`<div class="dt-st">${p.stores.map(r=>`<span>${x(storeName(r.store))}</span><i style="width:${(r.qty/max*100).toFixed(1)}%;background:${storeColor(r.store)}"></i><span><b>${r.qty.toLocaleString()}</b>個 ${(r.qty/(tot||1)*100).toFixed(0)}%</span>`).join('')}</div>`:'<p>販売がありません</p>'}</div>
      <div class="dt-sec dt-hist"><h3>販売の記録</h3>${p.history}</div>
      ${p.url?`<div class="dt-act"><a class="pdf-mini" href="${x(p.url)}" target="rakuten_item">${ic('link')}楽天市場の商品ページを開く</a></div>`:''}`;
    sc.scrollTop=0;
    const ch=$('dt-chart');
    ch.innerHTML=miniChart(p.keys,p.cur,p.prev,Math.max(260,ch.clientWidth||430))+'<div class="tc-tip" hidden></div>';
    ch._tc={xKeys:p.keys,series:[...(p.prev?[{key:'prev',label:p.prev.label,points:p.prev.points}]:[]),{key:'cur',label:'この1年',points:p.cur}],metric:'qty',gran:'month',noFocus:true};
    bindTrendEvents(ch);
    if(im)$('dt-im').addEventListener('click',()=>openLightbox(im.full));
    sc.querySelectorAll('.dt-go').forEach(b=>b.addEventListener('click',()=>{closeDetail();UI.app.goTo(b.dataset.kind,b.dataset.key);document.querySelector('.main').scrollTop=0;window.scrollTo(0,0);}));
  }

  // ── 骨組みに要る要素と、共通の操作の登録（HTMLの読み込み直後に1回呼ぶ） ──
  function mount(){
    document.querySelectorAll('[data-ic]').forEach(e=>{e.outerHTML=ic(e.dataset.ic);});
    document.body.insertAdjacentHTML('beforeend',`<div class="dt-bg" id="dt-bg"></div>
      <section class="dt" id="dt" role="dialog" aria-label="商品の詳細"><div class="dt-bar"><span class="dt-pos" id="dt-pos"></span>
      <button type="button" class="dt-ib" id="dt-prev" aria-label="前の商品" title="前の商品（←）">${ic('left')}</button>
      <button type="button" class="dt-ib" id="dt-next" aria-label="次の商品" title="次の商品（→）">${ic('chev')}</button>
      <button type="button" class="dt-ib" id="dt-close" aria-label="閉じる" title="閉じる（Esc）">${ic('close')}</button></div><div class="dt-sc" id="dt-sc"></div></section>`);
    $('dt-bg').addEventListener('click',closeDetail);
    $('dt-close').addEventListener('click',closeDetail);
    $('dt-prev').addEventListener('click',()=>stepDetail(-1));
    $('dt-next').addEventListener('click',()=>stepDetail(1));
    // 商品名（画像で並べているときは画像も）を押すと詳細を開く。行をドラッグして合計を出している最中は開かない
    const rowIds=tb=>[...tb.querySelectorAll('tr[data-id]')].map(t=>t.dataset.id);
    document.addEventListener('click',e=>{
      const s=e.target.closest('.shf'); if(s){openDetail(s.dataset.id,shelfIds);return;}
      const t=e.target.closest('.tbl tr[data-id] .nm')||(document.body.classList.contains('as-grid')&&e.target.closest('.tbl tr[data-id] td.img-col'));
      if(!t)return;
      const sel=window.getSelection(); if(sel&&!sel.isCollapsed&&String(sel).trim())return;
      const tr=t.closest('tr'); openDetail(tr.dataset.id,rowIds(tr.closest('tbody')));
    });
    $('shelf-in').addEventListener('pointerover',e=>{const s=e.target.closest('.shf'); if(s&&e.pointerType==='mouse'&&!s.contains(e.relatedTarget))hop(s.querySelector('.shf-img img,.shf-img i'));});
    document.addEventListener('keydown',e=>{
      const typing=/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||'');
      if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('nm')){e.preventDefault();e.target.click();return;}
      if(e.key==='/'&&!typing&&!e.metaKey&&!e.ctrlKey){e.preventDefault();$('hd-search').focus();return;}
      if(!$('dt').classList.contains('open')||$('img-lb').classList.contains('open'))return;
      if(e.key==='ArrowLeft')stepDetail(-1); else if(e.key==='ArrowRight')stepDetail(1);
    });
    document.querySelectorAll('.vw-tog button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.v,true)));
    document.querySelectorAll('#shelf-tog button').forEach(b=>b.addEventListener('click',()=>{shelfMode=b.dataset.m;drawShelf();}));
    // スマホ: 日付・前年比較・ヒートマップは「…」で開く
    const fb=$('fbar'), more=$('fb-more');
    if(more)more.addEventListener('click',()=>{const o=fb.classList.toggle('open');more.setAttribute('aria-expanded',o);});
    // 絞り込みの帯の高さ（折り返しで変わる）を、表の見出しの固定位置に反映する
    if(fb&&typeof ResizeObserver!=='undefined')new ResizeObserver(()=>document.documentElement.style.setProperty('--fh',fb.offsetHeight+'px')).observe(fb);
    let v='list'; try{v=localStorage.getItem(VIEW_KEY)==='grid'?'grid':'list';}catch(e){}
    setView(v);
    // 画面の幅が変わったら棚の大きさを合わせ直す
    let t=0,lw=window.innerWidth; window.addEventListener('resize',()=>{if(Math.abs(lw-window.innerWidth)<20)return;lw=window.innerWidth;clearTimeout(t);t=setTimeout(drawShelf,150);});
  }
  // Esc で閉じる順番は各アプリの処理に任せる。閉じるものがあれば true
  const escClose=()=>{if(!$('dt').classList.contains('open'))return false;closeDetail();return true;};
  return {ic,crumb,disp,delta,storeName,shelf,drawShelf,movers,setView,sharpen,openDetail,closeDetail,escClose,mount,addDays,app:null};
})();

// 表の小さな画像を押したとき（画像で並べているときは、行ごと詳細を開くので何もしない）
function thumbTap(im){if(im.naturalWidth&&!document.body.classList.contains('as-grid'))openLightbox(im.dataset.full||im.src);}

// ── 販売推移グラフ／店舗別の棒 ─────────────────────────────────────────
// ライブラリは使わず手書きのSVGで描く（印刷でもきれい・ネット無しでも動く）
function tcFmtY(v,metric){
  if(metric==='amount'){
    if(v>=100000000)return '¥'+(Math.round(v/10000000)/10)+'億';
    if(v>=10000)return '¥'+Math.round(v/10000).toLocaleString()+'万';
    return '¥'+Math.round(v).toLocaleString();
  }
  return Math.round(v).toLocaleString();
}
function tcFmtV(v,metric){return metric==='amount'?'¥'+Math.round(v).toLocaleString():Math.round(v).toLocaleString()+'個';}
// 幅は実測して 1 user unit = 1px で描く。余白（padding）を除いた幅で描かないと右端の月が切れる
function tcMeasure(el){
  const w=el?el.clientWidth:0; if(!w)return null;
  const s=getComputedStyle(el);
  return Math.max(280,Math.floor(w-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)));
}
function tcNice(v){const e=Math.pow(10,Math.floor(Math.log10(v)));const f=v/e;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*e;}
// 選択期間が短いとき（約2か月以内）は日ごと、長いときは月ごとに集計する
function trendGran(dateFrom,dateTo){
  if(!dateFrom||!dateTo||dateFrom>dateTo)return 'month';
  const days=Math.round((new Date(dateTo+'T00:00:00')-new Date(dateFrom+'T00:00:00'))/86400000)+1;
  return days<=62?'day':'month';
}
function ymdStr(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
// 表示に使う横軸のキー一覧を粒度つきで返す
function trendPeriod(){
  const dateFrom=document.getElementById('f-date-from').value||trendEarliest();
  const dateTo=document.getElementById('f-date-to').value||trendLatest();
  if(!dateFrom||!dateTo||dateFrom>dateTo)return {gran:'month',keys:[]};
  const gran=trendGran(dateFrom,dateTo),keys=[];
  if(gran==='day'){
    const d=new Date(dateFrom+'T00:00:00'),end=new Date(dateTo+'T00:00:00');
    for(let i=0;i<400&&d<=end;i++){keys.push(ymdStr(d));d.setDate(d.getDate()+1);}
  }else{
    let y=+dateFrom.slice(0,4),m=+dateFrom.slice(5,7);
    const ey=+dateTo.slice(0,4),em=+dateTo.slice(5,7);
    for(let i=0;i<240;i++){keys.push(y+'-'+String(m).padStart(2,'0'));if(y===ey&&m===em)break;m++;if(m>12){m=1;y++;}}
  }
  return {gran,keys};
}
// 年だけ1つ戻す（'2025-12' も '2025-12-05' もそのまま扱える）
function shiftYm(ym,n){return String(+ym.slice(0,4)+n)+ym.slice(4);}
function tcFmtKey(k,gran){
  if(gran!=='day')return k.slice(0,4)+'年'+(+k.slice(5,7))+'月';
  return (+k.slice(5,7))+'月'+(+k.slice(8,10))+'日（'+'日月火水木金土'[new Date(k+'T00:00:00').getDay()]+'）';
}
// series: [{key:'cur'|'prev', label, points:[数値,…]}]、xKeys: ['YYYY-MM',…]
// 前期は後ろの太い灰色の棒、今期は手前の細い色の棒。重ねて置くので、超えたか届かなかったかが月ごとに分かる
function trendSvg(series,xKeys,opts){
  const W=opts.w,H=opts.h,metric=opts.metric||'qty',gran=opts.gran||'month';
  let max=0;for(const s of series)for(const v of s.points)if(v!=null&&v>max)max=v;
  let stepV=tcNice((max||1)/3); if(metric==='qty')stepV=Math.max(1,Math.round(stepV));
  const top=Math.max(stepV,Math.ceil((max||1)/stepV)*stepV);
  const PL=Math.max(28,tcFmtY(top,metric).length*7.2+10),PR=2,PT=18,PB=24;
  const pw=Math.max(10,W-PL-PR),ph=Math.max(10,H-PT-PB),n=xKeys.length,band=pw/Math.max(1,n);
  const X=i=>PL+band*(i+.5), Y=v=>PT+ph-(v/top)*ph, f=v=>Math.round(v*10)/10;
  let grid='';
  for(let v=0;v<=top+1e-9;v+=stepV){const y=f(Y(v));
    grid+=`<line class="${v?'tc-gl':'tc-base'}" x1="${f(PL)}" y1="${y}" x2="${W-PR}" y2="${y}"/><text class="tc-ylab" x="${f(PL-8)}" y="${y+4}" text-anchor="end">${x(tcFmtY(v,metric))}</text>`;}
  if(gran==='month'&&n>13)for(let i=1;i<n;i++)if(xKeys[i].endsWith('-01'))grid+=`<line class="tc-yb" x1="${f(PL+band*i)}" y1="${PT}" x2="${f(PL+band*i)}" y2="${PT+ph+6}"/>`;
  const cur=series.find(s=>s.key==='cur'),prev=series.find(s=>s.key==='prev');
  const wP=Math.min(band*.78,58), wC=prev?Math.min(wP*.5,26):Math.min(band*.68,34);
  const bar=(i,v,w,c)=>{if(!v)return '';const y=Y(v),h=PT+ph-y,r=Math.min(3,w/3,h);
    return `<path class="${c}" d="M${f(X(i)-w/2)},${f(PT+ph)}v${f(-(h-r))}q0,${f(-r)} ${f(r)},${f(-r)}h${f(w-2*r)}q${f(r)},0 ${f(r)},${f(r)}v${f(h-r)}z"/>`;};
  // 棒の上に数字を直接書く（入る幅があるときだけ。カーソルを合わせなくても読めるように）
  const labW=metric==='amount'?50:Math.max(26,tcFmtY(max,metric).length*7.4+6), showVal=cur&&n<=16&&band>=labW;
  let cols='';
  for(let i=0;i<n;i++){
    const c=cur?cur.points[i]:0;
    cols+=`<g class="tc-col">${prev?bar(i,prev.points[i],wP,'tc-bar-prev'):''}${bar(i,c,wC,'tc-bar-cur')}${showVal&&c?`<text class="tc-val" x="${f(X(i))}" y="${f(Y(c)-5)}" text-anchor="middle">${x(tcFmtY(c,metric))}</text>`:''}</g>`;
  }
  // 横軸: 日ごとは日付、月ごとは「12月」。年が変わるところと左端には年を付ける
  const need=gran==='day'?30:(n>14?(band<22?0:26):18), st=need?Math.max(1,Math.ceil(need/band)):0;
  let xl='';
  if(st)for(let i=0;i<n;i+=st){const k=xKeys[i],mo=+k.slice(5,7),first=i===0||xKeys[i-st].slice(0,4)!==k.slice(0,4);
    let lab;
    if(gran==='day'){const dd=+k.slice(8,10);lab=(i===0||xKeys[i-st].slice(0,7)!==k.slice(0,7))?mo+'/'+dd:String(dd);}
    else lab=n>14?(first?k.slice(2,4)+'年':String(mo)):(first&&band>=52?k.slice(2,4)+'年'+mo+'月':mo+(band>=29?'月':''));
    xl+=`<text class="tc-xlab" x="${f(X(i))}" y="${H-6}" text-anchor="middle">${lab}</text>`;}
  else for(let i=0;i<n;i++)if(xKeys[i].endsWith('-01')&&band*12>=34)xl+=`<text class="tc-xlab" x="${f(PL+band*(i+6))}" y="${H-6}" text-anchor="middle">${band*12>=52?xKeys[i].slice(0,4)+'年':xKeys[i].slice(2,4)}</text>`;
  let hits='';
  for(let i=0;i<n;i++)hits+=`<rect class="tc-hit" data-i="${i}" data-cx="${f(X(i))}" x="${f(PL+band*i)}" y="0" width="${f(band)}" height="${H}" fill="transparent"/>`;
  return `<svg class="tc-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${gran==='day'?'日別':'月別'}の販売推移"><g>${grid}</g>${cols}${xl}<g>${hits}</g></svg>`;
}
// 店舗別の横積み棒
function stackSvg(segs,total,W,H){
  if(!total)return '';
  const G=2,avail=Math.max(10,W-G*Math.max(0,segs.length-1));
  let x0=0,out='';
  segs.forEach(s=>{
    const w=Math.max(2,avail*(s.value/total));
    out+=`<rect class="sp-seg" data-store="${x(s.label)}" x="${Math.round(x0)}" y="0" width="${Math.round(w)}" height="${H}" rx="2" fill="${s.color}"><title>${x(UI.storeName(s.label)+' '+(s.value/total*100).toFixed(1)+'%')}</title></rect>`;
    x0+=w+G;
  });
  return `<svg class="sp-bar" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="店舗別の構成比">${out}</svg>`;
}
function storeOrder(){return [...document.getElementById('f-store').options].map(o=>o.value).filter(v=>v!=='all');}
// 店舗の色は「店舗名」で固定する（2アプリで同じ店舗が同じ色になるように。プルダウンの並び順からは決めない）
const STORE_COLORS={
  'EL COMMUN 楽天市場店':'var(--s1)','LAIKLE 楽天市場店':'var(--s2)','EL COMMUN Yahoo店':'var(--s3)','EL COMMUN Amazon店':'var(--s4)',
  'EL COMMUN auPAYマーケット店':'var(--s5)','EL COMMUN Qoo10':'var(--s6)','EL COMMUN Shopify':'var(--s7)'
};
function storeColor(name){
  if(STORE_COLORS[name])return STORE_COLORS[name];
  let h=0;for(let i=0;i<name.length;i++)h=(h*31+name.charCodeAt(i))>>>0;
  return 'var(--s'+(h%7+1)+')';
}
// 店舗別の内訳の中身。rows: [{store,qty,amount}]（多い順に並べ済み）
function splitHtml(rows,total,mi,selected,W){
  const segs=rows.map(r=>({label:r.store,value:mi?r.amount:r.qty,color:storeColor(r.store)}));
  return stackSvg(segs,total,W,18)+'<table class="sp-tbl"><tbody>'+rows.map(r=>{
    const v=mi?r.amount:r.qty;
    return `<tr class="${selected===r.store?'sp-you':''}" data-store="${x(r.store)}" title="${x(UI.storeName(r.store))}"><td class="sp-name"><i class="sp-dot" style="background:${storeColor(r.store)}"></i>${x(UI.storeName(r.store))}</td>`
      +`<td class="sp-num">${r.qty.toLocaleString()}個</td><td class="sp-num">¥${Math.round(r.amount).toLocaleString()}</td><td class="sp-pct">${(v/total*100).toFixed(1)}%</td></tr>`;
  }).join('')+'</tbody></table>';
}
function bindSplitEvents(body){body.querySelectorAll('[data-store]').forEach(s=>s.addEventListener('click',()=>pickStore(s.dataset.store)));}
// ── パネルの操作 ──
function setOverviewVisible(v){const b=document.getElementById('ov-block');if(b)b.style.display=v?'':'none';}
function setTrendMetric(m){
  trendMetric=m;
  document.querySelectorAll('.tc-sbtn[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  renderTrendPanel();renderSplitPanel();saveUiState();
}
const QBTN_IDS=['qbtn-m1','qbtn-h','qbtn-1','qbtn-2','qbtn-3','qbtn-all'];
function focusMonth(ym){
  const y=+ym.slice(0,4),m=+ym.slice(5);
  const last=new Date(y,m,0).getDate();
  let fD=ym+'-01',tD=ym+'-'+String(last).padStart(2,'0');
  const ea=trendEarliest(),la=trendLatest();
  if(ea&&fD<ea)fD=ea; if(la&&tD>la)tD=la;
  if(fD>tD)return;
  const fi=document.getElementById('f-date-from'),ti=document.getElementById('f-date-to');
  // 絞り込む前の期間を控えておき、「期間を戻す」で元に戻せるようにする
  trendBack={from:fi.value,to:ti.value,qbtn:QBTN_IDS.find(id=>document.getElementById(id)?.classList.contains('on'))||'',focusedFrom:fD,focusedTo:tD};
  fi.value=fD; ti.value=tD;
  setQBtnActive('');
  applyFilter();
}
function trendBackToPeriod(){
  if(!trendBack)return;
  const b=trendBack; trendBack=null;
  document.getElementById('f-date-from').value=b.from;
  document.getElementById('f-date-to').value=b.to;
  setQBtnActive(b.qbtn||'');
  applyFilter();
}
// 戻り先が今の期間と食い違っていたら（別の方法で期間を変えたら）捨てる
function syncTrendBackBtn(){
  const btn=document.getElementById('trend-back'); if(!btn)return;
  const f=document.getElementById('f-date-from').value,t=document.getElementById('f-date-to').value;
  if(trendBack&&(trendBack.focusedFrom!==f||trendBack.focusedTo!==t))trendBack=null;
  btn.hidden=!trendBack;
}
function bindTrendEvents(body){
  const svg=body.querySelector('.tc-svg');if(!svg)return;
  const tip=body.querySelector('.tc-tip'),d=body._tc,cols=[...svg.querySelectorAll('.tc-col')];
  const cxs=[...svg.querySelectorAll('.tc-hit')].map(h=>parseFloat(h.dataset.cx));
  const vbW=svg.viewBox.baseVal.width||1;
  let hot=-1;
  const idxAt=e=>{
    const r=svg.getBoundingClientRect();if(!r.width)return -1;
    const ux=(e.clientX-r.left)*(vbW/r.width);
    let best=-1,bd=1e9;
    for(let i=0;i<cxs.length;i++){const dd=Math.abs(cxs[i]-ux);if(dd<bd){bd=dd;best=i;}}
    return best;
  };
  const show=i=>{
    if(i<0||i>=d.xKeys.length)return;
    if(hot!==i){cols[hot]?.classList.remove('hot');cols[i]?.classList.add('hot');hot=i;}
    const rows=[...d.series].reverse().map(s=>`<div class="tc-tip-r"><b>${x(s.label)}</b>${x(tcFmtV(s.points[i]||0,d.metric))}</div>`).join('');
    const c=d.series.find(s=>s.key==='cur'),p=d.series.find(s=>s.key==='prev');
    tip.innerHTML=`<div class="tc-tip-d">${tcFmtKey(d.xKeys[i],d.gran)}</div>${rows}${c&&p&&p.points[i]?`<div class="tc-tip-r">${UI.delta(c.points[i],p.points[i])}</div>`:''}`;
    tip.hidden=false;
    const r=svg.getBoundingClientRect(), px=cxs[i]*(r.width/vbW), tw=tip.offsetWidth;
    // 棒に重ならないよう、右側（入らなければ左側）に出す
    tip.style.left=Math.max(0,px+18+tw<=body.clientWidth?px+18:px-18-tw)+'px';
  };
  const hide=()=>{tip.hidden=true;cols[hot]?.classList.remove('hot');hot=-1;};
  let downX=null,downI=-1;
  // preventDefault は絶対にしない（.main のインナースクロールが効かなくなるため）
  svg.addEventListener('pointermove',e=>show(idxAt(e)));
  svg.addEventListener('pointerdown',e=>{downX=e.clientX;downI=idxAt(e);show(downI);});
  svg.addEventListener('pointerup',e=>{
    if(!d.noFocus&&downX!=null&&Math.abs(e.clientX-downX)<8&&downI>=0&&d.gran==='month')focusMonth(d.xKeys[downI]);
    downX=null;
  });
  svg.addEventListener('pointerleave',hide);
  svg.addEventListener('pointercancel',hide);
}
// パネル幅の変化（メニュー幅の変更・回転・折りたたみ）で描き直す。ループ防止に8px未満の変化は無視
function watchPanels(){
  const last={};
  if(typeof ResizeObserver!=='undefined'){
    const ro=new ResizeObserver(es=>{
      for(const e of es){
        const id=e.target.id,w=Math.round(e.contentRect.width);
        if(Math.abs((last[id]||0)-w)<8)continue;
        last[id]=w;
        clearTimeout(e.target._tcT);
        e.target._tcT=setTimeout(()=>{id==='trend-body'?renderTrendPanel():renderSplitPanel();},120);
      }
    });
    ['trend-body','split-body'].forEach(id=>{const el=document.getElementById(id);if(el)ro.observe(el);});
  }
  document.getElementById('trend-panel')?.addEventListener('toggle',()=>{renderTrendPanel();saveUiState();});
  document.getElementById('split-panel')?.addEventListener('toggle',()=>{renderSplitPanel();saveUiState();});
}
// 「AIで分析」：押したときに見ているカテゴリ・期間・店舗を、リンクの # の後ろに付けて引き継ぐ。
// # に使えるのは英数字とハイフンだけなので、名前は短い番号（aiKey）にする。受け取る側は ai-analysis/page/index.html（同じ aiKey。変えるときは両方そろえる）
function aiKey(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619)>>>0;return h.toString(36);}
for(const ev of ['pointerdown','focusin','click'])document.addEventListener(ev,e=>{
  const a=e.target.closest&&e.target.closest('a.ai-link'); if(!a||!UI.app||!UI.app.view)return;
  const v=UI.app.view(), d=s=>s.replace(/-/g,'');
  a.href=a.href.split('#')[0]+'#'+[v.data,d(v.from),d(v.to),v.name&&v.kind+aiKey(v.name),v.store&&'s'+aiKey(UI.storeName(v.store))].filter(Boolean).join('-');
},true);
