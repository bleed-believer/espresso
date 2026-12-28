import { describe, it } from 'node:test';

import { joinPath } from './join-path.js';

describe('joinPath()', () => {
    it('Puts a single slash between the paths', (t: it.TestContext) => {
        for (const prefix of ['api', '/api', 'api/', '/api/', '//api//']) {
            for (const path of ['users', '/users', 'users/', '/users/']) {
                t.assert.strictEqual(joinPath(prefix, path), '/api/users');
            }
        }
    });

    it('Ignores the missing and empty paths', (t: it.TestContext) => {
        t.assert.strictEqual(joinPath('/api', undefined), '/api');
        t.assert.strictEqual(joinPath(undefined, '/users'), '/users');
        t.assert.strictEqual(joinPath('/api', ''), '/api');
        t.assert.strictEqual(joinPath('/', '/users'), '/users');
    });

    it('Tells apart the root path from no path at all', (t: it.TestContext) => {
        t.assert.strictEqual(joinPath('/', '/'), '/');
        t.assert.strictEqual(joinPath('', undefined), '/');
        t.assert.strictEqual(joinPath(undefined, undefined), undefined);
    });

    it('Keeps the parameters and optional groups of Express', (t: it.TestContext) => {
        t.assert.strictEqual(joinPath('/users/:id', '/posts/:post'), '/users/:id/posts/:post');
        t.assert.strictEqual(joinPath('/users', '{/:id}'), '/users{/:id}');
        t.assert.strictEqual(joinPath('/files', '/*path'), '/files/*path');
    });
});
