  @synquery/ms README

@synquery/ms
============

Minify and Split: ソースコードを難読化し、指定された最大行長で自動的に改行を挿入する（分割する）ユーティリティモジュール。

概要
--

本モジュールは、主に長いJavaScriptのコードをミニファイ（難読化）した後、特定の最大行長（デフォルト1000文字）を超えないようにASTベースで安全に改行を挿入し、コードを視認しやすい行長に分割することを目的としています。

これは、一部のシステムや環境で非常に長いコード行が処理上の問題を引き起こす可能性がある場合に特に有用です。

特徴
--

*   **強力な難読化:** `terser` を利用した信頼性の高いJavaScriptコードのミニファイ処理。
*   **ASTベースの安全な分割:** `acorn` でコードを解析し、`recast` を使用してASTレベルでコードを再構築するため、コードの意図や実行順序を壊さずに改行を挿入します。
*   **柔軟な入力:** 文字列、ファイルパスの配列、またはコードマップ（`{filename: code}`）での入力に対応。
*   **出力オプション:** ミニファイ前のオリジナルファイル、ミニファイ後のファイルをそれぞれ指定ディレクトリ/パスに出力可能。

インストール
------

(このモジュールがnpmに公開されていることを想定しています。)

    npm install @synquery/ms

使用方法 (Usage)
------------

モジュールをロードし、`async`関数として使用します。

    const ms = require("@synquery/ms");
    const rawCode = `(function(){ let a = 1; while(a < 10000) { a++; console.log(a); } })()`;
    
    async function processCode() {
      try {
        const result = await ms(rawCode, {
          maxLen: 800, // 最大行長を800文字に設定
          outputMinifyPath: 'output/minified_split.js' // 結果をファイルに書き出し
        });
        console.log("処理後のコード:\n", result);
      } catch (error) {
        console.error("処理失敗:", error);
      }
    }
    
    processCode();

API
---

### `ms(codes, options)`

ソースコードを難読化し、指定された最大行長で分割します。

パラメータ

型

説明

`codes`

`object \| string[] \| string`

処理対象のソースコード。

*   `object`: `{ filename: rawCode }`
*   `string[]`: 処理するファイルパスの配列 (ファイルの内容を読み込みます)
*   `string`: 単一の生のコード文字列

`options`

`object`

オプション設定。詳細は\[オプション\]を参照。

**戻り値**

`Promise<string>`

ミニファイおよび改行処理後のコード文字列を解決するPromise。

オプション (Options)
---------------

オプション名

型

デフォルト値

説明

`maxLen`

`number`

`1000`

1行あたりの**最大文字数**。この長さを超える場合に改行が挿入されます。`0` を指定するとRecastの出力がそのまま使用されます（改行なし）。

`timestamp`

`string`

`// (日付) MINIFIED BY @synquery/ms`

出力コードの先頭に付加するコメント。`null`を指定するとコメントは付加されません。

`outputMinifyPath`

`string`

`null`

ミニファイおよび分割後のコードを保存するファイルパス。

`outputOriginDirectory`

`string`

`null`

処理前のオリジナルコードにタイムスタンプを付加し保存するディレクトリパス。

`ast`

`object`

`{ ecmaVersion: 'latest', ... }`

`acorn` パーサーに渡すオプション。JavaScriptのバージョンやソースタイプ（`script`または`module`）などを制御します。

処理フローの概要
--------

1.  **入力処理:** `codes`引数を読み込み、Terserが処理できる形式のオブジェクト（`{ filename: code }`）に変換します。
2.  **難読化 (Terser):** `terser.minify()` を呼び出し、コードを最大限に難読化します。
3.  **AST解析 (Acorn):** Terserから出力されたミニファイコードを `acorn.parse()` を用いて抽象構文木（AST）に解析します。
4.  **コード再構築と改行挿入 (Recast):** `recast.print()` を使用してASTからコードを再生成します。この際、`maxLen`に基づいて文字数をチェックし、行が長すぎる場合は改行を挿入してコードを分割します。
5.  **スペース除去:** Recastが挿入する不要なスペースを正規表現でさらに除去し、ミニファイ度を維持します。
6.  **出力:** タイムスタンプの付加、および指定されたパスへのファイル書き込みを実行し、最終的なコード文字列を返します。