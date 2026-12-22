import { sqliteTable, text, integer, primaryKey, real, index } from "drizzle-orm/sqlite-core";
export const properties=sqliteTable("properties",{
 id:text("id").primaryKey(), title:text("title").notNull(), type:text("type").notNull(), mode:text("mode").notNull(), district:text("district").notNull(), price:real("price").notNull(), beds:integer("beds").notNull().default(0), baths:integer("baths").notNull().default(0), area:text("area").notNull().default(""), description:text("description").notNull().default(""), photo:integer("photo").notNull().default(0), coverKey:text("cover_key").notNull().default(""), status:text("status").notNull().default("pending"), ownerName:text("owner_name").notNull().default(""), ownerContact:text("owner_contact").notNull().default(""), commission:real("commission").notNull().default(0), paid:integer("paid").notNull().default(0), createdAt:integer("created_at").notNull(), updatedAt:integer("updated_at").notNull()
},t=>[index("properties_status").on(t.status),index("properties_district").on(t.district)]);
export const leads=sqliteTable("leads",{
 id:text("id").primaryKey(), propertyId:text("property_id").notNull().default(""), name:text("name").notNull(), contact:text("contact").notNull(), mode:text("mode").notNull(), type:text("type").notNull(), district:text("district").notNull().default(""), budget:real("budget").notNull().default(0), notes:text("notes").notNull().default(""), status:text("status").notNull().default("new"), adminNotes:text("admin_notes").notNull().default(""), createdAt:integer("created_at").notNull(), updatedAt:integer("updated_at").notNull()
},t=>[index("leads_status").on(t.status)]);

export const documents=sqliteTable("estate_documents",{
 id:text("id").primaryKey(), propertyId:text("property_id").notNull().default(""), kind:text("kind").notNull(), title:text("title").notNull(), body:text("body").notNull(), dataHash:text("data_hash").notNull(), status:text("status").notNull().default("awaiting"), draftPdfKey:text("draft_pdf_key").notNull(), draftPdfHash:text("draft_pdf_hash").notNull(), signedPdfKey:text("signed_pdf_key").notNull().default(""), signedPdfHash:text("signed_pdf_hash").notNull().default(""), createdAt:integer("created_at").notNull(), completedAt:integer("completed_at").notNull().default(0)
},t=>[index("estate_documents_status").on(t.status),index("estate_documents_property").on(t.propertyId)]);
export const documentSigners=sqliteTable("estate_document_signers",{
 id:text("id").primaryKey(), documentId:text("document_id").notNull(), role:text("role").notNull(), expectedName:text("expected_name").notNull(), tokenHash:text("token_hash").notNull(), pinHash:text("pin_hash").notNull(), expiresAt:integer("expires_at").notNull(), attempts:integer("attempts").notNull().default(0), signedAt:integer("signed_at").notNull().default(0), signedName:text("signed_name").notNull().default(""), signatureKey:text("signature_key").notNull().default(""), signatureHash:text("signature_hash").notNull().default(""), consent:text("consent").notNull().default("")
},t=>[index("estate_signers_document").on(t.documentId),index("estate_signers_token").on(t.tokenHash)]);

export const storedFiles=sqliteTable("estate_files",{
 key:text("key").notNull(),part:integer("part").notNull(),contentType:text("content_type").notNull(),data:text("data").notNull()
},t=>[primaryKey({columns:[t.key,t.part]})]);

export const loginAttempts=sqliteTable("estate_login_attempts",{
 id:text("id").primaryKey(),attempts:integer("attempts").notNull(),windowStart:integer("window_start").notNull()
});

export const siteSettings=sqliteTable("estate_settings",{
 key:text("key").primaryKey(),value:text("value").notNull().default(""),updatedAt:integer("updated_at").notNull()
});
