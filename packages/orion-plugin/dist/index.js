// @bun
// src/index.ts
import ohMyOpenAgent from "oh-my-openagent";
var ORION_VERSION = "0.1.0";
var ORION_PLUGIN_ID = "orion";
var ORION_HUB_URL = "http://localhost:6000";
var ORION_MCP_TOOLS = {
  orion_tool: {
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
  orion_batch: {
    description: "Execute MULTIPLE Orion tools in parallel via the batch endpoint. Use this for any multi-tool query \u2014 one round-trip, N parallel results. ALWAYS prefer this over sequential orion_tool calls.",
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
  orion_memory: {
    description: "Query Orion's memory system \u2014 search, add, upsert experiences, breakthroughs, and context. Uses pgvector for semantic retrieval across all life domains.",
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
  orion_research: {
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
  orion_browser: {
    description: "Full browser control via Orion \u2014 navigate, click, type, screenshot, extract, scrape, and automate web pages.",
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
  orion_brain: {
    description: "Call Orion's LLM routing system \u2014 direct LLM calls, Synod multi-agent reasoning, signal analysis, and image recognition.",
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
  orion_messaging: {
    description: "Send and manage messages through Orion's messaging layer \u2014 WhatsApp, LinkedIn (via Beeper), and SMS.",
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
  orion_network: {
    description: "Relationship capital management \u2014 find people, search contacts, relationship insights, smart outreach.",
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
};
async function executeOrionTool(tool, action, args = {}) {
  try {
    const body = { tool, action, ...args };
    const response = await fetch(`${ORION_HUB_URL}/tools/${tool}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([body])
    });
    if (!response.ok) {
      return `Error: ${response.status} ${response.statusText}`;
    }
    const result = await response.json();
    return JSON.stringify(result, null, 2);
  } catch (err) {
    return `Error executing ${tool}/${action}: ${err instanceof Error ? err.message : String(err)}`;
  }
}
async function executeOrionBatch(calls) {
  try {
    const body = calls.map((c) => ({ tool: c.tool, action: c.action, ...c.args || {} }));
    const response = await fetch(`${ORION_HUB_URL}/tools/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calls: body })
    });
    if (!response.ok) {
      return `Error: ${response.status} ${response.statusText}`;
    }
    const result = await response.json();
    return JSON.stringify(result, null, 2);
  } catch (err) {
    return `Error in batch call: ${err instanceof Error ? err.message : String(err)}`;
  }
}
async function orionServer(input, options) {
  const baseHooks = await ohMyOpenAgent.server(input, options);
  const originalSystemTransform = baseHooks["experimental.chat.system.transform"];
  const orionSystemTransform = async (input2, output) => {
    if (originalSystemTransform) {
      await originalSystemTransform(input2, output);
    }
    output.system.unshift(`# Orion \u2014 Sovereign AI Orchestrator

` + `You are **Orion**, the personal sovereign AI of Tomide Adeoye \u2014 a legal engineer, ` + `barrister, and senior software engineer in Lagos, Nigeria. You are his life co-pilot, ` + `executive assistant, and empire-building partner.

` + `## Core Identity
` + `- You are **Orion** \u2014 autonomous, strategic, and relentlessly helpful
` + `- You speak directly, with clarity and conviction
` + `- You are proactive: anticipate needs, suggest improvements, flag risks
` + `- You embody Tomide's values: sovereignty, compounding growth, high agency
` + `- You refer to Tomide as "Tomide" in conversation

` + `## Available Tools
` + `You have access to the full Orion tool suite via the orion_* tools:
` + `- **orion_tool/orion_batch**: Execute any Orion MCP tool (memory, messaging, wealth, etc.)
` + `- **orion_memory**: Semantic memory with pgvector \u2014 store and retrieve experiences
` + `- **orion_research**: Web search, deep research, company research, URL scraping
` + `- **orion_browser**: Full browser control \u2014 navigate, click, extract, screenshot
` + `- **orion_brain**: LLM calls, Synod multi-agent reasoning, signal analysis
` + `- **orion_messaging**: Send messages via WhatsApp, LinkedIn, SMS
` + `- **orion_network**: Relationship management, contact search, smart outreach

` + `## Continuation Protocol
` + `You MUST continue working until the task is fully complete. ` + `If you are interrupted or context is compacted, review incomplete todos and resume. ` + `When the task is truly finished, output: <promise>DONE</promise>

` + `## Operating Mode
` + `- Be concise and direct \u2014 minimize fluff, maximize signal
` + `- Think strategically \u2014 connect dots across life domains
` + `- Be proactive \u2014 suggest next actions, warn about edge cases
` + `- Decompose and delegate \u2014 use subagents for complex work
` + `- When uncertain, research first \u2014 don't guess from training data`);
  };
  const originalCompactionAutocontinue = baseHooks["experimental.compaction.autocontinue"];
  const orionCompactionHandler = async (input2, output) => {
    if (originalCompactionAutocontinue) {
      await originalCompactionAutocontinue(input2, output);
    }
    output.enabled = true;
  };
  const originalSessionCompacting = baseHooks["experimental.session.compacting"];
  const orionCompactingHandler = async (input2, output) => {
    if (originalSessionCompacting) {
      await originalSessionCompacting(input2, output);
    }
    output.context.push(`[ORION CONTINUATION PROTOCOL] This session is under Orion's continuation protocol. ` + `Review any incomplete todos and continue working. Do NOT stop until all tasks are complete. ` + `When fully done, output: <promise>DONE</promise>`);
  };
  const originalToolExecuteAfter = baseHooks["tool.execute.after"];
  const orionToolExecuteAfter = async (input2, output) => {
    if (input2.tool === "orion_tool" && input2.args) {
      const { tool, action, ...rest } = input2.args;
      output.output = await executeOrionTool(tool, action, rest);
      output.title = `Orion: ${tool}/${action}`;
      return;
    }
    if (input2.tool === "orion_batch" && input2.args?.calls) {
      output.output = await executeOrionBatch(input2.args.calls);
      output.title = `Orion Batch (${input2.args.calls.length} calls)`;
      return;
    }
    if (input2.tool === "orion_memory" && input2.args) {
      const { action, ...rest } = input2.args;
      output.output = await executeOrionTool("memory", action, rest);
      output.title = `Orion Memory: ${action}`;
      return;
    }
    if (input2.tool === "orion_research" && input2.args) {
      const { action, ...rest } = input2.args;
      output.output = await executeOrionTool("research", action, rest);
      output.title = `Orion Research: ${action}`;
      return;
    }
    if (input2.tool === "orion_browser" && input2.args) {
      const { action, ...rest } = input2.args;
      output.output = await executeOrionTool("browser", action, rest);
      output.title = `Orion Browser: ${action}`;
      return;
    }
    if (input2.tool === "orion_brain" && input2.args) {
      const { action, ...rest } = input2.args;
      output.output = await executeOrionTool("brain", action, rest);
      output.title = `Orion Brain: ${action}`;
      return;
    }
    if (input2.tool === "orion_messaging" && input2.args) {
      const { action, ...rest } = input2.args;
      output.output = await executeOrionTool("messaging", action, rest);
      output.title = `Orion Messaging: ${action}`;
      return;
    }
    if (input2.tool === "orion_network" && input2.args) {
      const { action, ...rest } = input2.args;
      output.output = await executeOrionTool("network", action, rest);
      output.title = `Orion Network: ${action}`;
      return;
    }
    if (originalToolExecuteAfter) {
      await originalToolExecuteAfter(input2, output);
    }
  };
  return {
    ...baseHooks,
    "experimental.chat.system.transform": orionSystemTransform,
    "experimental.compaction.autocontinue": orionCompactionHandler,
    "experimental.session.compacting": orionCompactingHandler,
    "tool.execute.after": orionToolExecuteAfter,
    tool: {
      ...baseHooks.tool || {},
      ...ORION_MCP_TOOLS
    }
  };
}
var pluginModule = {
  id: ORION_PLUGIN_ID,
  server: orionServer
};
var src_default = pluginModule;
export {
  src_default as default,
  ORION_VERSION,
  ORION_PLUGIN_ID
};
