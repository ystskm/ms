import * as os from "os" // オペレーティングシステム関連の情報やメソッドを提供する `os` モジュールをインポート
import * as Terser from "terser" // => parcel でのバンドルでは、i++ => 0++ となるバグが発生するため、ブラウザで利用不可
// import * as UglifyJS from "uglify-js" // => parcel でのバンドルはうまくできないので、UgilfyJS index.html で読み込む
// import * as UglifyJS from "./uglify-es.js" // => parcel でのバンドルはうまくできないので、UgilfyJS index.html で読み込む
import * as recast from "recast" // JavaScriptの抽象構文木 (AST) を操作・再構築するライブラリ `recast` をインポート
import * as acorn from "acorn" // JavaScriptのパーサライブラリ `acorn` をインポート
import * as ms from "../index_browser.js" // 相対パスにあるカスタムモジュール (おそらくマイクロサービス関連) をインポート
import * as OutLog from "@synquery/outlog" // ロギングライブラリ `outlog` をインポート

/**
 * ロギングのためのインスタンスを作成します。
 * モジュール名として '@synquery/ms.js' を使用します。
 */
const out = OutLog('@synquery/ms.js');

/**
 * グローバルスコープ (ブラウザ環境では `window`) に特定のモジュールを公開（アサイン）します。
 * 既存のグローバル変数との衝突が発生する場合、ログに警告を出力します。
 * * @param {Object} mx グローバルオブジェクト (ブラウザ環境では `window`)
 */
(mx => {
  const g = typeof window != 'undefined' ? window: mx;
  // グローバルスコープに公開したいモジュールをまとめたオブジェクト
  const imports = { os, ms, recast, acorn, Terser };
  
  // 公開するモジュール名が既にグローバルスコープに存在するかチェック
  [ 'os', 'ms', 'recast', 'acorn', 'Terser' ].forEach(k => {
    // 既存のグローバル変数 g[k] が null でない場合に警告を出力
    if (g[k] != null) {
      out.w(`namespace "${k}" will overwritten from/to`, g[k], imports[k]);
    }
  });

  // グローバルオブジェクトにモジュール群を一括でアサイン（公開）する
  // これにより、例えば `window.os` や `window.Terser` としてアクセス可能になる
  Object.assign(g, imports);
})(this); // 即時実行関数として `window` を引数に渡して実行