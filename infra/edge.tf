module "edge" {
  source = "./modules/edge"

  project           = var.project
  site_bucket       = module.data.site_bucket
  app_data_bucket   = module.data.app_data_bucket
  api_origin_domain = module.data.api_public_dns
  origin_secret     = module.data.origin_secret
  cors_origins      = var.cors_origins
}

# O CORS do app-data precisa do endereço do CloudFront, criado depois do bucket.
moved {
  from = module.data.aws_s3_bucket_cors_configuration.app_data
  to   = module.edge.aws_s3_bucket_cors_configuration.app_data
}

output "site_url" {
  description = "Endereço do sistema."
  value       = "https://${module.edge.domain_name}"
}

output "cloudfront_distribution_id" {
  value = module.edge.distribution_id
}
