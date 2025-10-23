/**
 * ms
 * minify and split a file
 * (usage)
 *   ms = require("@synquery/ms")
 *   ms({ })
 */
const { readFileSync, writeFileSync } = require("fs"), { EOL } = require("os");
const terser = require("terser");
const recast = require('recast');
const acorn = require('acorn');
(mx=>{
  if(typeof module != 'undefined' && module.exports) {
    module.exports = mx;
  }
})((()=>{
    /**
     * 
     * @param {object|array|string} inputs { filename: raw-code } or [ filepaths ] or raw-code
     * @param {object|undefined} options 
     * @returns 
     */
    const mx = async function(codes, options) {

        const opts = Object.assign({
            maxLen: 1000,
            timestamp: `// (${new Date().toUTCString()}) MINIFIED BY @synquery/ms`,
            outputOriginDirectory: null,
            outputMinifyPath: null
        }, options);
        const opts_ast = Object.assign({
            ecmaVersion: 'latest', // 使用するJavaScriptのバージョンを指定。標準的な構文は 2020 時点で提供されている
            allowHashBang: true, // Node.jsの Shebang (#!) を許可
            sourceType: 'script', // Vanila の時は "script", Node.js の時は "module" を設定
            loc: true, // 位置情報を必ず生成するように指定
            range: true, // start/end を必ず生成するように指定
            // Acorn はデフォルトでソースコード内の位置情報 (start, end) を提供します
        }, opts.ast);
        return Promise.resolve().then(()=>{
            // (1) 難読化処理
            const inputs = { };
            if(isArray(codes)) {
                codes.forEach((fp, i)=>inputs[`input${i}.js`] = readFileSync(fp).toString());
            } else if(is('object', codes)) {
                Object.assign(inputs, codes);
            } else if(is('string', codes)) {
                inputs['input.js'] = codes;
            } else {
                throw `Codes must be an array, object or string.`;
            }
            return terser.minify(inputs).then(result => {
                const minifiedCode = (result || { }).code;
                if(!minifiedCode) {
                    throw "Minification failed: No code generated.";
                }
                return { inputs, minifiedCode };
            });
        }).then(({ inputs, minifiedCode })=>{
            // (2) 1000 文字ごとを目安に改行を入れる処理
            const maxLen = parseInt(opts.maxLen);
            let resultLine = '', resultCode = '';
            if(isNaN(maxLen)) {
                resultCode = minifiedCode;
            } else {
                // 1. acornを使ってASTを解析
                const ast = acorn.parse(minifiedCode, opts_ast);
                // 2. recast.print()でASTからコードを再生成し、行長を制限しながら書き出し
                const recastCode = recast.print(ast, {
                    printWidth: 1000,
                    tabWidth: 0,
                    reuseWhitespace: false,
                    arrayBracketSpacing: false,
                    objectCurlySpacing: false,
                    arrowParensAlways: false
                }).code;
                const removeSpace = s=>{
                    // (1) function() { } のスペース、前後のカンマ、前後のカッコ、前後のセミコロン
                    // (2) a = b のスペース
                    // (*) 右側は先頭にくる文字列なので、 ! などの記号がくることがある。
                    return s.replace(/([\{\}\[\]\(\)"'`])\s([\{\}\[\]\(\)"'`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        .replace(/([,;])\s([\{\}\[\]\(\)\w_!"'`\+\-])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        .replace(/([\{\}\[\]\(\)\w_"'`])\s([,;])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        .replace(/([\{\}\[\]\(\)])\s([\w_!"'\+\-`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        .replace(/([\w_"'`])\s([\{\}\[\]\(\)])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        .replace(/([\{\}\[\]\(\)\w_"'`])\s([\?!=:|\+\-\*\/<>&]{1,3})\s?([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`)
                        .replace(/([\{\}\[\]\(\)\w_"'`])\s?([\?!=:|\+\-\*\/<>&]{1,3})\s([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`);
                };
                switch(maxLen) {
                    case 0:
                        // recast の結果をそのまま見る場合
                        resultCode = recastCode;
                        break;
                    default:
                        // maxLen に合わせて改行入りで再構成
                        recastCode.split(EOL).forEach(t=>{
                            // a-z で終わっている場合は、予約語(if, else等)である可能性があるので、1文字あける。
                            resultLine += (/[a-z]$/.test(resultLine) ? ' ': '') + removeSpace(t.trim());
                            if(resultLine.length > opts.maxLen) {
                                resultCode += resultLine;
                                resultLine = EOL;
                            }
                        });
                        if(resultLine) {
                            resultCode += resultLine;
                        }
                }
            }
            // 3. 出力を作成する
            const prefix = opts.timestamp ? opts.timestamp + '\n': '';
            if(prefix) {
                resultCode = `${prefix}${resultCode}`
            };
            if(opts.outputMinifyPath) {
                writeFileSync(opts.outputMinifyPath, resultCode);
            }
            if(opts.outputOriginDirectory) {
                Object.keys(inputs).forEach(fp=>{
                    writeFileSync(`${opts.outputOriginDirectory}/${fp}`, `${prefix}${inputs[fp]}`);
                });
            }
            return resultCode;
        });

    };
    return mx;
    // ---
    function is(ty, x) {
        return (x === null ? 'null': x == null ? 'undefined': isArray(x) ? 'array': typeof x) == ty;
    }
    function isArray(x) {
        return Array.isArray(x);
    }
})());
