import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerDataTools } from "./data-tools.js";
import { registerWeeklyTools } from "./weekly-tools.js";
import { registerGoalTools } from "./goal-tools.js";
import { registerSkillTools } from "./skill-tools.js";
import { registerTools } from "./tools.js";

// Важно: при запуске через stdio в stdout идёт только протокол. Логи пишем в stderr.
const server = new McpServer({ name: "lifera", version: "0.1.0" });
registerTools(server);
registerDataTools(server);
registerWeeklyTools(server);
registerGoalTools(server);
registerSkillTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("LIFERA MCP запущен");
