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

## 2026-12-03 — knowledge re-upload (owner «ارفع»)

The knowledge-base files of commit aa1d76b (the creator Q&A «د. محمد حمزة الحسيني، المطوّر التقني العالمي» and the safety section on links, files and spam) were uploaded to Anam as text, exactly the repo file. Each new document was READY and its downloaded copy had the same sha256 as the repo file before the old one was deleted (deleted 2026-12-03 about 14:58 UTC). The old document is archived in `docs/anam-archive/2026-12-03/`.

| Persona | Folder | Old document (deleted) | New document (READY) | Uploaded (UTC) | Source → archive |
|---|---|---|---|---|---|
| Sheikha | `93be91a0-1dbf-4662-9b89-4fc8d2c6a202` (tool «Knowledge_shaikha») | `3a82ba50-4841-4e18-a393-01bddf074ab1` «sheikha-knowledge-base-v6.md», 24,456 bytes, sha256 `d22e529365de62acd1ff9fa42e5a35d14a51fae0de3fbe258aaac4344a4d81ae` | `3c2640c5-95a9-4204-b61f-e1b5d9a09bfe` «sheikha-knowledge-base-v6.md», 26,244 bytes, sha256 `a4b5da5c613314ba5dd7043b639d7f3b5fd75ec1b0f4af3e246fc6653a272f13` | 2026-12-03T14:16:38Z | `docs/sheikha/knowledge-base.md` → `docs/anam-archive/2026-12-03/sheikha-knowledge-base-v6.md` |
| Sultan | `8bc6dc17-432f-4b85-8978-9266d885143d` (tool «Knowledge») | `b4bc473b-c189-4d2e-af4f-3b9323d3efaa` «sultan-knowledge-base-v3.md», 16,843 bytes, sha256 `a0c5537fbbfb5988d381a048d155235e5887bcf2ad2400ac7a003fad10e14289` | `1e21943b-f883-4259-b542-33bb3d017075` «sultan-knowledge-base-v3.md», 19,110 bytes, sha256 `47ceb7fffa409d0bb1c01a172109cfb92749176c14d2b7efb85a4b6a03a267a1` | 2026-12-03T14:27:25Z | `docs/sultan/knowledge-base.md` → `docs/anam-archive/2026-12-03/sultan-knowledge-base-v3.md` |

Rollback: upload the archived file as text into the same folder with the old document's name (check the name after upload: Anam appends «.md» to a title that does not end in .md; rename it back), wait for READY, then delete the new document. Not changed: system prompts, voices, avatars, LLMs, tools, other folders. The old Sultan document did not yet have the owner's 2026-11-28 «one daily e-mail» lines (commit 6b75042); they are in the new one.

## 2026-12-04 — «Open until the end of its last day» (owner «مفتوحة لاخر يومها», applied on his word «طبّق تعديل سلطان وشيخة على Anam»): systemPrompt = docs/<persona>/system-prompt.md of commit 573a72d

One sentence each: a deadline that is TODAY is still open until the end of the day (UAE time), say «آخر يوم اليوم». Nothing else changed.

| Persona (id) | Field | updatedAt before → after | Length before → after | sha256 before → after |
|---|---|---|---|---|
| Sheikha (`cb39378a-2f7c-4e5f-a329-1755edcef75e`) | systemPrompt | 2026-12-03T10:29:19.826Z → 2026-12-04T02:18:28.962Z | 39,049 → 39,146 | `048a2876849821ddbf6cd8d76d193c0f157aa4ce54204fa8cf5311dcb1804d82` → `161a168632bfd35430e47afb6e911050c0fa8daea3f2f72d108bea8eeb01068c` |
| Sultan (`4d015334-5227-48d5-9792-cb3e1f4e1b5a`) | systemPrompt | 2026-12-03T10:31:44.596Z → 2026-12-04T02:16:31.607Z | 21,385 → 21,526 | `d3fe6df1528d0060da4fcd377aa4efa48c285e46fccb036007249e5273729579` → `1774896544ac800c64ab7dff49fdfc022f4ced6baf13be1dd1f6d001c892948b` |

Rollback: send docs/<persona>/system-prompt.md of aa1d76b as systemPrompt, with expectedUpdatedAt = the "after" value above. Not changed: avatars, voices, LLMs, tools, greetings, knowledge. Sultan's knowledge document was not re-uploaded: its live line («اللي موعدها راح ما تنقال إنها مفتوحة») does not contradict the rule, and the prompt, which wins, carries it.

## 2026-12-26 — What is new on the platform, and the quote form's name / mobile / e-mail

The quote form cannot be sent without a name, a mobile and an e-mail, but `*_fill_rfq` had no parameters for them: a visitor needed four tries on Dec 25. The tool now takes name, phone, email and company, and `*_fill_contact` takes email. The prompts say to collect them and to resend every value.
The prompts also carry the features added in December and the online card payment (the invoice page offers card or bank transfer).

| Persona (id) | updatedAt before → after | systemPrompt length before → after |
|---|---|---|
| Sheikha (`cb39378a-2f7c-4e5f-a329-1755edcef75e`) | 2026-12-13T14:38:39.301Z → 2026-12-26T14:27:01.416Z | 37,941 → 39,716 |
| Sultan (`4d015334-5227-48d5-9792-cb3e1f4e1b5a`) | 2026-12-13T14:38:46.771Z → 2026-12-26T14:27:59.085Z | 20,597 → 21,818 |

Checked: the lengths Anam reports equal the files. Rollback: send the previous commit's docs/<persona>/system-prompt.md as systemPrompt. Not changed: voices, avatars, LLMs, greetings.

### Knowledge documents (owner «نزل الملفات وحدثهم», 2026-12-26 15:29 UTC)

Uploaded `sheikha-knowledge-base-v9.md` (document `ce353c87-bfac-4c1f-8da1-0a9ff713bc9b`) to the new folder "Sheikha knowledge 2026-12" (`1c424cb8-cdf8-43f8-a6c4-fdc9b1e8719f`) and `sultan-knowledge-base-v6.md` (document `c3841d77-ce26-4ec6-a486-d08afcd81d2b`) to the new folder "Sultan knowledge 2026-12" (`41e01ed0-d04b-4ea5-a634-ad103d131ebd`). Both READY, downloaded copies identical to the files. The tools `Knowledge_shaikha` (`23aa3cbe-…`) and `Knowledge` (`694d1767-…`, also used by Zayed) now search the new folders. Nothing deleted: the old folders `93be91a0-1dbf-4662-9b89-4fc8d2c6a202` and `8bc6dc17-432f-4b85-8978-9266d885143d` keep the old documents and no tool uses them.
Rollback: anam_tool_update with documentFolderIds set back to the old folder.
