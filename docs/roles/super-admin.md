# Super Admin guide

You run the platform: administrator accounts, locations, schemes and the audit trail. You can
see every state and ITDA.

## Sign in

Go to `/super-admin/login`. Enter your mobile number and password, then your authenticator code.
The first Super Admin is created during deployment (see the production checklist); remove the
bootstrap values from the server environment afterwards.

## The Command center

**Command center** is your home page.

- **Live KPIs**: total applications and counts by status, updating as work happens.
- **System health**: API, database and live-update connection. "Healthy" and "Connected" are
  normal; anything else, follow the [runbook](../runbook.md#health-at-a-glance).
- **Scheme builder**: create a scheme with title, department, description, benefits, dates, age
  range, categories and districts. The **Rule preview** shows the eligibility rules in plain words
  as you type. Save as draft, then publish when it is ready.
- **Audit stream**: the latest administrator actions, with filters.
- `Ctrl` + `K` opens the command palette to jump to any panel. **Dark mode** is in the header.

## Other pages

- **Administrators**: create State and ITDA administrators, deactivate and reactivate accounts
  (with confirmation), and reset passwords.
- **Locations**: states, districts, ITDAs, mandals and villages.
- **Schemes**: every scheme and its status.
- **Application review**: the same review screens a State Admin uses, across all states.
- **Reports** and **Audit**: platform-wide.

## Your responsibilities

- Keep at least two active Super Admins so one can recover the other.
- Deactivate accounts on the day an officer leaves.
- Review the audit log weekly for unexpected actions.
- Feature flags and releases are changed by the platform team through deployment, not in the
  app: see [feature flags](../feature-flags.md).
