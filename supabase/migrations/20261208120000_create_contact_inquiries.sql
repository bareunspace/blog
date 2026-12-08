-- Contact form inquiries received directly (replaces FormSubmit as the primary channel).
create table if not exists public.contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) between 3 and 200),
  phone text check (phone is null or char_length(phone) <= 40),
  inquiry_type text not null check (char_length(inquiry_type) <= 40),
  message text not null check (char_length(message) between 1 and 5000),
  branch_slug text check (branch_slug is null or char_length(branch_slug) <= 60),
  source_path text check (source_path is null or char_length(source_path) <= 200),
  privacy_consent boolean not null check (privacy_consent),
  privacy_consent_at timestamptz not null default now(),
  client_hash text,
  notify_status text not null default 'pending' check (notify_status in ('pending', 'sent', 'failed', 'skipped')),
  notify_error text,
  status text not null default 'new' check (status in ('new', 'answered', 'closed'))
);

comment on table public.contact_inquiries is 'Website contact form inquiries. Personal data: delete after the inquiry and follow-up are complete (see privacy policy).';
comment on column public.contact_inquiries.client_hash is 'SHA-256 of client IP + server salt, used only for rate limiting.';

create index if not exists contact_inquiries_created_at_idx on public.contact_inquiries (created_at desc);
create index if not exists contact_inquiries_client_hash_created_idx on public.contact_inquiries (client_hash, created_at desc);

-- No public policies: only the service role (Edge Function) can read or write.
alter table public.contact_inquiries enable row level security;
revoke all on public.contact_inquiries from anon, authenticated;
