import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { CAKES } from "../data/cakes";
import type { CakeOrderNotification } from "./whatsapp";

const orderNotificationSchema = z.object({
  orderId: z.string().min(1),
  customerName: z.string().min(1),
  customerEmail: z.string().email(),
  customerPhone: z.string().min(8),
  cakeSlug: z.string().min(1),
  cakeName: z.string().min(1),
  flavour: z.string().min(1),
  size: z.string().min(1),
  dateNeeded: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deliveryType: z.string().min(1),
  location: z.string(),
  total: z.number().finite().nonnegative(),
  items: z.array(z.object({
    name: z.string().min(1),
    size: z.string().min(1),
    price: z.number().finite().nonnegative(),
    quantity: z.number().int().positive(),
  })).min(1),
});

async function attemptNotification(
  label: string,
  action: () => Promise<unknown>,
): Promise<boolean> {
  try {
    await action();
    return true;
  } catch (error) {
    console.error(`[Order notifications] ${label} failed.`, error);
    return false;
  }
}

export const sendOrderNotifications = createServerFn({ method: "POST" })
  .validator((input: unknown) => orderNotificationSchema.parse(input))
  .handler(async ({ data }) => {
    const authorization = getRequestHeader("authorization");
    const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) {
      throw new Error("An authenticated customer session is required.");
    }

    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);
    if (
      authError ||
      !authData.user?.email ||
      authData.user.email.toLowerCase() !== data.customerEmail.toLowerCase()
    ) {
      throw new Error("The authenticated customer does not match the saved order.");
    }

    const cake: CakeOrderNotification = {
      ...data,
      category: CAKES.find((item) => item.slug === data.cakeSlug)?.category ?? "Signature",
    };
    const { sendOrderConfirmationTemplate, sendWhatsAppMessage } = await import("./whatsapp");
    const { createCakeEvent } = await import("./googleCalendar");
    const orderLines = cake.items.map((item) =>
      `${item.name}, ${item.size}, KSh ${item.price.toLocaleString("en-KE")}${item.quantity > 1 ? ` x ${item.quantity}` : ""}`,
    );

    const calendarEventCreated = await attemptNotification("Google Calendar event", () =>
      createCakeEvent(cake),
    );
    const customerTemplateSent = await attemptNotification("Customer confirmation template", () =>
      sendOrderConfirmationTemplate(cake.customerPhone, cake),
    );
    const ownerMessage = [
      "✨ NEW ORDER - Grace Patisserie ✨",
      `Customer: ${cake.customerName}`,
      `Phone: ${cake.customerPhone}`,
      `Order: Hello Grace Patisserie, I want to order ${orderLines.join("; ")}`,
      `Cake: ${cake.cakeName} - ${cake.category}`,
      `Flavour: ${cake.flavour}`,
      `Size / Servings: ${cake.size}`,
      `Date Needed: ${cake.dateNeeded}`,
      `Delivery / Pickup: ${cake.deliveryType} - ${cake.location}`,
      `Total: KSh ${cake.total.toLocaleString("en-KE")}`,
      `Order ID: ${cake.orderId}`,
      "Please check website admin for full details.",
    ].join("\n");
    const ownerWhatsAppSent = await attemptNotification("Owner WhatsApp message", () =>
      sendWhatsAppMessage(requiredOwnerNumber(), ownerMessage),
    );

    return { calendarEventCreated, customerTemplateSent, ownerWhatsAppSent };
  });

function requiredOwnerNumber(): string {
  const ownerNumber = process.env["OWNER_WHATSAPP_NUMBER"];
  if (!ownerNumber) {
    throw new Error("Missing WhatsApp environment variable: OWNER_WHATSAPP_NUMBER.");
  }
  return ownerNumber;
}
