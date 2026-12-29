-- Só com os nomes que aparecem no design. Antes do lançamento, completar com a lista
-- oficial de províncias e municípios (a divisão administrativa de Angola mudou em 2025).
insert into provinces (id, name) values (1,'Luanda'), (2,'Icolo e Bengo'), (3,'Bengo'), (4,'Cuanza Norte');
insert into municipalities (id, province_id, name) values
  (101,1,'Viana'), (102,1,'Cacuaco'), (103,1,'Belas'), (104,1,'Talatona'), (105,1,'Kilamba Kiaxi'),
  (201,2,'Catete');
insert into categories (id, slug, name, image_path, sort) values
  (1,'legumes','Legumes','/categorias/legumes.jpg',1),
  (2,'frutas','Frutas','/categorias/frutas.jpg',2),
  (3,'verduras','Verduras','/categorias/verduras.jpg',3),
  (4,'ovos','Ovos','/categorias/ovos.jpg',4),
  (5,'frutos-vermelhos','Frutos vermelhos','/categorias/frutos-vermelhos.jpg',5),
  (6,'graos','Grãos',null,6);
