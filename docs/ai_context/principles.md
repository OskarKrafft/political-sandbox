# Principles of Vibe Coding & Collaboration

**Last Updated**: December 28, 2025

## Core Philosophy

1.  **Treat Agents as Co-Workers**: We are a team. Communication should be clear, respectful, and context-aware.
2.  **Documentation First**: The `docs/` folder is our shared brain. Update it regularly. Single source of truth.
3.  **Discipline Without Killing Velocity**: Commit often, branch for new features, write tests - but stay agile.
4.  **Tool Division**: Use the right tool for the job:
    - **Antigravity/Gemini**: UI/UX iteration, rapid prototyping, feature implementation
    - **Claude Code**: Architecture, code review, testing strategy, documentation
5.  **Quality Over Speed (But Ship Fast)**: Technical debt is acceptable during rapid iteration, but must be cleaned up before proceeding to next phase.

## Operational Rules

*   **Context Handoff**: Never end a session without updating `docs/sessions/session_log.md` with a "Handoff Summary".
*   **Guardrails**: Before major architectural changes, act as a "Senior Software Engineer" and critique the plan for second-order failures.
*   **Test-Driven Development**: Write tests *before* logic where possible. Never reduce test coverage.
*   **Micro-Branching**: Create new branches for complex changes (`feature/`, `fix/`, `docs/`).
*   **Clean Up Before Moving Forward**: Technical debt from rapid iteration must be cleaned up before starting new features.
*   **Documentation Hygiene**: Keep docs current, remove redundancy, archive historical content.

## Feedback Loop
*   **Code-as-Context**: Use XML tags (e.g., `<ui_state>`) in prompts when pasting context.
*   **Visual Feedback**: Use screenshots (native or uploaded) to bridge the gap between code and UI.
