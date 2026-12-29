# @bleed-believer/espresso

Declare [Express](https://expressjs.com) endpoints with decorators, and group them in routers.

- **It's still Express:** the endpoints receive the `req` and `res` of Express, and `useEspressoRouter` returns a middleware for your own application.
- **A new controller per request:** the state kept in `this` is never shared between requests.
- **Nested routers:** a router can contain controllers and other routers, and adds its path to all of them.

## Installation

```bash
npm install @bleed-believer/espresso express
npm install --save-dev @types/express
```

Requires Express 5.1 or later and ESM (the package has no CommonJS build). It uses TypeScript's experimental decorators, so enable them in your `tsconfig.json`:

```json
{
    "compilerOptions": {
        "experimentalDecorators": true
    }
}
```

## Quick start

```ts
import type { Request, Response } from 'express';

import { Endpoint, Router, useEspressoRouter } from '@bleed-believer/espresso';
import express from 'express';

class BoxController {
    @Endpoint('get')
    list(_: Request, res: Response): void {
        res.json([{ id: 1 }, { id: 2 }]);
    }

    @Endpoint('get', ':id')
    async get(req: Request, res: Response): Promise<void> {
        res.json({ id: Number(req.params.id) });
    }
}

@Router({ path: 'boxes', children: [BoxController] })
class BoxRouter { }

@Router({ path: 'api', children: [BoxRouter] })
class ApiRouter { }

const app = express();
app.use(useEspressoRouter(ApiRouter));
app.listen(8080);

// GET /api/boxes
// GET /api/boxes/:id
```

## Controllers

A controller is a class with methods decorated with `@Endpoint(method, path?)` or `@Endpoint(method, options?)`:

- `method` is `'get'`, `'put'`, `'post'`, `'patch'`, `'query'`, `'delete'` or `'options'`. See [`QUERY` requests](#query-requests) before using `'query'`.
- `path` is an Express path. Without it, the endpoint uses the path of its router.
- `options` is an object with the `path` and the [`middlewares`](#middlewares) of the endpoint, both optional.

The methods can be sync or async, and can omit the parameters they don't use: `list()` and `list(req)` are valid too. They don't receive `next`.

About the classes:

- The constructor can't require arguments, because each request creates a new instance. Keep the data that must outlive a request outside of the controller.
- Only instance methods can be endpoints, not static ones.
- Endpoints aren't inherited. When a class extends a controller, only the methods decorated in the class itself are its endpoints.

### Order of the endpoints

Like in Express, the first endpoint that matches handles the request. They're registered in the order in which they're declared, so put the fixed paths before the ones with parameters:

```ts
class BoxController {
    @Endpoint('get', 'heaviest')
    heaviest(_: Request, res: Response): void { /* ... */ }

    @Endpoint('get', ':id')
    get(req: Request, res: Response): void { /* ... */ }
}
```

### `HEAD` requests

Like in Express, a `get` endpoint also handles the `HEAD` requests of its path: the method runs completely, and only the body of the response is discarded. Avoid side effects in the `get` endpoints, and include `HEAD` in any middleware that checks `req.method`.

### `QUERY` requests

`QUERY` is a safe method like `GET`, but with a body. It suits the searches whose filters don't fit well in the URL:

```ts
class BoxController {
    @Endpoint('query')
    search(req: Request, res: Response): void {
        const { minWeight } = req.body;
        /* ... */
    }
}
```

```ts
await fetch('/api/boxes', {
    method: 'QUERY',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ minWeight: 5 })
});
```

- It requires Node.js 22.2 or later, or 20.19.3 or later within the version 20. In other versions, `useEspressoRouter()` throws a `TypeError`.
- Add a body parser, like `express.json()`, [before the router](#using-a-router). Without it, `req.body` is `undefined`.
- Write the method in uppercase in `fetch`, which doesn't convert `'query'`.
- From another origin, browsers always send a CORS preflight request first, so include `QUERY` in the allowed methods.

## Routers

`@Router({ path?, middlewares?, children })` groups controllers and other routers, in the order of `children`. A class is either a controller or a router, never both.

The paths are joined with a single slash, so `boxes`, `/boxes` and `/boxes/` are equivalent. A router without `path` only groups its children.

An optional group can have its slash on any side, or none: `{:lang}`, `{/:lang}` and `{:lang/}` are equivalent when they're a whole segment. With `{:lang}` in a router and `users` in its child, the endpoint handles `/users` and `/es/users`.

## Middlewares

Routers and endpoints accept an array of Express middlewares:

```ts
class BoxController {
    @Endpoint('get')
    list(_: Request, res: Response): void { /* ... */ }

    @Endpoint('delete', { path: ':id', middlewares: [isAdmin] })
    remove(req: Request, res: Response): void { /* ... */ }
}

@Router({ path: 'boxes', middlewares: [authenticate], children: [BoxController] })
class BoxRouter { }

// GET /boxes        -> authenticate, list
// DELETE /boxes/:id -> authenticate, isAdmin, remove
```

The ones of the routers run first, from the outermost to the innermost, and then the ones of the endpoint. The controller is created only if all of them call `next()`. To add a middleware to a whole controller, add it to its router.

They run as part of each endpoint, unlike the ones added with `router.use()` in Express:

- They only run when an endpoint matches the request. An unknown path inside of a router with `authenticate` continues to the application, so it usually ends in a 404 instead of a 401.
- They receive all the parameters in `req.params`, including the ones of the endpoint.
- `next('route')` continues with the next endpoint that matches, which runs the middlewares of its routers again.
- They don't run in the `OPTIONS` requests that Express answers by itself, so add CORS to the application.

Their errors go to the [error handlers of the application](#errors-in-the-endpoints), like the ones of the endpoints. An error handler, with its 4 parameters, isn't a valid middleware here.

### Public and private endpoints

A child can't skip the middlewares of its router. To leave some endpoints out of the authentication, group them in separate routers:

```ts
@Router({ children: [LoginController] })
class PublicRouter { }

@Router({ middlewares: [authenticate], children: [BoxRouter, PalletRouter] })
class PrivateRouter { }

@Router({ path: 'api', children: [PublicRouter, PrivateRouter] })
class ApiRouter { }
```

`PublicRouter` and `PrivateRouter` have no `path`, so they don't change the ones of their endpoints: `/api/login`, `/api/boxes`... `authenticate` doesn't have to check the path, because it only runs for the endpoints of `PrivateRouter`, including the ones added later.

## Using a router

`useEspressoRouter(RouterClass, options?)` returns an Express middleware. It only handles the requests that match an endpoint; the rest continue to the next middleware of your application.

The middlewares for the whole application, like the body parsers, are added as usual, before the router:

```ts
app.use(express.json());
app.use(useEspressoRouter(ApiRouter));
```

Add CORS before the router too: Express answers the `OPTIONS` requests of the paths that have an endpoint, so they never reach a middleware added after it.

### Options

| Option          | Default | Description                                            |
| --------------- | ------- | ------------------------------------------------------ |
| `caseSensitive` | `false` | Tells apart `/Boxes` from `/boxes`.                    |
| `strict`        | `false` | Tells apart `/boxes/` from `/boxes`.                   |
| `verbose`       | `false` | Prints the endpoints in the console when it's created. |

**Protect the endpoints with the [middlewares](#middlewares) of their router**, not with ones added by path to the application. Express doesn't pass its routing settings to the routers, so with different ones a request can skip a middleware added by path and still reach the endpoint.

If you need to add one by path, use the same settings in both:

```ts
app.enable('case sensitive routing');
app.enable('strict routing');

app.use('/api', rateLimit);
app.use(useEspressoRouter(ApiRouter, { caseSensitive: true, strict: true }));
```

With `strict`, the endpoints only match without the slash at the end, even if their path was declared with one. There are two exceptions: the path where the router is mounted matches with and without it, and a wildcard like `*path` also captures it.

With `verbose`, the quick start prints the following. The path where the router is mounted isn't included:

```
GET     /api/boxes
GET     /api/boxes/:id
```

### Parameters in the mount path

The endpoints also receive the parameters of the path where the router is mounted:

```ts
app.use('/tenants/:tenantId', useEspressoRouter(BoxRouter));

// GET /tenants/7/boxes/1 -> req.params is { tenantId: '7', id: '1' }
```

When both paths use the same name, the parameter of the endpoint wins and the one of the mount path is lost, so use different names. This can't be detected when the application starts, unlike a parameter repeated between nested routers and their endpoints, which throws a `RepeatedParameterError`.

### Errors in the endpoints

The errors thrown by an endpoint, rejected promises included, go to the error handlers of the application:

```ts
app.use(useEspressoRouter(ApiRouter));
app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
});
```

Avoid sending `error.message` for unexpected errors, because it can reveal internal details.

## Configuration errors

An invalid declaration fails when your application starts, not when a request arrives:

| Error                         | Thrown by             | Situation                                                      |
| ----------------------------- | --------------------- | -------------------------------------------------------------- |
| `ExperimentalDecoratorsError` | `@Endpoint()`         | `experimentalDecorators` isn't enabled in the `tsconfig.json`. |
| `StaticEndpointError`         | `@Endpoint()`         | The method is static.                                          |
| `InvalidEndpointTargetError`  | `@Endpoint()`         | The target isn't the prototype of a class.                     |
| `InvalidEndpointMethodError`  | `@Endpoint()`         | The HTTP method isn't supported, or isn't in lowercase.        |
| `InvalidMiddlewareError`      | Both decorators       | A middleware isn't a function, or it's an error handler.       |
| `RouterWithEndpointsError`    | `@Router()`           | The class already has endpoints.                               |
| `InvalidRouterChildError`     | `useEspressoRouter()` | A child is neither a router nor a controller with endpoints.   |
| `CircularRouterError`         | `useEspressoRouter()` | A router contains itself, directly or through its children.    |
| `RepeatedParameterError`      | `useEspressoRouter()` | A parameter is repeated in the full path of an endpoint.       |
| `InvalidRouterError`          | `useEspressoRouter()` | The class isn't decorated with `@Router()`.                    |

## Exported types

| Type                       | Description                                       |
| -------------------------- | ------------------------------------------------- |
| `EndpointMethod`           | The HTTP methods that `@Endpoint()` accepts.      |
| `EndpointOptions`          | The options of `@Endpoint()`.                     |
| `EndpointDecorator`        | The decorator returned by `Endpoint()`.           |
| `RouterOptions`            | The options of `@Router()`.                       |
| `RouterDecorator`          | The decorator returned by `Router()`.             |
| `ExpressMiddleware`        | A middleware, like the one of a router.           |
| `UseEspressoRouterOptions` | The options of `useEspressoRouter()`.             |

## License

[MIT](./LICENSE)
