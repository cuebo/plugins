function requiredText(value, name, limit) {
  if (typeof value !== "string" || !value.trim() || value.length > limit) throw new Error(name + "无效");
  return value.trim();
}
function optionalText(value, name, limit) {
  return value == null || value === "" ? "" : requiredText(value, name, limit);
}
function symbol(value) {
  var result = requiredText(value, "图标", 80);
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(result)) throw new Error("图标名称无效");
  return result;
}
function color(value) {
  var result = optionalText(value, "强调色", 10) || "blue";
  if (["blue", "green", "orange", "purple", "teal", "red"].indexOf(result) < 0) throw new Error("强调色无效");
  return "PLUGIN_ACCENT_" + result.toUpperCase();
}
function size(value, name) {
  if (!Number.isInteger(value) || value < 24 || value > 200) throw new Error(name + "需为 24–200 点");
  return value;
}
function wideHeight(value) {
  if (value == null) return 220;
  if (!Number.isInteger(value) || value < 24 || value > 260) throw new Error("横向图片高度需为 24–260 点");
  return Math.max(220,value);
}
function textNode(id, value, fontSize, muted) {
  var data = {text:value,fontSize:fontSize,weight:fontSize >= 20 ? "PLUGIN_FONT_WEIGHT_BOLD" : "PLUGIN_FONT_WEIGHT_REGULAR"};
  if (muted) data.style = "PLUGIN_TEXT_STYLE_SUBTITLE";
  return {id:id,text:data};
}
function mainTextNode(id, value) {
  var node = textNode(id,value,17,false);
  node.text.weight = "PLUGIN_FONT_WEIGHT_BOLD";
  return node;
}
function header(id, item, accent) {
  var labels = [textNode(id+"-title",item.title,13,false)];
  if (item.subtitle) labels.push(textNode(id+"-subtitle",item.subtitle,10,true));
  return {id:id+"-header",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:7,children:[
    {id:id+"-icon",icon:{appearance:{accent:accent,iconSource:{systemName:item.icon},size:"PLUGIN_COMPONENT_SIZE_COMPACT",variant:"PLUGIN_COMPONENT_VARIANT_TILE"}}},
    {id:id+"-labels",stack:{spacing:3,children:labels}}
  ]}};
}
function detailCopy(value) {
  if (Array.isArray(value)) return value.map(detailCopy);
  if (value && typeof value === "object") {
    var copy = {};
    Object.keys(value).forEach(function(key) { copy[key] = key === "id" ? value[key]+"-detail" : detailCopy(value[key]); });
    return copy;
  }
  return value;
}
function baseCard(id, item, accent, children, bottom, detail) {
  return {id:id,card:{children:children,bottomChildren:bottom || [],detailTitle:item.title,
    detailChildren:detail || detailCopy(children.concat(bottom || [])),expandOnTap:true,
    appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE",accent:accent},aspectRatio:1,padding:8,spacing:6}};
}
function renderChart(raw, id, forcedKind) {
  var item = {
    title:requiredText(raw.title,"标题",40),icon:symbol(raw.icon),
    subtitle:optionalText(raw.subtitle,"副标题",60),content:requiredText(raw.content,"主要内容",60)
  };
  var kind = forcedKind || requiredText(raw.chart_type,"图表类型",10);
  if (["line","bar","area","donut"].indexOf(kind) < 0) throw new Error("图表类型仅支持 line、bar、area、donut");
  if (!Array.isArray(raw.points) || raw.points.length < 2 || raw.points.length > 24) throw new Error("图表数据需要 2–24 个点");
  var points = raw.points.map(function(point) {
    if (!point || typeof point !== "object" || typeof point.value !== "number" || !isFinite(point.value) || Math.abs(point.value) > 1e12) throw new Error("趋势数值无效");
    return {label:requiredText(point.label,"数据标签",40),value:point.value};
  });
  if (kind === "donut" && (points.some(function(point) { return point.value < 0; }) || !points.some(function(point) { return point.value > 0; }))) throw new Error("环形图数值需非负且至少一项大于零");
  var accent = color(raw.accent);
  return baseCard(id,item,accent,[
    header(id,item,accent),mainTextNode(id+"-content",item.content),
    {id:id+"-plot",chart:{kind:"PLUGIN_CHART_KIND_"+kind.toUpperCase(),height:56,points:points,appearance:{accent:accent},options:{hideAxes:true}}}
  ],[],[
    header(id+"-detail",item,accent),textNode(id+"-detail-content",item.content,24,false),
    {id:id+"-detail-plot",chart:{kind:"PLUGIN_CHART_KIND_"+kind.toUpperCase(),height:180,points:points,appearance:{accent:accent}}}
  ]);
}
function renderMultiLine(raw, id) {
  var item = {
    title:requiredText(raw.title,"标题",40),icon:symbol(raw.icon),
    subtitle:optionalText(raw.subtitle,"副标题",60),content:requiredText(raw.content,"主要内容",60)
  };
  if (!Array.isArray(raw.series) || raw.series.length < 2 || raw.series.length > 4) throw new Error("多序列折线图需要 2–4 组数据");
  var series = raw.series.map(function(entry) {
    if (!entry || typeof entry !== "object" || !Array.isArray(entry.points) || entry.points.length < 2 || entry.points.length > 24) throw new Error("每组折线需要 2–24 个点");
    return {name:requiredText(entry.name,"序列名称",40),points:entry.points.map(function(point) {
      if (!point || typeof point.value !== "number" || !isFinite(point.value) || Math.abs(point.value) > 1e12) throw new Error("折线数值无效");
      return {label:requiredText(point.label,"数据标签",40),value:point.value};
    })};
  });
  if (new Set(series.map(function(entry) { return entry.name; })).size !== series.length) throw new Error("序列名称不能重复");
  var accent = color(raw.accent);
  return baseCard(id,item,accent,[
    header(id,item,accent),mainTextNode(id+"-content",item.content),
    {id:id+"-plot",multiLineChart:{series:series,height:56,options:{hideAxes:true}}}
  ],[],[
    header(id+"-detail",item,accent),textNode(id+"-detail-content",item.content,24,false),
    {id:id+"-detail-plot",multiLineChart:{series:series,height:180}}
  ]);
}
function renderSegmented(raw, id) {
  var item = {
    title:requiredText(raw.title,"标题",40),icon:symbol(raw.icon),
    subtitle:optionalText(raw.subtitle,"副标题",60),content:requiredText(raw.content,"主要内容",60)
  };
  if (!Array.isArray(raw.segments) || raw.segments.length < 2 || raw.segments.length > 6) throw new Error("分段仪表需要 2–6 段数据");
  var segments = raw.segments.map(function(entry) {
    if (!entry || typeof entry.value !== "number" || !isFinite(entry.value) || entry.value < 0 || entry.value > 1e12) throw new Error("分段数值无效");
    var segment = {label:requiredText(entry.label,"分段标签",40),value:entry.value};
    if (entry.accent != null) segment.appearance = {accent:color(entry.accent)};
    return segment;
  });
  if (!segments.some(function(entry) { return entry.value > 0; })) throw new Error("至少一段数值需大于零");
  var accent = color(raw.accent);
  return baseCard(id,item,accent,[
    header(id,item,accent),mainTextNode(id+"-content",item.content),
    {id:id+"-plot",segmentedGauge:{segments:segments,showLegend:false}}
  ],[],[
    header(id+"-detail",item,accent),textNode(id+"-detail-content",item.content,24,false),
    {id:id+"-detail-plot",segmentedGauge:{segments:segments,showLegend:true}}
  ]);
}
function renderInfo(raw, id) {
  var item = {
    title:requiredText(raw.title,"标题",40),icon:symbol(raw.icon),
    subtitle:optionalText(raw.subtitle,"副标题",60),content:requiredText(raw.content,"主要内容",60),
    detail:optionalText(raw.detail,"补充内容",100)
  };
  if (raw.footer != null && (!Array.isArray(raw.footer) || raw.footer.length > 2)) throw new Error("底部信息最多 2 项");
  var accent = color(raw.accent);
  var children = [header(id,item,accent),mainTextNode(id+"-content",item.content)];
  if (item.detail) children.push(textNode(id+"-detail",item.detail,11,true));
  var bottom = [];
  if (raw.footer && raw.footer.length) {
    var footerItems = raw.footer.map(function(value,index) {
      if (!value || typeof value !== "object") throw new Error("底部信息无效");
      var icon = value.icon == null ? "" : symbol(value.icon);
      var nodes = [];
      if (icon) nodes.push({id:id+"-footer-icon-"+index,icon:{appearance:{accent:accent,iconSource:{systemName:icon},size:"PLUGIN_COMPONENT_SIZE_COMPACT"}}});
      nodes.push(textNode(id+"-footer-text-"+index,requiredText(value.text,"底部内容",30),10,true));
      return {id:id+"-footer-item-"+index,stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:4,children:nodes}};
    });
    bottom.push({id:id+"-footer",card:{appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SUBTLE",accent:accent},padding:5,children:[
      {id:id+"-footer-row",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:5,children:footerItems}}
    ]}});
  }
  return baseCard(id,item,accent,children,bottom);
}
function validateImage(raw) {
  if (!raw || typeof raw !== "object") throw new Error("图片无效");
  var item = {
    url:requiredText(raw.image_url,"图片地址",2048),
    title:requiredText(raw.title,"标题",60),
    subtitle:optionalText(raw.subtitle,"副标题",80),
    content:optionalText(raw.content,"说明",160),
    layout:optionalText(raw.layout,"布局",12) || "square",
    height:raw.layout === "wide" ? wideHeight(raw.height) : raw.height == null ? 112 : size(raw.height,"图片高度")
  };
  if (!/^https:\/\/[^\s]+$/i.test(item.url)) throw new Error("图片需要公开的 HTTPS 地址");
  if (["square","wide"].indexOf(item.layout) < 0) throw new Error("图片布局仅支持 square、wide");
  if (item.layout === "wide") {
    item.widthFraction = raw.width_fraction == null ? 0.6 : raw.width_fraction;
    if (typeof item.widthFraction !== "number" || !isFinite(item.widthFraction) || item.widthFraction < 0.5 || item.widthFraction > 0.7) throw new Error("横向图片宽度比例需为 0.5–0.7");
  }
  return item;
}
function renderImage(item, id) {
  var detail = [{id:id+"-detail-image",image:{url:item.url,mode:"PLUGIN_IMAGE_MODE_FIT"}}];
  if (item.subtitle) detail.push(textNode(id+"-detail-subtitle",item.subtitle,13,true));
  if (item.content) detail.push(textNode(id+"-detail-content",item.content,14,true));
  if (item.layout === "square") {
    var labels = [textNode(id+"-title",item.title,12,false)];
    if (item.subtitle) labels.push(textNode(id+"-subtitle",item.subtitle,10,true));
    return {id:id,card:{children:[
      {id:id+"-picture",image:{url:item.url,height:112,heightFraction:0.6}},
      {id:id+"-copy",stack:{spacing:2,padding:8,children:labels}}
    ],detailTitle:item.title,detailChildren:detail,expandOnTap:true,
    appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE"},aspectRatio:1,padding:0,spacing:0}};
  }
  var copy = [];
  if (item.subtitle) copy.push(textNode(id+"-eyebrow",item.subtitle,10,true));
  copy.push(textNode(id+"-title",item.title,14,false));
  if (item.content) copy.push(textNode(id+"-summary",item.content,10,true));
  copy.push({id:id+"-spacer",spacer:{length:0}});
  return {id:id,card:{children:[{id:id+"-row",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:0,children:[
    {id:id+"-picture",image:{url:item.url,width:200,widthFraction:item.widthFraction,height:item.height}},
    {id:id+"-copy",stack:{spacing:4,padding:10,children:copy}}
  ]}}],detailTitle:item.title,detailChildren:detail,expandOnTap:true,
  appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE"},height:item.height,padding:0,spacing:0}};
}
function show(title, components, count) {
  var id = "basic-"+Date.now().toString(36)+"-"+Math.floor(Math.random()*1000000).toString(36);
  var result = JSON.parse(host.ui("show",JSON.stringify({id:id,title:title,components:components})));
  return JSON.stringify({shown:result.ok === true,count:count});
}
function pair(items, id) {
  return {id:id || "basic-pair",grid:{columns:2,spacing:10,children:items}};
}
function cardRows(cards) {
  var rows = [];
  for (var index = 0; index < cards.length; index += 2) {
    if (index + 1 < cards.length) {
      rows.push(pair(cards.slice(index,index+2),"basic-pair-"+index));
    } else {
      var last = cards[index];
      delete last.card.aspectRatio;
      rows.push(last);
    }
  }
  return rows;
}
function registerChartTool(name, kind, title) {
  registerTool(name,function(raw) {
    var input = JSON.parse(raw || "{}");
    if (!Array.isArray(input.cards) || input.cards.length !== 2) throw new Error("请一次提供两张图表卡，不要补造内容凑数");
    var cards = input.cards.map(function(item,index) {
      if (!item || typeof item !== "object") throw new Error("图表卡无效");
      return renderChart(item,"basic-"+kind+"-"+index,kind);
    });
    return show(title,[pair(cards)],2);
  });
}
registerChartTool("show_line_chart","line","折线图");
registerChartTool("show_bar_chart","bar","柱状图");
registerChartTool("show_area_chart","area","面积图");
registerChartTool("show_donut_chart","donut","环形图");
function registerStructuredChartTool(name, title, renderer) {
  registerTool(name,function(raw) {
    var input = JSON.parse(raw || "{}");
    if (!Array.isArray(input.cards) || input.cards.length !== 2) throw new Error("请一次提供两张图表卡，不要补造内容凑数");
    return show(title,[pair(input.cards.map(function(item,index) {
      if (!item || typeof item !== "object") throw new Error("图表卡无效");
      return renderer(item,"basic-"+name+"-"+index);
    }))],2);
  });
}
registerStructuredChartTool("show_multi_line_chart","多序列折线图",renderMultiLine);
registerStructuredChartTool("show_segmented_gauge","分段仪表图",renderSegmented);
registerTool("show_cards",function(raw) {
  var input = JSON.parse(raw || "{}");
  if (!Array.isArray(input.cards) || input.cards.length < 1 || input.cards.length > 8) throw new Error("请提供 1–8 张有价值的卡片，不要补造内容凑数");
  var cards = input.cards.map(function(item,index) {
    if (!item || typeof item !== "object") throw new Error("卡片无效");
    var id = "basic-card-"+index;
    if (item.type === "chart") return renderChart(item,id);
    if (item.type === "multi_line_chart") return renderMultiLine(item,id);
    if (item.type === "segmented_gauge") return renderSegmented(item,id);
    if (item.type === "info") return renderInfo(item,id);
    if (item.type === "image") {
      var image = validateImage(item);
      if (image.layout !== "square") throw new Error("横向图片请使用 show_image");
      return renderImage(image,id);
    }
    throw new Error("卡片类型仅支持 chart、multi_line_chart、segmented_gauge、info、image");
  });
  return show("基础卡片",cardRows(cards),cards.length);
});
registerTool("show_image",function(raw) {
  var input = JSON.parse(raw || "{}");
  if (Array.isArray(input.images)) {
    if (input.images.length !== 2) throw new Error("方形图片请一次提供两张");
    var cards = input.images.map(function(rawImage,index) {
      var item = validateImage(rawImage);
      if (item.layout !== "square") throw new Error("双图只能使用方形布局");
      return renderImage(item,"basic-image-"+index);
    });
    return show("图片",[pair(cards)],2);
  }
  var item = validateImage(input);
  if (item.layout !== "wide") throw new Error("单张图片请使用横向布局，方形图片请成对展示");
  return show(item.title,[renderImage(item,"basic-wide-image")],1);
});
function dashboard() {
  var en = typeof host.language === "function" && /^en(?:-|$)/i.test(host.language());
  var points = [{label:en?"Mon":"周一",value:12},{label:en?"Tue":"周二",value:18},{label:en?"Wed":"周三",value:16},{label:en?"Thu":"周四",value:24}];
  var charts = [
    renderChart({title:en?"Line":"折线图",icon:"chart.xyaxis.line",content:"24",accent:"blue",points:points},"preview-line","line"),
    renderChart({title:en?"Bar":"柱状图",icon:"chart.bar",content:"24",accent:"orange",points:points},"preview-bar","bar"),
    renderChart({title:en?"Area":"面积图",icon:"chart.line.uptrend.xyaxis",content:"24",accent:"green",points:points},"preview-area","area"),
    renderChart({title:en?"Donut":"环形图",icon:"chart.pie",content:"100%",accent:"purple",points:[{label:"A",value:45},{label:"B",value:35},{label:"C",value:20}]},"preview-donut","donut"),
    renderMultiLine({title:en?"Multi-line":"多序列折线图",icon:"chart.xyaxis.line",content:"2 "+(en?"series":"条趋势"),series:[
      {name:en?"Usage":"使用率",points:points},{name:en?"Capacity":"容量",points:[{label:points[0].label,value:16},{label:points[1].label,value:14},{label:points[2].label,value:20},{label:points[3].label,value:22}]}
    ]},"preview-multi-line"),
    renderSegmented({title:en?"Segments":"分段仪表图",icon:"chart.bar",content:"100%",segments:[
      {label:en?"Used":"已用",value:55,accent:"blue"},{label:en?"Cache":"缓存",value:25,accent:"purple"},{label:en?"Free":"可用",value:20,accent:"green"}
    ]},"preview-segmented")
  ];
  var squareImages = [
    {image_url:"https://picsum.photos/id/10/800/800",title:en?"Lakeside trail":"湖边步道",subtitle:en?"Square image":"方形图片"},
    {image_url:"https://picsum.photos/id/42/800/800",title:en?"Coffee shop":"咖啡馆",subtitle:en?"Square image":"方形图片"}
  ];
  var wideImage = {image_url:"https://picsum.photos/id/15/800/500",layout:"wide",title:en?"Forest view":"森林风景",
    subtitle:en?"Wide image":"横向图片",content:en?"Sample image card":"图片卡片示例",height:220,width_fraction:0.6};
  return {title:en?"Basic Cards":"基础卡片",components:[
    {id:"preview-note",text:{text:en?"Examples only":"以下仅为示例",style:"PLUGIN_TEXT_STYLE_CAPTION"}},
    {id:"preview-grid",grid:{columns:2,spacing:10,children:charts}},
    {id:"preview-image-note",text:{text:en?"Image card sizes":"两种尺寸的图片卡片",style:"PLUGIN_TEXT_STYLE_TITLE"}},
    {id:"preview-image-grid",grid:{columns:2,spacing:10,children:squareImages.map(function(item,index) {
      return renderImage(validateImage(item),"preview-square-image-"+index);
    })}},
    renderImage(validateImage(wideImage),"preview-wide-image"),
    {id:"catalog-link",card:{appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE",accent:"PLUGIN_ACCENT_BLUE"},padding:12,
      onTap:{navigate:{surface:"detail",route:"catalog"}},children:[
        {id:"catalog-link-row",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:10,children:[
          {id:"catalog-link-icon",icon:{appearance:{accent:"PLUGIN_ACCENT_BLUE",iconSource:{systemName:"square.grid.2x2"},size:"PLUGIN_COMPONENT_SIZE_COMPACT",variant:"PLUGIN_COMPONENT_VARIANT_TILE"}}},
          {id:"catalog-link-labels",stack:{spacing:3,children:[
            {id:"catalog-link-title",text:{text:en?"All components":"所有组件",fontSize:15,weight:"PLUGIN_FONT_WEIGHT_BOLD"}},
            textNode("catalog-link-subtitle",en?"Browse component examples":"浏览可用组件示例",11,true)
          ]}},
          {id:"catalog-link-spacer",spacer:{length:0}},
          {id:"catalog-link-arrow",icon:{appearance:{accent:"PLUGIN_ACCENT_BLUE",iconSource:{systemName:"chevron.right"},size:"PLUGIN_COMPONENT_SIZE_COMPACT"}}}
        ]}}
      ]}}
  ]};
}
