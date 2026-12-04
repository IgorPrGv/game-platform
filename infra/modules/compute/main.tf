# Amazon Linux 2023, a mesma imagem validada no ambiente.
data "aws_ssm_parameter" "al2023" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

locals {
  registry = split("/", var.ecr_repository_url)[0]
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/${var.project}/api"
  retention_in_days = 14
}

# MongoDB. Na primeira partida baixa o Docker e a imagem: exige o NAT ligado.
data "aws_subnet" "private_a" {
  id = var.subnet_ids["private-a"]
}

resource "aws_ebs_volume" "mongo" {
  availability_zone = data.aws_subnet.private_a.availability_zone
  size              = var.mongo_volume_gb
  type              = "gp3"
  encrypted         = true
  tags              = { Name = "${var.project}-mongo-data" }
}

resource "aws_instance" "mongo" {
  ami                    = data.aws_ssm_parameter.al2023.value
  instance_type          = var.instance_type
  subnet_id              = var.subnet_ids["private-a"]
  private_ip             = var.mongo_private_ip
  vpc_security_group_ids = [var.security_group_ids.mongo]
  iam_instance_profile   = aws_iam_instance_profile.instance["mongo"].name

  user_data = templatefile("${path.module}/templates/mongo.sh.tftpl", {
    region         = var.region
    volume_serial  = replace(aws_ebs_volume.mongo.id, "-", "")
    private_ip     = var.mongo_private_ip
    image          = var.mongo_image
    password_param = var.secret_parameter_names["mongo-password"]
    backup_bucket  = var.app_data_bucket.name
  })

  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_type = "gp3"
    encrypted   = true
  }

  tags = { Name = "${var.project}-mongo" }

  # Uma AMI nova não recria a instância.
  lifecycle {
    ignore_changes = [ami]
  }
}

resource "aws_volume_attachment" "mongo" {
  device_name = "/dev/sdf"
  volume_id   = aws_ebs_volume.mongo.id
  instance_id = aws_instance.mongo.id
}

# API
resource "aws_instance" "api" {
  ami                         = data.aws_ssm_parameter.al2023.value
  instance_type               = var.instance_type
  subnet_id                   = var.subnet_ids["public-a"]
  vpc_security_group_ids      = [var.security_group_ids.api]
  iam_instance_profile        = aws_iam_instance_profile.instance["api"].name
  associate_public_ip_address = true # saída à internet até o Elastic IP ser associado

  user_data = templatefile("${path.module}/templates/api.sh.tftpl", {
    start_script = templatefile("${path.module}/templates/start-api.sh.tftpl", {
      region          = var.region
      registry        = local.registry
      repository_url  = var.ecr_repository_url
      default_tag     = var.api_image_tag
      log_group       = aws_cloudwatch_log_group.api.name
      s3_bucket       = var.app_data_bucket.name
      dynamodb_table  = var.offers_table.name
      sqs_queue_url   = var.moderation_queue.url
      mongo_host      = var.mongo_private_ip
      jwt_param       = var.secret_parameter_names["jwt-secret"]
      mongo_pw_param  = var.secret_parameter_names["mongo-password"]
      origin_pw_param = var.secret_parameter_names["origin-secret"]
    })
  })

  metadata_options {
    http_tokens = "required"
    # O contêiner fica um salto atrás da instância e também lê as credenciais do perfil.
    http_put_response_hop_limit = 2
  }

  root_block_device {
    volume_type = "gp3"
    encrypted   = true
  }

  tags = { Name = "${var.project}-api" }

  lifecycle {
    ignore_changes = [ami]
  }

  depends_on = [aws_iam_role_policy.instance]
}

resource "aws_eip_association" "api" {
  allocation_id = var.api_eip_allocation_id
  instance_id   = aws_instance.api.id
}
