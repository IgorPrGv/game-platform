variable "project" {
  type = string
}

variable "region" {
  type = string
}

variable "enable_nat" {
  type = bool
}

variable "vpc_cidr" {
  type    = string
  default = "10.0.0.0/16"
}
