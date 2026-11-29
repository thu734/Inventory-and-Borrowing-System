import type { Prisma, PrismaClient } from '@prisma/client';
import { ApiError } from '../../app.ts';
import { calculateAvailability, type AssetDTO } from '../catalog/catalog.store.ts';

export interface ModelDTO {
  id: string;
  name: string;
  category: string;
  description: string | null;
}
export interface ModelInput {
  name: string;
  category: string;
  description?: string;
}
export interface AssetInput {
  equipmentModelId: string;
  assetCode: string;
  serviceability?: AssetDTO['serviceability'];
}
export type AssetPatch = Partial<Pick<AssetInput, 'equipmentModelId' | 'serviceability'>>;
export interface InventoryStore {
  models(): Promise<ModelDTO[]>;
  createModel(input: ModelInput): Promise<ModelDTO>;
  updateModel(id: string, input: Partial<ModelInput>): Promise<ModelDTO>;
  createAsset(input: AssetInput): Promise<AssetDTO>;
  updateAsset(id: string, input: AssetPatch): Promise<AssetDTO>;
}
const modelSelect = {
  id: true,
  name: true,
  category: true,
  description: true
} as const;
const assetSelect = {
  id: true,
  assetCode: true,
  serviceability: true,
  equipmentModel: { select: { name: true, category: true } },
  loans: { where: { returnedAt: null }, select: { id: true } }
} as const;
function assetDTO(row: Prisma.AssetGetPayload<{ select: typeof assetSelect }>): AssetDTO {
  return {
    id: row.id,
    assetCode: row.assetCode,
    modelName: row.equipmentModel.name,
    category: row.equipmentModel.category,
    serviceability: row.serviceability,
    available: calculateAvailability(row.serviceability, row.loans.length)
  };
}
const missing = () => new ApiError(404, 'NOT_FOUND', 'Inventory record not found.');
function mapError(error: unknown, duplicateCode: string): never {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'P2002')
    throw new ApiError(
      409,
      duplicateCode,
      duplicateCode === 'DUPLICATE_ASSET_CODE'
        ? 'This Asset code is already in use, including retired inventory.'
        : 'This Model name and category already exist.'
    );
  if (code === 'P2025' || code === 'P2003') throw missing();
  throw error;
}
export class PrismaInventoryStore implements InventoryStore {
  private readonly db: PrismaClient;
  constructor(db: PrismaClient) {
    this.db = db;
  }
  models() {
    return this.db.equipmentModel.findMany({
      select: modelSelect,
      orderBy: [{ name: 'asc' }, { category: 'asc' }, { id: 'asc' }]
    });
  }
  async createModel(input: ModelInput) {
    try {
      return await this.db.equipmentModel.create({
        data: input,
        select: modelSelect
      });
    } catch (error) {
      return mapError(error, 'DUPLICATE_EQUIPMENT_MODEL');
    }
  }
  async updateModel(id: string, input: Partial<ModelInput>) {
    // Metadata-only atomic update: never acquire Asset locks after a Model lock.
    try {
      return await this.db.equipmentModel.update({
        where: { id },
        data: input,
        select: modelSelect
      });
    } catch (error) {
      return mapError(error, 'DUPLICATE_EQUIPMENT_MODEL');
    }
  }
  async createAsset(input: AssetInput) {
    try {
      return await this.db.$transaction(async (tx) => {
        if (
          !(await tx.equipmentModel.findUnique({
            where: { id: input.equipmentModelId },
            select: { id: true }
          }))
        )
          throw missing();
        return assetDTO(await tx.asset.create({ data: input, select: assetSelect }));
      });
    } catch (error) {
      return mapError(error, 'DUPLICATE_ASSET_CODE');
    }
  }
  async updateAsset(id: string, input: AssetPatch) {
    try {
      return await this.db.$transaction(
        async (tx) => {
          const locked = await tx.$queryRaw<
            { id: string }[]
          >`SELECT "id" FROM "Asset" WHERE "id" = ${id} FOR UPDATE`;
          if (!locked.length) throw missing();
          const current = await tx.asset.findUniqueOrThrow({
            where: { id },
            select: { equipmentModelId: true }
          });
          if (input.equipmentModelId && input.equipmentModelId !== current.equipmentModelId) {
            const history = await tx.borrowRequest.findFirst({
              where: { assetId: id },
              select: { id: true }
            });
            const loan = await tx.loan.findFirst({
              where: { assetId: id },
              select: { id: true }
            });
            if (history || loan)
              throw new ApiError(
                409,
                'ASSET_MODEL_IMMUTABLE',
                'The Model cannot change after any request or Loan history.'
              );
          }
          if (
            input.serviceability === 'RETIRED' &&
            (await tx.loan.findFirst({
              where: { assetId: id, returnedAt: null },
              select: { id: true }
            }))
          ) {
            throw new ApiError(
              409,
              'ACTIVE_LOAN_RESTRICTION',
              'An active Loan prevents retirement. Return the Asset first.'
            );
          }
          if (
            input.equipmentModelId &&
            !(await tx.equipmentModel.findUnique({
              where: { id: input.equipmentModelId },
              select: { id: true }
            }))
          )
            throw missing();
          return assetDTO(
            await tx.asset.update({
              where: { id },
              data: input,
              select: assetSelect
            })
          );
        },
        { maxWait: 5000, timeout: 10000 }
      );
    } catch (error) {
      return mapError(error, 'DUPLICATE_ASSET_CODE');
    }
  }
}
