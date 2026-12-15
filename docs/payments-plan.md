# Payments plan

The phrase "payments plan" can mean two different things. This note covers both. Neither one adds a payment method to the app today.

## 1. A project payment schedule (construction)

This is the likely near-term feature: a schedule of payments tied to project milestones, interim payment certificates (IPCs), retention, and paid amounts.

### What it would do

- List payment milestones with a description, due date, amount, currency, and status.
- Link a milestone to a saved record, estimate line, or evidence file.
- Show planned, certified, paid, and outstanding amounts by currency.
- Keep a dated status history.
- Export a print-ready payment schedule.

### What it would not do

- It would not move money, collect a card, or act as a bank.
- It would not infer tax, retention, interest, or contractual entitlement.
- It would not replace a quantity surveyor, engineer, or contract administrator.
- It would not convert currencies or allocate costs automatically.

### Data shape

```text
PaymentPlan
  id, projectId, title, currency, status, createdAt, updatedAt
PaymentMilestone
  id, planId, description, dueDate, amountMinor, status,
  certifiedAmountMinor, paidAmountMinor, recordId, estimateLineId,
  evidenceId, notes, statusHistory[]
```

Statuses: `planned`, `submitted`, `certified`, `paid`, `held`, `cancelled`.

### Build order

1. Add a `Payments` tab to the Hub.
2. Add a plan and milestone form with currency and amount.
3. Add status changes with a dated note.
4. Link a milestone to an existing record or evidence file.
5. Add a print view with the Conya letterhead.
6. Add the plan to JSON backup and restore.

This is a real product feature. It does not require a paid service.

## 2. Charging for Conya (pricing)

The current product rule is strict: **the core stays free, and the app has no payment method.** Do not add a checkout, a paid API key, or a paid service without changing that rule first.

### Free-first funding options

- Grants for civic technology, construction safety, or open-source public infrastructure.
- Sponsorship from firms that want their name on a free tool.
- Paid setup, training, or private deployment for a firm, sold outside the app.
- Donations through GitHub Sponsors or a simple support link.

These options keep the product free for a supervisor on a phone.

### If a paid plan is approved later

A future paid plan needs a product decision and a rule change. The safe path is:

1. Keep the local tools free forever.
2. Charge only for team features: shared projects, reviewer accounts, audit history, and priority support.
3. Use a merchant of record so tax and receipts are handled for you.
4. Support Uganda payment methods such as mobile money where the provider allows it.
5. Add a webhook that sets an entitlement, not a hard-coded key in the browser.
6. Keep site records local unless the customer explicitly turns on sync.
7. Publish a clear data policy before the first payment.

Do not add a payment form to the current app. It would break the free-stack rule and the privacy promise.

## Recommendation

Build the **project payment schedule** first. It helps the supervisor today and needs no payment provider. Keep Conya's own pricing free. If the team later wants a paid team plan, write the rule change and the data policy before writing checkout code.
