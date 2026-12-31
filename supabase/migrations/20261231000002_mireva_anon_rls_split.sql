-- Split anon/authenticated public read policies so anon never invokes mireva_private.is_admin()
DROP POLICY IF EXISTS "mireva_catalogue_select" ON public.mireva_catalogue_items;
CREATE POLICY "mireva_catalogue_select_anon" ON public.mireva_catalogue_items
  FOR SELECT TO anon USING (is_published = true);
CREATE POLICY "mireva_catalogue_select_auth" ON public.mireva_catalogue_items
  FOR SELECT TO authenticated
  USING (
    is_published = true
    OR mireva_private.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mireva_sellers s
      WHERE s.id = seller_id AND s.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "mireva_articles_select" ON public.mireva_editorial_articles;
CREATE POLICY "mireva_articles_select_anon" ON public.mireva_editorial_articles
  FOR SELECT TO anon USING (is_published = true);
CREATE POLICY "mireva_articles_select_auth" ON public.mireva_editorial_articles
  FOR SELECT TO authenticated USING (is_published = true OR mireva_private.is_admin());

DROP POLICY IF EXISTS "mireva_feeds_select" ON public.mireva_content_feeds;
CREATE POLICY "mireva_feeds_select_anon" ON public.mireva_content_feeds
  FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "mireva_feeds_select_auth" ON public.mireva_content_feeds
  FOR SELECT TO authenticated USING (is_active = true OR mireva_private.is_admin());

DROP POLICY IF EXISTS "mireva_sellers_select" ON public.mireva_sellers;
CREATE POLICY "mireva_sellers_select_anon" ON public.mireva_sellers
  FOR SELECT TO anon USING (verification_status = 'approved');
CREATE POLICY "mireva_sellers_select_auth" ON public.mireva_sellers
  FOR SELECT TO authenticated
  USING (verification_status = 'approved' OR (SELECT auth.uid()) = user_id OR mireva_private.is_admin());
