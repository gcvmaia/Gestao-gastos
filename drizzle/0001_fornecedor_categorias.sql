CREATE TABLE `fornecedor_categorias` (
	`id` text PRIMARY KEY NOT NULL,
	`fornecedor_id` text NOT NULL,
	`categoria_id` text NOT NULL,
	`subcategoria_id` text NOT NULL,
	FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subcategoria_id`) REFERENCES `subcategorias`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `fornecedor_categorias_fornecedor_id_idx` ON `fornecedor_categorias` (`fornecedor_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `fornecedor_categorias_fornecedor_subcategoria_idx` ON `fornecedor_categorias` (`fornecedor_id`,`subcategoria_id`);
--> statement-breakpoint
INSERT INTO `fornecedor_categorias` (`id`, `fornecedor_id`, `categoria_id`, `subcategoria_id`) SELECT lower(hex(randomblob(16))), `id`, `categoria_id`, `subcategoria_id` FROM `fornecedores` WHERE `categoria_id` IS NOT NULL AND `subcategoria_id` IS NOT NULL;
