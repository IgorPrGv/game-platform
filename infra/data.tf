module "data" {
  source = "./modules/data"

  project      = var.project
  cors_origins = var.cors_origins
}

output "api_public_ip" {
  description = "Elastic IP da API."
  value       = module.data.api_public_ip
}

output "site_bucket" {
  value = module.data.site_bucket.name
}

output "app_data_bucket" {
  value = module.data.app_data_bucket.name
}

output "offers_table" {
  value = module.data.offers_table.name
}

output "moderation_queue_url" {
  value = module.data.moderation_queue.url
}

output "ecr_repository_url" {
  value = module.data.ecr_repository_url
}
