-- Run this once in your Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text default '',
  tools text default '',
  description text default '',
  media_url text default '',
  media_type text default 'image' check (media_type in ('image','video')),
  featured boolean default false,
  sort_order integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.projects enable row level security;

drop policy if exists "Public can view projects" on public.projects;
create policy "Public can view projects"
on public.projects for select
to anon, authenticated
using (true);

drop policy if exists "Authenticated users can insert projects" on public.projects;
create policy "Authenticated users can insert projects"
on public.projects for insert
to authenticated
with check (true);

drop policy if exists "Authenticated users can update projects" on public.projects;
create policy "Authenticated users can update projects"
on public.projects for update
to authenticated
using (true)
with check (true);

drop policy if exists "Authenticated users can delete projects" on public.projects;
create policy "Authenticated users can delete projects"
on public.projects for delete
to authenticated
using (true);

-- Create a public storage bucket for portfolio media.
insert into storage.buckets (id, name, public)
values ('portfolio-media', 'portfolio-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view portfolio media" on storage.objects;
create policy "Public can view portfolio media"
on storage.objects for select
to public
using (bucket_id = 'portfolio-media');

drop policy if exists "Authenticated users can upload portfolio media" on storage.objects;
create policy "Authenticated users can upload portfolio media"
on storage.objects for insert
to authenticated
with check (bucket_id = 'portfolio-media');

drop policy if exists "Authenticated users can update portfolio media" on storage.objects;
create policy "Authenticated users can update portfolio media"
on storage.objects for update
to authenticated
using (bucket_id = 'portfolio-media');

drop policy if exists "Authenticated users can delete portfolio media" on storage.objects;
create policy "Authenticated users can delete portfolio media"
on storage.objects for delete
to authenticated
using (bucket_id = 'portfolio-media');

-- Allow the public viewer to receive live project-change events.
do $$
begin
  alter publication supabase_realtime add table public.projects;
exception
  when duplicate_object then null;
end $$;
