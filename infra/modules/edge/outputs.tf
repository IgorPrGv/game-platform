output "domain_name" {
  value = aws_cloudfront_distribution.this.domain_name
}

output "distribution_id" {
  description = "Para invalidar o cache depois de publicar o front."
  value       = aws_cloudfront_distribution.this.id
}
