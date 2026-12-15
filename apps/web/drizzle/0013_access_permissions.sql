CREATE TABLE "oauth_grant" (
	"user_id" text NOT NULL,
	"client_id" text NOT NULL,
	"permissions" text[] NOT NULL,
	"project_ids" text[],
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "oauth_grant_user_id_client_id_pk" PRIMARY KEY("user_id","client_id")
);
--> statement-breakpoint
ALTER TABLE "api_token" ADD COLUMN "permissions" text[];--> statement-breakpoint
ALTER TABLE "api_token" ADD COLUMN "project_ids" text[];--> statement-breakpoint
ALTER TABLE "oauth_grant" ADD CONSTRAINT "oauth_grant_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_grant" ADD CONSTRAINT "oauth_grant_client_id_oauth_client_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."oauth_client"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Apps connected before permissions keep what they could do, on every project,
-- and never get delete. From here on, a consent without a row here gives nothing.
INSERT INTO "oauth_grant" ("user_id", "client_id", "permissions")
SELECT DISTINCT "user_id", "client_id", ARRAY['read', 'triage', 'comment', 'reply', 'archive']
FROM "oauth_consent" WHERE "user_id" IS NOT NULL
ON CONFLICT DO NOTHING;
