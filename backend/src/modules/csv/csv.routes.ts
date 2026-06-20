import { Readable } from 'node:stream';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { parse } from 'csv-parse';
import { stringify } from 'csv-stringify';
import { ErrorResponse } from '../../shared/schemas.js';
import { ValidationError } from '../../shared/errors.js';
import { ImportQuery, ImportReport } from './csv.schemas.js';
import {
  importProducts,
  importStock,
  movementExportRows,
  productExportRows,
  stockExportRows,
} from './csv.service.js';

const MAX_IMPORT_ROWS = 10_000;

async function readRecords(stream: NodeJS.ReadableStream): Promise<Record<string, string>[]> {
  const parser = stream.pipe(
    parse({ columns: true, skipEmptyLines: true, trim: true, bom: true }),
  );

  const records: Record<string, string>[] = [];
  for await (const record of parser) {
    if (records.length >= MAX_IMPORT_ROWS) {
      throw new ValidationError(`Import is limited to ${MAX_IMPORT_ROWS} rows`);
    }
    records.push(record as Record<string, string>);
  }
  return records;
}

const csvRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const managerOnly = { preHandler: [app.authenticate, app.authorize('manager')] };

  app.post(
    '/import/products',
    {
      ...managerOnly,
      schema: {
        tags: ['CSV'],
        security: [{ bearerAuth: [] }],
        querystring: ImportQuery,
        response: {
          200: ImportReport,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          422: ImportReport,
        },
        description:
          'Multipart upload with a "file" field. Use ?dryRun=true to validate without writing.',
      },
    },
    async (request, reply) => {
      const file = await request.file();
      if (!file) throw new ValidationError('Expected a CSV file in the "file" field');

      const records = await readRecords(file.file);
      const report = await importProducts(
        app,
        request.ctx,
        records,
        request.query.dryRun ?? false,
      );
      const status = report.errors.length > 0 && !report.dryRun ? 422 : 200;
      return reply.status(status).send(report);
    },
  );

  app.post(
    '/import/stock',
    {
      ...managerOnly,
      schema: {
        tags: ['CSV'],
        security: [{ bearerAuth: [] }],
        querystring: ImportQuery,
        response: {
          200: ImportReport,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          422: ImportReport,
        },
        description:
          'Bulk opening stock. Writes RECEIPT movements, so the ledger stays the source of truth.',
      },
    },
    async (request, reply) => {
      const file = await request.file();
      if (!file) throw new ValidationError('Expected a CSV file in the "file" field');

      const records = await readRecords(file.file);
      const report = await importStock(app, request.ctx, records, request.query.dryRun ?? false);
      const status = report.errors.length > 0 && !report.dryRun ? 422 : 200;
      return reply.status(status).send(report);
    },
  );

  app.get(
    '/export/products',
    {
      ...managerOnly,
      schema: {
        tags: ['CSV'],
        security: [{ bearerAuth: [] }],
        description: 'Streams the catalog as CSV with flat memory use.',
      },
    },
    async (_request, reply) => {
      reply.type('text/csv; charset=utf-8');
      reply.header('content-disposition', 'attachment; filename="products.csv"');
      const stream = Readable.from(productExportRows(app.db)).pipe(
        stringify({
          header: true,
          columns: [
            'sku',
            'product',
            'category',
            'attributes',
            'barcode',
            'unit_cost_cents',
            'reorder_level',
            'active',
          ],
        }),
      );
      return reply.send(stream);
    },
  );

  app.get(
    '/export/stock',
    {
      ...managerOnly,
      schema: {
        tags: ['CSV'],
        security: [{ bearerAuth: [] }],
        description: 'Streams current stock levels as CSV.',
      },
    },
    async (_request, reply) => {
      reply.type('text/csv; charset=utf-8');
      reply.header('content-disposition', 'attachment; filename="stock.csv"');
      const stream = Readable.from(stockExportRows(app.db)).pipe(
        stringify({
          header: true,
          columns: ['sku', 'warehouse_code', 'quantity', 'updated_at'],
        }),
      );
      return reply.send(stream);
    },
  );

  app.get(
    '/export/movements',
    {
      ...managerOnly,
      schema: {
        tags: ['CSV'],
        security: [{ bearerAuth: [] }],
        description: 'Streams the full ledger as CSV.',
      },
    },
    async (_request, reply) => {
      reply.type('text/csv; charset=utf-8');
      reply.header('content-disposition', 'attachment; filename="movements.csv"');
      const stream = Readable.from(movementExportRows(app.db)).pipe(
        stringify({
          header: true,
          columns: [
            'created_at',
            'movement_id',
            'sku',
            'warehouse_code',
            'quantity_delta',
            'type',
            'reason',
            'created_by',
          ],
        }),
      );
      return reply.send(stream);
    },
  );
};

export default csvRoutes;
