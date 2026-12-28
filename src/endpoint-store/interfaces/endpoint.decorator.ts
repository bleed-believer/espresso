import type { Request, Response } from 'express';

export type EndpointDecorator = (
    target: { constructor: Function; },
    key: string | symbol,
    descriptor: (
        TypedPropertyDescriptor<(req: Request, res: Response) => Promise<void>> |
        TypedPropertyDescriptor<(req: Request, res: Response) => void>
    )
) => void;