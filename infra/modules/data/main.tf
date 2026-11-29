data "aws_caller_identity" "current" {}

locals {
  # Nomes de bucket são globais: o número da conta evita colisão.
  buckets = {
    site     = "${var.project}-site-${data.aws_caller_identity.current.account_id}"
    app-data = "${var.project}-app-data-${data.aws_caller_identity.current.account_id}"
  }

  # Prefixos de app-data que expiram, em dias.
  expiring_prefixes = {
    "quarantine/" = 1
    "raw/"        = 90
    "backups/"    = 7
  }

  secrets = ["jwt-secret", "mongo-password", "origin-secret"]
}

# S3
resource "aws_s3_bucket" "this" {
  for_each = local.buckets

  bucket        = each.value
  force_destroy = true # permite o destroy do ambiente
}

resource "aws_s3_bucket_public_access_block" "this" {
  for_each = local.buckets

  bucket                  = aws_s3_bucket.this[each.key].id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "app_data" {
  bucket = aws_s3_bucket.this["app-data"].id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "app_data" {
  bucket = aws_s3_bucket.this["app-data"].id

  dynamic "rule" {
    for_each = local.expiring_prefixes

    content {
      id     = "expire-${trimsuffix(rule.key, "/")}"
      status = "Enabled"

      filter {
        prefix = rule.key
      }

      expiration {
        days = rule.value
      }
    }
  }

  rule {
    id     = "old-versions"
    status = "Enabled"

    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 7
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }
  }

  depends_on = [aws_s3_bucket_versioning.app_data]
}

resource "aws_s3_bucket_cors_configuration" "app_data" {
  bucket = aws_s3_bucket.this["app-data"].id

  cors_rule {
    allowed_methods = ["GET", "POST"]
    allowed_origins = var.cors_origins
    allowed_headers = ["*"]
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# DynamoDB
resource "aws_dynamodb_table" "offers" {
  name         = "offers"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "steamAppID"

  attribute {
    name = "steamAppID"
    type = "S"
  }

  attribute {
    name = "feed"
    type = "S"
  }

  attribute {
    name = "dealRating"
    type = "N"
  }

  global_secondary_index {
    name            = "feed-rating"
    projection_type = "ALL"

    key_schema {
      attribute_name = "feed"
      key_type       = "HASH"
    }

    key_schema {
      attribute_name = "dealRating"
      key_type       = "RANGE"
    }
  }

  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }
}

# SQS
resource "aws_sqs_queue" "moderation_dlq" {
  name                      = "moderation-results-dlq"
  message_retention_seconds = 1209600 # 14 dias
}

resource "aws_sqs_queue" "moderation" {
  name                       = "moderation-results"
  visibility_timeout_seconds = 60

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.moderation_dlq.arn
    maxReceiveCount     = 3
  })
}

resource "aws_sqs_queue" "processing_dlq" {
  name                      = "media-processing-dlq"
  message_retention_seconds = 1209600
}

# Segredos: gerados aqui e lidos pelas instâncias na partida. O valor também fica no estado local.
resource "random_password" "secret" {
  for_each = toset(local.secrets)

  length  = 48
  special = false
}

resource "aws_ssm_parameter" "secret" {
  for_each = toset(local.secrets)

  name  = "/${var.project}/${each.key}"
  type  = "SecureString"
  value = random_password.secret[each.key].result
}

# Imagem da API
resource "aws_ecr_repository" "api" {
  name         = "${var.project}-api"
  force_delete = true

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "api" {
  repository = aws_ecr_repository.api.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Manter as 5 imagens mais recentes"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 5 }
      action       = { type = "expire" }
    }]
  })
}

# Endereço fixo da API, associado à instância no módulo compute
resource "aws_eip" "api" {
  domain = "vpc"
  tags   = { Name = "${var.project}-api" }
}
