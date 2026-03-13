#!/usr/bin/env node

import crypto from "node:crypto";
import http from "node:http";

const capabilities = [
  {
    providerType: "OpenAI Compatible",
    displayName: "OpenAI Compatible",
    requiresBaseURL: true,
    requiresModelName: true,
    supportsAPIKey: true
  },
  {
    providerType: "Anthropic",
    displayName: "Anthropic",
    requiresBaseURL: false,
    requiresModelName: true,
    supportsAPIKey: true
  },
  {
    providerType: "Google",
    displayName: "Google",
    requiresBaseURL: false,
    requiresModelName: true,
    supportsAPIKey: true
  },
  {
    providerType: "Ollama",
    displayName: "Ollama",
    requiresBaseURL: false,
    requiresModelName: true,
    supportsAPIKey: false
  },
  {
    providerType: "Bedrock",
    displayName: "Bedrock",
    requiresBaseURL: false,
    requiresModelName: true,
    supportsAPIKey: false
  }
];

const arg = (flag, fallback = "") => {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] ?? fallback : fallback;
};

const port = Number.parseInt(arg("--port", process.env.MYDUCK_SIDECAR_PORT || "7427"), 10);

if (process.argv.includes("--help")) {
  console.log("Ducktivity MyDuck sidecar");
  console.log("  --port <number>      Start the local sidecar on a port (default 7427)");
  console.log("  --self-check         Print the capability catalog and exit");
  process.exit(0);
}

if (process.argv.includes("--self-check")) {
  console.log(JSON.stringify({ status: "ok", capabilities }, null, 2));
  process.exit(0);
}

function capabilityFor(providerType) {
  return capabilities.find((item) => item.providerType === providerType) || capabilities[0];
}

function normalizedBaseURL(provider) {
  const trimmed = String(provider?.baseURL || "").trim();
  if (trimmed) {
    return trimmed;
  }

  switch (provider?.providerType) {
    case "Anthropic":
      return "https://api.anthropic.com";
    case "Google":
      return "https://generativelanguage.googleapis.com";
    case "Ollama":
      return "http://127.0.0.1:11434";
    case "Bedrock":
      return "https://bedrock-runtime.{region}.amazonaws.com";
    default:
      return null;
  }
}

function validateProvider(provider) {
  const capability = capabilityFor(provider?.providerType);
  const issues = [];
  const baseURL = normalizedBaseURL(provider);
  const modelName = String(provider?.modelName || "").trim();
  const apiKey = String(provider?.apiKey || "").trim();

  if (capability.requiresBaseURL && !baseURL) {
    issues.push({
      field: "baseURL",
      message: "A base URL is required for this provider."
    });
  }

  if (baseURL) {
    try {
      new URL(baseURL);
    } catch {
      issues.push({
        field: "baseURL",
        message: "The base URL must be a valid absolute URL."
      });
    }
  }

  if (capability.requiresModelName && !modelName) {
    issues.push({
      field: "modelName",
      message: "Pick a model name before using this provider."
    });
  }

  if (capability.supportsAPIKey && !apiKey) {
    issues.push({
      field: "apiKey",
      message: "Store an API key before using this provider."
    });
  }

  return {
    ok: issues.length === 0,
    normalizedBaseURL: baseURL,
    issues
  };
}

function promptContains(prompt, candidate) {
  return String(prompt || "").toLowerCase().includes(String(candidate || "").toLowerCase());
}

function firstOpenTask(context) {
  return (context?.tasks || []).find((task) => task.metadata?.isCompleted !== "true");
}

function matchedFocusArea(context, prompt) {
  return (context?.focusAreas || []).find((area) => promptContains(prompt, area.title)) || context?.focusAreas?.[0] || null;
}

function suggestedTaskTitle(prompt) {
  const stripped = String(prompt || "")
    .replace(/create/gi, "")
    .replace(/task/gi, "")
    .replace(/todo/gi, "")
    .trim();

  return stripped || "Follow up next step";
}

function buildProposal(kind, summary, payload) {
  return {
    id: crypto.randomUUID(),
    kind,
    summary,
    payloadJSON: JSON.stringify(payload)
  };
}

function fallbackJournalBody(kind, summary) {
  return [
    kind === "Weekly Reflection" ? "# Weekly Reflection" : "# Daily Reflection",
    "",
    summary || "No planner context was provided.",
    "",
    "## Suggested reflection",
    "- Name one thing that moved.",
    "- Name one thing that still feels noisy.",
    "- Pick the next smallest useful step."
  ].join("\n");
}

function fallbackDocumentBody(kind, summary, context) {
  const focusLines = (context?.focusAreas || []).slice(0, 3).map((area) => `- ${area.title}`).join("\n") || "- No focus areas are ranked yet.";
  const taskLines = (context?.tasks || []).slice(0, 5).map((task) => `- ${task.title}`).join("\n") || "- No tasks are available yet.";

  return [
    kind === "Plan" ? "# Plan" : "# Weekly Review",
    "",
    summary || "No planner context was provided.",
    "",
    "## Focus areas",
    focusLines,
    "",
    "## Tasks",
    taskLines
  ].join("\n");
}

function buildChatReply(body) {
  const prompt = String(body?.prompt || "").trim();
  const provider = body?.provider || null;
  const validation = provider ? validateProvider(provider) : null;
  const lowered = prompt.toLowerCase();
  const context = body?.context || {};
  const proposals = [];
  let assistantText = "";

  if (lowered.includes("task") || lowered.includes("todo")) {
    const linkedArea = matchedFocusArea(context, prompt);
    const title = suggestedTaskTitle(prompt);
    proposals.push(
      buildProposal(
        "Create Task",
        linkedArea
          ? `Create task "${title}" and link it to ${linkedArea.title}.`
          : `Create task "${title}".`,
        {
          title,
          notes: `Created from MyDuck: ${prompt}`,
          priorityRawValue: lowered.includes("urgent") || lowered.includes("high") ? "High" : "Medium",
          targetDateISO8601: lowered.includes("today") ? new Date().toISOString() : null,
          focusAreaID: linkedArea?.id || null
        }
      )
    );
  }

  if (lowered.includes("focus") || lowered.includes("priorit")) {
    const area = matchedFocusArea(context, prompt);
    if (area) {
      const currentWeight = Number.parseInt(area.metadata?.priorityWeight || "50", 10);
      proposals.push(
        buildProposal(
          "Reprioritize Focus Area",
          `Promote ${area.title} higher in the stack and keep it active as a primary focus area.`,
          {
            focusAreaID: area.id,
            title: area.title,
            priorityWeight: Math.min(100, Math.max(currentWeight + 10, 65)),
            statusRawValue: "Active",
            focusRoleRawValue: "Primary"
          }
        )
      );
    }
  }

  if (lowered.includes("pomodoro") || lowered.includes("timer") || lowered.includes("focus block")) {
    const linkedTask = firstOpenTask(context);
    proposals.push(
      buildProposal(
        "Create Pomodoro Session",
        linkedTask
          ? `Create a pomodoro session linked to ${linkedTask.title}.`
          : "Create a fresh pomodoro session.",
        {
          plannedMinutes: lowered.includes("short") ? 15 : 25,
          breakMinutes: lowered.includes("no break") ? 0 : 5,
          notes: linkedTask ? `Focus block for ${linkedTask.title}` : "MyDuck planned focus block",
          linkedTaskID: linkedTask?.id || null,
          linkedFocusAreaID: linkedTask?.metadata?.focusAreaID || context?.focusAreas?.[0]?.id || null
        }
      )
    );
  }

  if (lowered.includes("journal") || lowered.includes("reflect")) {
    const isWeekly = lowered.includes("week");
    proposals.push(
      buildProposal(
        "Generate Journal Entry",
        `Generate a ${isWeekly ? "weekly" : "daily"} journal draft from the current planner state.`,
        {
          title: isWeekly ? "AI Reflection - Weekly Check-in" : "AI Reflection - Daily Check-in",
          bodyMarkdown: fallbackJournalBody(isWeekly ? "Weekly Reflection" : "Daily Reflection", context.summary),
          kindRawValue: isWeekly ? "Weekly Reflection" : "Daily Reflection",
          moodScore: null,
          energyScore: null,
          relatedTaskIDs: (context?.tasks || []).slice(0, 3).map((task) => task.id),
          relatedFocusAreaIDs: (context?.focusAreas || []).slice(0, 3).map((area) => area.id),
          relatedSessionIDs: (context?.sessions || []).slice(0, 2).map((session) => session.id),
          generatedByAI: Boolean(provider && validation?.ok)
        }
      )
    );
  }

  if (lowered.includes("doc") || lowered.includes("review") || lowered.includes("plan") || lowered.includes("summary")) {
    const wantsPlan = lowered.includes("plan");
    proposals.push(
      buildProposal(
        "Generate Document Page",
        `Generate a ${wantsPlan ? "plan" : "weekly review"} doc from the current planner state.`,
        {
          title: wantsPlan ? "AI Plan" : "AI Weekly Review",
          bodyMarkdown: fallbackDocumentBody(wantsPlan ? "Plan" : "Weekly Review", context.summary, context),
          kindRawValue: wantsPlan ? "Plan" : "Weekly Review",
          relatedTaskIDs: (context?.tasks || []).slice(0, 5).map((task) => task.id),
          relatedFocusAreaIDs: (context?.focusAreas || []).slice(0, 3).map((area) => area.id),
          relatedJournalEntryIDs: (context?.journalEntries || []).slice(0, 2).map((entry) => entry.id),
          relatedSessionIDs: (context?.sessions || []).slice(0, 2).map((session) => session.id),
          generatedByAI: Boolean(provider && validation?.ok)
        }
      )
    );
  }

  if (proposals.length > 0) {
    assistantText = `I drafted ${proposals.length} proposal${proposals.length === 1 ? "" : "s"} from the current app state. Review and apply only the one that meaningfully reduces friction.`;
  } else if (!provider) {
    assistantText = "MyDuck is running locally. Add a provider if you want remote model access, or keep using fallback mode while the rest of the app infrastructure settles.";
  } else if (validation && !validation.ok) {
    const issueText = validation.issues.map((issue) => issue.message).join(" ");
    assistantText = `Provider "${provider.displayName}" still needs attention. ${issueText}`;
  } else if (lowered.includes("provider") || lowered.includes("health")) {
    assistantText = `The provider "${provider.displayName}" is locally valid. This sidecar is ready to host a provider-backed chat adapter for ${provider.providerType}.`;
  } else {
    assistantText = "MyDuck infrastructure is healthy. Provider configs, validation, proposal drafting, and sidecar connectivity are all ready.";
  }

  return {
    assistantText,
    proposals,
    recommendations: provider
      ? [`Validate ${provider.displayName} after changing its endpoint or model.`]
      : ["Add a provider or continue with local fallback."],
    metadata: {
      mode: provider ? "provider-aware" : "local-fallback",
      section: String(body?.section || "MyDuck")
    }
  };
}

function buildJournal(body) {
  const provider = body?.provider;
  const kind = String(body?.kind || "Daily Reflection");
  const summary = body?.context?.summary || "";

  return {
    title: kind === "Weekly Reflection" ? "AI Reflection - Weekly Check-in" : "AI Reflection - Daily Check-in",
    bodyMarkdown: fallbackJournalBody(kind, `${summary}\n\nProvider: ${provider?.displayName || "local fallback"}`),
    relatedTaskIDs: (body?.context?.tasks || []).slice(0, 3).map((task) => task.id),
    relatedFocusAreaIDs: (body?.context?.focusAreas || []).slice(0, 3).map((area) => area.id),
    relatedJournalEntryIDs: [],
    relatedSessionIDs: (body?.context?.sessions || []).slice(0, 2).map((session) => session.id),
    metadata: {
      mode: provider ? "provider-aware" : "local-fallback"
    }
  };
}

function buildDoc(body) {
  const provider = body?.provider;
  const kind = String(body?.kind || "Weekly Review");
  const title = kind === "Plan" ? "AI Plan" : "AI Weekly Review";

  return {
    title,
    bodyMarkdown: fallbackDocumentBody(kind, `${body?.context?.summary || ""}\n\nProvider: ${provider?.displayName || "local fallback"}`, body?.context),
    relatedTaskIDs: (body?.context?.tasks || []).slice(0, 5).map((task) => task.id),
    relatedFocusAreaIDs: (body?.context?.focusAreas || []).slice(0, 3).map((area) => area.id),
    relatedJournalEntryIDs: (body?.context?.journalEntries || []).slice(0, 2).map((entry) => entry.id),
    relatedSessionIDs: (body?.context?.sessions || []).slice(0, 2).map((session) => session.id),
    metadata: {
      mode: provider ? "provider-aware" : "local-fallback"
    }
  };
}

function buildRecommendations(body) {
  const provider = body?.provider;
  const localTitle = String(body?.localTitle || "Keep the next step concrete.");
  const localBody = String(body?.localBody || "Use the current planner state as your baseline.");
  const contextSummary = String(body?.contextSummary || "").trim();

  return {
    title: provider
      ? `MyDuck: ${localTitle}`
      : localTitle,
    body: provider
      ? `${localBody} Provider context: ${provider.displayName}. ${contextSummary}`.trim()
      : localBody,
    metadata: {
      mode: provider ? "provider-aware" : "local-fallback"
    }
  };
}

function json(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function readJSON(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk.toString("utf8");
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
      }
    });
    request.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
    request.on("error", reject);
  });
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", `http://127.0.0.1:${port}`);

    if (request.method === "GET" && url.pathname === "/health") {
      json(response, 200, {
        status: "ok",
        server: "Ducktivity MyDuck sidecar",
        capabilities
      });
      return;
    }

    if (request.method === "GET" && url.pathname === "/providers/capabilities") {
      json(response, 200, { capabilities });
      return;
    }

    const body = await readJSON(request);

    if (request.method === "POST" && url.pathname === "/providers/validate") {
      json(response, 200, validateProvider(body.provider || {}));
      return;
    }

    if (request.method === "POST" && url.pathname === "/chat") {
      json(response, 200, buildChatReply(body));
      return;
    }

    if (request.method === "POST" && url.pathname === "/generate/journal") {
      json(response, 200, buildJournal(body));
      return;
    }

    if (request.method === "POST" && url.pathname === "/generate/doc") {
      json(response, 200, buildDoc(body));
      return;
    }

    if (request.method === "POST" && url.pathname === "/recommendations") {
      json(response, 200, buildRecommendations(body));
      return;
    }

    if (request.method === "POST" && url.pathname === "/proposals/validate") {
      json(response, 200, { ok: true, issues: [] });
      return;
    }

    json(response, 404, {
      error: "not_found",
      message: "Unknown endpoint"
    });
  } catch (error) {
    json(response, 500, {
      error: "server_error",
      message: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Ducktivity MyDuck sidecar listening on http://127.0.0.1:${port}`);
});
