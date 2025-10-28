/**
 * [ms] test/basic_node.js
 * ms の ファンクションテスト
 */
const env = require('./env.json'); // env.json のパスは適宜修正してください
const settings = env.testCase.basic;
const fs = require('fs'), { resolve } = require('path');
const ms = require('../index.js');
const pathTo = p=>resolve(__dirname, p);
const inputsDir = pathTo('./inputs'), outputsDir = pathTo('./outputs');
describe('CRUD Operations', () => {

    // Connect (beforeAll)
    beforeAll(async () => {

        try { fs.unlinkSync(outputsDir, { recursive: true }) } catch(e) { /*IGNORE*/ }
        try { fs.unlinkSync(inputsDir, { recursive: true }) } catch(e) { /*IGNORE*/ }
        try { fs.mkdirSync(outputsDir, { recursive: true }) } catch(e) { /*IGNORE*/ }
        try { fs.mkdirSync(inputsDir, { recursive: true }) } catch(e) { /*IGNORE*/ }

    });

    // Finalize (afterAll)
    afterAll(async () => {

        try { fs.unlinkSync(outputsDir, { recursive: true }) } catch(e) { /*IGNORE*/ }
        try { fs.unlinkSync(inputsDir , { recursive: true }) } catch(e) { /*IGNORE*/ }

    });

    describe('Object Condition Test', ()=>{

        // 1. クラスの API (prototype) のチェック
        test('1. Basic API Test', async ()=>{
            expect(typeof ms).toBe('function');
            console.log('string =>');
            expect(typeof await ms('console.log("Hello, world!")')).toBe('string');
            console.log('array =>');
            expect(typeof await ms([ pathTo('./sample/input.js') ], { outputOriginDirectory: inputsDir })).toBe('string');
            console.log('object =>');
            expect(typeof await ms({ 'input.js': fs.readFileSync(pathTo('./sample/input.js')).toString() }, { outputOriginDirectory: inputsDir, outputMinifyPath: `${outputsDir}/input.min.js`, maxLen: 1000 })).toBe('string');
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