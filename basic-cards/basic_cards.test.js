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
vm.runInContext(fs.readFileSync(__dirname+'/main.js','utf8'),context);
assert.deepEqual(Object.keys(registered),['show_cards','show_image']);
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
assert.equal(grid.children[0].card.children[0].stack.children[0].icon.appearance.size,'PLUGIN_COMPONENT_SIZE_COMPACT');
assert.equal(grid.children[0].card.children[0].stack.children[1].stack.children[0].text.fontSize,13);
assert.equal(grid.children[0].card.children[1].text.fontSize,20);
assert.equal(grid.children[1].card.children[1].text.fontSize,20);
assert.equal(grid.children[0].card.children[2].chart.kind,'PLUGIN_CHART_KIND_BAR');
assert.equal(grid.children[1].card.children[1].text.text,'12°C');
registered.show_cards(JSON.stringify({cards:[square,chart]}));
assert.equal(shown.components[0].grid.children[0].card.children[0].image.height,84);
assert.equal(shown.components[0].grid.children[0].card.children[1].stack.children[0].text.text,'Photo');
assert.equal(shown.components[0].grid.children[1].card.children[2].chart.points[1].value,3);
registered.show_image(JSON.stringify({images:[square,square]}));
assert.equal(shown.components[0].grid.children.length,2);
assert.equal(shown.components[0].grid.children[0].card.padding,0);
assert.equal(shown.components[0].grid.children[1].card.children[0].image.height,84);
registered.show_image(JSON.stringify({images:[{...square,height:200},square]}));
assert.equal(shown.components[0].grid.children[0].card.children[0].image.height,84);
registered.show_image(JSON.stringify({image_url:'https://example.com/b.jpg',layout:'wide',width:136,height:156,title:'Landscape'}));
const wide=shown.components[0].card;
assert.equal(wide.height,156);
assert.equal(wide.children[0].stack.children[0].image.width,136);
assert.equal(wide.children[0].stack.children[1].stack.children[0].text.text,'Landscape');
for (const [name,args] of [
  ['show_cards',{cards:[chart]}],
  ['show_cards',{cards:[chart,{...chart,chart_type:'pie'}]}],
  ['show_cards',{cards:[info,{type:'info',title:'Empty',icon:'cloud.sun'}]}],
  ['show_image',{images:[square]}],
  ['show_image',{image_url:'https://example.com/a.jpg',height:120,title:'Photo'}],
  ['show_image',{image_url:'http://example.com/a.jpg',layout:'wide',width:136,height:156,title:'Photo'}]
]) assert.throws(()=>registered[name](JSON.stringify(args)));
const preview=context.dashboard();
assert.equal(preview.components[1].grid.children.length,2);
console.log('paired basic cards passed');
