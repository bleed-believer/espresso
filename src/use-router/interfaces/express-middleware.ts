import type { Request, Response, NextFunction } from 'express';

export type ExpressMiddleware = (
    req: Request,
    res: Response,
    nxt: NextFunction
) => unknown;