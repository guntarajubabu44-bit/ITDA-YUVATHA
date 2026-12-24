# Yuvatha production deployment checklist

## Before deployment

- [ ] Use separate MongoDB Atlas projects/clusters and credentials for staging and production.
- [ ] Create Atlas database users with least privilege; allowlist only the deployment host's fixed egress IP.
- [ ] Enable Atlas backups: continuous point-in-time recovery for at least 7 days, plus daily snapshots retained for 7 days, weekly snapshots for 5 weeks, and monthly snapshots for 12 months. Confirm retention against government records policy.
- [ ] Perform and document a restore test before launch, then at least quarterly.
- [ ] Generate independent random values of at least 32 characters for `JWT_SECRET`, `JWT_REFRESH_SECRET`, `OTP_PEPPER`, and `TOTP_ENCRYPTION_KEY`. Store them in the hosting secret manager, not Git.
- [ ] Keep `TOTP_ENCRYPTION_KEY` stable across releases; rotating it requires affected administrators to enroll again.
- [ ] Configure production SMS and SMTP credentials. `OTP_MODE=test` is forbidden in production.
- [ ] Integrate and test a real virus scanner before accepting production uploads. Production is configured to reject uploads until the scanner adapter is integrated.
- [ ] Provision the initial Super Admin through `SUPER_ADMIN_*` or the protected one-time `/super-admin/register` flow using a 32-byte `SUPER_ADMIN_SETUP_TOKEN`; complete TOTP enrollment, then remove bootstrap credentials/token from the deployment environment.
- [ ] Configure DNS and valid certificates for `yuvatha.example.gov.in` and `admin.yuvatha.example.gov.in`. Keep the admin DNS record unadvertised; do not treat an unlisted hostname as an access control.
- [ ] Restrict the admin hostname at the network layer or with `ADMIN_IP_ALLOWLIST` where operationally possible.
- [ ] Set `CLIENT_STUDENT_URL`, `CLIENT_ADMIN_URL`, and `TRUST_PROXY_HOPS=1` to match the single trusted Nginx proxy in `deploy/nginx/yuvatha.conf`.
- [ ] Review cookie, CORS, CSP, upload-size, retention, privacy, and disaster-recovery policies with the responsible government security team.
- [ ] Add GitHub Environment variables `STUDENT_SITE_URL`, `ADMIN_SITE_URL`, `STUDENT_SOCKET_URL`, `DEPLOY_PATH`; add secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, and `DEPLOY_KNOWN_HOSTS`.
- [ ] Ensure the deployment host can pull the GHCR images (publish packages publicly or configure a host-side read-only registry credential).
- [ ] Install Docker Compose, Nginx, and TLS certificate automation on the deployment host. Install `deploy/nginx/yuvatha.conf`, validate it with `nginx -t`, and reload Nginx.
- [ ] Configure the GitHub `staging` and `production` environments with independent deployment hosts, domains, variables, and approval rules.
- [ ] Verify `GET https://yuvatha.example.gov.in/api/health` returns HTTP 200 and reports a connected database.
- [ ] Configure `API_HEALTH_URL` and optional `HEALTH_ALERT_WEBHOOK` for the five-minute GitHub Actions monitor; configure Atlas alerts for availability, storage, connections, and backup failures.
- [ ] Configure log rotation: Docker JSON logs are capped at 10 MB × 5 files per container. For PM2 hosts, install `pm2-logrotate` and set size/retention to match the organization's policy.
- [ ] Install `deploy/nginx/logrotate.conf` as `/etc/logrotate.d/yuvatha-nginx` (adjust the Nginx service user/group to the host distribution) and verify rotation.
- [ ] Confirm encrypted transport, persistent private-upload storage, least-privilege host access, patching, and backup/restore ownership.

## Deployment acceptance

- [ ] CI lint, tests, and both production builds pass on the exact commit/tag.
- [ ] Student and admin portals load over HTTPS; the admin portal is not linked from the student site.
- [ ] Student, Super Admin, State Admin, and ITDA Admin permissions are verified against the RBAC matrix.
- [ ] OTP, admin TOTP, refresh-token rotation, logout, CSRF, upload scanning, and email/SMS delivery are exercised in staging.
- [ ] Scheme lifecycle jobs, notifications, audit logs, reports, and socket reconnection are verified.
- [ ] A backup restore and a rollback to the previous image tag have been rehearsed.

## Backup schedule

Use Atlas Cloud Backup / continuous backup rather than an unmanaged cron `mongodump` for production:

| Backup class        | Schedule                                   | Suggested retention |
| ------------------- | ------------------------------------------ | ------------------- |
| Continuous recovery | Continuous, point-in-time recovery enabled | 7 days minimum      |
| Daily snapshot      | Every day during the low-traffic window    | 7 days              |
| Weekly snapshot     | Once each week                             | 5 weeks             |
| Monthly snapshot    | First day of each month                    | 12 months           |

Set the actual time zone and retention with the data owner and government records policy. Enable Atlas backup-failure and storage alerts. Document the restore operator, approval, and evidence location.
