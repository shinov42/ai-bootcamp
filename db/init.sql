-- Create test_results table
CREATE TABLE IF NOT EXISTS test_results (
  id SERIAL PRIMARY KEY,
  test_name TEXT NOT NULL,
  status TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  executed_at TIMESTAMP DEFAULT NOW()
);

-- Insert sample test data
INSERT INTO test_results (test_name, status, duration_ms, executed_at) VALUES
  ('api_validation.spec.ts - Health Check', 'passed', 245, NOW() - INTERVAL '2 days'),
  ('api_validation.spec.ts - Login Success', 'passed', 523, NOW() - INTERVAL '2 days'),
  ('api_validation.spec.ts - Blocked User', 'passed', 187, NOW() - INTERVAL '2 days'),
  ('bad_test.spec.ts - User Dashboard', 'failed', 1245, NOW() - INTERVAL '1 day'),
  ('security_scan.spec.ts - SQL Injection', 'passed', 892, NOW() - INTERVAL '1 day'),
  ('security_scan.spec.ts - XSS Prevention', 'passed', 456, NOW() - INTERVAL '1 day'),
  ('integration_tests.spec.ts - Full Flow', 'passed', 3421, NOW() - INTERVAL '12 hours'),
  ('performance_tests.spec.ts - Response Time', 'passed', 2134, NOW() - INTERVAL '6 hours');

-- Create read-only user with SELECT-only privileges
CREATE USER readonly_user WITH PASSWORD 'readonlypass';

-- Grant SELECT privilege on existing tables
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;

-- Set default privileges for future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO readonly_user;
