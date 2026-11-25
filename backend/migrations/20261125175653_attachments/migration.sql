CREATE TABLE "attachments" (
	"sha256" varchar(64) PRIMARY KEY,
	"content_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"file_name" varchar(255),
	"bytes" bytea NOT NULL,
	"uploaded_by" varchar(42) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attachments_content_type_check" CHECK ("content_type" IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')),
	CONSTRAINT "attachments_size_check" CHECK ("size_bytes" > 0),
	CONSTRAINT "attachments_sha256_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE INDEX "attachments_uploaded_by_idx" ON "attachments" ("uploaded_by");