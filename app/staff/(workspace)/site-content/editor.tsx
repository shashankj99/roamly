"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { campaignKinds, contentUrl, type ContentGroup } from "./content-types";
import { publishContent, uploadSitePhoto, type SitePhoto } from "./actions";

type Entry = Record<string, string>;
export type Draft = { fields: Entry; itinerary: Entry[]; gallery: Entry[] };
const currencies = { NPR: "NPR (Nepalese rupees)", USD: "USD (US dollars)" };
const uploadTypes = "image/jpeg,image/png,image/webp";

function Field({ name, label, value, change, required = true, wide = false, type = "text", maxLength, options, hint }: {
  name: string; label: string; value: string; change: (value: string) => void;
  required?: boolean; wide?: boolean; type?: string; maxLength?: number;
  options?: Record<string, string>; hint?: string;
}) {
  const id = useId();
  const control = { id, name, value, required, "aria-labelledby": `${id}-label`, "aria-describedby": hint ? `${id}-hint` : undefined, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => change(event.target.value) };
  return <label className={`search-field${wide ? " cms-wide" : ""}`}>
    <span><span id={`${id}-label`}>{label}</span>{hint && <small id={`${id}-hint`} className="cms-hint">{hint}</small>}</span>
    {options ? <select {...control}>{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
      : type === "textarea" ? <textarea {...control} maxLength={maxLength} rows={4} />
      : <input {...control} type={type} maxLength={maxLength} min={type === "number" ? 1 : undefined} inputMode={name === "rate" ? "decimal" : undefined} />}
  </label>;
}

function PhotoPicker({ name, label, value, change, photos }: {
  name: string; label: string; value: string; change: (value: string) => void; photos: SitePhoto[];
}) {
  return <div className="cms-photo-picker">
    <Field name={name} label={label} value={value} change={change} options={Object.fromEntries([
      ["", "Select a photo"], ...photos.map(({ path, label }) => [path, label]),
    ])} />
    {value && <Image src={value} alt="" width={84} height={56} unoptimized />}
  </div>;
}

function PhotoUpload({ submit, pending, error, uploaded }: { submit: (form: FormData) => void; pending: boolean; error?: string; uploaded?: string }) {
  return <form className="cms-upload" action={submit}>
    <label className="search-field"><span>Choose a photo <small className="cms-hint">JPEG, PNG or WebP, up to 4 MB. Upload only images you can publish.</small></span>
      <input type="file" name="photo" accept={uploadTypes} required />
    </label>
    <button className="button button-outline" disabled={pending}>{pending ? "Uploading…" : "Upload photo"}</button>
    {error && <p className="enquiry-error cms-wide" role="alert">{error}</p>}
    {uploaded && <p className="cms-wide" role="status">{uploaded} added to the photo library.</p>}
  </form>;
}

export function PhotoLibraryUpload() {
  const [state, submit, pending] = useActionState(uploadSitePhoto, {});
  return <PhotoUpload submit={submit} pending={pending} error={state.error} uploaded={state.photo?.label} />;
}

export function ContentEditor({ group, slug, draft, photos }: {
  group: ContentGroup; slug: string | null; draft: Draft; photos: SitePhoto[];
}) {
  const [fields, setFields] = useState(draft.fields);
  const [itinerary, setItinerary] = useState(draft.itinerary);
  const [gallery, setGallery] = useState(draft.gallery);
  const [state, submit, pending] = useActionState(publishContent.bind(null, group, slug), {});
  const [photoState, upload, uploading] = useActionState(uploadSitePhoto, {});
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (state.error) errorRef.current?.focus(); }, [state]);
  const library = [...new Map([...photos, ...(photoState.uploaded ?? [])].map((item) => [item.path, item])).values()];
  const field = (name: string, label: string, config?: Partial<Omit<Parameters<typeof Field>[0], "name" | "label" | "value" | "change">>) =>
    <Field name={name} label={label} value={fields[name] ?? ""} change={(value) => setFields({ ...fields, [name]: value })} {...config} />;

  function rowField(rows: Entry[], setRows: (rows: Entry[]) => void, index: number, name: string) {
    return { name, value: rows[index][name] ?? "", change: (value: string) => setRows(rows.map((row, i) => i === index ? { ...row, [name]: value } : row)) };
  }

  return <>
    {group === "packages" && <details className="cms-add-photo staff-panel">
      <summary>Upload a package photo</summary>
      <PhotoUpload submit={upload} pending={uploading} error={photoState.error} uploaded={photoState.photo?.label} />
    </details>}
    <form className="cms-form" action={submit} aria-busy={pending}>
      {state.error && <p ref={errorRef} tabIndex={-1} className="enquiry-error" role="alert">{state.error}</p>}
      {group === "packages" && <>
        <fieldset className="staff-panel cms-fields">
          <legend>Package details</legend>
          {field("title", "Package name", { maxLength: 120 })}
          {field("place", "Destination", { maxLength: 120 })}
          {field("region", "Region", { options: { nepal: "Nepal", international: "International" } })}
          {field("style", "Trip style", { maxLength: 70, hint: "For example, trekking or city break." })}
          {field("days", "Duration in days", { type: "number" })}
          {field("price", "Starting price per traveller in whole USD", { type: "number" })}
          {field("nextDeparture", "Next departure (optional)", { type: "date", required: false })}
          {field("summary", "Overview", { type: "textarea", maxLength: 600, wide: true })}
        </fieldset>
        <fieldset className="staff-panel cms-fields">
          <legend>Photos</legend>
          <PhotoPicker name="image" label="Cover photo" value={fields.image ?? ""} change={(image) => setFields({ ...fields, image })} photos={library} />
          {field("imageAlt", "Cover photo description", { maxLength: 200, hint: "Briefly describe what is shown in the image." })}
          {gallery.map((_, index) => <div className="cms-row cms-wide" key={index}>
            <PhotoPicker {...rowField(gallery, setGallery, index, "galleryImage")} label={`Gallery photo ${index + 1}`} photos={library} />
            <Field {...rowField(gallery, setGallery, index, "galleryAlt")} label="Photo description" maxLength={200} />
            <button type="button" className="button button-outline" onClick={() => setGallery(gallery.filter((_, i) => i !== index))} aria-label={`Remove gallery photo ${index + 1}`}>Remove</button>
          </div>)}
          {gallery.length < 12 && <button type="button" className="button button-outline cms-add" onClick={() => setGallery([...gallery, {}])}>Add gallery photo</button>}
        </fieldset>
        <fieldset className="staff-panel cms-fields">
          <legend>Itinerary</legend>
          {itinerary.map((_, index) => <fieldset className="cms-fields cms-stop cms-wide" key={index}>
            <legend>{`Stop ${index + 1}`}</legend>
            <Field {...rowField(itinerary, setItinerary, index, "day")} label="Day or range" maxLength={45} hint="For example, Day 1 or Days 2–4." />
            <Field {...rowField(itinerary, setItinerary, index, "stop")} label="Stop title" maxLength={120} />
            <Field {...rowField(itinerary, setItinerary, index, "description")} label="Description" type="textarea" wide maxLength={1000} />
            {itinerary.length > 1 && <button type="button" className="button button-outline cms-add" onClick={() => setItinerary(itinerary.filter((_, i) => i !== index))} aria-label={`Remove stop ${index + 1}`}>Remove stop</button>}
          </fieldset>)}
          {itinerary.length < 120 && <button type="button" className="button button-outline cms-add" onClick={() => setItinerary([...itinerary, {}])}>Add itinerary stop</button>}
        </fieldset>
        <fieldset className="staff-panel cms-fields">
          <legend>What travellers should know</legend>
          {field("accommodation", "Accommodation", { type: "textarea", wide: true, maxLength: 800 })}
          {field("inclusions", "Included (optional)", { type: "textarea", required: false, hint: "Enter one item per line." })}
          {field("exclusions", "Excluded (optional)", { type: "textarea", required: false, hint: "Enter one item per line." })}
          {field("terms", "Booking terms", { type: "textarea", wide: true, maxLength: 2000 })}
        </fieldset>
      </>}
      {group === "rentalOffers" && <fieldset className="staff-panel cms-fields">
        <legend>Vehicle and pricing</legend>
        {field("vehicle", "Vehicle name", { maxLength: 120 })}
        {field("provider", "Rental operator", { maxLength: 120 })}
        {field("pickup", "Pickup location", { maxLength: 100 })}
        {field("dropoff", "Return location", { maxLength: 100 })}
        {field("seats", "Number of seats", { type: "number" })}
        {field("pricing", "Pricing method", { options: { fixed: "Daily rate", quote: "Rate on request" } })}
        {field("currency", "Currency", { options: currencies })}
        {fields.pricing === "fixed" && field("rate", "Daily rate", { hint: "Enter the price in rupees or dollars, as shown above." })}
        {field("terms", "Rental terms", { type: "textarea", wide: true, maxLength: 2000 })}
      </fieldset>}
      {group === "campaigns" && <fieldset className="staff-panel cms-fields">
        <legend>Website entry</legend>
        {field("kind", "Type", { options: campaignKinds })}
        {field("heading", fields.kind === "testimonial" ? "Traveller name" : "Heading", { maxLength: 120 })}
        {field("body", fields.kind === "testimonial" ? "Review" : "Message", { type: "textarea", wide: true, maxLength: 800 })}
        {fields.kind !== "testimonial" && <>
          {field("label", "Button text (optional)", { maxLength: 65, required: false })}
          {field("href", "Button destination (optional)", { maxLength: 180, required: false, hint: "For example, /packages or /contact." })}
        </>}
      </fieldset>}
      {group === "policies" && <fieldset className="staff-panel cms-fields">
        <legend>Policy text</legend>
        {field("body", "Text shown on the policy page", { type: "textarea", wide: true, maxLength: 30000, hint: "Leave a blank line between paragraphs." })}
      </fieldset>}
      {group !== "policies" && <fieldset className="staff-panel cms-fields">
        <legend>Visibility</legend>
        {field("visibility", "Show on the public website", { options: { hidden: "Hidden", published: "Published" } })}
        {group === "packages" && <label className="staff-booking-check">
          <input type="checkbox" name="featured" value="yes" checked={fields.featured === "yes"} onChange={(event) => setFields({ ...fields, featured: event.target.checked ? "yes" : "" })} />
          Feature this package on the homepage
        </label>}
      </fieldset>}
      <div className="cms-actions">
        <button type="submit" className="button button-primary" disabled={pending}>{pending ? "Saving…" : group === "policies" ? "Publish policy" : "Save changes"}</button>
        <Link href={contentUrl(group)} className="button button-outline">Cancel</Link>
      </div>
    </form>
  </>;
}
