data "aws_caller_identity" "current" {}

locals {
  lambdas = {
    "offers-ingest" = {
      timeout   = 60
      memory_mb = 256
      env = {
        S3_BUCKET      = var.app_data_bucket.name
        DYNAMODB_TABLE = var.offers_table.name
      }
    }
    "media-processing" = {
      timeout   = 30
      memory_mb = 512
      env = {
        S3_BUCKET     = var.app_data_bucket.name
        SQS_QUEUE_URL = var.moderation_queue.url
      }
    }
  }
}

resource "aws_cloudwatch_log_group" "lambda" {
  for_each = local.lambdas

  name              = "/aws/lambda/${var.project}-${each.key}"
  retention_in_days = 14
}

resource "aws_lambda_function" "this" {
  for_each = local.lambdas

  function_name    = "${var.project}-${each.key}"
  role             = aws_iam_role.lambda[each.key].arn
  filename         = "${var.packages_dir}/${each.key}.zip"
  source_code_hash = filebase64sha256("${var.packages_dir}/${each.key}.zip")
  runtime          = "nodejs24.x"
  handler          = "index.handler"
  architectures    = ["x86_64"]
  timeout          = each.value.timeout
  memory_size      = each.value.memory_mb

  environment {
    variables = each.value.env
  }

  dynamic "dead_letter_config" {
    for_each = each.key == "media-processing" ? [var.processing_dlq_arn] : []
    content {
      target_arn = dead_letter_config.value
    }
  }

  depends_on = [aws_iam_role_policy.lambda]
}

resource "aws_cloudwatch_event_rule" "offers" {
  name                = "${var.project}-offers-ingest"
  description         = "Importa as ofertas da Steam a cada seis horas."
  schedule_expression = "rate(6 hours)"
}

resource "aws_lambda_permission" "allow_eventbridge" {
  statement_id  = "AllowOffersSchedule"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.this["offers-ingest"].function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.offers.arn
}

resource "aws_cloudwatch_event_target" "offers" {
  rule      = aws_cloudwatch_event_rule.offers.name
  target_id = "offers-ingest"
  arn       = aws_lambda_function.this["offers-ingest"].arn

  depends_on = [aws_lambda_permission.allow_eventbridge]
}

resource "aws_lambda_permission" "allow_uploads" {
  statement_id   = "AllowQuarantineUploads"
  action         = "lambda:InvokeFunction"
  function_name  = aws_lambda_function.this["media-processing"].function_name
  principal      = "s3.amazonaws.com"
  source_arn     = var.app_data_bucket.arn
  source_account = data.aws_caller_identity.current.account_id
}

resource "aws_s3_bucket_notification" "uploads" {
  bucket = var.app_data_bucket.name

  lambda_function {
    lambda_function_arn = aws_lambda_function.this["media-processing"].arn
    events              = ["s3:ObjectCreated:Post"]
    filter_prefix       = "quarantine/"
  }

  depends_on = [aws_lambda_permission.allow_uploads]
}
