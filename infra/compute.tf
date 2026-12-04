variable "api_image_tag" {
  description = "Etiqueta da imagem da API no ECR usada na partida da instância."
  type        = string
  default     = "latest"
}

module "compute" {
  source = "./modules/compute"

  project                = var.project
  region                 = var.region
  subnet_ids             = module.network.subnet_ids
  security_group_ids     = module.network.security_group_ids
  api_eip_allocation_id  = module.data.api_eip_allocation_id
  api_image_tag          = var.api_image_tag
  ecr_repository_url     = module.data.ecr_repository_url
  app_data_bucket        = module.data.app_data_bucket
  offers_table           = module.data.offers_table
  moderation_queue       = module.data.moderation_queue
  secret_parameter_names = module.data.secret_parameter_names
}

output "instance_ids" {
  value = module.compute.instance_ids
}
