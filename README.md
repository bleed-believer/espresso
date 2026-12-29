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

A controller is a class with methods decorated with `@Endpoint(method, path?)`:

- `method` is `'get'`, `'put'`, `'post'`, `'patch'`, `'delete'` or `'options'`.
- `path` is an Express path. Without it, the endpoint uses the path of its router.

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

## Routers

`@Router({ path?, children })` groups controllers and other routers, in the order of `children`. A class is either a controller or a router, never both.

The paths are joined with a single slash, so `boxes`, `/boxes` and `/boxes/` are equivalent. A router without `path` only groups its children.

An optional group can have its slash on any side, or none: `{:lang}`, `{/:lang}` and `{:lang/}` are equivalent when they're a whole segment. With `{:lang}` in a router and `users` in its child, the endpoint handles `/users` and `/es/users`.

## Using a router

`useEspressoRouter(RouterClass, options?)` returns an Express middleware. It only handles the requests that match an endpoint; the rest continue to the next middleware of your application.

Body parsers, authentication and any other middleware are added to the application as usual, before the router:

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

**Use the same routing settings as your application.** Express doesn't pass them to the routers, and with different ones a request can skip a middleware added by path, like the authentication, and still reach the endpoint:

```ts
app.enable('case sensitive routing');
app.enable('strict routing');

app.use('/api', authenticate);
app.use(useEspressoRouter(ApiRouter, { caseSensitive: true, strict: true }));
```

With `strict`, the endpoints only match without the slash at the end, even if their path was declared with one.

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
| `RouterWithEndpointsError`    | `@Router()`           | The class already has endpoints.                               |
| `InvalidRouterChildError`     | `useEspressoRouter()` | A child is neither a router nor a controller with endpoints.   |
| `CircularRouterError`         | `useEspressoRouter()` | A router contains itself, directly or through its children.    |
| `RepeatedParameterError`      | `useEspressoRouter()` | A parameter is repeated in the full path of an endpoint.       |
| `InvalidRouterError`          | `useEspressoRouter()` | The class isn't decorated with `@Router()`.                    |

## Exported types

| Type                       | Description                                       |
| -------------------------- | ------------------------------------------------- |
| `EndpointMethod`           | The HTTP methods that `@Endpoint()` accepts.      |
| `EndpointDecorator`        | The decorator returned by `Endpoint()`.           |
| `RouterOptions`            | The options of `@Router()`.                       |
| `RouterDecorator`          | The decorator returned by `Router()`.             |
| `ExpressMiddleware`        | The middleware returned by `useEspressoRouter()`. |
| `UseEspressoRouterOptions` | The options of `useEspressoRouter()`.             |

## License

[MIT](./LICENSE)
