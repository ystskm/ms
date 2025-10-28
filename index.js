/**
 * ms (Minify and Split)
 * ソースコードを難読化し、指定された最大行長で改行を挿入する（分割する）モジュールです。
 * * (使用例)
 * ms = require("@synquery/ms")
 * ms({ 'file.js': 'code' }, { maxLen: 800 })
 */
const { readFileSync, writeFileSync } = require("fs"), { EOL } = require("os");
const terser = require("terser");
const recast = require('recast');
const acorn = require('acorn');

/**
 * モジュールをエクスポートするための即時関数ラッパー。
 * Node.js環境でのエクスポートを処理します。
 * @param {function} api - メインの処理関数（ミニファイ＆スプリット）。
 */
((api, g)=>{
  if(typeof module != 'undefined' && module.exports) {
    // Node.js環境でエクスポート
    module.exports = api;
  }
  g.ms = api;
})((()=>{
    /**
     * ソースコードをミニファイし、指定された最大行長で分割（改行挿入）します。
     * 処理はTerserによる難読化と、Acorn/RecastによるASTベースの改行再構成の2段階で行われます。
     * * @param {object|string[]|string} codes - 処理対象のソースコードまたはファイルパス。
     * - オブジェクト: `{ 'filename.js': 'raw-code' }` の形式。
     * - 文字列の配列: 処理するファイルパスの配列。
     * - 文字列: 単一の生のコード文字列。
     * @param {object} [options] - オプション設定。
     * @param {number} [options.maxLen=1000] - 1行あたりの最大文字数。この長さを超える場合に改行を試みます。
     * @param {string} [options.timestamp] - 出力コードの先頭に付加するタイムスタンプコメント。
     * @param {string} [options.outputOriginDirectory] - 処理前のオリジナルコードを保存するディレクトリパス。
     * @param {string|string[]} [options.outputMinifyPath] - ミニファイおよび改行処理後のコードを保存するファイルパス。
     * @param {object} [options.ast] - Acornパーサーに渡すオプション。
     * @returns {Promise<string>} - ミニファイおよび改行処理後のコード文字列。
     * @throws {string} - 入力形式が不正な場合やミニファイに失敗した場合。
     */
    const mx = async function(codes, options) {

        /**
         * デフォルトオプションとユーザーオプションをマージ。
         */
        const opts = Object.assign({
            maxLen: 1000,
            timestamp: `// (${new Date().toUTCString()}) MINIFIED BY @synquery/ms`,
            outputOriginDirectory: null,
            outputMinifyPath: null
        }, options);

        /**
         * Acorn (AST解析) オプション。
         */
        const ast_opts = Object.assign({
            ecmaVersion: 'latest', 
            allowHashBang: true, 
            sourceType: 'script', 
            loc: true, 
            range: true, 
        }, opts.ast);

        /**
         * Terser (難読化) オプション。
         */
        const min_opts = opts.minify === false ? false: Object.assign({
            compress: {
            // 問題を誘発しやすいオプションを無効化
            unsafe: false,
            sequences: false, // 複雑なカンマ演算子の最適化を無効に
            // 安全な設定（例：console.* の削除は残す）
            drop_console: false,
            drop_debugger: true,
            },
            // 変数名短縮は通常通り実行
            mangle: true, 
            // その他のオプション...
        }, opts.minify);

        return Promise.resolve().then(async ()=>{
            // (1) 難読化処理 (Terser)
            const inputs = { };
            
            // 入力形式に応じてコードを読み込み、Terserの入力形式に変換
            if(isArray(codes)) {
                // 配列の場合: ファイルパスとして扱い、内容を読み込む
                codes.forEach((fp, i)=>inputs[`input${i}.js`] = readFileSync(fp).toString());
            } else if(is('object', codes)) {
                // オブジェクトの場合: { filename: raw-code } の形式をそのまま使用
                Object.assign(inputs, codes);
            } else if(is('string', codes)) {
                // 文字列の場合: 単一のコードとして扱う
                inputs['input.js'] = codes;
            } else {
                throw `Codes must be an array, object or string.`;
            }

            // Terserによるミニファイを実行
            return terser.minify(inputs, min_opts).then(result => {
                const minifiedCode = (result || { }).code;
                if(!minifiedCode) {
                    throw "Minification failed: No code generated.";
                }
                return { inputs, minifiedCode };
            });

        }).then(({ inputs, minifiedCode })=>{
            // (2) 1000 文字ごとを目安に改行を入れる処理 (Recast/Acorn)
            const maxLen = parseInt(opts.maxLen);
            let processCode = '', resultLine = '', resultCode = '';
            if(isNaN(maxLen)) {
                // maxLen が無効な場合、改行処理なしでミニファイコードをそのまま使用
                resultCode = minifiedCode;
            } else {
                // 1. acornを使ってTerserの出力コードをASTに解析
                const ast = acorn.parse(minifiedCode, ast_opts);
                
                // 2. recast.print()でASTからコードを再生成し、行長を制限しながら書き出し
                const recastCode = recast.print(ast, {
                    printWidth: 1000, // Recastの改行ヒントとして利用
                    tabWidth: 0,
                    reuseWhitespace: false,
                    arrayBracketSpacing: false,
                    objectCurlySpacing: false,
                    arrowParensAlways: false
                }).code;

                // recast 後の AST で、リテラルの場所を把握する。
                const recastedAst = acorn.parse(recastCode, ast_opts);
                const lits = [ ];
                recast.visit(recastedAst, {
                    /**
                     * 特定のノードタイプに遭遇したときに呼び出されるメソッド
                     * メソッド名は 'visit' + ノードタイプ名
                     * @param {NodePath} path - 現在のノードと、その親・兄弟に関する情報を持つオブジェクト
                     * @returns {any} - 戻り値によって、処理が変わる
                     */
                    visitLiteral(path) {
                        const node = path.node;
                        if(typeof node.value == 'string' || node.regex != null) {
                            lits.push({ start: node.start, end: node.end });
                        }
                        // ★ 戻り値:
                        // * `false` または何も返さない: 子ノードの走査を継続（デフォルト）
                        // * `true`: 現在のノードの子ノードの走査をスキップ
                        // * `ノードオブジェクト`: 現在のノードを新しいノードに置き換える
                        // * `null`: 現在のノードを削除する (配列の場合)
                        return false;
                    },
                    /**
                     * 特定のノードタイプに遭遇したときに呼び出されるメソッド
                     * メソッド名は 'visit' + ノードタイプ名
                     * @param {NodePath} path - 現在のノードと、その親・兄弟に関する情報を持つオブジェクト
                     * @returns {any} - 戻り値によって、処理が変わる
                     */
                    visitTemplateLiteral(path) {
                        const node = path.node;
                        lits.push({ start: node.start, end: node.end });
                        // ★ 戻り値:
                        // * `false` または何も返さない: 子ノードの走査を継続（デフォルト）
                        // * `true`: 現在のノードの子ノードの走査をスキップ
                        // * `ノードオブジェクト`: 現在のノードを新しいノードに置き換える
                        // * `null`: 現在のノードを削除する (配列の場合)
                        return false;
                    }
                });

                /**
                 * Recastの出力で残った不必要なスペースを削除する関数。
                 * 演算子や区切り記号の周りのスペースを除去し、ミニファイ度を維持します。
                 * @param {string} s - 入力文字列。
                 * @returns {string} - スペースが除去された文字列。
                 */
                const removeSpace = s=>{
                    return s.replace(/([\{\}\[\]\(\)"'`])\s([\{\}\[\]\(\)"'`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        // カンマ/セミコロンと続く文字の間のスペースを除去
                        .replace(/([,;:=|]{1,3})\s([\{\}\[\]\(\)\w\$_!"'`\+\-])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        // 予約語とカンマ/セミコロンの間のスペースを除去
                        .replace(/([\{\}\[\]\(\)\w\$_"'`])\s([,;:=|]{1,3})/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        // 括弧とそれに続く文字の間のスペースを除去
                        .replace(/([\{\}\[\]\(\)])\s([\w_!"'\+\-`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        // 文字と括弧の間のスペースを除去
                        .replace(/([\w_"'`])\s([\{\}\[\]\(\)])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
                        // 演算子と前後の文字の間のスペースを除去 (1〜3文字の演算子)
                        .replace(/([\{\}\[\]\(\)\w_"'`])\s([\?!=:|\+\-\*\/<>&]{1,3})\s?([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`)
                        .replace(/([\{\}\[\]\(\)\w_"'`])\s?([\?!=:|\+\-\*\/<>&]{1,3})\s([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`);
                };
                
                switch(maxLen) {
                    case 0:
                        // maxLen=0 の場合、Recastの結果をそのまま使用
                        resultCode = recastCode;
                        break;
                    default:
                        // maxLen に合わせて改行入りで再構成
                        recastCode.split(EOL).forEach(t=>{
                            let start = processCode.length;
                            processCode += (t + EOL);
                            const end = processCode.length;
                            while(lits.length && lits[0].end < start) {
                                // 既に消化済みのエリアは情報を削除
                                lits.shift();
                            }
                            let removedCode, lit;
                            if(lits.length == 0 || end <= lits[0].start) {
                                // リテラルを含まないコード => 単純にスペース除去
                                removedCode = removeSpace(t);
                            } else {
                                // リテラルを含むコード => リテラルノード部以外のスペース除去
                                removedCode = '';
                                for(let i = 0; (i < lits.length) || (start < end); i ++) {
                                    lit = lits[i];
                                    if(lit && lit.start < end) {
                                        // リテラルを含むコード
                                        // スタートまでは除ける + リテラルの End まで書き、ここを次のスタートにする。
                                        removedCode += removeSpace(processCode.slice(start, lit.start)).trim();
                                        removedCode += processCode.slice(lit.start, start = Math.min(lit.end, end));
                                    } else {
                                        // 余っている文字
                                        removedCode += processCode.slice(start, start = end);
                                    }
                                }
                            }
                            // 既に文字が入っている場合、末尾がアルファベットなら予約語の可能性があるためスペースを入れる
                            // リテラルのスペースを削除してしまわないように、スペースを残す。
                            resultLine += (/[a-z]$/.test(resultLine) ? ' ': '') + removedCode.trim();
                            // 行長が最大長を超えたら強制的に改行
                            if(resultLine.length > opts.maxLen) {
                                resultCode += resultLine;
                                resultLine = EOL; // 次の行の開始を改行コードにする
                            }
                        });
                        // 最後に残った行を追加
                        if(resultLine) {
                            resultCode += resultLine;
                        }
                }
                // <-- switch(maxLen) { ... } <--
            }

            // 3. 出力の作成とファイル書き込み
            const prefix = opts.timestamp ? opts.timestamp + '\n': '';
            if(prefix) {
                resultCode = `${prefix}${resultCode}`
            };

            // ミニファイ後のファイルを書き込み
            // (2025.10.29 sakamoto) 配列を許容
            if(opts.outputMinifyPath) {
                [ ].concat(opts.outputMinifyPath).forEach(fp=>writeFileSync(fp, resultCode));
            }

            // オリジナルコードを書き込み (オプション)
            if(opts.outputOriginDirectory) {
                Object.keys(inputs).forEach(fp=>{
                    writeFileSync(`${opts.outputOriginDirectory}/${fp}`, `${prefix}${inputs[fp]}`);
                });
            }

            return resultCode;
        });

    };
    return mx;
    
    // --- ユーティリティ関数 ---

    /**
     * 値の型をチェックします。
     * @param {string} ty - 期待される型名 ('string', 'object', 'array' など)。
     * @param {*} x - チェックする値。
     * @returns {boolean} - 型が一致すれば true。
     */
    function is(ty, x) {
        return (x === null ? 'null': x == null ? 'undefined': isArray(x) ? 'array': typeof x) == ty;
    }

    /**
     * 値が配列であるかをチェックします。
     * @param {*} x - チェックする値。
     * @returns {boolean} - 配列であれば true。
     */
    function isArray(x) {
        return Array.isArray(x);
    }
})(), this);
