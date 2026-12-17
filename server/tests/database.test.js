import { describe, expect, it, vi } from 'vitest';

describe('database connection', () => {
  it('reports connection failure from Mongoose', async () => {
    vi.resetModules();

    vi.doMock('mongoose', () => ({
      default: {
        connection: {
          readyState: 0,
          on: vi.fn(),
        },
        connect: vi.fn().mockRejectedValue(new Error('MongoDB unavailable')),
        disconnect: vi.fn(),
      },
    }));

    const { connectDatabase } = await import('../src/config/database.js');

    await expect(connectDatabase('mongodb://127.0.0.1:27017/test')).rejects.toThrow(
      'MongoDB unavailable',
    );
  });
});
