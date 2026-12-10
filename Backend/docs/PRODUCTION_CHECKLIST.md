# YUVATHA AP – Production Checklist, Backup & Monitoring Notes

## 1. Pre-Production Security Checklist

- **Environment & Secrets**
  - Set `NODE_ENV=production` and `MONGODB_FAIL_FAST=true`.
  - Generate unique 64+ character `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values.
  - Set a 32-byte `ENCRYPTION_KEY` in KMS / secret manager for Aadhaar encryption at rest.
  - Restrict `CORS_ORIGIN` to the verified web portal domain(s) and mobile app schemes (never `*` with credentials).
- **Network & Transport**
  - Terminate TLS 1.2/1.3 at NGINX / AWS ALB / Cloudflare before reaching port `5000`.
  - Verify `trust proxy` matches reverse-proxy hop count so `express-rate-limit` tracks real client IPs.
- **Database & Master Data**
  - Confirm official AP Tribal Welfare Department ITDA, Mandal, and Village mappings (`verifiedWithDepartment: true`).
  - Ensure MongoDB Atlas IP allowlist / VPC peering is restricted to application nodes.
- **Storage & Notification Providers**
  - Configure Cloudinary or AWS S3 credentials (`STORAGE_PROVIDER=cloudinary|s3`) for durable PDF storage across stateless containers.
  - Configure `FIREBASE_*` credentials for FCM, `SMTP_*` for Nodemailer, and production `MSG91`/`Twilio` + `Meta WhatsApp` credentials.

---

## 2. Backup & Disaster Recovery

- **MongoDB**
  - Enable MongoDB Atlas Continuous Cloud Backup (point-in-time recovery) with daily snapshots retained for 30+ days.
  - For self-hosted Docker MongoDB, schedule daily `mongodump --archive --gzip` to encrypted off-site S3 storage:
    ```bash
    docker exec yuvatha-ap-mongo mongodump --db yuvatha_ap --archive --gzip > backup-$(date +%F).gz
    ```
  - Test `mongorestore` recovery quarterly on a staging cluster.
- **Redis (BullMQ Queues & Analytics Cache)**
  - Run Redis with AOF persistence (`--appendonly yes`, configured in `docker-compose.yml`) so queued notification jobs survive restarts.
  - Monitor dead-letter queue (`notifications-dlq`) and `NotificationLog` where `deadLettered: true`.

---

## 3. Monitoring & Alerting

- **Health Endpoint**: Poll `GET /api/v1/health` every 30s; alert if HTTP != 200 or `data.database.status !== "connected"`.
- **Application Logs**: Winston writes structured JSON logs to `logs/error.log` and `logs/combined.log` (and stdout for Docker/CloudWatch/GCP Logging). Ship `[AUDIT]` logs to immutable audit storage.
- **Queue & Cron Observability**:
  - Track `NotificationLog` `failed` / `deadLettered` rates via `GET /api/v1/analytics/notification-rates`.
  - Verify hourly `opportunityClose.job.js` (auto-close expired opportunities) and `opportunityReminder.job.js` (3-day and 1-day deadline reminders) execution logs.
- **Socket.io Scaling**:
  - When scaling horizontally across multiple Node instances, attach `@socket.io/redis-adapter` using the shared Redis cluster and enable sticky sessions at the load balancer.
