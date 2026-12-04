output "instance_ids" {
  description = "Para o script de ligar o ambiente e os comandos por SSM."
  value = {
    api   = aws_instance.api.id
    mongo = aws_instance.mongo.id
  }
}

output "api_log_group" {
  value = aws_cloudwatch_log_group.api.name
}
