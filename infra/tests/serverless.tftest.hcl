mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "123456789012"
    }
  }
}

run "wires_both_lambdas" {
  command = plan

  module {
    source = "./modules/serverless"
  }

  variables {
    project      = "plataforma"
    packages_dir = "../functions/dist/lambda"
    app_data_bucket = {
      name = "app-data"
      arn  = "arn:aws:s3:::app-data"
    }
    offers_table = {
      name = "offers"
      arn  = "arn:aws:dynamodb:us-east-1:123456789012:table/offers"
    }
    moderation_queue = {
      url = "https://sqs.us-east-1.amazonaws.com/123456789012/moderation-results"
      arn = "arn:aws:sqs:us-east-1:123456789012:moderation-results"
    }
    processing_dlq_arn = "arn:aws:sqs:us-east-1:123456789012:media-processing-dlq"
  }

  assert {
    condition = (
      aws_lambda_function.this["offers-ingest"].runtime == "nodejs24.x" &&
      aws_lambda_function.this["offers-ingest"].handler == "index.handler" &&
      aws_lambda_function.this["offers-ingest"].memory_size == 256 &&
      aws_lambda_function.this["offers-ingest"].timeout == 60 &&
      aws_lambda_function.this["offers-ingest"].environment[0].variables["DYNAMODB_TABLE"] == "offers" &&
      aws_cloudwatch_event_rule.offers.schedule_expression == "rate(6 hours)" &&
      aws_lambda_permission.allow_eventbridge.principal == "events.amazonaws.com"
    )
    error_message = "A Lambda de ofertas deve ler a tabela configurada e ser acionada a cada seis horas."
  }

  assert {
    condition = (
      aws_lambda_function.this["media-processing"].runtime == "nodejs24.x" &&
      aws_lambda_function.this["media-processing"].memory_size == 512 &&
      aws_lambda_function.this["media-processing"].timeout == 30 &&
      aws_lambda_function.this["media-processing"].dead_letter_config[0].target_arn == var.processing_dlq_arn &&
      aws_lambda_function.this["media-processing"].environment[0].variables["SQS_QUEUE_URL"] == var.moderation_queue.url &&
      one(aws_s3_bucket_notification.uploads.lambda_function).filter_prefix == "quarantine/" &&
      toset(one(aws_s3_bucket_notification.uploads.lambda_function).events) == toset(["s3:ObjectCreated:Post"]) &&
      aws_lambda_permission.allow_uploads.source_arn == var.app_data_bucket.arn
    )
    error_message = "A Lambda de mídia deve receber somente POSTs de quarentena e usar a fila e a DLQ configuradas."
  }
}
