mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "123456789012"
    }
  }

  mock_resource "aws_cloudfront_function" {
    defaults = {
      arn = "arn:aws:cloudfront::123456789012:function/plataforma-spa-rewrite"
    }
  }

  mock_resource "aws_cloudfront_distribution" {
    defaults = {
      arn         = "arn:aws:cloudfront::123456789012:distribution/E123"
      domain_name = "d123.cloudfront.net"
    }
  }

  mock_data "aws_subnet" {
    defaults = {
      availability_zone = "us-east-1a"
    }
  }
}

variables {
  project = "plataforma"
  app_data_bucket = {
    name                        = "app-data"
    arn                         = "arn:aws:s3:::app-data"
    bucket_regional_domain_name = "app-data.s3.us-east-1.amazonaws.com"
  }
}

run "starts_api_and_mongo" {
  command = apply # provedor simulado: nada é criado na AWS

  module {
    source = "./modules/compute"
  }

  variables {
    region = "us-east-1"
    subnet_ids = {
      public-a  = "subnet-public-a"
      public-b  = "subnet-public-b"
      private-a = "subnet-private-a"
    }
    security_group_ids    = { api = "sg-api", mongo = "sg-mongo" }
    api_eip_allocation_id = "eipalloc-123"
    ecr_repository_url    = "123456789012.dkr.ecr.us-east-1.amazonaws.com/plataforma-api"
    offers_table = {
      name = "offers"
      arn  = "arn:aws:dynamodb:us-east-1:123456789012:table/offers"
    }
    moderation_queue = {
      url = "https://sqs.us-east-1.amazonaws.com/123456789012/moderation-results"
      arn = "arn:aws:sqs:us-east-1:123456789012:moderation-results"
    }
    secret_parameter_names = {
      jwt-secret     = "/plataforma/jwt-secret"
      mongo-password = "/plataforma/mongo-password"
      origin-secret  = "/plataforma/origin-secret"
    }
  }

  assert {
    condition = (
      aws_instance.api.subnet_id == "subnet-public-a" &&
      aws_instance.api.metadata_options[0].http_tokens == "required" &&
      aws_instance.api.metadata_options[0].http_put_response_hop_limit == 2 &&
      strcontains(aws_instance.api.user_data, "-p 80:3000") &&
      strcontains(aws_instance.api.user_data, "MONGO_URL=mongodb://root:$(secret /plataforma/mongo-password)@10.0.11.10:27017/") &&
      strcontains(aws_instance.api.user_data, "TAG=\"$${1:-latest}\"") &&
      aws_cloudwatch_log_group.api.name == "/plataforma/api"
    )
    error_message = "A API deve rodar na sub-rede pública, ler os segredos no SSM e apontar para o IP fixo do Mongo."
  }

  assert {
    condition = (
      aws_instance.mongo.subnet_id == "subnet-private-a" &&
      aws_instance.mongo.private_ip == "10.0.11.10" &&
      aws_ebs_volume.mongo.size == 20 &&
      aws_ebs_volume.mongo.availability_zone == "us-east-1a" &&
      strcontains(aws_instance.mongo.user_data, "-p 10.0.11.10:27017:27017") &&
      strcontains(aws_instance.mongo.user_data, "s3://app-data/backups/mongo/")
    )
    error_message = "O Mongo deve ficar no IP privado fixo, com disco próprio e backup para o S3."
  }
}

run "routes_site_media_and_api" {
  command = apply # provedor simulado: nada é criado na AWS

  module {
    source = "./modules/edge"
  }

  variables {
    site_bucket = {
      name                        = "site"
      arn                         = "arn:aws:s3:::site"
      bucket_regional_domain_name = "site.s3.us-east-1.amazonaws.com"
    }
    api_origin_domain = "ec2-1-2-3-4.compute-1.amazonaws.com"
    origin_secret     = "segredo-de-teste"
    cors_origins      = ["http://localhost:5173"]
  }

  assert {
    condition = (
      [for o in aws_cloudfront_distribution.this.origin : one(o.custom_origin_config).origin_protocol_policy if o.origin_id == "api"][0] == "http-only" &&
      [for o in aws_cloudfront_distribution.this.origin : one(o.custom_header).value if o.origin_id == "api"][0] == "segredo-de-teste"
    )
    error_message = "A origem da API deve receber o cabeçalho secreto por HTTP."
  }

  assert {
    condition = (
      toset([for b in aws_cloudfront_distribution.this.ordered_cache_behavior : "${b.path_pattern}=${b.target_origin_id}"]) == toset(["/api/*=api", "/media/*=app-data"]) &&
      length(one(aws_cloudfront_distribution.this.default_cache_behavior).function_association) == 1 &&
      alltrue([for b in aws_cloudfront_distribution.this.ordered_cache_behavior : length(b.function_association) == 0])
    )
    error_message = "A reescrita do SPA vale só para o site; /api/* e /media/* vão às próprias origens."
  }

  assert {
    condition     = aws_s3_bucket_policy.cloudfront_read["app-data"] != null && strcontains(aws_s3_bucket_policy.cloudfront_read["app-data"].policy, "arn:aws:s3:::app-data/media/*")
    error_message = "Do app-data, o CloudFront só lê media/."
  }
}
