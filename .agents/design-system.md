# Roamly design system

Use this specification for the public travel site, customer account, and admin and agent/staff workspaces. It defines the first design direction. [Research and rationale](design-research.md).

## Visual direction

The public site should feel like a curated travel guide. Use destination photography, readable headings, and itinerary-led pages. Give each page one dominant action and choose sections that help the traveller make a decision. Use asymmetrical feature layouts where a destination story needs room, and consistent result rows or cards where offers need to be compared. Use real, licensed destination and vehicle imagery. Captions and meaningful alternative text should describe the place or vehicle.

The dashboard should feel like an agency workbench. Use the light green-grey canvas, white working surfaces, and subtle dividers. Give tables room to breathe and use one continuous surface for related work. Reserve strong colour for actions, focus, and status. Use spacing to group facts and actions inside cards. Reserve horizontal dividers for boundaries that need an explicit visual cue, such as adjacent table rows. Omit decorative badges, greeting banners, gradients, and repeated card grids when they add no working information.

## Foundations

| Token | Value | Use |
|---|---|---|
| Brand | `#087F58` | Primary action fill with white text |
| Brand hover / active | `#066A4A` / `#06553C` | Filled action states |
| Brand tint / dark green | `#ECF8F2` / `#066A4A` | Selected and positive states with a text label |
| Ink / secondary ink / muted ink | `#0F1F19` / `#34453E` / `#5F7169` | Titles, body text, and supporting text |
| Canvas / surface / muted surface | `#F3F7F5` / `#FFFFFF` / `#F6F9F8` | Workspace canvas, working surface, quiet inset |
| Divider / subtle border | `#E3EBE7` / `#CDDAD4` | Rules, panel edges, and secondary decoration |
| Control boundary / focus | `#5F7169` / `#066A4A` | Visible input boundary where needed and solid focus outline |
| Warning | `#8C4A05` on `#FFF6E8` | Requires attention |
| Information | `#234C9E` on `#EDF3FD` | In progress or informational |
| Danger | `#C8372C` with white for buttons, `#A3291F` on `#FDF0EE` for labels | Errors and destructive actions |

Palette and type follow Lekha. Roamly uses a darker boundary where a field outline identifies the control and adds a solid focus ring. White on brand green measures 5.02:1 and muted ink on canvas measures 4.80:1. Brand tint and status colours support the label.

- Use **Plus Jakarta Sans** for headings and **DM Sans** for body, controls, and tables. Use tabular numerals for prices, balances, and comparable metrics.
- Set public page titles to 32–56 px, section titles to 24–36 px, and public body to 16–18 px. Use 28–32 px for workspace titles, 18–20 px for section titles, and 14–16 px for table and form copy.
- Use a 4 px spacing grid. Preferred steps are 4, 8, 12, 16, 24, 32, 48, and 64 px. Use 8 px corners for compact items, 12 px for controls, and 16 px for substantial panels and images. Use pill shapes for short statuses and removable filters. Keep shadows subtle and reserve stronger elevation for menus and dialogs.
- Use 16 px mobile gutters and 24–32 px at wider widths. Cap public page content at approximately 1,280 px and keep reading columns near 70 characters. Workspace tables can use the available width. Change layout when controls or columns stop fitting comfortably.

## Shared components

| Component | Appearance and behaviour |
|---|---|
| Buttons | Use Lekha's 12 px corners, 44 px default height, 52 px for prominent public actions, and 36 px for compact desktop toolbar actions. Use solid green for primary, white with a border for secondary, quiet text for tertiary, and red for destructive confirmation. Keep the label visible while loading. Give icon-only buttons accessible names and expand compact controls for touch. |
| Inputs | Use a white surface, 12 px corners, 46 px default height, 16 px input text, and roughly 14 px horizontal padding. Use a visible label above the field. Put hints and errors below and associate them with the field. Keep user input on validation errors. Define normal, hover, focused, disabled, read-only, and invalid states. |
| Search and filters | Pair searchable location fields with clearly labelled date and traveller controls. Preserve active filters on returning from a detail page. Show active filters, a clear action, and a useful recovery path when no results match. Use a filter drawer on narrow screens when the controls exceed available space. |
| Status and feedback | Use text labels and restrained semantic colour. Use inline errors for repairable issues and page-level feedback for blocking failures. Announce submission results and provide retry, acknowledgement, or a next step. |
| Tables and detail views | Include a dedicated row link, clearly labelled sortable headers, right-aligned amounts, and explicit date and currency formatting. Keep booking and payment status in distinct columns. Move secondary fields into the record view on mobile while preserving the primary task. |
| Dialogs and drawers | Keep temporary tasks close to their source. Give dialogs an accessible title, contain keyboard focus while modal, and return focus to the trigger when closed. Give longer forms and record histories a dedicated page. |

## Public website and account

1. **Homepage.** Pair a single destination-led hero with package search. Follow with featured trips and destination stories, then agency services, testimonials, and contact or enquiry options. Present promotions when they have meaningful terms. Keep the header and WhatsApp entry easy to find.
2. **Package results and detail.** Show destination, duration, price with currency and pricing basis, and departure information consistently across results. Lead detail pages with title, gallery, key facts, and the action. Follow with day-by-day itinerary, accommodation, inclusions, exclusions, and terms. Put the offer summary beside the itinerary on wide screens and place it in the reading flow on mobile. Any sticky action must leave focused content visible.
3. **Vehicle rentals.** Start with pickup location and date/time and return location and date/time. Add vehicle type or capacity filters when the listings support them. Show provider identity, seating, rate basis, known fees or deposits, pickup terms, and what availability means. Two providers offering the same vehicle model may have separate rows. Use **Request this vehicle** when availability is unverified. After submission, give the traveller a reference and explain what happens next.
4. **Enquiry and customer account.** Ask for contact and trip details at the enquiry stage. Collect passenger details and documents where the workflow requires them. In the account, lead with the upcoming trip or rental and the customer's next action, with payment history, invoices, vouchers, and documents accessible from the relevant record. Distinguish a submitted request from a confirmed trip in the status text.

## Operations workspace

- Group sidebar destinations by day-to-day work, catalogue and providers, and business administration. Filter navigation and records by the user's role and assignments. On mobile, replace the persistent sidebar with accessible navigation and prioritize quick follow-up actions.
- Give the dashboard a page title, date range, and a primary **Create booking** action for authorized users. Start with pending enquiries, upcoming departures and pickups, pending payments, and outstanding balances. Link count and balance summaries to the relevant filtered records. Surface recent bookings and enquiries directly below.
- Include total bookings, confirmed bookings, total customers, total revenue, monthly sales, and agent performance in the dashboard's reporting section. Label the period, currency, and metric definitions. Reconcile what counts as revenue before exposing it. Give charts readable units and a text or table equivalent.
- Put customer, service or provider, travel date, owner, booking stage, and payment status in the operational list where relevant. The detail view should show the current action, quote or booking summary, payment information, travellers, documents, notes, and status history. Use separate status labels for payment, booking, and rental provider verification where each matters.

## Design review before implementation

Review the homepage, package detail, rental search and detail, customer trip view, admin dashboard, and one booking detail at mobile and desktop widths. Include loading, empty, error, success, and pending confirmation with realistic trip names, provider rates, and balances. Walk through three tasks from start to finish: requesting a package, requesting a rental, and finding an enquiry and recording a payment as staff. Verify keyboard navigation, focus visibility, accessible names, colour contrast, and touch targets. Aim for WCAG 2.2 AA, including at least 4.5:1 for normal text and 3:1 where contrast is required for identifying controls and states. Use 44 px touch targets as the product default. [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
