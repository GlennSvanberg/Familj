CREATE TYPE "public"."family_branch" AS ENUM('probant', 'far_antilla', 'far_svanberg_warn', 'mor_morfar', 'mor_mormor', 'partner');--> statement-breakpoint
CREATE TYPE "public"."event_type" AS ENUM('birth', 'baptism', 'marriage', 'occupation', 'residence', 'death', 'burial', 'probate');--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('male', 'female', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."relationship_type" AS ENUM('parent_of', 'spouse_of', 'sibling_of');--> statement-breakpoint
CREATE TYPE "public"."source_type" AS ENUM('church_book', 'grave_register', 'museum', 'family_oral', 'probate', 'census', 'other');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('verified', 'partial', 'lead');--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"type" "event_type" NOT NULL,
	"date" text,
	"year" integer,
	"place" text,
	"title" text NOT NULL,
	"description" text,
	"source_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"first_name" text NOT NULL,
	"middle_names" text,
	"last_name" text,
	"birth_surname" text,
	"display_name" text NOT NULL,
	"gender" "gender" DEFAULT 'unknown' NOT NULL,
	"generation" integer NOT NULL,
	"branch" "family_branch" NOT NULL,
	"birth_date" text,
	"birth_year" integer,
	"birth_place" text,
	"death_date" text,
	"death_year" integer,
	"death_place" text,
	"burial_place" text,
	"grave_code" text,
	"occupation" text,
	"summary" text,
	"biography_md" text,
	"open_leads_md" text,
	"verification_status" "verification_status" DEFAULT 'verified' NOT NULL,
	"is_living" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "person_sources" (
	"person_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"claim" text,
	"excerpt" text,
	CONSTRAINT "person_sources_person_id_source_id_pk" PRIMARY KEY("person_id","source_id")
);
--> statement-breakpoint
CREATE TABLE "relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_person_id" uuid NOT NULL,
	"to_person_id" uuid NOT NULL,
	"type" "relationship_type" NOT NULL,
	"start_date" text,
	"place" text,
	"notes" text,
	"verification_status" "verification_status" DEFAULT 'verified' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"archive_code" text,
	"source_type" "source_type" DEFAULT 'other' NOT NULL,
	"url" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_sources" ADD CONSTRAINT "person_sources_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_sources" ADD CONSTRAINT "person_sources_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_from_person_id_people_id_fk" FOREIGN KEY ("from_person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_to_person_id_people_id_fk" FOREIGN KEY ("to_person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "people_slug_idx" ON "people" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "sources_slug_idx" ON "sources" USING btree ("slug");