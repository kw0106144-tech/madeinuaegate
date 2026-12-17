# مصادر المناقصات (خاص بالفريق) — Tender sources (team only)

قرار المالك خالد 2026-12-17: «شيل المصادر من الملفات». مصدر أي مناقصة أو ترسية (رابطها وموقعها) ما يفضلش مقروء في المستودعات
العامة: madeinkuwaitgate و madeinqatargate و madeinomangate و madeinegyptgate. طلبات عروض الأسعار بتفضل بمصدرها زي ما هي.
المصادر محفوظة هنا، في المستودع الخاص ده، وما بتتنشرش على الموقع (deploy/build.sh بينشر الصفحات و data/ و img/ و media/ بس).

Owner decision (khaled, 2026-12-17): the source of a tender or a contract award is no longer readable in the four public repositories.
RFQs keep their source. The sources are kept here, in this private repository; nothing in this folder is published (the build publishes
the generated pages, data/, img/ and media/ only).

- `snapshot-2026-12-17/<site>.json`: every tender / award source each public repository held on 2026-12-17, with the row it belongs
  to (file, list, index, ref, title, entity, dates) and the public repository's commit it was read from.
- The private key that opens the vaults is NOT in any repository: it is kept in the owner's Claude project files
  (`made-in-sources/private.pem`, next to `public.pem`). Keep a copy of it somewhere safe: without it the vaults cannot be opened.
  The matching public key is `tools/sources/public.pem` in each public repository.
- `open.mjs`: opens a vault. From now on the daily updates lock each new tender's / award's source into the public repository's
  `tools/sources/vault.jsonl` with the public key; to read them:

      node private-sources/open.mjs <path to>/tools/sources/vault.jsonl <path to>/private.pem > sources.json

  The output is for the team only: never commit it to a public repository or publish it.
