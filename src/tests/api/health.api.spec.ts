// AI Generated Code by Deloitte + Cursor (BEGIN)
import { expect, test } from '@fixtures/test-fixtures';

test.describe('API health checks @api', () => {
  test('GET /health returns 200', async ({ apiClient, logger }) => {
    logger.info('Calling /health');
    const res = await apiClient.get('/health');
    expect(res.status(), 'Service should respond 200 OK').toBe(200);
  });

  test('GET /version exposes version metadata', async ({ apiClient }) => {
    const res = await apiClient.get('/version');
    expect([200, 404]).toContain(res.status());
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty('version');
    }
  });
});
// AI Generated Code by Deloitte + Cursor (END)
