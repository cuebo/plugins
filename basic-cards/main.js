function text(value, name, limit, optional) {
  if (optional && (value === undefined || value === null || value === "")) return "";
  if (typeof value !== "string" || !value.trim() || value.length > limit) throw new Error(name + "无效");
  return value.trim();
}

function symbol(value) {
  var result = text(value, "图标", 80);
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(result)) throw new Error("图标名称无效");
  return result;
}

function accent(value) {
  var result = text(value, "强调色", 10, true) || "blue";
  if (["blue", "green", "orange", "purple", "teal", "red"].indexOf(result) < 0) throw new Error("强调色无效");
  return "PLUGIN_ACCENT_" + result.toUpperCase();
}

function integer(value, name) {
  if (!Number.isInteger(value) || value < 24 || value > 200) throw new Error(name + "需为 24–200 点");
  return value;
}

function header(id, input, color) {
  var labels = [{id:id+"-title",text:{text:input.title,fontSize:16,weight:"PLUGIN_FONT_WEIGHT_SEMIBOLD"}}];
  if (input.subtitle) labels.push({id:id+"-subtitle",text:{text:input.subtitle,fontSize:12,style:"PLUGIN_TEXT_STYLE_SUBTITLE"}});
  return {id:id+"-header",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:10,children:[
    {id:id+"-icon",icon:{appearance:{accent:color,iconSource:{systemName:input.icon},variant:"PLUGIN_COMPONENT_VARIANT_TILE"}}},
    {id:id+"-labels",stack:{spacing:3,children:labels}}
  ]}};
}

function bodyText(id, suffix, value, size, muted) {
  var data = {text:value,fontSize:size,weight:size >= 22 ? "PLUGIN_FONT_WEIGHT_BOLD" : "PLUGIN_FONT_WEIGHT_REGULAR"};
  if (muted) data.style = "PLUGIN_TEXT_STYLE_SUBTITLE";
  return {id:id+"-"+suffix,text:data};
}

function show(id, title, component, compact) {
  var components = compact ? [{id:id+"-grid",grid:{columns:2,spacing:10,children:[component]}}] : [component];
  var result = JSON.parse(host.ui("show", JSON.stringify({id:id+"-"+Date.now().toString(36),title:title,components:components})));
  return JSON.stringify({shown:result.ok === true});
}

function chartInput(raw) {
  var input = JSON.parse(raw || "{}");
  input.title = text(input.title, "标题", 40);
  input.icon = symbol(input.icon);
  input.subtitle = text(input.subtitle, "副标题", 60, true);
  input.content = text(input.content, "主要内容", 60);
  input.chart_type = text(input.chart_type, "图表类型", 10);
  if (["line", "bar", "area"].indexOf(input.chart_type) < 0) throw new Error("图表类型仅支持 line、bar、area");
  if (!Array.isArray(input.points) || input.points.length < 2 || input.points.length > 24) throw new Error("趋势数据需要 2–24 个点");
  input.points = input.points.map(function(point) {
    if (!point || typeof point !== "object" || typeof point.value !== "number" || !isFinite(point.value) || Math.abs(point.value) > 1e12) throw new Error("趋势数值无效");
    return {label:text(point.label,"数据标签",40),value:point.value};
  });
  return input;
}

registerTool("show_chart_card", function(raw) {
  var input = chartInput(raw);
  var id = "basic-chart";
  var color = accent(input.accent);
  return show(id,input.title,{id:id,card:{
    children:[
      header(id,input,color),
      bodyText(id,"content",input.content,27,false),
      {id:id+"-plot",chart:{kind:"PLUGIN_CHART_KIND_"+input.chart_type.toUpperCase(),height:56,points:input.points,appearance:{accent:color},options:{hideAxes:true}}}
    ],
    appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE",accent:color},aspectRatio:1,padding:10,spacing:9
  }},true);
});

registerTool("show_info_card", function(raw) {
  var input = JSON.parse(raw || "{}");
  input.title = text(input.title,"标题",40);
  input.icon = symbol(input.icon);
  input.subtitle = text(input.subtitle,"副标题",60,true);
  input.content = text(input.content,"主要内容",60);
  input.detail = text(input.detail,"补充内容",100,true);
  if (input.footer != null && (!Array.isArray(input.footer) || input.footer.length > 2)) throw new Error("底部信息最多 2 项");
  var color = accent(input.accent);
  var id = "basic-info";
  var children = [header(id,input,color),bodyText(id,"content",input.content,27,false)];
  if (input.detail) children.push(bodyText(id,"detail",input.detail,13,true));
  var bottom = [];
  if (input.footer && input.footer.length) {
    bottom.push({id:id+"-footer",card:{appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SUBTLE",accent:color},padding:6,children:[
      {id:id+"-footer-row",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:8,children:input.footer.map(function(item,index) {
        if (!item || typeof item !== "object") throw new Error("底部信息无效");
        var value = text(item.text,"底部内容",30);
        var icon = item.icon == null ? "" : symbol(item.icon);
        var parts = [];
        if (icon) parts.push({id:id+"-footer-icon-"+index,icon:{appearance:{accent:color,iconSource:{systemName:icon},size:"PLUGIN_COMPONENT_SIZE_COMPACT"}}});
        parts.push(bodyText(id,"footer-text-"+index,value,11,true));
        return {id:id+"-footer-item-"+index,stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:4,children:parts}};
      })}}
    ]}});
  }
  return show(id,input.title,{id:id,card:{children:children,bottomChildren:bottom,
    appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE",accent:color},aspectRatio:1,padding:10,spacing:9}},true);
});

registerTool("show_image", function(raw) {
  var input = JSON.parse(raw || "{}");
  var url = text(input.image_url,"图片地址",2048);
  if (!/^https:\/\/[^\s]+$/i.test(url)) throw new Error("图片需要公开的 HTTPS 地址");
  var layout = text(input.layout,"图片布局",12,true) || "square";
  if (["square","wide"].indexOf(layout) < 0) throw new Error("图片布局仅支持 square、wide");
  var width = layout === "wide" ? integer(input.width,"图片宽度") : null;
  var height = integer(input.height,"图片高度");
  var title = text(input.title,"标题",60);
  var subtitle = text(input.subtitle,"副标题",80,true);
  var content = text(input.content,"说明",160,true);
  var id = "basic-image";
  var detail = [{id:id+"-detail-image",image:{url:url,mode:"PLUGIN_IMAGE_MODE_FIT"}}];
  if (subtitle) detail.push(bodyText(id,"detail-subtitle",subtitle,13,true));
  if (content) detail.push(bodyText(id,"detail-content",content,14,true));
  if (layout === "square") {
    var labels = [bodyText(id,"title",title,14,false)];
    if (subtitle) labels.push(bodyText(id,"subtitle",subtitle,10,true));
    return show(id,title,{id:id,card:{children:[
      {id:id+"-picture",image:{url:url,height:height}},
      {id:id+"-copy",stack:{spacing:3,padding:10,children:labels}}
    ],detailTitle:title,detailChildren:detail,expandOnTap:true,
    appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE"},aspectRatio:1,padding:0,spacing:0}},true);
  }
  var copy = [];
  if (subtitle) copy.push(bodyText(id,"eyebrow",subtitle,10,true));
  copy.push(bodyText(id,"title",title,17,false));
  if (content) copy.push(bodyText(id,"summary",content,11,true));
  copy.push({id:id+"-spacer",spacer:{length:0}});
  return show(id,title,{id:id,card:{children:[
    {id:id+"-row",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:0,children:[
      {id:id+"-picture",image:{url:url,width:width,height:height}},
      {id:id+"-copy",stack:{spacing:4,padding:12,children:copy}}
    ]}}
  ],detailTitle:title,detailChildren:detail,expandOnTap:true,
  appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE"},height:height,padding:0,spacing:0}},false);
});

function dashboard() {
  var english = typeof host.language === "function" && /^en(?:-|$)/i.test(host.language());
  var chart = english ? {title:"Weekly data",subtitle:"+12.6% vs last week",icon:"chart.bar",content:"26,480",chart_type:"area",accent:"green",points:[{label:"Mon",value:12},{label:"Tue",value:18},{label:"Wed",value:16},{label:"Thu",value:24},{label:"Fri",value:21},{label:"Sat",value:27},{label:"Sun",value:30}]} :
    {title:"本周数据",subtitle:"较上周 +12.6%",icon:"chart.bar",content:"26,480",chart_type:"area",accent:"green",points:[{label:"周一",value:12},{label:"周二",value:18},{label:"周三",value:16},{label:"周四",value:24},{label:"周五",value:21},{label:"周六",value:27},{label:"周日",value:30}]};
  var info = english ? {title:"Weather",subtitle:"Beijing",icon:"cloud.sun",content:"12°C",detail:"Cloudy · feels like 10°C",accent:"blue",footer:[{icon:"wind",text:"NE wind · level 3"},{icon:"humidity",text:"Humidity 45%"}]} :
    {title:"环境概览",subtitle:"北京市",icon:"cloud.sun",content:"12°C",detail:"多云 · 体感 10°C",accent:"blue",footer:[{icon:"wind",text:"东北风 3 级"},{icon:"humidity",text:"湿度 45%"}]};
  // The preview uses the same parameterized composition as the conversation tools.
  return {title:english?"Basic Cards":"基础卡片",components:[
    {id:"preview-note",text:{text:english?"Examples only · tool values come from arguments":"以下仅为示例 · 实际内容由工具参数传入",style:"PLUGIN_TEXT_STYLE_CAPTION"}},
    {id:"preview-grid",grid:{columns:2,spacing:10,children:[
      previewChart(chart,"preview-chart"),previewInfo(info,"preview-info")
    ]}}
  ]};
}

function previewChart(input,id) {
  var color=accent(input.accent);
  return {id:id,card:{children:[header(id,input,color),bodyText(id,"content",input.content,27,false),
    {id:id+"-plot",chart:{kind:"PLUGIN_CHART_KIND_"+input.chart_type.toUpperCase(),height:56,points:input.points,appearance:{accent:color},options:{hideAxes:true}}}],
    appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE",accent:color},aspectRatio:1,padding:10,spacing:9}};
}
function previewInfo(input,id) {
  var color=accent(input.accent);
  return {id:id,card:{children:[header(id,input,color),bodyText(id,"content",input.content,27,false),bodyText(id,"detail",input.detail,13,true)],
    bottomChildren:[{id:id+"-footer",card:{appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SUBTLE",accent:color},padding:6,children:[
      {id:id+"-footer-row",stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:8,children:input.footer.map(function(item,index) {
        return {id:id+"-footer-item-"+index,stack:{axis:"PLUGIN_STACK_AXIS_HORIZONTAL",spacing:4,children:[
          {id:id+"-footer-icon-"+index,icon:{appearance:{accent:color,iconSource:{systemName:item.icon},size:"PLUGIN_COMPONENT_SIZE_COMPACT"}}},
          bodyText(id,"footer-text-"+index,item.text,11,true)]}};
      })}}]}}],appearance:{variant:"PLUGIN_COMPONENT_VARIANT_SURFACE",accent:color},aspectRatio:1,padding:10,spacing:9}};
}
