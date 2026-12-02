import { google } from "googleapis";
import type { CakeOrderNotification } from "./whatsapp";

const NAIROBI_OFFSET = "+03:00";

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing Google Calendar environment variable: ${name}.`);
  }
  return value;
}

function getPreparationDate(dateNeeded: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateNeeded)) {
    throw new Error("Date needed must be in YYYY-MM-DD format.");
  }

  const [year, month, day] = dateNeeded.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.toISOString().slice(0, 10) !== dateNeeded) {
    throw new Error("Date needed is not a valid calendar date.");
  }

  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export async function createCakeEvent(order: CakeOrderNotification): Promise<string> {
  const clientEmail = requiredEnv("GOOGLE_CLIENT_EMAIL");
  const privateKey = requiredEnv("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n");
  const calendarId = requiredEnv("GOOGLE_CALENDAR_ID");

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/calendar.events"],
  });
  const calendar = google.calendar({ version: "v3", auth });
  const preparationDate = getPreparationDate(order.dateNeeded);
  const response = await calendar.events.insert({
    calendarId,
    requestBody: {
      summary: `🎂 Make Cake: ${order.cakeName} for ${order.customerName}`,
      description: [
        `Order ID: ${order.orderId}`,
        `Customer: ${order.customerName} - ${order.customerPhone}`,
        `Cake: ${order.cakeName}`,
        `Flavour: ${order.flavour}`,
        `Size: ${order.size}`,
        `Delivery: ${order.deliveryType} - ${order.location}`,
        `Total: KSh ${order.total.toLocaleString("en-KE")}`,
      ].join("\n"),
      start: {
        dateTime: `${preparationDate}T08:00:00${NAIROBI_OFFSET}`,
        timeZone: "Africa/Nairobi",
      },
      end: {
        dateTime: `${preparationDate}T12:00:00${NAIROBI_OFFSET}`,
        timeZone: "Africa/Nairobi",
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: "popup", minutes: 1440 },
          { method: "popup", minutes: 120 },
        ],
      },
    },
  });

  if (!response.data.id) {
    throw new Error("Google Calendar did not return an event ID.");
  }
  return response.data.id;
}
