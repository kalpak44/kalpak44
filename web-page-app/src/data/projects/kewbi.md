### Why I built it

I kept finding small things I wanted to automate: checking information, working with email and calendars, running a script regularly, or putting a small application online. Each task was manageable. Setting up the tools, connecting accounts, and remembering how everything worked was the part I kept repeating.

Kewbi grew out of that frustration. I wanted to open a cube, describe what I needed to the agent, and build it there through conversation. The files, tools, and services stay in that cube for the next session. When someone builds something useful, they can turn the setup into a block, a set of instructions, and share it so other people can build it in their own cubes.

The philosophy is simple: give the agent a useful environment, keep its work within a clear boundary, and turn the things it learns into reusable instructions.

### A cube is a machine that can do the work

Each cube gets its own isolated virtual machine, a Hetzner Cloud server sized to the user's plan. Inside it, a container runs OpenCode, the agent harness that handles conversations, tools, and terminal sessions. The agent can write code, install packages, configure integrations, and build and run applications through the VM's rootless Docker daemon.

The browser is where I talk to it and inspect the result. Chat streams the agent's progress, a terminal gives me direct access when I need it, and settings expose secrets, instructions, MCP servers, scheduled tasks, and collaborators who can work in the same cube.

Each cube uses one AI connector at a time. New accounts start with a trial connector funded by the platform and capped in spend. After that, users can bring their own OpenRouter or DeepSeek key, use an OpenAI API key, or sign in with an existing ChatGPT plan. Switching connectors restarts the harness with an isolated profile for that provider, and the restart is verified before the cube is used again.

```mermaid
flowchart TB
  person["User in the browser"]
  platform["React app + Spring Boot API"]
  manager["VM manager"]
  hub["Agent hub"]
  person --> platform
  platform -->|"Create, restart, delete"| manager
  manager -->|"Provision on Hetzner Cloud"| vm
  platform <-->|"Chat, tools, terminal"| hub
  subgraph vm["One isolated VM per cube"]
    supervisor["Go supervisor"]
    harness["OpenCode harness"]
    home["Persistent home: files, tools, instructions"]
    apps["Rootless Docker: cube applications"]
    supervisor -->|"Runs and monitors"| harness
    harness --> home
    harness -->|"Build and run"| apps
  end
  supervisor -->|"Opens outbound tunnel"| hub
```

The VM boundary separates one cube from another and from the platform's management services. The harness has access to the rootless Docker socket for its applications; the system Docker socket belongs to the supervisor. Files and configuration under the cube's home directory survive harness restarts. Deleting the cube deletes its VM and disk too.

The control plane itself (the API, VM manager, and agent hub) runs on my k3s homelab cluster behind Cloudflare, deployed through GitOps like the rest of my services.

### Build in your cube, then share what worked

The main flow starts with the user and the agent. You describe what you want, and the agent builds it inside your cube: installing tools, writing code, connecting services, and checking the result. You can keep asking for changes as the setup takes shape.

Blocks let the community share what worked. A block is a set of Markdown instructions that explains how to recreate a useful setup: what to install, which secrets are needed, how to configure it, and how to check it. After building something, you can ask the agent to write those steps down for others.

Someone else can choose that block from the library and apply it in their own cube. This starts a session with the instructions, and the agent carries out the setup there. One example is a shared browser: the agent can work on a website, hand control to the user when needed, and continue in the same browser afterward. Other blocks connect Gmail, Google Calendar, GitHub, GitLab, Telegram, or WordPress, or put a simple web page online.

```mermaid
flowchart TB
  idea["Describe what you want in your cube"]
  session["Build with the agent through conversation"]
  setup["Write code, install tools, connect services"]
  check["Run checks against the actual setup"]
  result["Working tools, services, or scheduled tasks"]
  memory["Leave instructions for future sessions"]
  draft["Optionally ask the agent to write a block"]
  store["Review and share the block with the community"]
  other["Another user applies the block in their cube"]
  idea --> session --> setup --> check --> result
  result --> memory
  result --> draft --> store
  store --> other
  other --> session
```

I like this approach because someone else's experience becomes a useful starting point. I can read their instructions, have the agent follow them, and adapt the result to my needs. A good block also leaves maintenance instructions, so a later session knows what exists and how to use it.

The library supports public and private blocks, categories, search, and ratings. The agent can write a draft from work it has just completed, and the user reviews and imports it. Published blocks are immutable: an update becomes a new block, so a rating still refers to the instructions someone actually tried.

### An agent that can build its own integrations

MCP, the Model Context Protocol, gives the agent tools for working with external systems. A cube can use an existing local or remote MCP server, but it can also build one when an integration is missing.

The shared-browser block is a concrete example. It guides the agent through setting up Chromium in Docker, controlling it with Playwright, and building a local MCP server that exposes browser tools. The block includes checks and instructions for future sessions, so the browser becomes something the cube can keep using.

Imagine asking the agent to collect information from a website where you have an account. It opens the site in the cube's browser. When it needs you to sign in or choose an account, it pauses automation and gives you a temporary link to that same browser. You complete the step and hand control back. The agent checks the result, removes temporary desktop access, and continues with the existing browser session.

That is the kind of experience I want people to share through blocks: useful instructions for building a capability in their own cube. The shared-browser block keeps the browser private during normal automation and opens temporary viewer access only for the handoff. That access is separate from the private agent harness; the block's current viewer connection uses HTTP and is unencrypted.

Credentials go through cube secrets. Their values live only on the cube's own VM, written by the supervisor to local storage that only it can read; the platform database keeps just their names. MCP configuration refers to them as environment variables, and blocks instruct the agent to ask for missing credentials through settings rather than in the conversation. The AI connector keys themselves are stored per user in HashiCorp Vault. For recurring work, the cube's task CLI schedules a prompt to run in a new session; the prompt can use the same tools and instructions. Tasks run while the cube is running.

### Reaching the harness without opening it to the internet

The harness has no public inbound port. The supervisor starts the connection from inside the VM, keeping one signed WebSocket open to the agent hub. Chat, tool, and terminal traffic travels back over that connection as multiplexed streams with their own flow control, so HTTP requests, streaming responses, and WebSockets share a single tunnel.

It follows the same outbound-connection idea as a reverse shell, implemented here as a structured tunnel. The browser still goes through the platform's authentication and cube access checks.

```mermaid
sequenceDiagram
  participant Browser as Browser
  participant API as Platform API
  participant Hub as Agent hub
  participant VM as VM supervisor
  participant Harness as Local harness
  VM->>Hub: Open a signed outbound WebSocket
  Note over Hub,VM: No public inbound harness port
  Browser->>API: Send a message or attach a terminal
  API->>Hub: Forward the authorized request
  Hub->>VM: Open a stream on the existing tunnel
  VM->>Harness: Call the local harness
  Harness-->>VM: Stream output
  VM-->>Hub: Relay output over the tunnel
  Hub-->>API: Forward the stream
  API-->>Browser: Show progress and results
```

Enrollment uses a single-use token. After that, the supervisor signs its requests with an Ed25519 key that stays on the VM. The local harness password is generated on the VM and applied by the supervisor itself, so the backend never sends it and it does not cross the tunnel.

Public applications are a separate decision. The agent can run an application in Docker and, after asking in chat, request a firewall change when the user wants to publish it. The supervisor applies the rule on the VM with nftables and confirms it back to the platform. Opening an application port does not expose the harness or its terminal.

### Connecting a domain

A useful automation sometimes becomes a small website or service. I want the same AI session to handle that transition: configure the application, connect a domain, and check that the public address works.

The platform can attach a domain the user already owns through Domain Connect, using signed templates that supported DNS providers apply on the user's behalf, then looks up the records to verify the result. For other setups, a GoDaddy block equips the agent with the official CLI and a scoped credential from cube secrets, and guides DNS and HTTPS configuration. It inspects existing DNS records first and verifies the result before calling the connection complete. Either way, the harness stays private.

### The technology behind it

| Part                   | Technologies and purpose                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| Browser application    | React, TypeScript, Vite, and Tailwind CSS; streaming chat, settings, and an xterm.js terminal             |
| Platform services      | Java 25 and Spring Boot; separate API, VM manager, and agent hub, running on k3s behind Cloudflare        |
| Cube runtime           | Hetzner Cloud VMs, a Go supervisor, nftables, and an Alpine-based OpenCode harness                        |
| AI connectors          | Trial connector, OpenRouter, DeepSeek, OpenAI API, or a ChatGPT plan sign-in; one active per cube         |
| Applications and tools | Rootless Docker and Compose, Node.js, Python, shell tools, and local or remote MCP servers                |
| State and secrets      | PostgreSQL, JPA, and Flyway migrations; cube secrets on the VM, AI connector keys in HashiCorp Vault      |
| Authentication         | Auth0 sign-in with Spring Security and an HttpOnly session cookie                                         |
| Billing                | Stripe Checkout, payment webhooks, invoices, and a prepaid balance charged hourly, with automatic top-ups |
| Communication          | Server-sent events for live updates and WebSockets for terminals and the multiplexed outbound VM tunnel   |

Auth0 handles sign-in, while Stripe handles payments. Keeping those responsibilities with dedicated services lets me focus on the part I wanted to build: the cube lifecycle, the agent's working environment, and the instructions that make a useful setup repeatable.

### What I am trying to make easier

I want to spend less time rebuilding the surroundings of a task. A user should be able to build what they need with the agent in their own isolated cube and keep using it. When that work could help someone else, a community block passes on the instructions so they can build it too.

[Explore Kewbi](https://kewbi.ai/)
