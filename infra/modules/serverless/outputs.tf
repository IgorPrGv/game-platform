output "function_names" {
  description = "Nomes para invocação manual e métricas de monitoramento."
  value       = { for name, function in aws_lambda_function.this : name => function.function_name }
}
