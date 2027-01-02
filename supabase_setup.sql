-- Enable PostGIS for fast geospatial radius queries
create extension if not exists postgis;

-- Valuations table scoped to authenticated users
create table if not exists public.valuations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  client_name text not null,
  location text not null,
  rate_per_cent numeric not null,
  year integer not null,
  land_type text not null,
  survey_number text not null,
  valuer_name text not null,
  notes text not null default '',
  lat double precision not null,
  lng double precision not null,
  geog geography(Point, 4326) generated always as (
    st_setsrid(st_makepoint(lng, lat), 4326)::geography
  ) stored,
  report_url text,
  report_filename text,
  created_at timestamptz not null default now()
);

-- Ensure user_id and category columns exist if table was created earlier
alter table public.valuations
  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table public.valuations
  add column if not exists category text not null default 'direct';

alter table public.valuations
  add column if not exists custom_category_label text;

alter table public.valuations
  add column if not exists custom_category_color text;

alter table public.valuations
  add column if not exists value_unit text not null default 'cent';

alter table public.valuations
  add column if not exists site_value numeric;

-- Ensure authenticated role has table privileges
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.valuations to authenticated;

-- Indexes for user ownership and spatial radius lookups (1 km, 2 km, 5 km)
create index if not exists valuations_user_id_idx
  on public.valuations (user_id);

create index if not exists valuations_geog_idx
  on public.valuations
  using gist (geog);

-- Row Level Security scoped to auth.uid() (idempotent)
alter table public.valuations enable row level security;

drop policy if exists "Allow public read valuations" on public.valuations;
drop policy if exists "Allow public insert valuations" on public.valuations;
drop policy if exists "Allow public delete valuations" on public.valuations;
drop policy if exists "Users can read own valuations" on public.valuations;
drop policy if exists "Users can insert own valuations" on public.valuations;
drop policy if exists "Users can update own valuations" on public.valuations;
drop policy if exists "Users can delete own valuations" on public.valuations;

create policy "Users can read own valuations"
  on public.valuations for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own valuations"
  on public.valuations for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own valuations"
  on public.valuations for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own valuations"
  on public.valuations for delete
  to authenticated
  using (auth.uid() = user_id);

-- Storage bucket for uploaded PDF/image valuation reports (idempotent)
insert into storage.buckets (id, name, public)
values ('reports', 'reports', false)
on conflict (id) do nothing;

drop policy if exists "Allow public read reports" on storage.objects;
drop policy if exists "Allow public upload reports" on storage.objects;
drop policy if exists "Authenticated users can read reports" on storage.objects;
drop policy if exists "Authenticated users can upload reports" on storage.objects;
drop policy if exists "Authenticated users can update own reports" on storage.objects;
drop policy if exists "Authenticated users can delete own reports" on storage.objects;

create policy "Authenticated users can read reports"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'reports');

create policy "Authenticated users can upload reports"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'reports');

create policy "Authenticated users can update own reports"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'reports' and auth.uid() = owner);

create policy "Authenticated users can delete own reports"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'reports' and auth.uid() = owner);
