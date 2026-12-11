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
    return JSON.stringify({ok: true});
  } }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(__dirname + '/main.js', 'utf8'), context);
assert.deepEqual(Object.keys(registered), ['show_chart_card', 'show_info_card', 'show_image']);

const points = [{label:'Mon',value:1},{label:'Tue',value:3}];
for (const [type, kind] of [['line','LINE'],['bar','BAR'],['area','AREA']]) {
  const result = JSON.parse(registered.show_chart_card(JSON.stringify({
    title:'Sales',icon:'chart.bar',subtitle:'Week 1',content:'26,480',chart_type:type,accent:'green',points
  })));
  assert.equal(result.shown,true);
  const card = shown.components[0].card;
  assert.equal(card.aspectRatio,1);
  assert.equal(card.children[0].stack.children[0].icon.appearance.iconSource.systemName,'chart.bar');
  assert.equal(card.children[0].stack.children[1].stack.children[0].text.text,'Sales');
  assert.equal(card.children[1].text.text,'26,480');
  assert.equal(card.children[2].chart.kind,'PLUGIN_CHART_KIND_'+kind);
  assert.equal(card.children[2].chart.points[1].value,3);
}

JSON.parse(registered.show_info_card(JSON.stringify({
  title:'Weather',icon:'cloud.sun',content:'12°C',detail:'Cloudy',accent:'blue',
  footer:[{icon:'wind',text:'NE wind'},{icon:'humidity',text:'45%'}]
})));
assert.equal(shown.components[0].card.children[1].text.text,'12°C');
assert.equal(shown.components[0].card.children[2].text.text,'Cloudy');
assert.equal(shown.components[0].card.bottomChildren[0].card.children[0].stack.children.length,2);

JSON.parse(registered.show_image(JSON.stringify({image_url:'https://example.com/a.jpg',width:180,height:120,title:'Photo'})));
const image = shown.components[0].card.children[0].image;
assert.equal(image.width,180);
assert.equal(image.height,120);
assert.equal(image.url,'https://example.com/a.jpg');

for (const [name,args] of [
  ['show_chart_card',{title:'Trend',icon:'chart.bar',content:'12',chart_type:'line',points:[points[0]]}],
  ['show_chart_card',{title:'Trend',icon:'chart.bar',content:'12',chart_type:'pie',points}],
  ['show_info_card',{title:'Empty',icon:'cloud.sun'}],
  ['show_image',{image_url:'http://example.com/a.jpg',width:180,height:120}],
  ['show_image',{image_url:'https://example.com/a.jpg',width:500,height:120}]
]) assert.throws(() => registered[name](JSON.stringify(args)));

const preview = context.dashboard();
assert.equal(preview.components[1].grid.children.length,2);
assert.equal(preview.components[1].grid.children[0].card.children[2].chart.kind,'PLUGIN_CHART_KIND_AREA');
assert.equal(preview.components[1].grid.children[1].card.children[1].text.text,'12°C');
console.log('basic-cards tools and preview passed');
