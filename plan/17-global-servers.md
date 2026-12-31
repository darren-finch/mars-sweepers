# 17. Co-op servers, starting on OCI Always Free

**Built on 29 December 2026, not yet applied to a real account.** Plan 28 is the pass that applies this to a real account and checks two signed-in players. Where it differs from the plan below:

- Files are in `infra/`, with one machine and no module. `npm run infra plan` and `npm run infra apply` read `.env`.
- The machine serves the website too, at a free sslip.io address or the owner's domain.
- It pulls `main` every minute (`infra/vm/update.sh`). There is no deploy command. A version that does not start is rolled back.
- Settings live in the bucket, so changing one does not replace the machine.
- `PROCESSES` in `.env` adds servers on the machine. A second machine still needs work: its addresses must be added to `config.json`, and server ids must not repeat.
- `config.json` also carries `site`, the live address, and any page may read it. The packaged Windows app asks for it when it starts, so new servers need no new app.
- `SUPABASE_SERVICE_KEY` reaches the machine in the private settings file. It is never in `config.json`. Terraform’s state holds it too, so keep the state private.
- `config.json` is the directory. The page asks each server for its health, makes new worlds on the quietest one, and finds a world's server from the first character of its invite code. There is no server picker.

Stage 13. Co-op worlds run on dedicated servers created with Terraform on Oracle Cloud Infrastructure. The first live setup uses the Always Free tier in the owner's home region. The same Terraform layout can add more Node processes, then more machines, then machines in other OCI regions, without rewriting the game.

Do not start this stage until Stage 12 co-op works on one local server.

## What the owner agreed

- Start on OCI Always Free, created with Terraform.
- Keep the layout flexible so more servers can be added later.
- A world stays on the server that created it, unless question 33 is later answered otherwise.

## Always Free limits to plan around

Oracle's Always Free page, checked 29 December 2026, gives:

| Resource | Always Free allowance |
|---|---|
| Ampere A1 compute | 2 OCPUs and 12 GB of memory in total |
| A1 machines | One machine with 2 OCPUs, or two machines with 1 OCPU each |
| Home region | Always Free compute must be created in the tenancy home region |
| Block storage | 200 GB |
| Idle reclaim | A free machine can be reclaimed if CPU, network and memory stay under 20% for 7 days |

The older 4 OCPU / 24 GB Always Free figure is out of date for a free-only account. Before `terraform apply`, read the current Always Free page and size the machine to whatever that page lists that day.

Pay-As-You-Go is optional later. It can unlock more capacity and other regions, and it can also create a bill. Do not upgrade as part of Stage 13 unless the owner asks.

Always Free cannot place free machines in eight worldwide regions. One home-region machine is the Stage 13 start. Worldwide slots stay in the directory as closed until paid or extra machines exist.

## Shape of the first setup

```
Cloudflare site  →  directory of servers
                         ↓
              OCI home-region VM  (Terraform)
                 Caddy HTTPS
                 Node process 1  worlds A, B
                 Node process 2  worlds C, D
                 disk saves → object storage copies
```

- One Always Free A1 machine, 2 OCPUs and 12 GB, unless the live Always Free page lists a smaller cap.
- Two Node processes on that machine by default. Each process is one directory entry, so one busy or crashed process does not take every world down.
- A process listens on its own local port. Caddy terminates HTTPS and routes by hostname or path.
- The website stays on Cloudflare. The OCI machine does not serve the game files.
- Saves stay on the machine disk and copy to object storage every 5 minutes and when a world empties. OCI Object Storage in the home region is the first store, because it can stay inside Always Free object-storage limits. Cloudflare R2 is allowed later if the owner prefers one storage account.

Two processes on one free machine are two servers in the directory. They share one city. That is enough to prove create, join, save and restart. It is not yet worldwide latency.

## Terraform layout

Keep infrastructure as code in `infra/terraform/`. Commands must work in PowerShell.

```
infra/terraform/
  versions.tf          OCI provider, pinned
  variables.tf         region, shape, process count, SSH key
  main.tf              calls the game-server module once per machine
  outputs.tf           public addresses the directory will list
  terraform.tfvars.example
  modules/game-server/ one VM, disk, network, cloud-init
```

`terraform.tfvars` holds the live list. The first file looks like this in spirit:

```
home_region = "OWNER_HOME_REGION"
servers = [
  {
    id        = "home-1"
    name      = "Home"
    region    = "OWNER_HOME_REGION"
    ocpus     = 2
    memory_gb = 12
    processes = 2
  }
]
```

Rules:

- Never commit API keys, private keys or `terraform.tfvars` with secrets.
- Pin the OCI provider version.
- Use cloud-init to install Node.js 20 or newer for ARM, Caddy, and the co-op server.
- `npm run infra-plan` and `npm run infra-apply` wrap Terraform for PowerShell.
- Adding capacity is a data change: raise `processes`, or append another `servers` entry, then apply.
- A second Always Free A1 machine is allowed only while the tenancy stays inside 2 OCPUs and 12 GB total.

## How to scale later

Do these in order. Each step reuses the same module and directory.

1. **More processes on the free machine.** Raise `processes` while memory and tick time stay healthy.
2. **A larger or second machine in the home region.** This needs a paid shape or a Pay-As-You-Go account. Keep quotas so a mistake cannot allocate a huge bill.
3. **Machines in other OCI regions.** Subscribe the tenancy to that region, append a `servers` entry, apply. OCI has regions that can fill the original worldwide spread, including São Paulo, Johannesburg, Sydney, Tokyo, London, Frankfurt and US cities.
4. **The original eight worldwide slots.** Open a slot only when a machine in that part of the world is actually running.

The directory never hard-codes eight live hosts. It lists whatever Terraform output and the health check currently report. Closed future slots can still appear, greyed out, so the title screen can grow without a client rewrite.

## Later worldwide slots

These names stay reserved for the day extra regions exist:

| Slot | Region name players see | Example OCI city |
|---|---|---|
| 1 | US West | San Jose or Phoenix |
| 2 | US East | Ashburn |
| 3 | South America | São Paulo |
| 4 | Europe West | Frankfurt |
| 5 | UK | London |
| 6 | Africa | Johannesburg |
| 7 | East Asia | Tokyo |
| 8 | Australia | Sydney |

Until then, the live title screen shows the home server names, such as Home 1 and Home 2.

## What each machine runs

- Ubuntu for ARM, Always Free eligible
- Node.js 20 or newer, ARM build
- The Stage 12 co-op server, one process per directory entry
- Caddy for HTTPS
- A firewall that opens only 22, 80 and 443
- A disk folder for co-op saves

## Worlds and servers

A co-op world is a save file plus a running simulation. Both live on one Node process.

The invite code names that process. A code for Home 1 never connects to Home 2. Friends join the process that holds the world, even if they are far from the home region.

Moving a world would mean copying its save to another process or region and changing the invite. Stage 13 does not do that unless question 33 is answered yes.

## Directory

The website asks the directory for the list:

```
GET /servers
→ [{ id, name, url, ok, players, worlds }]
```

- The title screen shows every live server. A closed or silent server cannot be chosen.
- If only one server is healthy, Multiplayer can use it without a long picker.
- **Find a server** pings each healthy address and highlights the fastest.
- Creating a world sends the chosen server id. The server returns an invite code that starts with that id.
- Joining a code looks up the server, then connects there only.
- Multiplayer still requires a signed-in account.

The directory does not run the game and does not store saves. It can live as a tiny Cloudflare Worker that reads a published server list.

## Operating the servers

- `npm run infra-apply` creates or updates machines from PowerShell.
- `npm run deploy-servers` copies the current co-op server build to every live machine and restarts the Node processes.
- A server restart reloads saves. Players reconnect with the token from Stage 12.
- Logs keep server id, world id, player count and tick time. They do not keep display names or emails longer than needed to run the world.
- A process whose simulation time stays over budget refuses new worlds and says so.
- Keep a little CPU and network activity, or a paid account, in mind: Always Free idle machines can be reclaimed.

## Other services in the same setup

| Job | Service |
|---|---|
| Public game files | Cloudflare static hosting, from Stage 11 |
| Server list and health | A tiny Cloudflare Worker or Pages Function |
| Accounts | Supabase, from Stage 12 |
| Game simulation | OCI Always Free A1 machine, created by Terraform |
| Save copies | OCI Object Storage in the home region |

## Tests

- Terraform plan succeeds from a clean checkout with the example vars filled in.
- The directory lists every live process, and marks a stopped process as closed.
- A signed-in client can create a world on a chosen process and join it from a second browser with the invite code.
- A code for process A never connects to process B.
- A save copied to object storage reloads after the Node process is killed.
- Stage 12 two-player tests still pass against one live process.
- Adding a second process is a Terraform or config change, with no game-client rewrite.

## Done when

- Terraform can create the Always Free home-region machine, or the stage stops with a dry-run plan if the owner has not given OCI credentials yet.
- The live site lists every live co-op process and can send a signed-in player to the one they choose.
- Two Node processes on the free machine pass a create, join, save and restart check. If only one process fits in memory, the report says so and still proves one live process plus a local second process.
- The README explains how to add a process or a machine from PowerShell.
- Single player and Stage 12 local co-op still work.
- `CHANGELOG.md` records the machine size, process count and OCI home region used for the check.

## Risks

| Risk | Plan |
|---|---|
| Always Free limits change again | Read the live Always Free page before apply, and keep size in Terraform variables |
| Home-region A1 capacity is unavailable | Retry another availability domain, or wait; do not silently switch to a paid shape |
| 12 GB is tight for several large worlds | Start with two processes; refuse new worlds when memory or tick time is over budget |
| Idle reclaim stops a quiet free machine | Document the idle rule; a paid account is the later fix |
| The owner later wants worldwide latency | Add OCI regions with the same module; do not rebuild the game |
| Secrets leak into git | Keep keys out of the repo; commit only `terraform.tfvars.example` |
