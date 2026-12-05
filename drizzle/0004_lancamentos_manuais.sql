CREATE TABLE `extrato_transacoes_novo` (
	`id` text PRIMARY KEY NOT NULL,
	`importacao_id` text,
	`data` text NOT NULL,
	`descricao_bruta` text NOT NULL,
	`valor` real NOT NULL,
	`fornecedor_id` text,
	`categoria_id` text,
	`subcategoria_id` text,
	`status` text DEFAULT 'pendente' NOT NULL,
	`origem_sugestao` text,
	`possivel_duplicado` integer DEFAULT false NOT NULL,
	`moeda_original` text,
	`valor_original` real,
	`cotacao_usada` real,
	`origem` text DEFAULT 'extrato' NOT NULL,
	`revisao` text,
	`lancado_em` text,
	FOREIGN KEY (`importacao_id`) REFERENCES `extrato_importacoes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`subcategoria_id`) REFERENCES `subcategorias`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `extrato_transacoes_novo` (`id`, `importacao_id`, `data`, `descricao_bruta`, `valor`, `fornecedor_id`, `categoria_id`, `subcategoria_id`, `status`, `origem_sugestao`, `possivel_duplicado`, `moeda_original`, `valor_original`, `cotacao_usada`, `origem`) SELECT `id`, `importacao_id`, `data`, `descricao_bruta`, `valor`, `fornecedor_id`, `categoria_id`, `subcategoria_id`, `status`, `origem_sugestao`, `possivel_duplicado`, `moeda_original`, `valor_original`, `cotacao_usada`, 'extrato' FROM `extrato_transacoes`;
--> statement-breakpoint
DROP TABLE `extrato_transacoes`;
--> statement-breakpoint
ALTER TABLE `extrato_transacoes_novo` RENAME TO `extrato_transacoes`;
--> statement-breakpoint
CREATE INDEX `extrato_transacoes_importacao_id_idx` ON `extrato_transacoes` (`importacao_id`);
--> statement-breakpoint
CREATE INDEX `extrato_transacoes_status_idx` ON `extrato_transacoes` (`status`);
--> statement-breakpoint
CREATE INDEX `extrato_transacoes_fornecedor_id_idx` ON `extrato_transacoes` (`fornecedor_id`);
--> statement-breakpoint
CREATE INDEX `extrato_transacoes_categoria_id_idx` ON `extrato_transacoes` (`categoria_id`);
