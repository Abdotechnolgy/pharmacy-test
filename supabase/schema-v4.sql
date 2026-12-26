-- ============================================================================
-- صيدلية الدكتور سالم أحمد فؤاد — Migration v4 (الروشتات، حسابات العملاء، والإشعارات)
-- ============================================================================
-- ملف إضافي وآمن بالكامل — لا يحذف ولا يعدّل أي بيانات قائمة.
-- طريقة التشغيل: Supabase Dashboard → SQL Editor → New query → الصق الكل → Run
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) حسابات العملاء (Customer Profiles) وربط الطلبات بحساب العميل
-- ----------------------------------------------------------------------------
create table if not exists customer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  address text not null default '',
  email text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customer_profiles_phone on customer_profiles (phone);

alter table orders add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists idx_orders_user_id on orders (user_id);

-- ----------------------------------------------------------------------------
-- 2) الروشتات الطبية (Prescriptions)
-- ----------------------------------------------------------------------------
create table if not exists prescriptions (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_address text not null default '',
  notes text not null default '',
  image_path text not null,
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'preparing', 'ready', 'completed', 'cancelled')),
  pharmacist_reply text not null default '',
  estimated_price numeric(10, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_prescriptions_user_id on prescriptions (user_id);
create index if not exists idx_prescriptions_phone on prescriptions (customer_phone);

-- ----------------------------------------------------------------------------
-- 3) توكنات إشعارات الموبايل (Expo Push Tokens)
-- ----------------------------------------------------------------------------
create table if not exists push_tokens (
  id bigint generated always as identity primary key,
  token text not null unique,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  user_id uuid references auth.users (id) on delete cascade,
  phone text not null default '',
  platform text not null default 'android',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_push_tokens_role on push_tokens (role);
create index if not exists idx_push_tokens_phone on push_tokens (phone);
create index if not exists idx_push_tokens_user_id on push_tokens (user_id);

-- ----------------------------------------------------------------------------
-- 4) تفعيل RLS (الوصول عبر Server Role Key فقط من مسارات الـ API المحمية)
-- ----------------------------------------------------------------------------
alter table customer_profiles enable row level security;
alter table prescriptions enable row level security;
alter table push_tokens enable row level security;

-- ----------------------------------------------------------------------------
-- 5) Bucket خاص للروشتات (public = false لحماية خصوصية صور الروشتات)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('prescriptions', 'prescriptions', false)
on conflict (id) do nothing;
