output "eks_cluster_name" {
  value = aws_eks_cluster.vaultbank.name
}

output "eks_cluster_endpoint" {
  value = aws_eks_cluster.vaultbank.endpoint
}

output "rds_endpoint" {
  value = aws_db_instance.sqlserver.endpoint
}
