output "site_bucket" {
  value = {
    name                        = aws_s3_bucket.this["site"].bucket
    arn                         = aws_s3_bucket.this["site"].arn
    bucket_regional_domain_name = aws_s3_bucket.this["site"].bucket_regional_domain_name
  }
}

output "app_data_bucket" {
  value = {
    name                        = aws_s3_bucket.this["app-data"].bucket
    arn                         = aws_s3_bucket.this["app-data"].arn
    bucket_regional_domain_name = aws_s3_bucket.this["app-data"].bucket_regional_domain_name
  }
}

output "offers_table" {
  value = {
    name = aws_dynamodb_table.offers.name
    arn  = aws_dynamodb_table.offers.arn
  }
}

output "moderation_queue" {
  value = {
    url = aws_sqs_queue.moderation.url
    arn = aws_sqs_queue.moderation.arn
  }
}

output "moderation_dlq_arn" {
  value = aws_sqs_queue.moderation_dlq.arn
}

output "processing_dlq_arn" {
  value = aws_sqs_queue.processing_dlq.arn
}

output "secret_parameter_names" {
  value = { for key, parameter in aws_ssm_parameter.secret : key => parameter.name }
}

output "origin_secret" {
  description = "Cabeçalho que o CloudFront injeta nas requisições à API."
  value       = random_password.secret["origin-secret"].result
  sensitive   = true
}

output "ecr_repository_url" {
  value = aws_ecr_repository.api.repository_url
}

output "api_eip_allocation_id" {
  value = aws_eip.api.allocation_id
}

output "api_public_ip" {
  value = aws_eip.api.public_ip
}

output "api_public_dns" {
  value = aws_eip.api.public_dns
}
