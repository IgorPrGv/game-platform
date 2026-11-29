output "vpc_id" {
  value = aws_vpc.this.id
}

output "subnet_ids" {
  description = "Por nome: public-a, public-b, private-a."
  value       = { for name, subnet in aws_subnet.this : name => subnet.id }
}

output "security_group_ids" {
  value = {
    api   = aws_security_group.api.id
    mongo = aws_security_group.mongo.id
  }
}
