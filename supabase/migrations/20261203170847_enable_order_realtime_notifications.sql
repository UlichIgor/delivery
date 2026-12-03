-- Enable live order insert/update events for the authenticated Feast Sushi admin dashboard.
alter publication supabase_realtime add table public.orders;
