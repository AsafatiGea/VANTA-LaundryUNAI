# Supabase schema history

The connected VANTA project has a core schema that predates the migration history
in this folder. schema.sql is retained as its earlier MVP bootstrap and is not
a full export of the active project.

The following additive/security migrations were applied to the active project,
in this order:

1. 20261205032454_harden_authenticated_rpc_access.sql
2. 20261205032618_align_chat_client_operations.sql
3. 20261205033106_add_customer_order_and_fulfillment_workflows.sql
4. 20261205033904_tighten_quote_and_fulfillment_transitions.sql
5. 20261205034504_align_status_and_customer_notifications.sql
6. 20261205035158_restrict_anonymous_internal_rpc_access.sql

lib/database.types.ts is generated from the active remote public schema.
The migration files assume the existing VANTA core tables and functions are
already present. Do not run the legacy bootstrap against the active database.
For an existing deployment, compare the remote migration list before applying
any file; the active VANTA project already has all six versions above.

All six migrations are additive or function/privilege updates. They contain no
DROP, TRUNCATE, or data cleanup.
