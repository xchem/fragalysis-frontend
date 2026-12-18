const fs = require('fs');
const path = require('path');

// JSME loads browser-specific scripts, styles and deferred modules relative to jsme.nocache.js.
const source = path.dirname(require.resolve('jsme-editor'));
const destination = path.resolve(__dirname, '../bundles/jsme');
fs.rmSync(destination, { recursive: true, force: true });
fs.cpSync(source, destination, { recursive: true });
fs.copyFileSync(path.resolve(__dirname, '../licenses/jsme-editor.txt'), path.join(destination, 'license.txt'));
