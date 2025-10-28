/**
 * [ms] test/basic_browser.js
 * ms の ファンクションテスト
 */
const { readFileSync } = require('fs'), { resolve } = require('path'), pathTo = p=>resolve(`${__dirname}/${p}`);
const env = require('./env.json'); // env.json のパスは適宜修正してください
const settings = env.testCase.basic;
const sample = readFileSync(pathTo(`sample/input-DAO.js`)).toString();
require(pathTo('../dist/ms.js'));
const ms = window.ms;
console.log(ms);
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
            expect(typeof await ms(sample)).toBe('string');
            console.log('Supported function has verified.');
        });
        test('2. Avoid literal-spaces-vanish problem', async ()=>{
            expect(await ms('console.log("Hello, world!")', { timestamp: false })).toBe('console.log("Hello, world!");');
            expect(await ms('console.log(`${key} - ${val}`)', { timestamp: false })).toBe('console.log(`${key} - ${val}`);');
        });

    });

    function funcs() {
        return [ ];
    }

}); 