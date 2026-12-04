variable "project" {
  description = "Prefixo dos nomes das funções e regras."
  type        = string
}

variable "packages_dir" {
  description = "Diretório local com offers-ingest.zip e media-processing.zip."
  type        = string
}

variable "app_data_bucket" {
  description = "Bucket da aplicação que recebe os uploads e o arquivo bruto de ofertas."
  type = object({
    name = string
    arn  = string
  })
}

variable "offers_table" {
  description = "Tabela DynamoDB das ofertas."
  type = object({
    name = string
    arn  = string
  })
}

variable "moderation_queue" {
  description = "Fila SQS de resultados lida pela API."
  type = object({
    url = string
    arn = string
  })
}

variable "processing_dlq_arn" {
  description = "ARN da DLQ de invocações assíncronas da Lambda de mídia."
  type        = string
}
