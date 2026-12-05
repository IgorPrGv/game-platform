variable "region" {
  description = "Região da AWS."
  type        = string
  default     = "us-east-1"
}

variable "aws_profile" {
  description = "Perfil do AWS CLI usado na implantação."
  type        = string
  default     = "game-platform"
}

variable "project" {
  description = "Prefixo dos nomes e valor da etiqueta project."
  type        = string
  default     = "plataforma"
}

variable "enable_nat" {
  description = "Liga o NAT Gateway, só durante a instalação ou a manutenção do MongoDB."
  type        = bool
  default     = false
}

variable "cors_origins" {
  description = "Origens que podem enviar e baixar arquivos direto do S3, além do endereço do CloudFront."
  type        = list(string)
  default     = ["http://localhost:5173"]
}
