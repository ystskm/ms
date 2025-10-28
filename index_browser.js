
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
  // 元のコードにあった removeSpace 関数を定義
  const removeSpace = s=>{
    return s.replace(/([\{\}\[\]\(\)"'`])\s([\{\}\[\]\(\)"'`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
        // カンマ/セミコロンと続く文字の間のスペースを除去
        .replace(/([,;:=|]{1,3})\s([\{\}\[\]\(\)\w\$_!"'`\+\-])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
        // 予約語とカンマ/セミコロンの間のスペースを除去
        .replace(/([\{\}\[\]\(\)\w_\$"'`])\s([,;:=|]{1,3})/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
        // 括弧とそれに続く文字の間のスペースを除去
        .replace(/([\{\}\[\]\(\)])\s([\w_!"'\+\-`])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
        // 文字と括弧の間のスペースを除去
        .replace(/([\w_"'`])\s([\{\}\[\]\(\)])/g, (a0, a1, a2)=>a1 == a2 ? a0: `${a1}${a2}`)
        // 演算子と前後の文字の間のスペースを除去 (1〜3文字の演算子)
        .replace(/([\{\}\[\]\(\)\w_"'`])\s([\?!=:|\+\-\*\/<>&]{1,3})\s?([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`)
        .replace(/([\{\}\[\]\(\)\w_"'`])\s?([\?!=:|\+\-\*\/<>&]{1,3})\s([\{\}\[\]\(\)\w_!"'\+\-`])/g, (a0, a1, a2, a3)=>a1.at(-1) == a2.at(0)||a2.at(-1) == a3.at(0)? a0: `${a1}${a2}${a3}`);
  };
  return mx;

  /**
   * メインの処理関数 (Minify and Split)
   * Node.jsのファイル処理部分は削除され、ブラウザグローバル変数に依存するように変更されています。
   * @param {string} rawCode - 処理対象の生のコード文字列。
   * @param {object} options - オプション設定。
   * @returns {Promise<string>} - 処理後のコード文字列。
   */
  async function mx(rawCode, options) {
      
    // ライブラリチェック
    if ((typeof UglifyJS == 'undefined' && typeof Terser == 'undefined') || typeof acorn === 'undefined' || typeof recast === 'undefined') {
      throw new Error("必要なライブラリ(Terser or UglifyJS/Acorn/Recast)がロードされていません。Recastのロードを確認してください。");
    }

    const EOL = os.EOL || "\n"; // os.EOLの代替
    const terserWork = typeof UglifyJS == 'undefined'
    const minifier = terserWork ? Terser: UglifyJS;

    const opts = Object.assign({
      minifier,
      maxLen: 1000,
      timestamp: `// (${new Date().toUTCString()}) MINIFIED BY @synquery/ms (Browser Version, minifier=${terserWork ? 'Terser': 'UglifyJS'})`,
      // Node.js固有の出力オプションは削除
    }, options);

    const ast_opts = Object.assign({
      ecmaVersion: 'latest', 
      allowHashBang: true, 
      sourceType: 'script', 
      loc: true, 
      range: true, 
    }, opts.ast);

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
      const inputs = { 'input.js': rawCode };

      // Terser によるミニファイを実行
      const result = min_opts === false ? { code: Object.values(inputs).join(`;${EOL}`) }: await minifier.minify(inputs, min_opts);

      const minifiedCode = (result || { }).code;
      if(!minifiedCode) {
        // Terser の結果にエラーがあれば、それをスロー
        if (result.error) throw result.error;
        throw new Error("Minification failed: No code generated.");
      }
      return { minifiedCode };

    }).then(({ minifiedCode })=>{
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
              printWidth: 1000, 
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
          
          switch(maxLen) {
            case 0:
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
                      for(let i = 0; (i < lits.length) || (start < end); i++) {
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
                  // console.log(lits[0], `${t} => ${removedCode.trim()}`, start, end);
                  // 既に文字が入っている場合、末尾がアルファベットなら予約語の可能性があるためスペースを入れる
                  // リテラルのスペースを削除してしまわないように、スペースを残す。
                  resultLine += (/[a-z]$/.test(resultLine) ? ' ': '') + removedCode.trim();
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
          // <-- switch(maxLen) { ... } <--
      }

      // 3. 出力の作成
      const prefix = opts.timestamp ? opts.timestamp + EOL: '';
      return `${prefix}${resultCode.trim()}`; // 末尾の不要な改行をトリム
    });
  };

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