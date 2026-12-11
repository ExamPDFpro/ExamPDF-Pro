-- Recovered from production Supabase migration history.
-- version: 20261209015601
-- name: 042_production_seed_cleanup_and_category_seo

update public.orders o set is_test=true from public.profiles p where p.id=o.user_id and p.role in('admin','subadmin') and not o.is_test;
update public.payments p set status='rejected',reviewed_at=coalesce(reviewed_at,now()) from public.orders o where o.id=p.order_id and o.is_test and p.status='pending';
update public.orders set status='cancelled' where is_test and status not in('approved','refunded','cancelled');
update public.pdf_products p set is_demo=true where p.deleted_at is null and not exists(select 1 from public.pdf_secure_files f where f.product_id=p.id);
update public.exam_categories set sort_order=case slug
 when 'wbcs' then 1 when 'wb-police' then 2 when 'wb-icds-supervisor' then 3 when 'kolkata-police' then 4
 when 'wbpsc' then 5 when 'wbssc' then 6 when 'wb-primary-tet' then 7 when 'wb-upper-primary-tet' then 8
 when 'wb-slst' then 9 when 'wbpsc-clerkship' then 10 when 'wbpsc-miscellaneous' then 11
 when 'wb-group-c-d' then 12 when 'wb-food-si' then 13 when 'wb-excise' then 14
 when 'other-west-bengal-exams' then 15 when 'upsc' then 16 when 'ssc-all-india' then 17
 when 'railway-all-india' then 18 when 'banking' then 19 when 'defence' then 20 when 'other-all-india-exams' then 21 else sort_order end
where slug in('wbcs','wb-police','wb-icds-supervisor','kolkata-police','wbpsc','wbssc','wb-primary-tet','wb-upper-primary-tet','wb-slst','wbpsc-clerkship','wbpsc-miscellaneous','wb-group-c-d','wb-food-si','wb-excise','other-west-bengal-exams','upsc','ssc-all-india','railway-all-india','banking','defence','other-all-india-exams');
update public.exam_categories set
 description=coalesce(nullif(description,''),'Exam preparation resources, PDF books, practice sets and previous year papers for '||name||'.'),
 seo_title=coalesce(nullif(seo_title,''),left(name||' PDF Books, Previous Papers & Mock Tests | ExamPDF Pro',120)),
 seo_description=coalesce(nullif(seo_description,''),left('Find '||name||' exam preparation PDFs, previous year question papers, practice sets and study material in Bengali and English on ExamPDF Pro.',300));
update public.pdf_products set
 seo_title=coalesce(nullif(seo_title,''),left(title||' PDF eBook | ExamPDF Pro',120)),
 seo_description=coalesce(nullif(seo_description,''),left(regexp_replace(coalesce(description,title,'Exam preparation PDF book.'),'\s+',' ','g'),300))
where deleted_at is null;
