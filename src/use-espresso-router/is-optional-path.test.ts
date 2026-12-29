import { describe, it } from 'node:test';

import { isOptionalPath } from './is-optional-path.js';

describe('isOptionalPath()', () => {
    it('Accepts the paths where everything is optional', (t: it.TestContext) => {
        for (const path of ['{/*path}', '{/:lang}{/:id}', '{/:lang{/:id}}', '{{/:id}}', '{/a\\}}', '{/:"a}b"}']) {
            t.assert.strictEqual(isOptionalPath(path), true, path);
        }
    });

    it('Rejects the paths with something required', (t: it.TestContext) => {
        for (const path of ['', '/', '/users', '/users{/:id}', '{/:lang}/users', '{/a}b', '/{*path}', '\\{a\\}']) {
            t.assert.strictEqual(isOptionalPath(path), false, path);
        }
    });
});
