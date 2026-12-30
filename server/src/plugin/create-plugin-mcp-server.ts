import { McpServer } from "@modelcontextprotocol/server";

// Claude や ChatGPT に見せるツールは、ここで登録する。要求ごとに、同意を確かめたアカウントとつなぐ相手の ID で呼ばれる
export const createPluginMcpServer = (
  _accountId: string,
  _clientId: string,
  _env: Env,
): McpServer =>
  new McpServer({ name: "nu-tori", version: "1.0.0" }, { capabilities: { tools: {} } });
