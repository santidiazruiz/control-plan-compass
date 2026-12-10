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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Scope operation detail and history cache keys by company and operation ID, so company switching cannot reuse another company's data.
- Keep operation amount and date validation in browser-safe helpers with unit tests, so both forms and tests use the same rules.
- Use pageMeta for leaf page metadata, so every content page has its own title and social description.
- Remount stage-two page content on company changes to reset filters and open forms before showing another company.

- Keep stage-three screens in management components with company-keyed query data; routes remain thin metadata owners.
- Submit stock transfers as one two-row insert with a shared group ID, so they are atomic; financial corrections insert an inverse movement without changing history.
- Read stock and balances only from existing views, and keep payload validation browser-safe with unit tests.
- Keep dashboard, alerts, and reports in company-remounted screen components with company-scoped query keys; routes own metadata only, so company changes reset visible state.
- Compute reporting day boundaries in the company timezone and read summary datasets in stable paged batches, so totals cover the full selected period.
- Validate manual alerts and escape CSV cells in browser-safe tested helpers; never synthesize automatic stock alerts in the frontend.
