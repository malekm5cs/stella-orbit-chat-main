<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Stella

- All Stella logic lives in `src/lib/stella/` (settings, API client, speech helpers) and `src/components/stella/`; the page is client-only (`<ClientOnly>` in `src/routes/index.tsx`) because it reads localStorage and browser speech APIs on first render.
- Replies come only from `askStella` in `src/lib/stella/api.ts`: it calls the server function `generateReply` (`reply.functions.ts` -> `reply.server.ts`, Gemini with the `GEMINI_API_KEY` secret and the system prompt built from the profile), or POSTs the same JSON to `VITE_STELLA_API_URL` when that is set. Never add an API key or a model call to browser code. Why: the user chose their own Gemini key, kept server-side.
- The orb is animated by one requestAnimationFrame loop in `Orb.tsx` that writes `--o-*` CSS variables and blends states by weight; add new motion there, not as separate CSS animations, so state changes stay smooth and reduced-motion stays honoured.
- The orb/accent color is the registered CSS property `--orb-c` (Tailwind `orb`); style accents with it rather than fixed colors.
- Settings controls use native range/select/color inputs with real labels for accessibility; keep new controls labelled the same way.
- Lovable Cloud owns accounts, profiles, preferences, threads, and messages; all private reads/writes go through `history.functions.ts` with `requireSupabaseAuth`, never route loaders or browser-only checks. Why: each user must see only their own synced data.
- Chat threads use dedicated `/chat/$threadId` routes under the managed `_authenticated` gate, and the visible transcript/composer use AI Elements primitives. Why: reloadable history and consistent chat behavior without custom routing or duplicate UI foundations.
