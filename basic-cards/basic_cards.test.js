const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
let shown;
const registered = {};
const context = {
  registerTool(name, handler) { registered[name] = handler; },
  host: { ui(action, raw) {
    assert.equal(action, 'show');
    shown = JSON.parse(raw);
    return JSON.stringify({ok:true});
  } }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(__dirname+'/scripts/cuebo-ui-demo.js','utf8'),context);
vm.runInContext(fs.readFileSync(__dirname+'/main.js','utf8'),context);
assert.deepEqual(Object.keys(registered),['show_line_chart','show_bar_chart','show_area_chart','show_donut_chart','show_multi_line_chart','show_segmented_gauge','show_cards','show_image']);
const points=[{label:'Mon',value:1},{label:'Tue',value:3}];
const chart={type:'chart',title:'Sales',icon:'chart.bar',content:'26,480',chart_type:'bar',points,accent:'green'};
const info={type:'info',title:'Weather',icon:'cloud.sun',content:'12°C',detail:'Cloudy',footer:[{icon:'wind',text:'NE wind'}]};
const square={type:'image',image_url:'https://example.com/a.jpg',height:118,title:'Photo'};
const result=JSON.parse(registered.show_cards(JSON.stringify({cards:[chart,info]})));
assert.equal(result.shown,true);
assert.equal(result.count,2);
assert.equal(shown.components.length,1);
const grid=shown.components[0].grid;
assert.equal(grid.columns,2);
assert.equal(grid.children.length,2);
assert.equal(grid.children[0].card.aspectRatio,1);
assert.equal(grid.children[1].card.aspectRatio,1);
assert.equal(grid.children[0].card.expandOnTap,true);
assert.equal(grid.children[1].card.expandOnTap,true);
assert.equal(grid.children[0].card.detailChildren[2].chart.height,180);
assert.equal(grid.children[0].card.children[0].stack.children[0].icon.appearance.size,'PLUGIN_COMPONENT_SIZE_COMPACT');
assert.equal(grid.children[0].card.children[0].stack.children[1].stack.children[0].text.fontSize,13);
assert.equal(grid.children[0].card.children[1].text.fontSize,17);
assert.equal(grid.children[1].card.children[1].text.fontSize,17);
assert.equal(grid.children[0].card.children[2].chart.kind,'PLUGIN_CHART_KIND_BAR');
assert.equal(grid.children[1].card.children[1].text.text,'12°C');
assert.equal(JSON.parse(registered.show_cards(JSON.stringify({cards:[info]}))).count,1);
assert.equal(shown.components.length,1);
assert.ok(shown.components[0].card);
assert.equal(shown.components[0].card.aspectRatio,undefined);
assert.equal(JSON.parse(registered.show_cards(JSON.stringify({cards:[chart,info,chart]}))).count,3);
assert.equal(shown.components.length,2);
assert.equal(shown.components[0].grid.children.length,2);
assert.ok(shown.components[1].card);
assert.equal(shown.components[1].card.aspectRatio,undefined);
assert.equal(JSON.parse(registered.show_cards(JSON.stringify({cards:Array(8).fill(info)}))).count,8);
assert.equal(shown.components.length,4);
assert.equal(new Set(shown.components.map(row=>row.id)).size,4);
for (const [name,kind] of [['show_line_chart','LINE'],['show_bar_chart','BAR'],['show_area_chart','AREA'],['show_donut_chart','DONUT']]) {
  const pair={cards:[{title:'A',icon:'chart.bar',content:'12',points},{title:'B',icon:'chart.bar',content:'34',points}]};
  assert.equal(JSON.parse(registered[name](JSON.stringify(pair))).count,2);
  assert.equal(shown.components[0].grid.columns,2);
  assert.equal(shown.components[0].grid.children[0].card.children[2].chart.kind,'PLUGIN_CHART_KIND_'+kind);
  assert.equal(shown.components[0].grid.children[0].card.expandOnTap,true);
}
registered.show_multi_line_chart(JSON.stringify({cards:[
  {title:'Usage',icon:'chart.xyaxis.line',content:'24',series:[{name:'CPU',points},{name:'RAM',points}]},
  {title:'Traffic',icon:'chart.xyaxis.line',content:'48',series:[{name:'Upload',points},{name:'Download',points}]}
]}));
assert.equal(shown.components[0].grid.children[0].card.children[2].multiLineChart.height,56);
assert.equal(shown.components[0].grid.children[0].card.detailChildren[2].multiLineChart.height,180);
registered.show_segmented_gauge(JSON.stringify({cards:[
  {title:'Storage',icon:'chart.bar',content:'100%',segments:[{label:'Used',value:60,accent:'blue'},{label:'Free',value:40,accent:'green'}]},
  {title:'Memory',icon:'chart.bar',content:'100%',segments:[{label:'Used',value:70},{label:'Free',value:30}]}
]}));
assert.equal(shown.components[0].grid.children[0].card.children[2].segmentedGauge.showLegend,false);
assert.equal(shown.components[0].grid.children[0].card.detailChildren[2].segmentedGauge.showLegend,true);
registered.show_cards(JSON.stringify({cards:[
  {type:'multi_line_chart',title:'Usage',icon:'chart.xyaxis.line',content:'24',series:[{name:'CPU',points},{name:'RAM',points}]},
  {type:'segmented_gauge',title:'Storage',icon:'chart.bar',content:'100%',segments:[{label:'Used',value:60},{label:'Free',value:40}]}
]}));
assert.equal(shown.components[0].grid.children[0].card.children[2].multiLineChart.series.length,2);
assert.equal(shown.components[0].grid.children[1].card.children[2].segmentedGauge.segments.length,2);
registered.show_cards(JSON.stringify({cards:[square,chart]}));
assert.equal(shown.components[0].grid.children[0].card.children[0].image.height,112);
assert.equal(shown.components[0].grid.children[0].card.children[0].image.heightFraction,0.6);
assert.equal(shown.components[0].grid.children[0].card.children[1].stack.children[0].text.text,'Photo');
assert.equal(shown.components[0].grid.children[1].card.children[2].chart.points[1].value,3);
registered.show_image(JSON.stringify({images:[square,square]}));
assert.equal(shown.components[0].grid.children.length,2);
assert.equal(shown.components[0].grid.children[0].card.padding,0);
assert.equal(shown.components[0].grid.children[0].card.expandOnTap,true);
assert.equal(shown.components[0].grid.children[1].card.children[0].image.height,112);
assert.equal(shown.components[0].grid.children[1].card.children[0].image.heightFraction,0.6);
registered.show_image(JSON.stringify({images:[{...square,height:200},square]}));
assert.equal(shown.components[0].grid.children[0].card.children[0].image.height,112);
registered.show_image(JSON.stringify({images:[{image_url:square.image_url,title:'A'},{image_url:square.image_url,title:'B'}]}));
assert.equal(shown.components[0].grid.children[0].card.children[0].image.heightFraction,0.6);
registered.show_image(JSON.stringify({image_url:'https://example.com/b.jpg',layout:'wide',height:220,title:'Landscape'}));
const wide=shown.components[0].card;
assert.equal(wide.height,220);
assert.equal(wide.children[0].stack.children[0].image.width,200);
assert.equal(wide.children[0].stack.children[0].image.widthFraction,0.6);
assert.equal(wide.children[0].stack.children[1].stack.children[0].text.text,'Landscape');
for (const [name,args] of [
  ['show_cards',{cards:[]}],
  ['show_cards',{cards:Array(9).fill(info)}],
  ['show_line_chart',{cards:[chart]}],
  ['show_multi_line_chart',{cards:[{title:'Bad',icon:'chart.xyaxis.line',content:'1',series:[{name:'A',points},{name:'A',points}]},{title:'OK',icon:'chart.xyaxis.line',content:'2',series:[{name:'A',points},{name:'B',points}]}]}],
  ['show_segmented_gauge',{cards:[{title:'Bad',icon:'chart.bar',content:'1',segments:[{label:'A',value:-1},{label:'B',value:2}]},{title:'OK',icon:'chart.bar',content:'2',segments:[{label:'A',value:1},{label:'B',value:2}]}]}],
  ['show_donut_chart',{cards:[{title:'A',icon:'chart.bar',content:'12',points:[{label:'x',value:-1},{label:'y',value:2}]},{title:'B',icon:'chart.bar',content:'34',points}]}],
  ['show_cards',{cards:[chart,{...chart,chart_type:'pie'}]}],
  ['show_cards',{cards:[info,{type:'info',title:'Empty',icon:'cloud.sun'}]}],
  ['show_image',{images:[square]}],
  ['show_image',{image_url:'https://example.com/a.jpg',height:120,title:'Photo'}],
  ['show_image',{image_url:'http://example.com/a.jpg',layout:'wide',height:220,title:'Photo'}]
]) assert.throws(()=>registered[name](JSON.stringify(args)));
const preview=context.dashboard();
assert.equal(preview.components[1].grid.children.length,6);
assert.equal(preview.components[1].grid.children[4].card.children[2].multiLineChart.series.length,2);
assert.equal(preview.components[1].grid.children[5].card.children[2].segmentedGauge.segments.length,3);
assert.equal(preview.components[3].grid.children.length,2);
assert.equal(preview.components[3].grid.children[0].card.children[0].image.heightFraction,0.6);
assert.equal(preview.components[4].card.height,220);
assert.equal(preview.components[4].card.children[0].stack.children[0].image.widthFraction,0.6);
assert.equal(preview.components[5].card.onTap.navigate.route,'catalog');
assert.equal(preview.components[5].card.appearance.variant,'PLUGIN_COMPONENT_VARIANT_SURFACE');
const catalog=context.detail({route:'catalog'});
assert.equal(catalog.title,'组件目录');
assert.ok(catalog.components[0].grid.children.length >= 30);
const sample=context.sheet({route:'component:component-line-chart'});
assert.equal(sample.title,'组件详情');
assert.ok(sample.components.length >= 5);
console.log('variable-count basic cards passed');
