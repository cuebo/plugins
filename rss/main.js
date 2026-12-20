const tr = (zh, en) => host.language().startsWith("zh") ? zh : en;
const clip = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/[\uD800-\uDBFF]$/, "") + "…";
const newest = (a, b) => b.time - a.time;

function plain(text) {
  return text.slice(0, 8192).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^<>]*>/g, " ").replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (raw, name) => {
      if (name[0] !== "#") return typeof sax.ENTITIES[name] === "string" ? sax.ENTITIES[name] : raw;
      const n = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    }).replace(/[\s\x00-\x1f]+/g, " ").trim();
}

function articleURL(raw, base) {
  let url = (raw || "").trim();
  if (!url || /[\s\\\x00-\x1f]|%(?![a-f\d]{2})/i.test(url)) return "";
  if (url.startsWith("//")) url = "https:" + url;
  else if (url.startsWith("/")) url = base.match(/^https:\/\/[^/?]+/)[0] + url;
  else if (!/^[a-z][\w+.-]*:/i.test(url)) url = base.split("?")[0].replace(/[^/]*$/, "") + url;
  return /^https?:\/\/[\w.-]+(?::\d+)?(?:[/?#]|$)/.test(url) && url.length <= 500 ? url : "";
}

function parseFeed(xml, url) {
  const parser = sax.parser(true, {position:false});
  const stack = [], items = [], seen = new Set();
  let channel = false, title = "", entry, field, content = "", entryDepth;
  const invalid = () => { throw Error(tr("请检查 RSS 或 Atom XML 直链", "Check the RSS or Atom XML URL")); };
  parser.onerror = parser.ondoctype = invalid;
  parser.onopentag = tag => {
    const name = tag.name.toLowerCase().replace(/^atom:/, "");
    const parent = stack[stack.length - 1];
    stack.push(name);
    if (stack.length > 64) invalid();
    if (stack.length === 1 && !["rss","rdf:rdf","feed"].includes(name)) invalid();
    if ((name === "feed" && !parent) || (name === "channel" && stack.length === 2)) channel = true;
    if ((name === "item" && ["channel","rdf:rdf"].includes(parent) || name === "entry" && parent === "feed") && !entry) {
      entry = Object.create(null);
      entryDepth = stack.length;
    } else if (entry && stack.length === entryDepth + 1) {
      field = tag.name.toLowerCase();
      if (stack[0] === "feed") field = name;
      content = "";
      const attrs = tag.attributes;
      if (field === "link" && attrs.href && (!attrs.rel || attrs.rel === "alternate")) entry.href = attrs.href;
    } else if (!entry && name === "title" && (parent === "channel" || parent === "feed")) {
      field = "title";
      content = "";
    }
  };
  parser.ontext = parser.oncdata = text => { if (field && content.length < 8192) content += text.slice(0,8192); };
  parser.onclosetag = () => {
    const depth = stack.length, name = stack.pop();
    if (entry && depth === entryDepth) {
      const link = articleURL(entry.href || entry.link || (/^https?:/.test(entry.guid) && entry.guid), url);
      const label = clip(plain(entry.title || ""), 150);
      const key = link || entry.guid || entry.id || label;
      if ((label || link) && !seen.has(key)) {
        seen.add(key);
        const time = Date.parse(entry.pubdate || entry.published || entry.updated || entry["dc:date"] || "") || 0;
        const summary = clip(plain(entry.description || entry.summary || entry["content:encoded"] || entry.content || ""), 480);
        items.push({title:label || clip(link,100), link, time, summary});
        if (items.length > 30) items.sort(newest).length = 15;
      }
      entry = null;
    } else if (field && entry && depth === entryDepth + 1) {
      if (content.trim()) entry[field] = content.trim();
      field = "";
    } else if (field && !entry && name === "title") {
      title = clip(plain(content), 70);
      field = "";
    } else if (field) content += " ";
  };
  parser.write(xml).close();
  if (!channel) invalid();
  return {title:title || url.split("/")[2], items:items.sort(newest).slice(0,15), updated:Date.now(), error:""};
}

function fetchFeed(url) {
  let res;
  try {
    res = JSON.parse(host.request(JSON.stringify({url, method:"GET", headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml, */*"}})));
  } catch (_) { throw Error(tr("无法读取，请检查网络和域名授权", "Check connection and domain permission")); }
  if (res.status >= 300 && res.status < 400) throw Error(tr("请使用跳转后的直链", "Use the final URL after redirects"));
  if (res.status !== 200) throw Error("HTTP " + res.status);
  if (!res.body) throw Error(tr("需要 UTF-8 XML 内容", "UTF-8 XML required"));
  return parseFeed(res.body, url);
}

function load() {
  const data = JSON.parse(host.storage("get","feeds","") || "null") || [];
  if (!Array.isArray(data)) throw Error(tr("读取订阅失败", "Cannot read subscriptions"));
  return data;
}

function save(feeds) {
  // Fit a single atomic host write even with long URLs and multibyte summaries.
  let raw = JSON.stringify(feeds);
  while (encodeURIComponent(raw).replace(/%../g,"x").length > 250000) {
    const largest = feeds.reduce((a,b) => a.items.length >= b.items.length ? a : b);
    if (!largest.items.length) throw Error(tr("缓存已满","Cache full"));
    largest.items.pop();
    raw = JSON.stringify(feeds);
  }
  const result = JSON.parse(host.storage("put","feeds",raw));
  if (!result || !result.saved) throw Error(tr("保存订阅失败", "Cannot save subscriptions"));
}

function info(f) {
  return {id:f.id, title:f.title, url:f.url, count:f.items.length, updated:new Date(f.updated).toISOString(), error:f.error};
}
function subscribe(raw) {
  let url = String(raw || "").trim().replace(/^HTTPS:/i,"https:");
  if (url.length > 800 || !/^https:\/\/[a-z\d.-]+(?::443)?(?:[/?][^\s#\\]*)?$/i.test(url))
    throw Error(tr("请输入 HTTPS 订阅地址", "Enter an HTTPS feed URL"));
  url = url.replace(/^https:\/\/([^/?]+)/i, (_,domain) => "https://"+domain.toLowerCase().replace(/:443$/,""));
  if (!url.slice(8).split("?")[0].includes("/")) url = url.replace(/^https:\/\/[^?]+/,"$&/");
  const feeds = load();
  if (feeds.some(f => f.url === url)) throw Error(tr("已订阅该地址", "Already subscribed"));
  if (feeds.length >= 8) throw Error(tr("最多添加 8 个订阅源", "Up to 8 feeds"));
  const feed = Object.assign({url,id:Date.now().toString(36)},fetchFeed(url));
  feeds.push(feed);
  save(feeds);
  return info(feed);
}
function unsubscribe(id) {
  const feeds = load(), rest = feeds.filter(f => f.id !== id);
  if (rest.length === feeds.length) throw Error(tr("找不到订阅", "Feed not found"));
  save(rest);
  return {removed:id};
}
function refresh(id) {
  const feeds = load();
  for (const f of feeds) {
    if (id && f.id !== id) continue;
    try { Object.assign(f,fetchFeed(f.url)); }
    catch (e) { f.error = e.message; }
  }
  save(feeds);
  return feeds;
}
function recent(feeds) {
  return feeds.flatMap(f => f.items.map((a,i) => Object.assign({source:f.title, route:f.id+"-"+f.updated+"-"+i},a))).sort(newest);
}
function tool(name, fn) {
  registerTool(name, raw => {
    try { return JSON.stringify(fn(JSON.parse(raw || "{}"))); }
    catch (e) { return JSON.stringify({ok:false,error:e.message}); }
  });
}
tool("subscribe", args => subscribe(args.url));
tool("unsubscribe", args => unsubscribe(args.id));
tool("subscriptions", () => load().map(info));
tool("articles", args => {
  const feeds = (args.refresh === true ? refresh(args.id) : load()).filter(f => !args.id || f.id === args.id);
  if (args.id && !feeds.length) throw Error(tr("找不到订阅", "Feed not found"));
  return {feeds:feeds.map(info), articles:recent(feeds).slice(0,Math.max(1,Math.min(20,Number(args.limit)||10)))
    .map(a => ({source:a.source,title:a.title,link:a.link,summary:a.summary,published:a.time ? new Date(a.time).toISOString() : null}))};
});

const colors = ["ORANGE","TEAL","INDIGO","GREEN","PURPLE","BLUE","RED","CYAN"];
const action = (actionId, params = {}) => ({plugin:{actionId,params}});
const page = route => ({navigate:{surface:"detail",route}});
const text = (id, value, style, color) => ({id,text:{text:value,style:"PLUGIN_TEXT_STYLE_"+style,appearance:color ? {accent:"PLUGIN_ACCENT_"+color} : {}}});
const icon = (id, systemName, color) => ({id,icon:{appearance:{iconSource:{systemName},accent:"PLUGIN_ACCENT_"+color}}});
const row = (id, children) => ({id,stack:{axis:"PLUGIN_LAYOUT_AXIS_HORIZONTAL",spacing:6,children}});
function card(id, children, onTap) {
  const body = {appearance:{variant:"PLUGIN_CARD_VARIANT_SURFACE"},padding:16,spacing:9,children};
  if (onTap) body.onTap = onTap;
  return {id,card:body};
}
function stamp(time) {
  if (!time) return "";
  const minutes = Math.floor((Date.now()-time)/60000);
  if (minutes >= 0 && minutes < 1) return tr("刚刚","Just now");
  if (minutes >= 1 && minutes < 60) return minutes+tr(" 分钟前"," min ago");
  if (minutes >= 60 && minutes < 1440) return Math.floor(minutes/60)+tr(" 小时前"," hr ago");
  const d = new Date(time), pad = n => ("0"+n).slice(-2);
  return d.getUTCFullYear()+"/"+pad(d.getUTCMonth()+1)+"/"+pad(d.getUTCDate())+"  "+pad(d.getUTCHours())+":"+pad(d.getUTCMinutes())+" UTC";
}
function stories(articles, feeds) {
  if (!articles.length) return [text("empty",tr("暂无文章","No stories yet"),"SUBTITLE")];
  return articles.map((a,i) => {
    const id = "story"+i, color = colors[feeds.findIndex(f => a.route.startsWith(f.id+"-"))];
    const children = [
      row(id+"head",[icon(id+"icon","newspaper.fill",color),text(id+"source",clip(a.source,30),"TITLE",color),
        icon(id+"arrow","chevron.right","GRAY")]),
      text(id+"title",a.title,"TITLE")
    ];
    if (a.time) children.push(text(id+"date",stamp(a.time),"CAPTION"));
    return card(id,children,page(a.route));
  });
}
function metric(id, count, unit) {
  return {id,text:{text:String(count)+unit,fontSize:29,weight:"PLUGIN_FONT_WEIGHT_BOLD"}};
}
function overview(feeds, all) {
  const points = [], now = Date.now();
  for (let i=6; i>=0; i--) {
    const end = now-i*86400000;
    points.push({label:String(7-i),value:all.filter(a => a.time > end-86400000 && a.time <= end).length});
  }
  const total = points.reduce((s,p) => s+p.value,0);
  return {id:"overview",grid:{columns:2,spacing:12,children:[
    card("week",[
      row("period",[icon("bars","chart.bar.fill","ORANGE"),text("seven",tr("近七天","Last 7 days"),"TITLE","ORANGE")]),
      metric("weekCount",total,tr(" 篇","")),
      {id:"activity",chart:{kind:"PLUGIN_CHART_KIND_BAR",points,height:56,options:{hideAxes:true},appearance:{accent:"PLUGIN_ACCENT_ORANGE"}}}
    ]),
    card("sources",[
      row("sourceRow",[icon("waves","dot.radiowaves.left.and.right","TEAL"),text("sourceTitle",tr("订阅源","Feeds"),"TITLE","TEAL")]),
      metric("sourceCount",feeds.length,tr(" 个","")),
      text("cached",tr("缓存 ","Cached ")+all.length+tr(" 篇"," stories"),"SUBTITLE"),
      text("asOf",tr("更新于 ","Updated ")+stamp(Math.max(...feeds.map(f => f.updated))),"CAPTION")
    ])
  ]}};
}
function sources(feeds) {
  return feeds.map((f,i) => card("feed"+i,[
    row("heading"+i,[icon("feedIcon"+i,"dot.radiowaves.left.and.right",colors[i]),text("name"+i,f.title,"TITLE",colors[i]),icon("forward"+i,"chevron.right","GRAY")]),
    text("status"+i,f.error || f.url.split("/")[2]+" · "+f.items.length+tr(" 篇 · "," stories · ")+stamp(f.updated),"CAPTION",f.error ? "RED" : "")
  ],page(f.id)));
}
function emptyState() {
  return [card("welcome",[
    row("header",[icon("waves","dot.radiowaves.left.and.right","ORANGE"),text("heading",tr("还没有订阅","No feeds yet"),"TITLE","ORANGE")]),
    text("instruction",tr("回到对话，让 Agent 添加订阅。","Ask your Agent to add a feed in chat."),"DISPLAY"),
    text("example",tr("例如「帮我订阅少数派 https://sspai.com/feed」","Try “Subscribe to https://feeds.bbci.co.uk/news/rss.xml”"),"SUBTITLE")
  ])];
}
function data(ctx) {
  return ctx.preview ? [{title:"RSS",id:"sample",updated:Date.now(),url:"https://example.org/feed",items:[
    {title:tr("从订阅源开始阅读","Read your first feed"),time:Date.now(),summary:"RSS · Atom",link:""}]}] : load();
}
function dashboard(ctx) {
  const feeds = data(ctx), all = recent(feeds);
  const result = {title:tr("RSS 阅读器","RSS Reader"),components:[]};
  if (!feeds.length) return {title:result.title,components:emptyState()};
  result.navigationActions = [{title:tr("刷新全部","Refresh all"),onTap:action("refresh")}];
  const failed = feeds.filter(f => f.error);
  const nodes = result.components;
  nodes.push(overview(feeds,all));
  if (failed.length) nodes.push(text("warn",tr("刷新失败，保留缓存 · ","Using cached stories · ")+failed.map(f=>f.title).join("、"),"CAPTION","RED"));
  nodes.push({id:"sections",tabs:{selectedId:"latest",tabs:[
    {id:"latest",title:tr("最新文章","Latest"),children:stories(all.slice(0,20),feeds)},
    {id:"byFeed",title:tr("按来源","Sources"),children:sources(feeds)}
  ]}});
  return result;
}
function detail(ctx) {
  const feeds = data(ctx), f = feeds.find(f => f.id === ctx.route);
  if (f) return {title:f.title,components:[text("updated",f.error || stamp(f.updated),"CAPTION"),...stories(recent([f]),feeds)],
    navigationActions:[{title:tr("刷新","Refresh"),onTap:action("refresh",{id:f.id})}]};
  const a = recent(feeds).find(a => a.route === ctx.route);
  if (!a) return {title:"RSS",components:[text("expired",tr("文章已更新，请返回重选","Return to the updated list"),"SUBTITLE")]};
  const nodes = [text("headline",a.title,"DISPLAY"),text("byline",[a.source,stamp(a.time)].filter(Boolean).join(" · "),"SUBTITLE","ORANGE")];
  if (a.summary) nodes.push(card("excerpt",[text("summary",a.summary,"BODY")]));
  if (a.link) nodes.push({id:"original",button:{title:tr("阅读原文","Open original"),onTap:{openURL:a.link}}});
  return {title:tr("文章摘要","Story"),components:nodes};
}
function update(ctx, fn) {
  try {
    if (ctx.preview) return {effects:[]};
    const message = fn();
    return {effects:[{refresh:{surface:"current"}},{toast:{text:message}}]};
  } catch(e) { return {effects:[{toast:{text:e.message}}]}; }
}
var actions = {
  refresh:ctx => update(ctx,() => {
    const failed = refresh(ctx.params && ctx.params.id).some(f => f.error && (!ctx.params || !ctx.params.id || ctx.params.id === f.id));
    return failed ? tr("部分来源刷新失败","Some feeds failed") : tr("已刷新","Updated");
  })
};
