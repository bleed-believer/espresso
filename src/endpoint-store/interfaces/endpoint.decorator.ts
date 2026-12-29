import type { Request, Response } from 'express';

type EndpointMethod = (req: Request, res: Response) => void | Promise<void>;

/** Accepts methods that declare fewer parameters, like `list(req)` or `list()`. */
export type EndpointDecorator = <T extends EndpointMethod>(
    target: { constructor: Function; },
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<T>
) => void;
