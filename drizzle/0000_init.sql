CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"date" date NOT NULL,
	"time" text,
	"direction" text NOT NULL,
	"channel" text DEFAULT 'WhatsApp Business' NOT NULL,
	"type" text DEFAULT 'General' NOT NULL,
	"brands" text[] DEFAULT '{}'::text[] NOT NULL,
	"offer" text,
	"currency" text,
	"unit" text,
	"summary" text,
	"response" text,
	"interest" text,
	"notes" text,
	"next_action" text,
	"products" text[] DEFAULT '{}'::text[] NOT NULL,
	"attachments" jsonb,
	"handled_by" text,
	"extra" jsonb,
	"source" text,
	"external_id" text,
	"raw" jsonb,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"company" text,
	"designation" text,
	"country" text,
	"city" text,
	"website" text,
	"client_type" text,
	"whatsapp" text,
	"phones" text[] DEFAULT '{}'::text[] NOT NULL,
	"emails" text[] DEFAULT '{}'::text[] NOT NULL,
	"brands" text[] DEFAULT '{}'::text[] NOT NULL,
	"products_text" text,
	"categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"target_market" text,
	"requirements" text,
	"status" text DEFAULT 'New' NOT NULL,
	"handled_by" text,
	"lead_temperature" text,
	"priority" text,
	"notes" text,
	"source" text,
	"archived" boolean DEFAULT false NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL,
	"delivery_status" text DEFAULT 'Not checked' NOT NULL,
	"miss_count" integer DEFAULT 0 NOT NULL,
	"stopped" boolean DEFAULT false NOT NULL,
	"external_refs" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"extra" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_activity_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "delivery_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"status" text NOT NULL,
	"marked_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "followups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"activity_id" uuid,
	"due_date" date NOT NULL,
	"next_action" text,
	"handled_by" text,
	"status" text DEFAULT 'open' NOT NULL,
	"outcome" text,
	"done_at" timestamp with time zone,
	"extra" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legacy_ids" (
	"entity" text NOT NULL,
	"legacy_id" text NOT NULL,
	"target_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "legacy_ids_entity_legacy_id_pk" PRIMARY KEY("entity","legacy_id")
);
--> statement-breakpoint
CREATE TABLE "promises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"what" text NOT NULL,
	"promised_at" timestamp with time zone DEFAULT now() NOT NULL,
	"due_date" date,
	"done" boolean DEFAULT false NOT NULL,
	"done_at" timestamp with time zone,
	"handled_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"category" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT 'STAFF' NOT NULL,
	"employee_name" text,
	"password_hash" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"session_version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_checks" ADD CONSTRAINT "delivery_checks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "followups" ADD CONSTRAINT "followups_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "followups" ADD CONSTRAINT "followups_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promises" ADD CONSTRAINT "promises_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_client_idx" ON "activities" USING btree ("client_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "activities_source_external_unique" ON "activities" USING btree ("source","external_id") WHERE "activities"."external_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "clients_whatsapp_unique" ON "clients" USING btree ("whatsapp") WHERE "clients"."whatsapp" is not null;--> statement-breakpoint
CREATE INDEX "clients_status_idx" ON "clients" USING btree ("status");--> statement-breakpoint
CREATE INDEX "clients_handled_by_idx" ON "clients" USING btree ("handled_by");--> statement-breakpoint
CREATE INDEX "clients_country_idx" ON "clients" USING btree ("country");--> statement-breakpoint
CREATE INDEX "clients_last_activity_idx" ON "clients" USING btree ("last_activity_at");--> statement-breakpoint
CREATE INDEX "delivery_checks_client_idx" ON "delivery_checks" USING btree ("client_id","created_at");--> statement-breakpoint
CREATE INDEX "followups_open_idx" ON "followups" USING btree ("status","due_date");--> statement-breakpoint
CREATE INDEX "followups_client_idx" ON "followups" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "legacy_ids_target_idx" ON "legacy_ids" USING btree ("target_id");--> statement-breakpoint
CREATE INDEX "promises_open_idx" ON "promises" USING btree ("done","due_date");--> statement-breakpoint
CREATE INDEX "promises_client_idx" ON "promises" USING btree ("client_id");