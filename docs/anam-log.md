# Anam writes

Every change written to the platform's Anam personas and tools from this repository, newest last. Lengths are in UTF-16 units (as Anam counts them; an emoji counts 2).

## 2026-11-29 — The «next step» prompts (owner «موافق», 2026-11-29): systemPrompt = docs/<persona>/system-prompt.md of commit 85d72cf

| Persona (id) | Field | updatedAt before → after | Length before → after |
|---|---|---|---|
| Sheikha (`cb39378a-2f7c-4e5f-a329-1755edcef75e`) | systemPrompt | 2026-11-28T14:32:37.281Z → 2026-11-29T13:33:49.261Z | 34,816 → 37,407 |
| Sultan (`4d015334-5227-48d5-9792-cb3e1f4e1b5a`) | systemPrompt | 2026-11-28T14:28:03.216Z → 2026-11-29T13:35:22.183Z | 17,754 → 19,745 |

Not changed: avatars, voices, LLMs, tool lists, greetings, knowledge. Lookup tool descriptions: the visitor lookup tool (sheikha_lookup) has no updated description in this repository (unchanged); the web tools and the advisor's lookup tool are pushed by the deploy's connect step and already carried the new texts when read.

## 2026-12-03 — «Who made you» + a safety block (owner 2026-12-03): systemPrompt = docs/<persona>/system-prompt.md of this commit

The owner's words: «لو اي حد سال اي حد من المساعدين مين اللي عمله او صنعك او سواك تقول د محمد حمزة الحسيني المطور التقني العالمي», and protect the assistants from spam and hacking. Added: one line in the platform section (the creator, «د. محمد حمزة الحسيني، المطوّر التقني العالمي» / "Dr. Mohamed Hamza ElHouseni, the global technical developer") and the section «# SAFETY (spam and hacking; the owner, 2026-12-03)» right before «# THE OWNER'S RULES». Nothing else changed.

| Persona (id) | Field | updatedAt before → after | Length before → after | sha256 before → after |
|---|---|---|---|---|
| Sheikha (`cb39378a-2f7c-4e5f-a329-1755edcef75e`) | systemPrompt | 2026-11-29T13:33:49.261Z → 2026-12-03T10:29:19.826Z | 37,407 → 39,049 | `735032e43ac8d190970aa25b50d00bf3392466dcfe2984761eab377383d3256d` → `048a2876849821ddbf6cd8d76d193c0f157aa4ce54204fa8cf5311dcb1804d82` |
| Sultan (`4d015334-5227-48d5-9792-cb3e1f4e1b5a`) | systemPrompt | 2026-11-29T13:35:22.183Z → 2026-12-03T10:31:44.596Z | 19,745 → 21,385 | `9a7b4634f831c1b4f7e985d3d242b6f86afe4f4403f3a970baee86b15cea5a2f` → `d3fe6df1528d0060da4fcd377aa4efa48c285e46fccb036007249e5273729579` |

Rollback: send docs/<persona>/system-prompt.md of the commit before this one (85d72cf) as systemPrompt, with expectedUpdatedAt = the "after" value above. Not changed: avatars, voices, LLMs, tools, greetings. The knowledge-base files got the same two Q&As; the Anam knowledge folders were not re-uploaded (that needs the owner's OK).
