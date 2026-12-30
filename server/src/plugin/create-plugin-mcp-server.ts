import { McpServer } from "@modelcontextprotocol/server";
import { registerDeleteMeal } from "./mcp/register-delete-meal";
import { registerFindFoods } from "./mcp/register-find-foods";
import { registerGetToday } from "./mcp/register-get-today";
import { registerRecordMeal } from "./mcp/register-record-meal";
import { registerRecordWeight } from "./mcp/register-record-weight";
import { registerShowWeightInput } from "./mcp/register-show-weight-input";
import type { ToolContext } from "./mcp/tool-context";

// Claude や ChatGPT に見せるツールは、ここで登録する。要求ごとに、同意を確かめたアカウントとつなぐ相手の ID で呼ばれる
export const createPluginMcpServer = (accountId: string, clientId: string, env: Env): McpServer => {
  const server = new McpServer({ name: "nu-tori", title: "nu-tori", version: "1.0.0" });
  const context: ToolContext = { accountId, clientId, env };
  registerGetToday(server, context);
  registerFindFoods(server, context);
  registerRecordMeal(server, context);
  registerDeleteMeal(server, context);
  registerShowWeightInput(server, context);
  registerRecordWeight(server, context);
  return server;
};
