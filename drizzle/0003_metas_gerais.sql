CREATE TABLE `metas_novo` (
	`id` text PRIMARY KEY NOT NULL,
	`tipo` text DEFAULT 'gasto' NOT NULL,
	`categoria_id` text,
	`subcategoria_id` text,
	`valor` real NOT NULL,
	`periodo` text DEFAULT 'mensal' NOT NULL,
	`data_inicio` text,
	`data_fim` text,
	`nome` text,
	FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subcategoria_id`) REFERENCES `subcategorias`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `metas_novo` (`id`, `tipo`, `categoria_id`, `subcategoria_id`, `valor`, `periodo`) SELECT `id`, 'gasto', `categoria_id`, `subcategoria_id`, `valor_mensal`, 'mensal' FROM `metas`;
--> statement-breakpoint
DROP TABLE `metas`;
--> statement-breakpoint
ALTER TABLE `metas_novo` RENAME TO `metas`;
--> statement-breakpoint
CREATE INDEX `metas_categoria_id_idx` ON `metas` (`categoria_id`);
