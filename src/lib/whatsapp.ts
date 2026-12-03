export const SWEET_SERENITY_ORDER_TEMPLATE = {
  name: "sweet_serenity_order_confirmation",
  language: "en_US",
  category: "UTILITY",
  body: "Hi {{1}}, ✨ Thank you for your order from Sweet Serenity Cakes! Your order number is {{2}} for {{3}}. Estimated delivery: {{4}}. We will let you know when your cake is ready. Thank you for choosing Sweet Serenity - where every cake is a masterpiece.",
} as const;

export type CakeOrderNotification = {
  orderId: string;
  customerName: string;
  customerPhone: string;
  cakeName: string;
  category: string;
  flavour: string;
  size: string;
  dateNeeded: string;
  deliveryType: string;
  location: string;
  total: number;
  items: Array<{ name: string; size: string; price: number; quantity: number }>;
};

type WhatsAppPayload =
  | {
      messaging_product: "whatsapp";
      to: string;
      type: "text";
      text: { body: string; preview_url: false };
    }
  | {
      messaging_product: "whatsapp";
      to: string;
      type: "template";
      template: {
        name: string;
        language: { code: string };
        components: Array<{
          type: "body";
          parameters: Array<{ type: "text"; text: string }>;
        }>;
      };
    };

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing WhatsApp environment variable: ${name}.`);
  }
  return value;
}

function getWhatsAppConfig() {
  const accessToken = requiredEnv("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = requiredEnv("WHATSAPP_PHONE_NUMBER_ID");
  const graphApiVersion = requiredEnv("WHATSAPP_GRAPH_API_VERSION");
  if (!/^v\d+\.\d+$/.test(graphApiVersion)) {
    throw new Error("WHATSAPP_GRAPH_API_VERSION must look like v25.0.");
  }

  return { accessToken, phoneNumberId, graphApiVersion };
}

function normalizeRecipient(phoneNumber: string): string {
  const recipient = phoneNumber.replace(/\D/g, "");
  if (!/^\d{8,15}$/.test(recipient)) {
    throw new Error("WhatsApp recipient must be an international phone number.");
  }
  return recipient;
}

async function postWhatsAppMessage(to: string, payload: WhatsAppPayload): Promise<void> {
  const { accessToken, phoneNumberId, graphApiVersion } = getWhatsAppConfig();
  const response = await fetch(
    `https://graph.facebook.com/${graphApiVersion}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...payload, to: normalizeRecipient(to) }),
    },
  );

  if (!response.ok) {
    throw new Error(`WhatsApp API request failed with status ${response.status}.`);
  }
}

export function sendWhatsAppMessage(to: string, message: string): Promise<void> {
  return postWhatsAppMessage(to, {
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body: message, preview_url: false },
  });
}

export function sendOrderConfirmationTemplate(
  to: string,
  order: CakeOrderNotification,
): Promise<void> {
  return postWhatsAppMessage(to, {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: SWEET_SERENITY_ORDER_TEMPLATE.name,
      language: { code: SWEET_SERENITY_ORDER_TEMPLATE.language },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: order.customerName },
            { type: "text", text: order.orderId },
            { type: "text", text: order.cakeName },
            { type: "text", text: order.dateNeeded },
          ],
        },
      ],
    },
  });
}
