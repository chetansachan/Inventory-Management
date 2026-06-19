import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse, UuidParam } from '../../shared/schemas.js';
import { UpdateVariantBody, VariantResponse } from './products.schemas.js';
import { getVariant, patchVariant } from './variants.service.js';

const variantRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/:id',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        response: { 200: VariantResponse, 401: ErrorResponse, 404: ErrorResponse },
      },
      preHandler: [app.authenticate],
    },
    async (request) => getVariant(app, request.params.id),
  );

  app.patch(
    '/:id',
    {
      schema: {
        tags: ['Catalog'],
        security: [{ bearerAuth: [] }],
        params: UuidParam,
        body: UpdateVariantBody,
        response: {
          200: VariantResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
      preHandler: [app.authenticate, app.authorize('manager')],
    },
    async (request) => patchVariant(app, request.ctx, request.params.id, request.body),
  );
};

export default variantRoutes;
