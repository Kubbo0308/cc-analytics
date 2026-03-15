output "project_id" {
  value = google_project.this.project_id
}

output "project_number" {
  value = google_project.this.number
}

output "bigquery_dataset" {
  value = google_bigquery_dataset.analytics.dataset_id
}

output "bigquery_table" {
  value = google_bigquery_table.sessions.table_id
}

output "artifact_registry" {
  value = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.api.repository_id}"
}

output "spa_bucket_url" {
  value = "https://storage.googleapis.com/${google_storage_bucket.spa.name}"
}

output "api_url" {
  value = var.api_image != "" ? google_cloud_run_v2_service.api[0].uri : "Not deployed yet (set api_image variable)"
}

output "sync_service_account" {
  value = google_service_account.sync.email
}
