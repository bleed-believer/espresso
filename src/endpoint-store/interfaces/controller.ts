import type { Request, Response } from 'express';

export interface Controller {
    [K: string | symbol]: (
        req: Request,
        res: Response
    ) => void | Promise<void>;
}