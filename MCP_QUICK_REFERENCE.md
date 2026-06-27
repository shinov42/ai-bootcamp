# MCP Tools Server - Quick Reference

## 📋 What Was Built

A **Model Context Protocol (MCP) server** that adds two powerful tools to Claude Code:

1. **get_container_logs** — Read Docker container logs
2. **query_test_db** — Query PostgreSQL test database with SELECT queries

---

## 🗂️ Files Created/Modified

### Created Files
```
.claude.json                           # MCP registration for Claude Code
mcp/tools-server.ts                    # MCP server implementation (222 lines)
db/init.sql                            # PostgreSQL initialization (28 lines)
MCP_SERVER_GUIDE.md                    # Comprehensive documentation
IMPLEMENTATION_SUMMARY.md              # Implementation details
MCP_IMPLEMENTATION_VERIFICATION.md     # Complete verification report
MCP_QUICK_REFERENCE.md                 # This file
```

### Modified Files
```
docker-compose.yml                     # Added test-db service (PostgreSQL)
package.json                           # Added deps & "mcp:tools" script
package-lock.json                      # Updated (19 packages added)
```

### No Changes To
```
src/                                   # ✅ Unchanged
tests/                                 # ✅ Unchanged
.claude/settings.local.json            # ✅ Unchanged
```

---

## 🔧 Technology Stack

| Layer | Component | Version |
|-------|-----------|---------|
| **Protocol** | Model Context Protocol | 2024-11-05 |
| **Runtime** | Node.js | ≥18.0.0 |
| **Language** | TypeScript | ^5.1.3 |
| **MCP SDK** | @modelcontextprotocol/sdk | ^0.7.0 |
| **Database** | PostgreSQL | 16-alpine |
| **DB Client** | pg | ^8.11.3 |
| **Validation** | zod | ^3.22.4 |
| **Schema Gen** | zod-to-json-schema | ^3.22.4 |

---

## 🚀 Quick Start

```bash
# 1. Install (already done)
npm install

# 2. Start Docker containers
docker-compose up -d

# 3. Verify containers running
docker ps

# 4. Restart Claude Code

# 5. Use tools!
#    - Call get_container_logs from Claude Code
#    - Call query_test_db from Claude Code
```

---

## 🛠️ Tool Reference

### Tool 1: get_container_logs

**What it does**: Retrieve Docker container logs

**Example**:
```
Call get_container_logs with:
  container_name: "auth-service"
  lines: 50
```

**Output**: Last 50 lines of auth-service logs (combined stdout + stderr)

**Validation**: 
- Container name validated with regex to prevent injection
- Uses `docker logs --tail N container_name`

---

### Tool 2: query_test_db

**What it does**: Execute SELECT queries on PostgreSQL test database

**Example**:
```
Call query_test_db with:
  sql_query: "SELECT * FROM test_results WHERE status = 'passed'"
```

**Output**:
```json
{
  "rows": [...],
  "rowCount": 8,
  "columns": ["id", "test_name", "status", "duration_ms", "executed_at"]
}
```

**Security**:
- Only SELECT queries allowed (rejects DELETE, INSERT, UPDATE, DROP)
- Connects as `readonly_user` (read-only privileges)
- Auto-appends `LIMIT 100` if not specified

---

## 🔐 Security Features

| Feature | Implementation |
|---------|-----------------|
| **Command Injection** | Container name regex + execFile with array args |
| **SQL Injection** | SELECT-only check + readonly_user with no write privileges |
| **Result Overflow** | Auto-append LIMIT 100 |
| **Connection Safety** | try/finally ensures cleanup |
| **Error Handling** | All errors returned as text, never crash |

---

## 📊 PostgreSQL Setup

**Container**: `test-db`  
**Image**: `postgres:16-alpine`  
**Port**: `5432:5432`

**Credentials**:
- Admin: `testuser:testpass` (database: `testdb`)
- Read-only: `readonly_user:readonlypass`

**Database Contents**:
- Table: `test_results` (id, test_name, status, duration_ms, executed_at)
- 8 sample test records pre-loaded
- Read-only user with SELECT-only privileges

---

## 🧪 Testing Checklist

### Test 1: Get Container Logs
```bash
# Should return last N lines of auth-service logs
get_container_logs(container_name="auth-service", lines=10)
```

### Test 2: Query Database
```bash
# Should return JSON with test results
query_test_db(sql_query="SELECT COUNT(*) FROM test_results")
```

### Test 3: Security - Reject DELETE
```bash
# Should return error "Only SELECT queries are allowed"
query_test_db(sql_query="DELETE FROM test_results")
```

### Test 4: Safety - Auto-LIMIT
```bash
# Query: "SELECT * FROM test_results"
# Becomes: "SELECT * FROM test_results LIMIT 100"
query_test_db(sql_query="SELECT * FROM test_results")
```

---

## 📁 MCP Server Architecture

```
Claude Code
    ↓
.claude.json (registers MCP server)
    ↓
npx ts-node mcp/tools-server.ts
    ↓
StdioServerTransport (stdio connection)
    ↓
Tool Registry
├─ get_container_logs
│  └─ execFile('docker', ['logs', ...])
└─ query_test_db
   └─ pg.Pool.query(SELECT...)
    ↓
Results returned to Claude Code
```

---

## 🔍 How to Verify It Works

### Check Files Exist
```bash
ls -la .claude.json mcp/tools-server.ts db/init.sql
```

### Start MCP Server Locally
```bash
npm run mcp:tools
# Press Ctrl+C after a moment (expected to wait for tool calls)
```

### Verify TypeScript Builds
```bash
npm run build
# Should complete with no errors
```

### Check Containers
```bash
docker ps
# Should show both auth-service and test-db as healthy
```

---

## 📖 Documentation

### For Setup & Usage
→ **MCP_SERVER_GUIDE.md** (comprehensive guide with examples)

### For Implementation Details  
→ **IMPLEMENTATION_SUMMARY.md** (what was built and how)

### For Verification
→ **MCP_IMPLEMENTATION_VERIFICATION.md** (line-by-line verification)

---

## ⚙️ Configuration

### PostgreSQL Connection
Default: `postgresql://readonly_user:readonlypass@localhost:5432/testdb`

Override with environment variable:
```bash
export DATABASE_URL="postgresql://readonly_user:readonlypass@localhost:5432/testdb"
npm run mcp:tools
```

### MCP Server Registration
In `.claude.json`:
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

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Tools not appearing | Restart Claude Code; check .claude.json exists |
| Cannot connect to PostgreSQL | Run `docker-compose up -d test-db` |
| Docker daemon not running | Start Docker Desktop or `systemctl start docker` |
| MCP server crashes | Run `npm run mcp:tools` to see actual error |
| SQL syntax error | Test query in `psql` first |

---

## ✅ Verification Checklist

- ✅ .claude.json created in project root
- ✅ mcp/tools-server.ts (222 lines) created
- ✅ db/init.sql (28 lines) created
- ✅ docker-compose.yml updated with test-db
- ✅ package.json updated with deps + script
- ✅ npm install successful (19 packages added)
- ✅ npm run build succeeds
- ✅ npm run mcp:tools starts without errors
- ✅ Both tools implement security + safety measures
- ✅ All documentation provided

---

## 🎯 Ready to Use!

The MCP server is fully functional and ready to use with Claude Code.

**Next step**: Start Docker containers and restart Claude Code to see the tools.

```bash
docker-compose up -d
# Wait for health checks
docker ps
# Restart Claude Code
```

Then call the tools directly from Claude Code's interface!
