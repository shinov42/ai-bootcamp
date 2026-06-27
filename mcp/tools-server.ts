import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { Pool } from 'pg';
import { z } from 'zod';

const execFileAsync = promisify(execFile);

const GetContainerLogsInputSchema = z.object({
  container_name: z.string(),
  lines: z.number().int().positive().default(50),
});

const QueryTestDbInputSchema = z.object({
  sql_query: z.string(),
});

async function getContainerLogs(input: z.infer<typeof GetContainerLogsInputSchema>): Promise<string> {
  const { container_name, lines = 50 } = input;
  const containerNameRegex = /^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/;
  if (!containerNameRegex.test(container_name)) {
    return 'Error: Invalid container name.';
  }

  try {
    const { stdout, stderr } = await execFileAsync('docker', ['logs', '--tail', String(lines), container_name]);
    const combinedLogs = [stdout, stderr].filter(Boolean).join('\n');
    return combinedLogs.trim() || `No logs found for container: ${container_name}`;
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('No such container')) {
        return `Error: Container '${container_name}' not found.`;
      }
      if (error.message.includes('Cannot connect to Docker daemon')) {
        return 'Error: Docker daemon is not running.';
      }
      return `Error: ${error.message}`;
    }
    return 'Error: Unknown error retrieving container logs';
  }
}

async function queryTestDb(input: z.infer<typeof QueryTestDbInputSchema>): Promise<string> {
  const { sql_query } = input;

  if (!/^\s*SELECT\s/i.test(sql_query.trim())) {
    return 'Error: Only SELECT queries are allowed';
  }

  let query = sql_query.trim();
  if (!/\bLIMIT\b/i.test(query)) {
    query += ' LIMIT 100';
  }

  const dbUrl = process.env.DATABASE_URL || 'postgresql://readonly_user:readonlypass@localhost:5432/testdb';
  const pool = new Pool({ connectionString: dbUrl });

  try {
    const result = await pool.query(query);
    return JSON.stringify(
      {
        rows: result.rows,
        rowCount: result.rowCount,
        columns: result.fields.map((f) => f.name),
      },
      null,
      2
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('connect ECONNREFUSED')) {
        return 'Error: Could not connect to PostgreSQL database.';
      }
      if (error.message.includes('syntax error')) {
        return `Error: SQL syntax error: ${error.message}`;
      }
      return `Error: ${error.message}`;
    }
    return 'Error: Unknown error executing query';
  } finally {
    await pool.end();
  }
}

const tools: Tool[] = [
  {
    name: 'get_container_logs',
    description: 'Retrieve the last N lines of logs from a Docker container',
    inputSchema: {
      type: 'object' as const,
      properties: {
        container_name: { type: 'string', description: 'Name of the Docker container' },
        lines: { type: 'number', description: 'Number of log lines to return', default: 50 },
      },
      required: ['container_name'],
    },
  },
  {
    name: 'query_test_db',
    description: 'Execute a read-only SELECT query against the test PostgreSQL database',
    inputSchema: {
      type: 'object' as const,
      properties: {
        sql_query: { type: 'string', description: 'The SQL SELECT query to execute' },
      },
      required: ['sql_query'],
    },
  },
];

const server = new Server(
  { name: 'tools-server', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  let result: string;

  try {
    if (name === 'get_container_logs') {
      const parsed = GetContainerLogsInputSchema.parse(args);
      result = await getContainerLogs(parsed);
    } else if (name === 'query_test_db') {
      const parsed = QueryTestDbInputSchema.parse(args);
      result = await queryTestDb(parsed);
    } else {
      return {
        content: [{ type: 'text' as const, text: `Unknown tool: ${name}` }],
        isError: true,
      };
    }

    return { content: [{ type: 'text' as const, text: result }] };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: 'text' as const, text: `Error: ${errorMessage}` }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Tools MCP Server started');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
