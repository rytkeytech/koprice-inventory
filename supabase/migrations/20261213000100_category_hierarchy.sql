-- Keep each product's existing category_id. Names remain unique for Excel imports.
alter table public.categories add column parent_id uuid references public.categories(id);
create index categories_parent_idx on public.categories(parent_id);

-- Only the owner can insert via RLS. Parentage cannot be edited by the app.
grant insert (parent_id) on public.categories to authenticated;

with roots(name, position) as (values
  ('Beverages', 10),
  ('Alcoholic Drinks', 20),
  ('Groceries', 30),
  ('Cooking Essentials', 40),
  ('Breakfast Foods', 50),
  ('Dairy & Eggs', 60),
  ('Bread & Bakery', 70),
  ('Snacks & Confectionery', 80),
  ('Canned Foods', 90),
  ('Fresh Fruit & Vegetables', 100),
  ('Frozen Foods', 110),
  ('Toiletries & Personal Care', 120),
  ('Baby Care', 130),
  ('Household & Cleaning', 140),
  ('General Merchandise', 150)
)
insert into public.categories(name, sort_order)
select name, position from roots
on conflict (lower(name)) do update set sort_order = excluded.sort_order;

with children(parent_name, name, position) as (values
  ('Beverages', 'Water', 10),
  ('Beverages', 'Soft Drinks & Juices', 20),
  ('Beverages', 'Energy & Malt Drinks', 30),
  ('Alcoholic Drinks', 'Beer', 10),
  ('Alcoholic Drinks', 'Wine', 20),
  ('Alcoholic Drinks', 'Spirits', 30),
  ('Groceries', 'Rice, Grains & Beans', 10),
  ('Groceries', 'Gari, Flour & Baking', 20),
  ('Groceries', 'Pasta & Noodles', 30),
  ('Cooking Essentials', 'Cooking Oil & Fats', 10),
  ('Cooking Essentials', 'Spices, Sauces & Seasonings', 20),
  ('Cooking Essentials', 'Sugar, Salt & Sweeteners', 30),
  ('Breakfast Foods', 'Tea, Coffee & Cocoa', 10),
  ('Breakfast Foods', 'Breakfast Cereals & Spreads', 20),
  ('Dairy & Eggs', 'Milk & Dairy', 10),
  ('Dairy & Eggs', 'Eggs', 20),
  ('Bread & Bakery', 'Bread', 10),
  ('Bread & Bakery', 'Cakes & Pastries', 20),
  ('Snacks & Confectionery', 'Snacks & Biscuits', 10),
  ('Snacks & Confectionery', 'Sweets & Chocolates', 20),
  ('Canned Foods', 'Canned Fish', 10),
  ('Canned Foods', 'Canned Meat', 20),
  ('Canned Foods', 'Canned Vegetables', 30),
  ('Canned Foods', 'Tomato Paste', 40),
  ('Fresh Fruit & Vegetables', 'Fruit', 10),
  ('Fresh Fruit & Vegetables', 'Vegetables', 20),
  ('Frozen Foods', 'Frozen Fish', 10),
  ('Frozen Foods', 'Frozen Meat & Poultry', 20),
  ('Frozen Foods', 'Ice Cream', 30),
  ('Toiletries & Personal Care', 'Soap & Body Wash', 10),
  ('Toiletries & Personal Care', 'Oral Care', 20),
  ('Toiletries & Personal Care', 'Hair Care', 30),
  ('Toiletries & Personal Care', 'Sanitary Products', 40),
  ('Baby Care', 'Diapers', 10),
  ('Baby Care', 'Baby Wipes', 20),
  ('Baby Care', 'Baby Food', 30),
  ('Household & Cleaning', 'Laundry & Cleaning', 10),
  ('Household & Cleaning', 'Household Essentials', 20),
  ('Household & Cleaning', 'Tissue & Paper Towels', 30),
  ('General Merchandise', 'Polythene & Packaging', 10),
  ('General Merchandise', 'Batteries', 20),
  ('General Merchandise', 'Stationery', 30),
  ('General Merchandise', 'Disposable Tableware', 40)
)
insert into public.categories(parent_id, name, sort_order)
select p.id, children.name, children.position
from children join public.categories p on lower(p.name) = lower(children.parent_name)
on conflict (lower(name)) do update
set parent_id = excluded.parent_id, sort_order = excluded.sort_order;

-- Map additional labels shipped with the original install, if present.
update public.categories c set parent_id = p.id
from public.categories p, (values
  ('Provisions', 'Groceries'), ('Toiletries & Soaps', 'Toiletries & Personal Care'),
  ('Detergents', 'Household & Cleaning'), ('Household', 'Household & Cleaning')
) as old(child, parent)
where lower(c.name) = lower(old.child) and p.name = old.parent;

create function public.check_category_parent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.parent_id is not null and (
    new.parent_id = new.id
    or not exists (select 1 from public.categories where id = new.parent_id and parent_id is null)
    or exists (select 1 from public.categories where parent_id = new.id)
  ) then
    raise exception 'Choose a main category as the parent';
  end if;
  return new;
end;
$$;

create trigger categories_check_parent before insert or update of parent_id on public.categories
for each row execute function public.check_category_parent();
