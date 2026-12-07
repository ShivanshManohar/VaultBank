terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.40"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "VaultBank"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}

# VPC & Subnets (Database placed strictly in private subnets)
resource "aws_vpc" "vaultbank" {
  cidr_block           = "10.20.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true
  tags                 = { Name = "vaultbank-${var.environment}-vpc" }
}

resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.vaultbank.id
  cidr_block              = cidrsubnet(aws_vpc.vaultbank.cidr_block, 8, count.index)
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true
  tags                    = { Name = "vaultbank-public-${count.index}" }
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.vaultbank.id
  cidr_block        = cidrsubnet(aws_vpc.vaultbank.cidr_block, 8, count.index + 10)
  availability_zone = data.aws_availability_zones.available.names[count.index]
  tags              = { Name = "vaultbank-private-${count.index}" }
}

# Least-Privilege Security Groups
resource "aws_security_group" "eks_nodes" {
  name_prefix = "vaultbank-eks-"
  vpc_id      = aws_vpc.vaultbank.id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "rds" {
  name_prefix = "vaultbank-rds-"
  vpc_id      = aws_vpc.vaultbank.id

  ingress {
    from_port       = 1433
    to_port         = 1433
    protocol        = "tcp"
    security_groups = [aws_security_group.eks_nodes.id]
    description     = "Allow SQL Server access only from EKS cluster nodes"
  }
}

# IAM Role for EKS Cluster Control Plane
resource "aws_iam_role" "eks_cluster" {
  name = "vaultbank-${var.environment}-eks-cluster-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "eks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "eks_cluster_policy" {
  role       = aws_iam_role.eks_cluster.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"
}

resource "aws_eks_cluster" "vaultbank" {
  name     = "vaultbank-${var.environment}-eks"
  role_arn = aws_iam_role.eks_cluster.arn

  vpc_config {
    subnet_ids              = concat(aws_subnet.public[*].id, aws_subnet.private[*].id)
    endpoint_private_access = true
    endpoint_public_access  = true
  }

  depends_on = [aws_iam_role_policy_attachment.eks_cluster_policy]
}

# Private Subnet Group & SQL Server RDS Instance (never exposed publicly)
resource "aws_db_subnet_group" "vaultbank" {
  name       = "vaultbank-${var.environment}-db-subnets"
  subnet_ids = aws_subnet.private[*].id
}

resource "aws_db_instance" "sqlserver" {
  identifier             = "vaultbank-${var.environment}-sql"
  engine                 = "sqlserver-ex"
  engine_version         = "16.00"
  instance_class         = var.rds_instance_class
  allocated_storage      = 20
  storage_encrypted      = true
  db_subnet_group_name   = aws_db_subnet_group.vaultbank.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  publicly_accessible    = false
  username               = var.db_admin_username
  password               = var.db_admin_password
  skip_final_snapshot    = true
}

# Cost Guardrail Budget Alert
resource "aws_budgets_budget" "monthly_cost" {
  name         = "vaultbank-${var.environment}-monthly-budget"
  budget_type  = "COST"
  limit_amount = var.monthly_budget_usd
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator       = "GREATER_THAN"
    threshold                 = 80
    threshold_type            = "PERCENTAGE"
    notification_type         = "ACTUAL"
    subscriber_email_addresses = [var.alert_email]
  }
}
