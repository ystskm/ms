// jest.config_node.js
module.exports = {
  displayName: 'node', // 実行結果で区別するための表示名
  testEnvironment: 'node', // Node.js環境を指定
  testMatch: [
    '**/__tests__/*_node.js', // Nodeテストを格納するディレクトリを指定
  ],
  collectCoverageFrom: [
    './index.js',
    '!**/node_modules/**',  // node_modulesは除外（デフォルトで除外されるが念のため）
    '!**/**/node_modules/**',
  ],
};