variable "lambda_packages_dir" {
  description = "Diretório dos ZIPs de Lambda, relativo ao diretório infra/ ou absoluto."
  type        = string
  default     = "../functions/dist/lambda"
}

module "serverless" {
  source = "./modules/serverless"

  project            = var.project
  packages_dir       = abspath(var.lambda_packages_dir)
  app_data_bucket    = module.data.app_data_bucket
  offers_table       = module.data.offers_table
  moderation_queue   = module.data.moderation_queue
  processing_dlq_arn = module.data.processing_dlq_arn
}

output "lambda_function_names" {
  value = module.serverless.function_names
}
