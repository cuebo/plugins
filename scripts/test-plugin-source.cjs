const fs = require('node:fs');
const path = require('node:path');
// Same ordering as the native runtime: declared scripts first, main.js last.
module.exports = function pluginSource(directory) {
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'plugin.json'), 'utf8'));
  const files = Object.keys(manifest.files).filter(file => file !== 'main.js').sort().concat('main.js');
  return files.map(file => fs.readFileSync(path.join(directory, file), 'utf8')).join('\n;\n');
};
