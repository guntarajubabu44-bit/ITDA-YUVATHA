# 0011. Build Docker images in CI and deploy with Compose behind host nginx

- Status: Accepted
- Date: 2026-12-20

## Context

The department hosts on its own virtual machines; there is no Kubernetes cluster.

## Decision

CI builds `yuvatha-server`, `yuvatha-student` and `yuvatha-admin`, pushes them to GHCR tagged
`staging-<sha>` (from `main`) or the release tag (`v*`), and deploys over SSH with
`docker compose -f docker-compose.production.yml pull && up -d`. nginx on the host terminates TLS
and routes the two hostnames. MongoDB and Redis are managed outside the Compose file in
production.

## Consequences

- Rolling back is deploying the previous tag ([runbook](../runbook.md#roll-back-a-release)).
- Database migrations are run by hand from the server container and must be reversible.
