# Web console skeleton

`mountConsole(root, port)` renders into a browser element and subscribes to state changes; it returns an unmount callback. Supply a `MockConsolePort` for local fixtures. Chat, agent relationships and statuses, the run timeline, expandable memory explanations, and approval and permission actions all use the injected port. English is the default locale; Spanish is a second UI locale. No browser requests, server startup, heavy dependencies, or real approvals are included.

Component tests check rendered markup and the fixture subscription/action flow; they do not launch a browser.
