const { readFileSync, writeFileSync, write } = require('fs');
const packagejson = require('./package.json');
const ms = require('./index');
const parcelFilepath = "./dist/ms.31b563d9.js";
const parcelContents = readFileSync(parcelFilepath).toString();
ms(parcelContents, {
  outputMinifyPath: "./dist/ms.min.js"
}).then(rv=>{
  writeFileSync("./dist/ms.js", parcelContents);
  writeFileSync(`./dist/ms-v${packagejson.version}.min.js`, rv);
});