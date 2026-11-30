import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { Suspense } from "react";
import { submitContact } from "@/app/_data/public-intake";
import { SubmissionForm } from "./submission-form";
import { contactTopics, type ContactTopic } from "./site-content";

export function ContactForm({ topic = "general", id }: { topic?: ContactTopic; id: string }) {
  return <Suspense fallback={<p role="status">Loading enquiry form…</p>}><ContactFields id={id} topic={topic} /></Suspense>;
}

async function ContactFields({ id, topic }: { id: string; topic: ContactTopic }) {
  await connection();
  return (
    <SubmissionForm
      id={id} action={submitContact} label="Send enquiry" hidden={{ submissionId: randomUUID() }}
      fields={[
        { name: "topic", label: "What can we help with?", options: Object.entries(contactTopics).map(([value, label]) => ({ value, label })), initial: topic },
        { name: "name", label: "Full name", required: true, limit: 120 },
        { name: "email", label: "Email address", kind: "email", required: true, limit: 254 },
        { name: "message", label: "Travel plans or question", kind: "textarea", required: true, limit: 2000 },
      ]}
    />
  );
}
