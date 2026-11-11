# Table-label event recording

The client now calls the already-deployed log_menu_event RPC with text p_table_context, preserving both human labels and UUID context. The previous log_event UUID parameter could reject labels before recording. No event types, permissions, retention or backend functions change. Demo remains offline; telemetry failures remain non-blocking. Historical omissions cannot be recovered.

Validation: context/transport unit cases, type check and production build.
