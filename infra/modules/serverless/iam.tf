locals {
  lambda_permissions = {
    "offers-ingest" = [
      {
        Action   = ["s3:PutObject"]
        Resource = ["${var.app_data_bucket.arn}/raw/offers/*"]
      },
      {
        # TransactWriteItems authorizes each Put through dynamodb:PutItem.
        Action   = ["dynamodb:PutItem"]
        Resource = [var.offers_table.arn]
      },
    ]
    "media-processing" = [
      {
        # Missing GetObject keys return 404 only with ListBucket; the handler distinguishes 404 from 403.
        Action   = ["s3:ListBucket"]
        Resource = [var.app_data_bucket.arn]
      },
      {
        Action   = ["s3:GetObject", "s3:DeleteObject"]
        Resource = ["${var.app_data_bucket.arn}/quarantine/*"]
      },
      {
        Action   = ["s3:PutObject"]
        Resource = ["${var.app_data_bucket.arn}/media/*", "${var.app_data_bucket.arn}/quarantine/results/*"]
      },
      {
        Action   = ["sqs:SendMessage"]
        Resource = [var.moderation_queue.arn, var.processing_dlq_arn]
      },
    ]
  }
}

resource "aws_iam_role" "lambda" {
  for_each = local.lambdas
  name     = "${var.project}-${each.key}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "lambda" {
  for_each = local.lambdas
  name     = "execution"
  role     = aws_iam_role.lambda[each.key].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      for permission in concat(local.lambda_permissions[each.key], [{
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = ["${aws_cloudwatch_log_group.lambda[each.key].arn}:*"]
      }]) : merge({ Effect = "Allow" }, permission)
    ]
  })
}
