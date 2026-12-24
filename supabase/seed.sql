insert into public.menus(name,description,price,category,image_url,variants,created_at) values
('Kopi Susu Aren','Espresso, susu, gula aren',22000,'Coffee','/0.webp','[{"group":"Penyajian","options":[{"label":"Hot","extra_price":0},{"label":"Ice","extra_price":2000}]}]',now()+interval '0 seconds'),
('Cappuccino','Espresso dan foam susu',25000,'Coffee','/1.webp','[{"group":"Penyajian","options":[{"label":"Hot","extra_price":0},{"label":"Ice","extra_price":2000}]}]',now()+interval '1 seconds'),
('Americano','Espresso dan air mineral',18000,'Coffee','/2.webp',null,now()+interval '2 seconds'),
('Matcha Latte','Matcha Jepang dan susu',26000,'Non-Coffee','/3.webp',null,now()+interval '3 seconds'),
('Chocolate','Cokelat hitam dan susu',24000,'Non-Coffee','/4.webp',null,now()+interval '4 seconds'),
('Peach Tea','Teh persik segar',20000,'Non-Coffee','/5.webp',null,now()+interval '5 seconds'),
('Nasi Goreng','Telur, acar, kerupuk',32000,'Makanan','/6.webp',null,now()+interval '6 seconds'),
('Butter Croissant','Pastry mentega renyah',21000,'Snack','/7.webp',null,now()+interval '7 seconds'),
('French Fries','Kentang goreng dan saus',18000,'Snack','/8.webp',null,now()+interval '8 seconds');
