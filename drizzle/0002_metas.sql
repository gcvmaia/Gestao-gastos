CREATE TABLE `metas` (
	`id` text PRIMARY KEY NOT NULL,
	`categoria_id` text NOT NULL,
	`subcategoria_id` text,
	`valor_mensal` real NOT NULL,
	FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subcategoria_id`) REFERENCES `subcategorias`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `metas_categoria_id_idx` ON `metas` (`categoria_id`);
