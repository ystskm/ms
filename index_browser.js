
// --- ユーティリティ関数 ---

/**
 * 値の型をチェックします。
 */
function is(ty, x) {
  return (x === null ? 'null': x == null ? 'undefined': isArray(x) ? 'array': typeof x) == ty;
}

/**
 * 値が配列であるかをチェックします。
 */
function isArray(x) {
  return Array.isArray(x);
}

// 元のコードにあった removeSpace 関数を定義
const removeSpace = s=>{
  return s.replace(/([\{\}\[\]\(\)"'`])\s([\{\}\[\]\(\)"'`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
      // カンマ/セミコロンと続く文字の間のスペースを除去
      .replace(/([,;])\s([\{\}\[\]\(\)\w_!"'`\+\-])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
      // 予約語とカンマ/セミコロンの間のスペースを除去
      .replace(/([\{\}\[\]\(\)\w_"'`])\s([,;])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
      // 括弧とそれに続く文字の間のスペースを除去
      .replace(/([\{\}\[\]\(\)])\s([\w_!"'\+\-`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
      // 文字と括弧の間のスペースを除去
      .replace(/([\w_"'`])\s([\{\}\[\]\(\)])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
      // 演算子と前後の文字の間のスペースを除去 (1〜3文字の演算子)
      .replace(/([\{\}\[\]\(\)\w_"'`])\s([\?!=:|\+\-\*\/<>&]{1,3})\s?([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`)
      .replace(/([\{\}\[\]\(\)\w_"'`])\s?([\?!=:|\+\-\*\/<>&]{1,3})\s([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`);
};


/**
 * メインの処理関数 (Minify and Split)
 * Node.jsのファイル処理部分は削除され、ブラウザグローバル変数に依存するように変更されています。
 * @param {string} rawCode - 処理対象の生のコード文字列。
 * @param {object} options - オプション設定。
 * @returns {Promise<string>} - 処理後のコード文字列。
 */
module.exports = async function(rawCode, options) {
    
  // escodegen から recast に戻す
  if (typeof Terser === 'undefined' || typeof acorn === 'undefined' || typeof recast === 'undefined') {
    throw new Error("必要なライブラリ(Terser/Acorn/Recast)がロードされていません。Recastのロードを確認してください。");
  }

  const EOL = '\n'; // os.EOLの代替

  const opts = Object.assign({
    maxLen: 1000,
    timestamp: `// (${new Date().toUTCString()}) MINIFIED BY @synquery/ms (Browser Version)`,
    // Node.js固有の出力オプションは削除
  }, options);

  const opts_ast = Object.assign({
    ecmaVersion: 'latest', 
    allowHashBang: true, 
    sourceType: 'script', 
    loc: true, 
    range: true, 
  }, opts.ast);

  return Promise.resolve().then(async ()=>{
    // (1) 難読化処理 (Terser)
    const inputs = { 'input.js': rawCode };

    // Terserによるミニファイを実行
    const result = await Terser.minify(inputs);
    
    const minifiedCode = (result || { }).code;
    if(!minifiedCode) {
      // Terserの結果にエラーがあれば、それをスロー
      if (result.error) throw result.error;
      throw new Error("Minification failed: No code generated.");
    }
    return { minifiedCode };

  }).then(({ minifiedCode })=>{
    // (2) 1000 文字ごとを目安に改行を入れる処理 (Recast/Acorn)
    const maxLen = parseInt(opts.maxLen);
    let resultLine = '', resultCode = '';

    if(isNaN(maxLen) || maxLen <= 0) {
        // maxLen が無効な場合、改行処理なしでミニファイコードをそのまま使用
        resultCode = minifiedCode;
    } else {
        // 1. acornを使ってTerserの出力コードをASTに解析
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
        
        // maxLen に合わせて改行入りで再構成
        recastCode.split(EOL).forEach(t=>{
            // 既に文字が入っている場合、末尾がアルファベットなら予約語の可能性があるためスペースを入れる
            resultLine += (/[a-z]$/.test(resultLine) ? ' ': '') + removeSpace(t.trim());
            
            // 行長が最大長を超えたら強制的に改行
            if(resultLine.length > opts.maxLen) {
                resultCode += resultLine + EOL;
                resultLine = '';
            }
        });
        // 最後に残った行を追加
        if(resultLine) {
            resultCode += resultLine;
        }
    }

    // 3. 出力の作成
    const prefix = opts.timestamp ? opts.timestamp + EOL: '';
    return `${prefix}${resultCode.trim()}`; // 末尾の不要な改行をトリム
  });
};