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
vm.runInContext(fs.readFileSync(__dirname + '/scripts/cuebo-ui-demo.js', 'utf8'), context);
vm.runInContext(fs.readFileSync(__dirname + '/main.js', 'utf8'), context);

assert.deepEqual(Object.keys(registered), ['show_cards', 'show_reminder']);
const result = JSON.parse(registered.show_cards(JSON.stringify({cards: [
  {title: '日程', icon:'calendar', headline: '评审会', facts: [{text: '会议室 301'}, {text:'周四 10:00'}], footer:[{text:'8 位参与者'}]},
  {title: '文件', icon:'folder', headline:'需求文档', resource: {title: '需求文档.pdf', url: 'https://example.com/doc'}},
  {title: '趋势', icon:'chart.bar', headline: '26,480', points: [{label: '周一', value: 12}, {label: '周二', value: 18}]},
  {title: '进度', icon:'shippingbox', headline: '运输中', steps: [{title: '已发货'}, {title: '运输中'}], current_step: 1},
  {title: '环境', icon:'cloud.sun', headline: '12°C', detail:'多云', footer: [{text: '湿度 45%'},{text:'东北风 3 级'}]},
  {title: '设备', icon:'hifispeaker', headline: '运行中', detail: '已运行 3 小时', footer:[{text:'24.0°C'},{text:'自动'}]}
]})));
assert.equal(result.shown, true);
assert.equal(result.shortenedCards.length, 0);
assert.equal(shown.components.length, 1);
assert.equal(shown.components[0].grid.columns, 2);
assert.equal(shown.components[0].grid.children.length, 6);
assert.equal(shown.components[0].grid.children.every(node => node.card.aspectRatio === 1), true);
assert.equal(shown.components[0].grid.children.every(node => node.card.expandOnTap === true), true);
assert.equal(shown.components[0].grid.children[0].card.children[1].text.fontSize, 18);
const withFooter = shown.components[0].grid.children[4].card.bottomChildren;
assert.equal(withFooter.length, 1);
assert.equal(withFooter[0].id.endsWith('-footer'), true);
assert.equal(withFooter[0].card.expandOnTap, true);
assert.equal(withFooter[0].card.detailTitle, '环境');
assert.equal(withFooter[0].card.detailChildren.some(node => node.id.endsWith('-headline')), true);
assert.equal(shown.components[0].grid.children[3].card.children.find(node => node.progress).progress.progress, 1);
assert.equal(JSON.parse(registered.show_cards(JSON.stringify({cards: [
  {title: '状态', icon:'checkmark.circle', headline: '正常', detail:'所有服务在线', footer:[{text:'12:00 更新'},{text:'3 个服务'}]}
]}))).count, 1);
assert.equal(shown.components[0].grid.columns, 2);
const longResult = JSON.parse(registered.show_cards(JSON.stringify({cards: [{
  title: '空间主要被什么占用', icon:'internaldrive', headline:'磁盘使用情况', subtitle: 'NAS 主机的详细磁盘统计',
  facts: [
    {text: '系统盘已用百分之三十五，剩余三十吉字节'},
    {text: '存储池一占用百分之八，剩余空间充足'},
    {text: '存储池二占用百分之七'},
    {text: '另一个测量项目'}
  ],
  footer: [{text: 'inode 使用率低，无需担心'}, {text: '文件数量正常'}, {text: '还有更多信息'}]
}]})));
assert.deepEqual(longResult.shortenedCards, [1]);
const cardNodes = shown.components[0].grid.children[0].card.children;
const detail = shown.components[0].grid.children[0].card;
assert.equal(cardNodes[0].stack.children.at(-1).stack.children[0].text.text.endsWith('…'), true);
assert.equal(cardNodes.filter(node => node.id.includes('-fact-')).length, 2);
assert.equal(detail.bottomChildren[0].card.children[0].stack.children.length, 2);
assert.equal(detail.detailTitle, '空间主要被什么占用');
assert.equal(detail.detailChildren.filter(node => node.id.includes('-fact-')).length, 4);
assert.equal(detail.detailChildren.filter(node => node.id.includes('-footer-') && node.stack).length, 3);
assert.equal(detail.detailChildren.find(node => node.id.endsWith('-fact-0')).stack.children.at(-1).text.text,
  '系统盘已用百分之三十五，剩余三十吉字节');
JSON.parse(registered.show_cards(JSON.stringify({cards: [{
  title: '文件', icon:'folder', headline:'报告', resource: {title: '报告', url: 'https://example.com/report'},
  actions: [{title: '预览', url: 'https://example.com/report'}],
  footer: [{text: '今天更新'}]
}]})));
const combinedCard = shown.components[0].grid.children[0].card;
assert.equal(combinedCard.bottomChildren[0].id.endsWith('-footer'), true);
assert.equal(combinedCard.children.some(node => node.button || node.id.endsWith('-actions')), false);
assert.equal(combinedCard.children.find(node => node.id.endsWith('-resource')).card.onTap, undefined);
assert.equal(combinedCard.detailChildren.some(node => node.id.endsWith('-actions')), true);
assert.equal(shown.components[0].grid.children[0].card.detailChildren.find(node => node.id.endsWith('-resource')).card.onTap.openURL,
  'https://example.com/report');
const catalog = context.detail({route: 'catalog', config: {}});
const catalogEntries = catalog.components.find(node => node.id === 'component-catalog').grid.children;
assert.equal(catalog.components.some(node => node.id === 'composed-cards-grid'), false);
assert.equal(catalogEntries.some(node => node.id.startsWith('composed-card-')), false);
const denseResult = JSON.parse(registered.show_cards(JSON.stringify({cards: [{
  title: '趋势', icon:'chart.bar', headline: '上周合计 48,300', detail: '峰值出现在周六',
  facts: [{text: '日均 6,900'}], points: [{label: '周一', value: 12}, {label: '周二', value: 18}],
  footer: [{text: '演示数据'}]
}]})));
assert.deepEqual(denseResult.shortenedCards, [1]);
const denseCard = shown.components[0].grid.children[0].card;
assert.equal(denseCard.children.some(node => node.id.endsWith('-detail') || node.id.includes('-fact-')), false);
assert.equal(denseCard.children.some(node => node.chart), true);
assert.equal(denseCard.bottomChildren.length, 1);
assert.equal(denseCard.detailChildren.some(node => node.id.endsWith('-fact-0')), true);
// All three levels have fixed semantic colors/symbols and preserve full text.
const levels = [
  ['normal','BLUE','bell.fill'],
  ['important','ORANGE','exclamationmark.circle.fill'],
  ['urgent','RED','exclamationmark.triangle.fill']
];
for (const [level, color, symbol] of levels) {
  const content = '这是需要关注的完整内容。\n' + '不应裁切'.repeat(60);
  const result = JSON.parse(registered.show_reminder(JSON.stringify({title:'关键提醒',content,level})));
  assert.equal(result.shown,true);
  assert.equal(result.level,level);
  assert.equal(result.scheduled,false);
  assert.equal(shown.components.length,1);
  const card = shown.components[0].card;
  assert.equal(card.aspectRatio,undefined);
  assert.equal(card.height,undefined);
  const row = card.children[0].stack;
  assert.equal(row.axis,'PLUGIN_STACK_AXIS_HORIZONTAL');
  assert.equal(row.children[0].stack.children[0].text.text,'关键提醒');
  assert.equal(row.children[0].stack.children[1].text.text,content);
  const icon = row.children[2].icon.appearance;
  assert.equal(icon.accent,'PLUGIN_ACCENT_'+color);
  assert.equal(icon.iconSource.systemName,symbol);
  assert.equal(icon.variant,'PLUGIN_COMPONENT_VARIANT_TILE');
}
const mixedResult=JSON.parse(registered.show_cards(JSON.stringify({cards:[
  {title:'前',icon:'doc.text',headline:'摘要',detail:'已核实内容',footer:[{text:'来源 A'},{text:'今天更新'}]},
  {type:'reminder',title:'中',content:'需及时关注',level:'important'},
  {title:'后',icon:'doc.text',headline:'其他摘要',detail:'已核实内容',footer:[{text:'来源 B'},{text:'今天更新'}]}
]})));
assert.equal(mixedResult.count,3);
assert.deepEqual(mixedResult.shortenedCards,[]);
assert.equal(shown.components.length,3);
assert.equal(shown.components[0].grid.children.length,1);
assert.equal(shown.components[1].card.children[0].stack.children[0].stack.children[0].text.text,'中');
assert.equal(shown.components[2].grid.children.length,1);
for (const level of ['',undefined,null,1,'warning','__proto__','toString']) {
  assert.throws(()=>registered.show_reminder(JSON.stringify({title:'提醒',content:'内容',level})),/提醒等级/);
}
for (const input of [
  {title:'',content:'内容',level:'normal'},
  {title:'标题',content:'',level:'normal'},
  {title:'字'.repeat(61),content:'内容',level:'normal'},
  {title:'标题',content:'字'.repeat(501),level:'normal'}
]) assert.throws(()=>registered.show_reminder(JSON.stringify(input)),/无效/);
assert.equal(registered.show_information,undefined);
assert.throws(()=>registered.show_cards(JSON.stringify({cards:[{type:'information',title:'旧信息卡',content:'内容'}]})),/卡片类型无效/);
assert.throws(()=>registered.show_cards(JSON.stringify({cards:[{type:'unknown',title:'未知',content:'内容'}]})),/卡片类型无效/);
const preview=context.detail({surface:'detail',route:'reminders'});
assert.equal(preview.title,'三级提醒卡片');
assert.equal(preview.components.length,4);
assert.match(preview.components[0].text.text,/不会创建真实提醒/);
assert.deepEqual(Array.from(preview.components.slice(1),node=>node.card.children[0].stack.children[2].icon.appearance.accent),['PLUGIN_ACCENT_BLUE','PLUGIN_ACCENT_ORANGE','PLUGIN_ACCENT_RED']);
context.host.language=()=>'en';
assert.equal(context.detail({surface:'detail',route:'reminders'}).title,'Three reminder levels');
assert.equal(context.detail({surface:'detail',route:'catalog'}).components.length>0,true);
delete context.host.language;
const dashboard = context.dashboard({config: {}});
const wideDemo = dashboard.components.find(node => node.id === 'basic-wide-image-demo');
assert.equal(wideDemo.card.children[0].stack.children[0].image.url, 'https://picsum.photos/id/15/600/900');
assert.equal(dashboard.components.some(node=>node.id==='reminder-demo-link'),false);
const reminderCards=dashboard.components.filter(node=>node.id.startsWith('basic-reminder-demo-'));
assert.equal(reminderCards.length,3);
assert.deepEqual(Array.from(reminderCards,node=>node.card.children[0].stack.children[2].icon.appearance.accent),['PLUGIN_ACCENT_BLUE','PLUGIN_ACCENT_ORANGE','PLUGIN_ACCENT_RED']);
assert.ok(dashboard.components.indexOf(reminderCards[0])>dashboard.components.findIndex(node=>node.id==='demo-grid'));
assert.ok(dashboard.components.indexOf(reminderCards[2])<dashboard.components.findIndex(node=>node.id==='catalog-link'));
assert.equal(JSON.stringify(dashboard).includes('basic-information'),false);
const manifest=JSON.parse(fs.readFileSync(__dirname+'/plugin.json','utf8'));
assert.deepEqual(manifest.tools.map(tool=>tool.name),Object.keys(registered));
assert.equal(manifest.tools[1].parameters.level.required,true);
assert.equal(manifest.localizations.en.toolDescriptions.show_information,undefined);
const imageURL = 'https://example.com/image.jpg';
const imageResult = JSON.parse(registered.show_cards(JSON.stringify({cards: [
  {title: '方形图片', subtitle: '示例', image_url: imageURL},
  {title: '横向图片', subtitle: '示例', headline: '图片在左，文字在右', image_url: imageURL, layout: 'wide'}
]})));
assert.equal(imageResult.shown, true);
assert.equal(shown.components.length, 2);
const squareImage = shown.components[0].grid.children[0].card;
assert.equal(squareImage.padding, 0);
assert.equal(squareImage.aspectRatio, 1);
assert.equal(squareImage.children[0].image.url, imageURL);
assert.equal(squareImage.detailChildren[0].image.mode, 'PLUGIN_IMAGE_MODE_FIT');
const wideImage = shown.components[1].card;
assert.equal(wideImage.padding, 0);
assert.equal(wideImage.height, 156);
assert.equal(wideImage.children[0].stack.children[0].image.url, imageURL);
assert.equal(wideImage.detailChildren[0].image.mode, 'PLUGIN_IMAGE_MODE_FIT');
assert.throws(() => registered.show_cards(JSON.stringify({cards: [
  {title: '缺少图片', layout: 'wide', headline: '文字'}
]})), /需要图片地址/);
assert.throws(() => registered.show_cards(JSON.stringify({cards: [
  {title: '文件', resource: {title: '秘密', url: 'file:///private/secret'}}
]})), /链接无效/);
assert.throws(() => registered.show_cards(JSON.stringify({cards: [
  {title: '趋势', points: [{label: '周一', value: 1}]}
]})), /至少需要 2 个数据点/);
for (const sparse of [
  {title:'空白能力',icon:'hammer',headline:'写代码'},
  {title:'缺图标',headline:'正常',detail:'所有服务在线',footer:[{text:'来源 A'},{text:'今天更新'}]},
  {title:'重复事实',icon:'hammer',headline:'写代码',facts:[{text:'写代码'},{text:'写代码'}],footer:[{text:'开发'}]}
]) assert.throws(() => registered.show_cards(JSON.stringify({cards:[sparse]})));
assert.equal(JSON.parse(registered.show_cards(JSON.stringify({cards:[
  {title:'短列表',icon:'list.bullet',headline:'两条事实',facts:[{text:'事实 A'},{text:'事实 B'}],footer:[{text:'已核实'}]},
  {title:'图片',image_url:'https://example.com/image.jpg'}
]}))).count,2);
console.log('show_cards passed');
