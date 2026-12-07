variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "environment" {
  type    = string
  default = "staging"
}

variable "rds_instance_class" {
  type    = string
  default = "db.t3.micro"
}

variable "db_admin_username" {
  type    = string
  default = "vaultadmin"
}

variable "db_admin_password" {
  type      = string
  sensitive = true
}

variable "monthly_budget_usd" {
  type    = string
  default = "50"
}

variable "alert_email" {
  type    = string
  default = "devops@vaultbank.example.com"
}
