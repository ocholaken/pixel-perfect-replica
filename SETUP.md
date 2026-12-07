# IntaSend M-Pesa STK Push setup

## 1. Configure the server environment

In the project root, open `.env` and set the IntaSend values:

```dotenv
INTASEND_PUBLISHABLE_KEY=
INTASEND_SECRET_KEY=
INTASEND_TEST_MODE=
```

Paste your **Secret Key** from the IntaSend Dashboard into the value after
`INTASEND_SECRET_KEY=`. Keep it in `.env` only: do not add a `VITE_` prefix,
paste it into frontend code, or commit `.env`. `.env.example` contains blank
placeholders and is safe to commit. Test mode is enabled unless you explicitly
set `INTASEND_TEST_MODE=false`; only do so when you are ready to accept live
payments.

The server also needs the existing Supabase `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` environment values for secure payment/order
updates. Keep the service-role key server-only and configure it in the
deployment's server environment as well as local development.

## 2. Apply the database migrations

In Supabase, open **SQL Editor** and run these files in timestamp order:

[`supabase/migrations/20261207123000_intasend_payment_tracking.sql`](./supabase/migrations/20261207123000_intasend_payment_tracking.sql).
[`supabase/migrations/20261207160000_intasend_order_compatibility.sql`](./supabase/migrations/20261207160000_intasend_order_compatibility.sql).

Together, they add the order/payment tracking fields to existing order tables,
and prevent public clients from changing an order's payment status.

## 3. Add a payout account

In the IntaSend Dashboard, open **Wallet > Payout Accounts > Add Payout Account**.
Choose **Bank** or **M-Pesa**, enter the account details, and save the account.
Use an account you control and complete any verification IntaSend requests.
Payout accounts are for receiving withdrawals; they are separate from STK
Push collection setup.

## 4. Configure and test

Run the app with `npm run dev`, add a cake to the cart, and complete checkout
with a valid Kenyan M-Pesa number. The checkout requests an STK Push, polls
`GET /api/pay?invoice_id=...`, and shows success only after IntaSend confirms
the payment. The webhook endpoint is `POST /api/pay/webhook`; configure that
URL in your IntaSend webhook settings if you want provider callbacks to prompt
an immediate status refresh. The callback body is never treated as proof of
payment: the server checks the invoice directly with IntaSend before updating
the order.

Deploy `INTASEND_SECRET_KEY`, `INTASEND_PUBLISHABLE_KEY`,
`INTASEND_TEST_MODE`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` as
server-side environment variables in production. Do not expose the secret or
service-role keys to the browser.
