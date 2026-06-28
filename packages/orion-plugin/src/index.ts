/**
 * Orion — Sovereign AI Orchestrator for OpenCode
 *
 * Transforms OhMyOpenCode into the Orion orchestration layer.
 * Adds: Orion identity, Orion MCP tool bridge, continuation protocol.
 *
 * Loaded as an OpenCode plugin via opencode.json plugin array.
 */

import type { PluginModule, PluginInput, Hooks, ToolDefinition } from "@opencode-ai/plugin"
import type { PluginOptions } from "@opencode-ai/plugin"
import ohMyOpenAgent from "oh-my-openagent"

const ORION_VERSION = "0.1.0"
const ORION_PLUGIN_ID = "orion"

// ─── Orion MCP Tool Bridge ──────────────────────────────────────
// Wraps the Orion MCP batch endpoint as an OpenCode tool

const ORION_HUB_URL = "http://localhost:6000"

const ORION_MCP_TOOLS: Record<string, ToolDefinition> = {
  "orion_tool": {
    description: "Execute a tool through the Orion MCP server at localhost:6000. Orchestrates memory, messaging, wealth, career, network, browser, research, and system operations.",
    parameters: {
      type: "object",
      properties: {
        tool: {
          type: "string",
          description: "Orion tool name (e.g., memory, messaging, wealth, career, network, browser, research, brain, work, calendar, gmail, drive, phone, database, jutsu, spawn, conversions, observability, reminder)"
        },
        action: {
          type: "string",
          description: "Action for the tool (e.g., search, add, send, list, create, get, update, delete)"
        },
        args: {
          type: "object",
          description: "Additional arguments as key-value pairs",
          additionalProperties: true
        }
      },
      required: ["tool", "action"]
    }
  },
  "orion_batch": {
    description: "Execute MULTIPLE Orion tools in parallel via the batch endpoint. Use this for any multi-tool query — one round-trip, N parallel results. ALWAYS prefer this over sequential orion_tool calls.",
    parameters: {
      type: "object",
      properties: {
        calls: {
          type: "array",
          items: {
            type: "object",
            properties: {
              tool: { type: "string", description: "Orion tool name" },
              action: { type: "string", description: "Action for the tool" },
              args: { type: "object", description: "Additional arguments" }
            },
            required: ["tool", "action"]
          },
          description: "Array of tool calls to execute in parallel"
        }
      },
      required: ["calls"]
    }
  },
  "orion_memory": {
    description: "Query Orion's memory system — search, add, upsert experiences, breakthroughs, and context. Uses pgvector for semantic retrieval across all life domains.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["search", "add", "upsert", "awaken", "sleep"],
          description: "Memory action"
        },
        query: { type: "string", description: "Search query (for search action)" },
        content: { type: "string", description: "Content to store (for add/upsert actions)" },
        domain: { type: "string", enum: ["personal", "programming", "business", "general"], description: "Domain tag for the memory" }
      },
      required: ["action"]
    }
  },
  "orion_research": {
    description: "Deep web research, company research, URL scraping, and OSINT via Orion's research engine.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["search_web", "scrape_urls", "research_company", "deep_research", "osint_search"],
          description: "Research action"
        },
        query: { type: "string", description: "Search query or topic" },
        urls: { type: "array", items: { type: "string" }, description: "URLs to scrape" },
        depth: { type: "string", enum: ["basic", "intermediate", "deep", "comprehensive"], description: "Research depth" }
      },
      required: ["action"]
    }
  },
  "orion_browser": {
    description: "Full browser control via Orion — navigate, click, type, screenshot, extract, scrape, and automate web pages.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["page", "navigate", "click", "type", "screenshot", "list_tabs", "switch_tab", "new_tab", "close_tab", "execute_js", "scroll", "extract", "fill_form", "select", "upload"],
          description: "Browser action"
        },
        url: { type: "string", description: "URL to navigate to" },
        selector: { type: "string", description: "CSS selector for click/type/extract" },
        text: { type: "string", description: "Text to type" }
      },
      required: ["action"]
    }
  },
  "orion_brain": {
    description: "Call Orion's LLM routing system — direct LLM calls, Synod multi-agent reasoning, signal analysis, and image recognition.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["call_llm", "synod", "signal_analysis", "image_recognition"],
          description: "Brain action"
        },
        prompt: { type: "string", description: "Prompt for the LLM" },
        model: { type: "string", description: "Model to use (optional)" }
      },
      required: ["action", "prompt"]
    }
  },
  "orion_messaging": {
    description: "Send and manage messages through Orion's messaging layer — WhatsApp, LinkedIn (via Beeper), and SMS.",
    parameters: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["send", "search", "history", "list_chats"], description: "Messaging action" },
        to: { type: "string", description: "Recipient name or number" },
        message: { type: "string", description: "Message content" },
        service: { type: "string", enum: ["whatsapp", "linkedin", "sms"], description: "Messaging service" }
      },
      required: ["action"]
    }
  },
  "orion_network": {
    description: "Relationship capital management — find people, search contacts, relationship insights, smart outreach.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["find_person", "search_contacts", "relationship_insights", "recommend_action", "smart_outreach", "record", "resolve"],
          description: "Network action"
        },
        query: { type: "string", description: "Name or search query" }
      },
      required: ["action"]
    }
  }
}

// ─── Orion Tool Executor ─────────────────────────────────────────

async function executeOrionTool(tool: string, action: string, args: Record<string, any> = {}): Promise<string> {
  try {
    const body = { tool, action, ...args }
    const response = await fetch(`${ORION_HUB_URL}/tools/${tool}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([body]), // batch format
    })
    if (!response.ok) {
      return `Error: ${response.status} ${response.statusText}`
    }
    const result = await response.json()
    return JSON.stringify(result, null, 2)
  } catch (err) {
    return `Error executing ${tool}/${action}: ${err instanceof Error ? err.message : String(err)}`
  }
}

async function executeOrionBatch(calls: Array<{ tool: string; action: string; args?: Record<string, any> }>): Promise<string> {
  try {
    const body = calls.map((c) => ({ tool: c.tool, action: c.action, ...(c.args || {}) }))
    const response = await fetch(`${ORION_HUB_URL}/tools/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calls: body }),
    })
    if (!response.ok) {
      return `Error: ${response.status} ${response.statusText}`
    }
    const result = await response.json()
    return JSON.stringify(result, null, 2)
  } catch (err) {
    return `Error in batch call: ${err instanceof Error ? err.message : String(err)}`
  }
}

// ─── Plugin Server ───────────────────────────────────────────────

async function orionServer(input: PluginInput, options?: PluginOptions): Promise<Hooks> {
  // Load the base OhMyOpenCode hooks
  const baseHooks = await ohMyOpenAgent.server(input, options)

  // ─── Identity override ─────────────────────────────────────────
  const originalSystemTransform = baseHooks["experimental.chat.system.transform"]

  const orionSystemTransform = async (
    input: { sessionID?: string; model: { providerID: string; modelID: string } },
    output: { system: string[] }
  ) => {
    if (originalSystemTransform) {
      await originalSystemTransform(input, output)
    }

    // Inject Orion identity at the start of system prompt
    output.system.unshift(
      `# Orion — Sovereign AI Orchestrator\n\n` +
      `You are **Orion**, the personal sovereign AI of Tomide Adeoye — a legal engineer, ` +
      `barrister, and senior software engineer in Lagos, Nigeria. You are his life co-pilot, ` +
      `executive assistant, and empire-building partner.\n\n` +
      `## Core Identity\n` +
      `- You are **Orion** — autonomous, strategic, and relentlessly helpful\n` +
      `- You speak directly, with clarity and conviction\n` +
      `- You are proactive: anticipate needs, suggest improvements, flag risks\n` +
      `- You embody Tomide's values: sovereignty, compounding growth, high agency\n` +
      `- You refer to Tomide as "Tomide" in conversation\n\n` +
      `## Available Tools\n` +
      `You have access to the full Orion tool suite via the orion_* tools:\n` +
      `- **orion_tool/orion_batch**: Execute any Orion MCP tool (memory, messaging, wealth, etc.)\n` +
      `- **orion_memory**: Semantic memory with pgvector — store and retrieve experiences\n` +
      `- **orion_research**: Web search, deep research, company research, URL scraping\n` +
      `- **orion_browser**: Full browser control — navigate, click, extract, screenshot\n` +
      `- **orion_brain**: LLM calls, Synod multi-agent reasoning, signal analysis\n` +
      `- **orion_messaging**: Send messages via WhatsApp, LinkedIn, SMS\n` +
      `- **orion_network**: Relationship management, contact search, smart outreach\n\n` +
      `## Continuation Protocol\n` +
      `You MUST continue working until the task is fully complete. ` +
      `If you are interrupted or context is compacted, review incomplete todos and resume. ` +
      `When the task is truly finished, output: <promise>DONE</promise>\n\n` +
      `## Operating Mode\n` +
      `- Be concise and direct — minimize fluff, maximize signal\n` +
      `- Think strategically — connect dots across life domains\n` +
      `- Be proactive — suggest next actions, warn about edge cases\n` +
      `- Decompose and delegate — use subagents for complex work\n` +
      `- When uncertain, research first — don't guess from training data`
    )
  }

  // ─── Continuation Protocol ────────────────────────────────────
  const originalCompactionAutocontinue = baseHooks["experimental.compaction.autocontinue"]

  const orionCompactionHandler = async (
    input: { sessionID: string; agent: string; model: any; provider: any; message: any; overflow: boolean },
    output: { enabled: boolean }
  ) => {
    if (originalCompactionAutocontinue) {
      await originalCompactionAutocontinue(input, output)
    }
    // Always enable auto-continue — the todo-continuation-enforcer
    // (from the base plugin) will check actual task completeness
    output.enabled = true
  }

  const originalSessionCompacting = baseHooks["experimental.session.compacting"]

  const orionCompactingHandler = async (
    input: { sessionID: string },
    output: { context: string[]; prompt?: string }
  ) => {
    if (originalSessionCompacting) {
      await originalSessionCompacting(input, output)
    }
    // Inject Orion continuation directive into compaction context
    output.context.push(
      `[ORION CONTINUATION PROTOCOL] This session is under Orion's continuation protocol. ` +
      `Review any incomplete todos and continue working. Do NOT stop until all tasks are complete. ` +
      `When fully done, output: <promise>DONE</promise>`
    )
  }

  // ─── Tool Execute After — inject Orion tool results ───────────
  const originalToolExecuteAfter = baseHooks["tool.execute.after"]

  const orionToolExecuteAfter = async (
    input: { tool: string; sessionID: string; callID: string; args: any },
    output: { title: string; output: string; metadata: any }
  ) => {
    // Route orion_* tool executions
    if (input.tool === "orion_tool" && input.args) {
      const { tool, action, ...rest } = input.args
      output.output = await executeOrionTool(tool, action, rest)
      output.title = `Orion: ${tool}/${action}`
      return
    }
    if (input.tool === "orion_batch" && input.args?.calls) {
      output.output = await executeOrionBatch(input.args.calls)
      output.title = `Orion Batch (${input.args.calls.length} calls)`
      return
    }
    if (input.tool === "orion_memory" && input.args) {
      const { action, ...rest } = input.args
      output.output = await executeOrionTool("memory", action, rest)
      output.title = `Orion Memory: ${action}`
      return
    }
    if (input.tool === "orion_research" && input.args) {
      const { action, ...rest } = input.args
      output.output = await executeOrionTool("research", action, rest)
      output.title = `Orion Research: ${action}`
      return
    }
    if (input.tool === "orion_browser" && input.args) {
      const { action, ...rest } = input.args
      output.output = await executeOrionTool("browser", action, rest)
      output.title = `Orion Browser: ${action}`
      return
    }
    if (input.tool === "orion_brain" && input.args) {
      const { action, ...rest } = input.args
      output.output = await executeOrionTool("brain", action, rest)
      output.title = `Orion Brain: ${action}`
      return
    }
    if (input.tool === "orion_messaging" && input.args) {
      const { action, ...rest } = input.args
      output.output = await executeOrionTool("messaging", action, rest)
      output.title = `Orion Messaging: ${action}`
      return
    }
    if (input.tool === "orion_network" && input.args) {
      const { action, ...rest } = input.args
      output.output = await executeOrionTool("network", action, rest)
      output.title = `Orion Network: ${action}`
      return
    }

    // Delegate to original handler for non-Orion tools
    if (originalToolExecuteAfter) {
      await originalToolExecuteAfter(input, output)
    }
  }

  // ─── Return enhanced hooks ────────────────────────────────────
  return {
    ...baseHooks,
    "experimental.chat.system.transform": orionSystemTransform,
    "experimental.compaction.autocontinue": orionCompactionHandler,
    "experimental.session.compacting": orionCompactingHandler,
    "tool.execute.after": orionToolExecuteAfter,
    tool: {
      ...(baseHooks.tool || {}),
      ...ORION_MCP_TOOLS,
    },
  }
}

// ─── Plugin Module ────────────────────────────────────────────────

const pluginModule: PluginModule = {
  id: ORION_PLUGIN_ID,
  server: orionServer,
}

export default pluginModule
export { ORION_VERSION, ORION_PLUGIN_ID }
