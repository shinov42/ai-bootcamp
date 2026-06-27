# MCP Tools Server Guide

## Overview

This project includes a Model Context Protocol (MCP) server that exposes two powerful tools to Claude Code:

1. **get_container_logs** — Retrieve Docker container logs
2. **query_test_db** — Execute SELECT queries against a PostgreSQL test database

## Architecture

```
┌─────────────────────────────────────────────┐
│          Claude Code (IDE/CLI)              │
├─────────────────────────────────────────────┤
│                 .claude.json                │ (registers MCP server)
├─────────────────────────────────────────────┤
│        MCP Server (stdio transport)         │
│      mcp/tools-server.ts (ts-node)          │
├──────────┬──────────────────────┬───────────┤
│          │                      │           │
├─────────────────────────────────────────────┤
│  Tool 1: get_container_logs   Tool 2: query_test_db
│  - Validates container name   - Validates SELECT-only
│  - Runs: docker logs          - Auto-appends LIMIT
│  - Returns stdout + stderr    - Connects via pg driver
│                               - Returns JSON results
└─────────────────────────────────────────────┘
```

## File Structure

```
project-root/
├── .claude.json                    # MCP server registration for Claude Code
├── mcp/
│   └── tools-server.ts             # MCP server with 2 tools
├── docker-compose.yml              # Updated with test-db service
├── db/
│   └── init.sql                    # PostgreSQL initialization script
├── package.json                    # Updated deps + "mcp:tools" script
└── ...
```

## Setup Instructions

### Step 1: Install Dependencies

```bash
npm install
```

This installs:
- `@modelcontextprotocol/sdk` — MCP protocol library
- `pg` — PostgreSQL client
- `zod` & `zod-to-json-schema` — Schema validation & JSON Schema generation

### Step 2: Start Docker Services

```bash
docker-compose up -d
```

This starts:
- **auth-service** (port 3000) — Existing Node.js application
- **test-db** (port 5432) — PostgreSQL 16 with test data and read-only user

**Wait for health checks to pass:**
```bash
docker ps
```

Look for both containers with "healthy" status.

### Step 3: Verify MCP Server

Test the MCP server locally:

```bash
npm run mcp:tools
```

This will start the server listening on stdio (expected for MCP protocol). Press Ctrl+C to exit.

### Step 4: Claude Code Integration

The MCP server is already registered in `.claude.json`. When you restart Claude Code:

1. The tools "get_container_logs" and "query_test_db" will appear in your tools list
2. You can call them directly from Claude Code's tool interface
3. They will execute with appropriate safety checks and error handling

---

## Tool Documentation

### Tool 1: get_container_logs

**Purpose**: Retrieve logs from a running Docker container

**Parameters**:
- `container_name` (string, required) — Docker container name (e.g., "auth-service", "test-db")
- `lines` (number, optional, default: 50) — Number of log lines to retrieve

**Security**:
- Container names validated with regex `^[a-zA-Z0-9][a-zA-Z0-9_.-]+$` to prevent command injection
- Uses `child_process.execFile()` (not `exec`) — arguments passed as array, no shell parsing

**Example Usage in Claude Code**:
```
get_container_logs with container_name="auth-service" and lines=20
```

**Sample Output**:
```json
{
  "timestamp": "2026-06-27T14:05:23.123Z",
  "service": "auth-service",
  "status": "ok",
  "logs": [
    "Server started on port 3000",
    "Health check passed",
    ...
  ]
}
```

**Error Handling**:
- Container not found → Returns clear error message
- Docker not running → Returns "Docker daemon is not running" message
- Invalid container name → Returns validation error
- All errors returned as text, never crashes the server

---

### Tool 2: query_test_db

**Purpose**: Execute SELECT queries against the PostgreSQL test database

**Parameters**:
- `sql_query` (string, required) — A SELECT query to execute

**Security & Safety**:
- Query must start with `SELECT` (case-insensitive) — rejects INSERT/UPDATE/DELETE/DROP
- Automatically appends `LIMIT 100` if query doesn't already have a LIMIT clause
- Connects as `readonly_user` (read-only privileges only)
- Connection closed after each query (try/finally ensures cleanup)

**Example Usage in Claude Code**:
```
query_test_db with sql_query="SELECT * FROM test_results WHERE status = 'passed'"
```

**Sample Output**:
```json
{
  "rows": [
    {
      "id": 1,
      "test_name": "api_validation.spec.ts - Health Check",
      "status": "passed",
      "duration_ms": 245,
      "executed_at": "2026-06-25T14:22:10.000Z"
    },
    {
      "id": 2,
      "test_name": "api_validation.spec.ts - Login Success",
      "status": "passed",
      "duration_ms": 523,
      "executed_at": "2026-06-25T14:22:10.000Z"
    }
  ],
  "rowCount": 2,
  "columns": ["id", "test_name", "status", "duration_ms", "executed_at"]
}
```

**Error Handling**:
- Non-SELECT query → "Only SELECT queries are allowed"
- Database connection failed → "Could not connect to PostgreSQL database..."
- SQL syntax error → "SQL syntax error: ..."
- Database URL can be set via `DATABASE_URL` environment variable (default: `postgresql://readonly_user:readonlypass@localhost:5432/testdb`)

**Security Notes**:
- User `readonly_user` has GRANT SELECT only — cannot modify data
- Automatic LIMIT prevents context window overflow from huge datasets
- Query validation prevents accidental schema modifications

---

## Testing the Tools

### Test 1: Get Container Logs

**Setup**: Ensure auth-service is running
```bash
docker-compose up -d auth-service
```

**Test via Claude Code**:
```
Call get_container_logs with:
- container_name: "auth-service"
- lines: 10
```

**Expected**: Last 10 lines of auth-service logs

### Test 2: Query Test Database

**Setup**: Ensure test-db is running and initialized
```bash
docker-compose up -d test-db
sleep 5  # Wait for initialization
```

**Test via Claude Code**:
```
Call query_test_db with:
- sql_query: "SELECT COUNT(*) as total_tests FROM test_results"
```

**Expected**: JSON with row showing total_tests count

### Test 3: Security - Reject DELETE Query

**Test via Claude Code**:
```
Call query_test_db with:
- sql_query: "DELETE FROM test_results"
```

**Expected**: Error message "Only SELECT queries are allowed"

### Test 4: Safety - Auto-limit Large Result Sets

**Test via Claude Code**:
```
Call query_test_db with:
- sql_query: "SELECT * FROM test_results"
```

**Expected**: Query automatically becomes `SELECT * FROM test_results LIMIT 100`

---

## Configuration

### PostgreSQL Connection

The connection string can be overridden via environment variable:

```bash
export DATABASE_URL="postgresql://readonly_user:readonlypass@localhost:5432/testdb"
npm run mcp:tools
```

Default connection (if `DATABASE_URL` is not set):
```
postgresql://readonly_user:readonlypass@localhost:5432/testdb
```

### MCP Server Registration

`.claude.json` configuration:
```json
{
  "mcpServers": {
    "tools-server": {
      "command": "npx",
      "args": ["ts-node", "mcp/tools-server.ts"],
      "cwd": "."
    }
  }
}
```

When Claude Code starts, it will:
1. Execute `npx ts-node mcp/tools-server.ts` from the project root
2. Establish a stdio connection to the MCP server
3. Load the two tools and make them available

---

## Troubleshooting

### Issue: "Tools not appearing in Claude Code"

**Cause**: MCP server is not starting  
**Solution**:
1. Check .claude.json exists in project root
2. Run `npm run mcp:tools` manually to see any errors
3. Ensure TypeScript and dependencies are installed: `npm install`

### Issue: "Cannot connect to PostgreSQL database"

**Cause**: test-db container not running  
**Solution**:
```bash
docker-compose up -d test-db
docker ps  # Verify test-db is "healthy"
```

### Issue: "Docker daemon is not running"

**Cause**: Docker Desktop not started  
**Solution**:
- Windows/Mac: Open Docker Desktop application
- Linux: Start Docker service: `systemctl start docker`

### Issue: "No logs found for container"

**Cause**: Container doesn't exist or has no logs  
**Solution**:
```bash
docker ps -a  # List all containers
docker logs auth-service  # Check manually
```

### Issue: SQL syntax error

**Cause**: Typo in SQL query  
**Solution**:
- Test the query directly: `psql -U readonly_user -d testdb -h localhost`
- Verify table exists: `\dt` (in psql)

---

## Performance & Limits

| Aspect | Value | Notes |
|--------|-------|-------|
| Container logs default | 50 lines | Configurable via `lines` parameter |
| Query result limit | 100 rows | Auto-appended if not specified |
| Log line size | ~4KB avg | Depends on service logging verbosity |
| Connection timeout | 10s | pg driver default |
| Max query time | No limit | Consider adding if needed |

---

## Development

### Modifying the MCP Server

Edit `mcp/tools-server.ts`:
- Add new tools by creating Tool objects and handlers
- Use Zod schemas for validation
- Always use execFile (not exec) for external commands
- Ensure connections are closed in finally blocks

### Rebuilding after changes

```bash
npm run build
# or
npx ts-node mcp/tools-server.ts  # to test directly
```

---

## Examples in Claude Code

Once the MCP server is loaded, you can use these tools naturally:

**Example 1**: Debug auth-service
```
Show me the last 50 lines of auth-service logs to find errors.
```
→ Claude will call `get_container_logs` automatically

**Example 2**: Analyze test results
```
Query the test_results table for all failed tests in the last day.
```
→ Claude will call `query_test_db` with an appropriate SELECT query

**Example 3**: Get summary statistics
```
How many tests passed and how many failed in total?
```
→ Claude will call `query_test_db` with aggregation queries

---

## Security & Safety Considerations

✅ **Implemented**:
- Container name validation (regex prevents injection)
- execFile with array args (no shell parsing)
- SELECT-only enforcement for database queries
- Read-only database user with explicit privileges
- Automatic LIMIT to prevent context overflow
- Try/finally ensures connections are closed
- All errors returned as text, never crash the server

⚠️ **Not Implemented** (out of scope):
- Rate limiting on tool calls
- Query execution time limits
- Audit logging of executed queries
- Query result size limits beyond LIMIT clause

---

## Support & Documentation

- **MCP Spec**: https://spec.modelcontextprotocol.io/
- **Zod Documentation**: https://zod.dev/
- **pg Package**: https://node-postgres.com/
- **PostgreSQL**: https://www.postgresql.org/docs/
