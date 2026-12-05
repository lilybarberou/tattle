CREATE TABLE "organization_usage" (
	"organization_id" text NOT NULL,
	"month" text NOT NULL,
	"reports" integer DEFAULT 0 NOT NULL,
	"notified_percent" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "organization_usage_organization_id_month_pk" PRIMARY KEY("organization_id","month")
);
--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "screenshot_bytes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_usage" ADD CONSTRAINT "organization_usage_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;