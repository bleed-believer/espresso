import { describe, it } from 'node:test';

import { joinPath } from './join-path.js';

describe('joinPath()', () => {
    it('Puts a single slash between the paths', (t: it.TestContext) => {
        for (const prefix of ['api', '/api', 'api/', '/api/', '//api//']) {
            for (const path of ['users', '/users', 'users/', '/users/']) {
                t.assert.strictEqual(joinPath([prefix, path]), '/api/users');
            }
        }
    });

    it('Joins any number of paths', (t: it.TestContext) => {
        t.assert.strictEqual(joinPath(['users']), '/users');
        t.assert.strictEqual(joinPath(['api', 'v1', 'users', ':id']), '/api/v1/users/:id');
    });

    it('Ignores the empty paths', (t: it.TestContext) => {
        t.assert.strictEqual(joinPath(['/api', '']), '/api');
        t.assert.strictEqual(joinPath(['/', '/users']), '/users');
    });

    it('Tells apart the root path from no path at all', (t: it.TestContext) => {
        t.assert.strictEqual(joinPath(['/', '/']), '/');
        t.assert.strictEqual(joinPath(['']), '/');
        t.assert.strictEqual(joinPath([]), undefined);
    });

    it('Joins the optional groups wherever they have the slash', (t: it.TestContext) => {
        for (const lang of ['{:lang}', '{/:lang}', '{:lang/}', '{/:lang/}']) {
            t.assert.strictEqual(joinPath(['api', lang, 'users']), '/api{/:lang}/users');
        }

        // The router can also have the group at the end of its path
        t.assert.strictEqual(joinPath(['api{/:lang/}', 'users']), '/api{/:lang}/users');
        t.assert.strictEqual(joinPath(['api/{:lang/}', 'users']), '/api{/:lang}/users');
    });
});
