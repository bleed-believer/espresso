import { describe, it } from 'node:test';

import { findRepeatedParameter } from './find-repeated-parameter.js';

describe('findRepeatedParameter()', () => {
    it('Returns null when no parameter is repeated', (t: it.TestContext) => {
        for (const path of ['/', '/id/id', '/:id', '/:id/:id2', '/:id/:ID', '/:a-:b{.:c}/*d']) {
            t.assert.strictEqual(findRepeatedParameter(path), null, path);
        }
    });

    it('Finds a repeated parameter', (t: it.TestContext) => {
        for (const path of ['/:id/:id', '/a/:id/b/:c/:id', '/:id-:id', '/:id{/:id}', '/:id/*id']) {
            t.assert.strictEqual(findRepeatedParameter(path), 'id', path);
        }

        t.assert.strictEqual(findRepeatedParameter('/:año/:año'), 'año');
    });

    it('Supports the quoted names', (t: it.TestContext) => {
        t.assert.strictEqual(findRepeatedParameter('/:"id"/:id'), 'id');
        t.assert.strictEqual(findRepeatedParameter('/:"a-b"/:"a-b"'), 'a-b');
        t.assert.strictEqual(findRepeatedParameter('/:"a\\"b"/:"a\\"b"'), 'a"b');
        t.assert.strictEqual(findRepeatedParameter('/:id/:":id"'), null);
    });

    it('Ignores the escaped characters', (t: it.TestContext) => {
        t.assert.strictEqual(findRepeatedParameter('/\\:id/:id'), null);
        t.assert.strictEqual(findRepeatedParameter('/\\\\:id/:id'), 'id');
    });
});
