import { openApiSpec } from './openapi.js';

/**
 * Generates a Postman Collection v2.1 JSON object from the OpenAPI 3.0 specification.
 */
export function buildPostmanCollection() {
  const folderMap = new Map();

  for (const [rawPath, methods] of Object.entries(openApiSpec.paths)) {
    const postmanPath = rawPath.replace(/\{([^}]+)\}/g, ':$1');

    for (const [method, op] of Object.entries(methods)) {
      const tag = op.tags?.[0] || 'General';
      if (!folderMap.has(tag)) {
        folderMap.set(tag, { name: tag, item: [] });
      }

      const headers = [{ key: 'Accept-Language', value: 'en', type: 'text' }];
      if (op.security?.length) {
        headers.push({ key: 'Authorization', value: 'Bearer {{accessToken}}', type: 'text' });
      }
      if (['post', 'put', 'patch'].includes(method)) {
        headers.push({ key: 'Content-Type', value: 'application/json', type: 'text' });
      }

      const item = {
        name: op.summary || `${method.toUpperCase()} ${rawPath}`,
        request: {
          method: method.toUpperCase(),
          header: headers,
          url: {
            raw: `{{baseUrl}}${postmanPath}`,
            host: ['{{baseUrl}}'],
            path: postmanPath.replace(/^\//, '').split('/'),
          },
        },
      };

      if (['post', 'put', 'patch'].includes(method)) {
        item.request.body = {
          mode: 'raw',
          raw: '{}',
        };
      }

      folderMap.get(tag).item.push(item);
    }
  }

  return {
    info: {
      name: openApiSpec.info.title,
      description: openApiSpec.info.description,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    variable: [
      { key: 'baseUrl', value: 'http://localhost:5000/api/v1' },
      { key: 'accessToken', value: '' },
    ],
    item: Array.from(folderMap.values()),
  };
}
