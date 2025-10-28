const { readFileSync, writeFileSync } = require('fs');
const { EOL } = require('os');
const packagejson = require('./package.json');
const ms = require('./index');
const optimizeId = "31b563d9";
const minifiedId = "1c7ce904";
const packingContents = [ optimizeId, minifiedId ].map(id=>id && readFileSync(`./dist/ms.${id}.js`).toString() || '');
// !! important !! minifier 自体を他のモジュールと packing すると、動作不具合につながる。
Promise.all([ packingContents[0], ms(packingContents[1], { minify: false }) ]).then(rv=>{
  writeFileSync("./dist/ms.js", rv[0]);
  writeFileSync(`./dist/ms.min.js`, rv[1]);
  writeFileSync(`./dist/ms-v${packagejson.version}.min.js`, rv[1]);
});