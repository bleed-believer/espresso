import { describe, it } from 'node:test';

import { splitPath } from './split-path.js';

describe('splitPath()', () => {
    it('Splits the path by its slashes', (t: it.TestContext) => {
        t.assert.deepStrictEqual(splitPath('api/users/:id'), ['/api', '/users', '/:id']);
        t.assert.deepStrictEqual(splitPath('//api//users//'), ['/api', '/users']);
        t.assert.deepStrictEqual(splitPath('/files/*path'), ['/files', '/*path']);
    });

    it('Returns no segments for an empty or root path', (t: it.TestContext) => {
        t.assert.deepStrictEqual(splitPath(''), []);
        t.assert.deepStrictEqual(splitPath('/'), []);
    });

    it('Puts the slash inside of the optional groups', (t: it.TestContext) => {
        for (const path of ['{:id}', '{/:id}', '{:id/}', '{/:id/}', '/{:id}/']) {
            t.assert.deepStrictEqual(splitPath(path), ['{/:id}'], path);
        }

        t.assert.deepStrictEqual(splitPath('users/{:id}'), ['/users', '{/:id}']);
        t.assert.deepStrictEqual(splitPath('{a/:b}/c'), ['{/a/:b}', '/c']);
    });

    it('Supports nested groups', (t: it.TestContext) => {
        t.assert.deepStrictEqual(splitPath('{{/:id}}'), ['{{/:id}}']);
        t.assert.deepStrictEqual(splitPath('{:id{/:tab/}}'), ['{/:id{/:tab}}']);
        t.assert.deepStrictEqual(splitPath('{{:a}-{:b}}'), ['{/{:a}-{:b}}']);
    });

    it('Keeps the groups that are only a part of the segment', (t: it.TestContext) => {
        t.assert.deepStrictEqual(splitPath(':name{.:ext}'), ['/:name{.:ext}']);
        t.assert.deepStrictEqual(splitPath('{:a-}b'), ['/{:a-}b']);
        t.assert.deepStrictEqual(splitPath('{:a}{-:b}'), ['/{:a}{-:b}']);
        t.assert.deepStrictEqual(splitPath('api{/:lang/}'), ['/api{/:lang}']);
        t.assert.deepStrictEqual(splitPath('{:lang/}users'), ['/{:lang/}users']);
    });

    it('Ignores the escaped characters and the quoted names', (t: it.TestContext) => {
        t.assert.deepStrictEqual(splitPath('a\\{/b\\}'), ['/a\\{', '/b\\}']);
        t.assert.deepStrictEqual(splitPath('a\\/b'), ['/a\\/b']);
        t.assert.deepStrictEqual(splitPath('a\\/'), ['/a\\/']);
        t.assert.deepStrictEqual(splitPath(':"a/{b"/c'), ['/:"a/{b"', '/c']);
    });
});
