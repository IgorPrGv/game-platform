variable "project" {
  type = string
}

variable "site_bucket" {
  type = object({
    name                        = string
    arn                         = string
    bucket_regional_domain_name = string
  })
}

variable "app_data_bucket" {
  type = object({
    name                        = string
    arn                         = string
    bucket_regional_domain_name = string
  })
}

variable "api_origin_domain" {
  description = "DNS público do Elastic IP da API (o CloudFront não aceita IP como origem)."
  type        = string
}

variable "origin_secret" {
  description = "Valor do cabeçalho x-origin-secret, conferido pela API."
  type        = string
  sensitive   = true
}

variable "cors_origins" {
  description = "Origens extras que enviam e baixam arquivos direto do S3, além do próprio CloudFront."
  type        = list(string)
}
