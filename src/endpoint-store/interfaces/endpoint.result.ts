import type { EndpointMetadata } from './endpoint.metadata.js';
import type { Request, Response } from 'express';

export interface EndpointResult extends Omit<EndpointMetadata, 'key'> {
    callback: (req: Request, res: Response) => void | Promise<void>;
}