import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';

// ---------- JSON Schema helpers ----------

type SchemaType = 'string' | 'number' | 'boolean' | 'object';

interface PropertySchema {
  type: SchemaType;
  properties?: Record<string, PropertySchema>;
  required?: string[];
}

interface JsonSchema {
  type: SchemaType;
  required: string[];
  properties: Record<string, PropertySchema>;
}

function assertSchema(body: Record<string, unknown>, schema: JsonSchema) {
  // Verify top-level required properties exist
  for (const key of schema.required) {
    expect(body, `missing required key "${key}"`).toHaveProperty(key);
  }

  // Verify property types
  for (const [key, prop] of Object.entries(schema.properties)) {
    if (!(key in body)) continue; // skip optional absent keys

    if (prop.type === 'object') {
      expect(typeof body[key], `"${key}" should be object`).toBe('object');
      // Recurse into nested object
      if (prop.properties) {
        const nested = body[key] as Record<string, unknown>;
        for (const nestedKey of prop.required ?? []) {
          expect(nested, `missing required key "${key}.${nestedKey}"`).toHaveProperty(nestedKey);
        }
        for (const [nk, np] of Object.entries(prop.properties)) {
          if (nk in nested) {
            expect(typeof nested[nk], `"${key}.${nk}" should be ${np.type}`).toBe(np.type);
          }
        }
      }
    } else {
      expect(typeof body[key], `"${key}" should be ${prop.type}`).toBe(prop.type);
    }
  }

  // Verify no unexpected keys
  const allowed = new Set(Object.keys(schema.properties));
  for (const key of Object.keys(body)) {
    expect(allowed.has(key), `unexpected key "${key}" in response`).toBe(true);
  }
}

// ---------- Response Schemas ----------

const healthSchema: JsonSchema = {
  type: 'object',
  required: ['status', 'timestamp'],
  properties: {
    status:    { type: 'string' },
    timestamp: { type: 'string' },
  },
};

const loginSuccessSchema: JsonSchema = {
  type: 'object',
  required: ['success', 'message', 'user'],
  properties: {
    success: { type: 'boolean' },
    message: { type: 'string' },
    user: {
      type: 'object',
      required: ['id', 'email', 'status'],
      properties: {
        id:     { type: 'number' },
        email:  { type: 'string' },
        status: { type: 'string' },
      },
    },
  },
};

const errorSchema: JsonSchema = {
  type: 'object',
  required: ['error'],
  properties: {
    error: { type: 'string' },
  },
};

// ---------- Tests ----------

test.describe('AuthService API Validation', () => {

  test('1. Health Check - GET /health returns 200', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/health`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    assertSchema(body, healthSchema);
    expect(body.status).toBe('ok');
  });

  test('2. Successful Login - test@test.com', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/login`, {
      data: { email: 'test@test.com', password: 'password123' },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    assertSchema(body, loginSuccessSchema);
    expect(body.success).toBe(true);
    expect(body.message).toBe('Login successful');
    expect(body.user.email).toBe('test@test.com');
    expect(body.user.status).toBe('active');
  });

  test('3. Blocked User - blocked@test.com returns 403', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/login`, {
      data: { email: 'blocked@test.com', password: 'password123' },
    });
    expect(response.status()).toBe(403);
    const body = await response.json();
    assertSchema(body, errorSchema);
    expect(body.error).toBe('User account is blocked');
  });

  test('4. Wrong Password returns 401', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/login`, {
      data: { email: 'test@test.com', password: 'wrongpass' },
    });
    expect(response.status()).toBe(401);
    const body = await response.json();
    assertSchema(body, errorSchema);
    expect(body.error).toBe('Invalid email or password');
  });

  test('5. Non-existent User returns 401', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/login`, {
      data: { email: 'nobody@test.com', password: 'password123' },
    });
    expect(response.status()).toBe(401);
    const body = await response.json();
    assertSchema(body, errorSchema);
    expect(body.error).toBe('Invalid email or password');
  });

  test('6. Missing Password returns 400', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/login`, {
      data: { email: 'test@test.com' },
    });
    expect(response.status()).toBe(400);
    const body = await response.json();
    assertSchema(body, errorSchema);
    expect(body.error).toBe('Email and password are required');
  });

  test('7. Admin Login - admin@test.com', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/login`, {
      data: { email: 'admin@test.com', password: 'adminpass' },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    assertSchema(body, loginSuccessSchema);
    expect(body.success).toBe(true);
    expect(body.user.email).toBe('admin@test.com');
  });

  test('8. Invalid Endpoint returns 404', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/nonexistent`);
    expect(response.status()).toBe(404);
    const body = await response.json();
    assertSchema(body, errorSchema);
    expect(body.error).toBe('Endpoint not found');
  });

});
