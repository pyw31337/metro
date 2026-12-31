# Workflow handoff

- Canonical handoff: https://github.com/pyw31337/macmini-workflow-handoff
- Read the canonical repository `AGENTS.md` and latest `inventory/workflows.json` before changing automated jobs.
- Any change to `.github/workflows/`, collection cadence, deployment triggers, secrets names, or local scheduler replacements must update this file and the canonical handoff repository in the same change.
- Never commit secret values, `.env` files, tokens, cookies, or machine-specific paths.

The authoritative workflow files remain in this repository under `.github/workflows/`. GitHub-hosted Actions do not depend on the old Mac.

## metro 역 원장 빌드 (2026-12-31)

- .github/workflows/pages.yml: 기존 main 푸시 및 수동 실행 트리거를 유지합니다. 정적 빌드가 npm run build를 실행해 역 원장을 생성하고, 업로드 전에 원장과 상세 페이지를 검증합니다.
