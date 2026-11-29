# Credenciais vêm do perfil do AWS CLI (aws login). Nenhuma chave no código.
provider "aws" {
  region  = var.region
  profile = var.aws_profile

  default_tags {
    tags = {
      project = var.project
    }
  }
}
