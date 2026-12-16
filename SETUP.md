# Paystack M-PESA STK Push setup

## 1. Configure environment variables

Set these variables in your local environment and deployment:

```dotenv
VITE_PAYSTACK_PUBLIC_KEY=
PAYSTACK_SECRET_KEY=
```

Use your Paystack Live public key for `VITE_PAYSTACK_PUBLIC_KEY`; checkout
validates that the Live key is configured in the browser. The secret key must
be available to Supabase Edge Functions as `PAYSTACK_SECRET_KEY`; never expose
it to the browser or commit it. The Edge Functions use that secret to initialize
and verify transactions. Payments are charged in KES using M-PESA mobile money. The charge request
converts KES to Paystack's minor currency units and sends Kenyan mobile numbers
in `2547XXXXXXXX` format.

The existing Supabase project URL and anonymous key are used by the browser.
Supabase Edge Functions use the project URL and service-role key from their
managed environment.

## 2. Apply the database migration

Apply the migrations in `supabase/migrations` to ensure the orders table has the
Paystack checkout columns and restrict order payment updates to the service
role. Public clients can create pending orders, but cannot mark them paid.

## 3. Deploy the Edge Functions

Deploy `paystack-charge`, `paystack-status`, and `paystack-webhook`.
Configure the Paystack webhook URL as
`https://<project-ref>.supabase.co/functions/v1/paystack-webhook`.
The webhook signature is verified using `PAYSTACK_SECRET_KEY`.

## 4. Test checkout

Run the app with `npm run dev`, add a cake to the cart, and complete checkout
with a valid Kenyan M-PESA number. Checkout creates a pending Supabase order,
then asks `paystack-charge` to send the M-PESA prompt. The browser only reports
success after `paystack-status` observes the verified webhook update.
