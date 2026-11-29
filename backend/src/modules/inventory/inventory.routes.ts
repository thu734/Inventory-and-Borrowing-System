import express, { type RequestHandler } from 'express';
import { z } from 'zod';
import { ApiError, type createApp } from '../../app.ts';
import type { InventoryStore } from './inventory.store.ts';

const text = (max: number) => z.string().trim().min(1).max(max);
const model = z.strictObject({
  name: text(120),
  category: text(80),
  description: text(1000).optional()
});
const modelPatch = model.partial().refine((value) => Object.keys(value).length > 0);
const asset = z.strictObject({
  equipmentModelId: z.uuid(),
  assetCode: text(128),
  serviceability: z.enum(['SERVICEABLE', 'MAINTENANCE', 'RETIRED']).optional()
});
const assetPatch = asset
  .omit({ assetCode: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0);
const id = z.uuid();

export function mountInventoryRoutes(auth: ReturnType<typeof createApp>, store: InventoryStore) {
  const guards = [auth.authenticate, auth.requireRole('CUSTODIAN')];
  const noQuery: RequestHandler = (req, _res, next) =>
    next(
      Object.keys(req.query).length
        ? new ApiError(400, 'INVALID_INPUT', 'Query parameters are not supported.')
        : undefined
    );
  const json: RequestHandler = (req, _res, next) =>
    next(
      req.is('application/json')
        ? undefined
        : new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use application/json.')
    );
  const writes = [
    ...guards,
    auth.requireOrigin,
    auth.requireCsrf,
    noQuery,
    json,
    express.json({ limit: '16kb', strict: true })
  ];
  auth.app.get('/api/v1/equipment-models', ...guards, noQuery, async (_req, res, next) => {
    try {
      res.json({ data: { items: await store.models() } });
    } catch (error) {
      next(error);
    }
  });
  auth.app.post('/api/v1/equipment-models', ...writes, async (req, res, next) => {
    try {
      const parsed = model.safeParse(req.body);
      if (!parsed.success)
        throw new ApiError(
          400,
          'INVALID_INPUT',
          'Provide a valid Model name, category and optional nonblank description.'
        );
      res.status(201).json({ data: await store.createModel(parsed.data) });
    } catch (error) {
      next(error);
    }
  });
  auth.app.patch('/api/v1/equipment-models/:id', ...writes, async (req, res, next) => {
    try {
      const key = id.safeParse(req.params.id),
        parsed = modelPatch.safeParse(req.body);
      if (!key.success || !parsed.success)
        throw new ApiError(
          400,
          'INVALID_INPUT',
          'Provide a valid Model ID and at least one permitted field.'
        );
      res.json({ data: await store.updateModel(key.data, parsed.data) });
    } catch (error) {
      next(error);
    }
  });
  auth.app.post('/api/v1/assets', ...writes, async (req, res, next) => {
    try {
      const parsed = asset.safeParse(req.body);
      if (!parsed.success)
        throw new ApiError(
          400,
          'INVALID_INPUT',
          'Provide a valid Model, immutable Asset code and optional serviceability.'
        );
      res.status(201).json({ data: await store.createAsset(parsed.data) });
    } catch (error) {
      next(error);
    }
  });
  auth.app.patch('/api/v1/assets/:id', ...writes, async (req, res, next) => {
    try {
      const key = id.safeParse(req.params.id),
        parsed = assetPatch.safeParse(req.body);
      if (!key.success || !parsed.success)
        throw new ApiError(
          400,
          'INVALID_INPUT',
          'Provide a valid Asset ID and Model or serviceability. The Asset code is immutable.'
        );
      res.json({ data: await store.updateAsset(key.data, parsed.data) });
    } catch (error) {
      next(error);
    }
  });
}
