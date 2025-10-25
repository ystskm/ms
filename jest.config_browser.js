// jest.browser.config.js
module.exports = {
  displayName: 'browser', // 実行結果で区別するための表示名
  testEnvironment: 'jsdom', // ブラウザ環境（JSDOM）を指定
  testMatch: [
    '**/__tests__/*_browser.js', // Nodeテストを格納するディレクトリを指定
  ],
  collectCoverageFrom: [
    './ms.js',
    '!**/node_modules/**',  // node_modulesは除外（デフォルトで除外されるが念のため）
    '!**/**/node_modules/**',
  ],
};