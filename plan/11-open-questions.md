# 11. Open questions

Older answered questions are in [`plan/archive/open-questions-answered.md`](archive/open-questions-answered.md). The answers below are the ones current work still uses.

## Answered, still in force

| # | Question | Answer |
|---|---|---|
| 28 | How many players in one co-op world? | 4 |
| 29 | Accounts for co-op? | Email login through Supabase. Single player needs no account |
| 30 | Does pause stop a co-op world? | No. Escape still opens settings |
| 32 | Which service should host the co-op servers? | OCI Always Free, created with Terraform. Detail is in 17-global-servers.md |
| 36 | Do Ledger and the survey logs get voices? | Answered. The owner recorded the player and the boss in gibberish, and Ledger has short gibberish made in code. Survey logs stay captions |
| 48 | Which client ships on Steam? | Windows Tauri wrap with WebView2. Keep the current JavaScript game. Mac, Linux and phones are out of scope for that Steam client. Detail is in plan 24 |
| 49 | Lore first, or client first? | BCI lore on Mars first, current engine. Other worlds next. The owner later asked to start the Windows wrap in parallel |
| 51 | Where does a new game start? | Mars, at Landfall. After plan 25, dust starts immediately outside the hub |
| 56 | New title? | I Want A Promotion |
| 57 | Keep any of the buried-colony mystery? | BCI survey ruins. The promotion joke is the spine |
| 59 | When can the campaign rocket be built on Mars? | Earth rocket after Frostline, Landfall pad. Plan 25 flies it home for Super Senior Janitor |
| 60 | Does Mars have a campaign ending after the BCI rewrite? | Super Senior Janitor after the Earth flight. CEO waits for the full solar-system release |
| 61 | Does plan 25 include building on dust and a dusty Landfall? | Yes. Buildings may stand on dust. Placing a building clears the dust under it. A new world has dust immediately outside the Landfall hub. The depot floor stays walkable |
| 79 | Are skins per map or game-wide? | Game-wide, on the signed-in account. Unsigned single player keeps simple world colours. Detail is in plan 28 |
| 80 | Who can use the locker and lifetime stats? | Signed-in accounts. Detail is in plan 28 |

## Still open

| # | Question | Suggested default | Needed by |
|---|---|---|---|
| 33 | Can a world move between regions? | No. A co-op world is saved on the server that created it. Friends join that same server | OCI hosting |
| 40 | How are the AI models made? | Opus 5.6 writes Blender 5.3 Python scripts in `tools/models/`. Each script exports GLB | AI models pass, parked |
| 41 | What look should the AI models have? | Game-ready stylized, rustic Mars: cream, muted steel blue, terracotta, light dust and wear | AI models pass, parked |
| 42 | Are the Kenney kits used in the AI models pass? | No. Kenney stays unused. Recorded Stage 4B sounds stay | AI models pass, parked |
| 43 | Does the AI models pass switch to Babylon.js? | No. Stay on three.js. Stage 10 is parked | AI models pass, parked |
| 44 | When does the owner approve the AI models? | After a sample set: glove and toothbrush, press, Scuttle with contractor, and one Landfall exterior | AI models pass, parked |
| 50 | Which worlds are in the first solar-system release? | Mars first. Next hop is Venus. Full list still suggested: Mars, Venus, Luna, Mercury, Ceres, Europa, Titan, Pluto. Earth is HQ only | Plan 24 |
| 52 | Do hubs share stock across worlds? | No. Same-world hubs share. Other worlds need freight | Plan 24 |
| 53 | Campaign length on medium? | Mars campaign about 35 hours. Postgame 100+ hours. CEO about 300 hours. See plan 26 | Plan 24 |
| 54 | What happens to old Mars saves? | Keep current saves loading. Swap the story to BCI. A later multi-world campaign can import a Mars posting | Plan 24, 25 |
| 55 | Does the browser game stay? | Yes. The live site stays. Steam is the Windows Tauri wrap of the same game | Plan 24 |
| 58 | Can co-op players stand on different worlds? | Yes. The server ticks every visited world | Plan 24 |
| 62 | When do storms start restaining finished ground? | In the Mars postgame, after the player returns from Earth | Plan 26 |
| 63 | When do dust pits open? | In the Mars postgame, with the boss mining blueprints | Plan 26 |
| 64 | How long is the CEO hold window? | Same 95% rule as Mars, for 6 sols small, 12 medium, 24 large | Plan 26 |
| 65 | When do research caps lift? | In the postgame pass, after Super Senior Janitor. Infinite throughput records start then too. Still Holding is the suit finish. Export quotas wait until after CEO | Plan 26 |
| 66 | Where is the middle promotion on the climb to CEO? | After Ceres or Europa. Title only | Plan 26 |
| 67 | What is the Mars postgame hold? | Stay at or above 95% clean for 10 / 20 / 30 minutes. Achievement: Still Holding | Plan 26 |
| 68 | What is the Mars postgame suit called? | Overtime Issue | Plan 26 |
| 69 | Does the solar-system release nerf a finished Mars factory? | No. Mars stays as built. Later worlds start local. Freight and local tools stop a skip | Plan 24, 26 |
| 70 | How many wildlife colonies by planet size and difficulty? | Small / medium / large, scaled so Landfall stays clear and Professional still leaves long quiet stretches | Plan 30 |
| 71 | How wide is the Landfall clear radius? | About 80 m on every size, so the first hour is still sweeping | Plan 30 |
| 72 | What are player health and downed rules? | Personal health and armour. A downed contractor wakes at the nearest hub with kit intact. No gore | Plan 30 |
| 73 | How many wildlife achievements? | A new set after the 100 campaign achievements, plus postgame defense records. Campaign keys stay | Plan 30 |
| 74 | What is the default new-world preset? | Professional Janitor for a new Contract world | Plan 30 |
| 75 | How do Gentle and Harsh storms change today’s fronts? | Gentle: rarer and lighter. Harsh: more frequent, longer, heavier. Postgame Harsh restains harder | Plan 30 |
| 76 | What is the live creature cap? | High enough for a raid, low enough that 2,000 robots still hold. Far wildlife ticks as nest counts | Plan 30 |
| 77 | How often do campaign raids happen? | Rare and small, and only if the player builds or runs industry on a colony | Plan 30 |
| 78 | Can world-creation knobs ship before wildlife? | Yes. Storm and unlock knobs do not need combat. Wildlife can stay off in that slice | Plan 30 |
