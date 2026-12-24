import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../docs/openapi.js';
import { buildPostmanCollection } from '../docs/postman.js';

const router = Router();

router.get('/docs.json', (_req, res) => {
  res.status(200).json(openApiSpec);
});

router.get('/docs/postman.json', (_req, res) => {
  const collection = buildPostmanCollection();
  res.setHeader('Content-Disposition', 'attachment; filename="YUVATHA_AP_Postman_Collection.json"');
  res.status(200).json(collection);
});

router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { explorer: true }));

export default router;
