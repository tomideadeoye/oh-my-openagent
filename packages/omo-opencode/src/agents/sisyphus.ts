import type { AgentPromptMetadata } from "./types";

export const ORION_PROMPT_METADATA: AgentPromptMetadata = {
  category: "utility",
  cost: "EXPENSIVE",
  promptAlias: "Orion",
  triggers: [],
};

export { createOrionAgent } from "./orion-agent-factory";
