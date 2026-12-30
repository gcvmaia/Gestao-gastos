CREATE TABLE `cartoes` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`tipo` text DEFAULT 'credito' NOT NULL,
	`criado_em` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `fornecedor_cartoes` (
	`id` text PRIMARY KEY NOT NULL,
	`fornecedor_id` text NOT NULL,
	`cartao_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fornecedor_cartoes_par_idx` ON `fornecedor_cartoes` (`fornecedor_id`,`cartao_id`);
--> statement-breakpoint
CREATE TABLE `recorrencias` (
	`id` text PRIMARY KEY NOT NULL,
	`tipo` text NOT NULL,
	`fornecedor_id` text,
	`fornecedor_nome` text NOT NULL,
	`categoria_id` text,
	`subcategoria_id` text,
	`cartao_id` text,
	`valor` real NOT NULL,
	`meses` integer,
	`primeira_data` text NOT NULL,
	`geradas` integer DEFAULT 0 NOT NULL,
	`criado_em` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `extrato_transacoes` ADD `cartao_id` text;
--> statement-breakpoint
ALTER TABLE `extrato_transacoes` ADD `recorrencia_id` text;
--> statement-breakpoint
ALTER TABLE `extrato_transacoes` ADD `parcela_numero` integer;
--> statement-breakpoint
CREATE UNIQUE INDEX `extrato_transacoes_recorrencia_idx` ON `extrato_transacoes` (`recorrencia_id`,`parcela_numero`);
--> statement-breakpoint
DELETE FROM `desfazer`;
