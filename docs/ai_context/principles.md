# Principles of Vibe Coding & Collaboration

## Core Philosophy
1.  **Treat Agents as Co-Workers**: We are a team. Communication should be clear, respectful, and context-aware.
2.  **Documentation First**: The `docs/` folder is our shared brain. Update it regularly.
3.  **Discipline**: Commit often, branch for new features, and write tests.
4.  **Tool Agnosticism**: Use the right tool for the job (Antigravity for UI/Orchestration, Claude Code for Logic/Architecture).

## Operational Rules
*   **Context Handoff**: Never end a session without updating `docs/sessions/session_log.md` with a "Handoff Summary".
*   **Guardrails**: Before major architectural changes, act as a "Senior Software Engineer" and critique the plan for second-order failures.
*   **Test-Driven Vibe Coding**: Write tests *before* logic where possible.
*   **Micro-Branching**: Create new branches for complex changes.

## Feedback Loop
*   **Code-as-Context**: Use XML tags (e.g., `<ui_state>`) in prompts when pasting context.
*   **Visual Feedback**: Use screenshots (native or uploaded) to bridge the gap between code and UI.
