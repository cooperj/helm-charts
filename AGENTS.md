# Agent instructions

This repository holds Helm charts in `charts/`, published to https://charts.joshc.uk.

## Reviews

Whenever you review changes (a pull request, a branch or uncommitted work), use the `chart-readme-checker` skill in [skills/chart-readme-checker/SKILL.md](skills/chart-readme-checker/SKILL.md), as well as reviewing the code.

## Skills

Skills live in `skills/`, one folder each with a `SKILL.md`. `.agents/skills` and `.claude/skills` are links to it, so that agents find them. Add new skills to `skills/` only.

## Chart changes

- Every chart needs a `README.md` in the structure that skill describes. Update it when the chart changes.
- Bump `version` in `Chart.yaml` when a chart changes, or it will not be released.
