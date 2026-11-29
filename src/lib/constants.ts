export const ROLES = ["ADMIN", "STAFF"] as const;
export type Role = (typeof ROLES)[number];

export const CLIENT_STATUSES = [
  "New",
  "Active",
  "Interested",
  "Follow-up Required",
  "Negotiating",
  "Converted",
  "Not Interested",
  "Inactive",
] as const;

export const DELIVERY_STATUSES = ["Not checked", "Delivered", "Read", "Not delivered"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DIRECTIONS = ["Sent by us", "Received from client"] as const;
export const SENT = "Sent by us";
export const RECEIVED = "Received from client";

export const CHANNELS = ["WhatsApp Business", "Email", "Phone", "Meeting", "Other"] as const;

export const ACTIVITY_TYPES = [
  "Product Offer",
  "Price List",
  "Product Catalogue",
  "Excel Sheet",
  "Product Image",
  "Stock Availability",
  "Follow-up",
  "Client Inquiry",
  "Negotiation",
  "Order Update",
  "General",
] as const;

/** Activity types that count as "we sent them an offer". */
export const OFFER_TYPES = [
  "Product Offer",
  "Price List",
  "Product Catalogue",
  "Excel Sheet",
  "Product Image",
  "Stock Availability",
] as const;

export const INTERESTS = [
  "Interested",
  "Requested More Details",
  "Asked for Price",
  "Negotiating",
  "No Response",
  "Not Interested",
  "Order Confirmed",
] as const;

/** Choosing one of these interests creates a follow-up this many days later. */
export const INTEREST_FOLLOWUP_DAYS: Record<string, number> = {
  "Asked for Price": 1,
  Interested: 2,
  "Requested More Details": 2,
  "No Response": 5,
};

/** Client status to move to when an interest is logged (only moves "forward"). */
export const INTEREST_TO_STATUS: Record<string, string> = {
  Interested: "Interested",
  "Requested More Details": "Interested",
  "Asked for Price": "Interested",
  Negotiating: "Negotiating",
  "Order Confirmed": "Converted",
  "Not Interested": "Not Interested",
};

export const LEAD_TEMPERATURES = [
  "HOT (READY TO PLACE ORDER)",
  "WARM (NEEDS FOLLOW UP)",
  "COLD (JUST EXPLORING)",
] as const;
export const PRIORITIES = ["High", "Medium", "Low"] as const;

/** Lists Admin can edit on the Settings page. Defaults match the staff CRM. */
export const DEFAULT_SETTINGS = {
  employees: ["Jayesh", "Bharat", "Kunal", "Vipul", "Bhoomi"],
  brands: [] as string[],
  countries: [] as string[],
  clientTypes: [
    "Importer",
    "Distributor",
    "Wholesaler",
    "Retailer",
    "Trading Company",
    "Sourcing Company",
    "Other",
  ],
  categories: [] as string[],
  currencies: ["USD", "EUR", "AED", "INR", "GBP"],
  units: ["per piece", "per pack", "per dozen", "per carton", "per container", "per kg", "per litre"],
};

export const SETTING_LABELS: Record<keyof typeof DEFAULT_SETTINGS, string> = {
  employees: "Employees (Handled by)",
  brands: "Brands",
  countries: "Countries",
  clientTypes: "Client types",
  categories: "Product categories",
  currencies: "Currencies",
  units: "Units",
};
export type SettingsShape = typeof DEFAULT_SETTINGS;
export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SettingsShape)[];

/** "No response" list: days after an offer with no reply. */
export const NO_RESPONSE_DAYS = 3;

/** Broadcast: this many "Not delivered" in a row stops the client. */
export const STOP_AFTER_MISSES = 2;

export const TIMEZONE = "Asia/Kolkata";
