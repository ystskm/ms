/**
 * [ms] test/basic.js
 * ms の ファンクションテスト
 */
const env = require('./env.json'); // env.json のパスは適宜修正してください
const settings = env.testCase.basic;
require('../dist/ms.js');
const ms = window.ms;
describe('CRUD Operations', () => {

    // Connect (beforeAll)
    beforeAll(async () => {

    });

    // Finalize (afterAll)
    afterAll(async () => {
        document.body.innerHTML = '';
    });

    describe('Object Condition Test', ()=>{

        // 1. クラスの API (prototype) のチェック
        test('1. Basic API Test', async ()=>{
            expect(typeof ms).toBe('function');
            console.log('string =>');
            expect(typeof await ms('console.log("Hello, world!")')).toBe('string');
            console.log('Supported function has verified.');
        });

    });

    function funcs() {
        return [ ];
    }

}); 