variable "project" {
  type = string
}

variable "region" {
  type = string
}

variable "instance_type" {
  description = "Tipo das duas instâncias."
  type        = string
  default     = "t3.small"
}

variable "subnet_ids" {
  description = "Sub-redes por nome, como saem do módulo network."
  type        = map(string)
}

variable "security_group_ids" {
  description = "Grupos de segurança api e mongo."
  type = object({
    api   = string
    mongo = string
  })
}

variable "mongo_private_ip" {
  description = "IP privado fixo do MongoDB, dentro de private-a."
  type        = string
  default     = "10.0.11.10"
}

variable "mongo_volume_gb" {
  type    = number
  default = 20
}

variable "mongo_image" {
  description = "Mesma versão do docker-compose.yml."
  type        = string
  default     = "mongo:8.0.38"
}

variable "api_eip_allocation_id" {
  type = string
}

variable "api_image_tag" {
  description = "Etiqueta da imagem da API no ECR usada na partida."
  type        = string
  default     = "latest"
}

variable "ecr_repository_url" {
  type = string
}

variable "app_data_bucket" {
  type = object({
    name = string
    arn  = string
  })
}

variable "offers_table" {
  type = object({
    name = string
    arn  = string
  })
}

variable "moderation_queue" {
  type = object({
    url = string
    arn = string
  })
}

variable "secret_parameter_names" {
  description = "Nomes no SSM de jwt-secret, mongo-password e origin-secret."
  type        = map(string)
}
