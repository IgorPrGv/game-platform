data "aws_caller_identity" "current" {}

locals {
  parameter_arn = "arn:aws:ssm:${var.region}:${data.aws_caller_identity.current.account_id}:parameter"

  instance_permissions = {
    api = [
      {
        # Sem ListBucket, um HeadObject de chave ausente devolve 403 em vez de 404.
        Action   = ["s3:ListBucket", "s3:ListBucketVersions"]
        Resource = [var.app_data_bucket.arn]
      },
      {
        # Os POSTs e as URLs assinadas usam a identidade da instância.
        Action = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject", "s3:DeleteObjectVersion"]
        Resource = [
          for prefix in ["quarantine", "media", "games"] : "${var.app_data_bucket.arn}/${prefix}/*"
        ]
      },
      {
        # O link de download aponta para a versão enviada do build (versionId).
        Action   = ["s3:GetObjectVersion"]
        Resource = ["${var.app_data_bucket.arn}/games/*"]
      },
      {
        Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:ChangeMessageVisibility", "sqs:GetQueueAttributes"]
        Resource = [var.moderation_queue.arn]
      },
      {
        # TransactGetItems autoriza cada leitura por dynamodb:GetItem.
        Action   = ["dynamodb:GetItem", "dynamodb:Query"]
        Resource = [var.offers_table.arn, "${var.offers_table.arn}/index/*"]
      },
      {
        Action   = ["ssm:GetParameter"]
        Resource = ["${local.parameter_arn}/${var.project}/*"]
      },
      {
        Action   = ["ecr:GetAuthorizationToken"]
        Resource = ["*"]
      },
      {
        Action   = ["ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer", "ecr:BatchCheckLayerAvailability"]
        Resource = ["arn:aws:ecr:${var.region}:${data.aws_caller_identity.current.account_id}:repository/${var.project}-api"]
      },
      {
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = ["${aws_cloudwatch_log_group.api.arn}:*"]
      },
    ]
    mongo = [
      {
        Action   = ["s3:PutObject"]
        Resource = ["${var.app_data_bucket.arn}/backups/mongo/*"]
      },
      {
        Action   = ["ssm:GetParameter"]
        Resource = ["${local.parameter_arn}${var.secret_parameter_names["mongo-password"]}"]
      },
    ]
  }
}

resource "aws_iam_role" "instance" {
  for_each = local.instance_permissions
  name     = "${var.project}-${each.key}-instance"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })
}

# Acesso às instâncias por SSM, sem SSH.
resource "aws_iam_role_policy_attachment" "ssm_core" {
  for_each   = local.instance_permissions
  role       = aws_iam_role.instance[each.key].name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_role_policy" "instance" {
  for_each = local.instance_permissions
  name     = "instance"
  role     = aws_iam_role.instance[each.key].id

  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [for permission in each.value : merge({ Effect = "Allow" }, permission)]
  })
}

resource "aws_iam_instance_profile" "instance" {
  for_each = local.instance_permissions
  name     = "${var.project}-${each.key}-instance"
  role     = aws_iam_role.instance[each.key].name
}
