terraform {
  required_version = ">= 1.5"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }
}

provider "google" {
  project                     = var.project_id
  region                      = var.region
  user_project_override       = true
  billing_project             = var.project_id
}

# ---------------------------------------------------------------------------
# Project (create new GCP project)
# ---------------------------------------------------------------------------

resource "google_project" "this" {
  name            = var.project_name
  project_id      = var.project_id
  billing_account = var.billing_account_id

  lifecycle {
    prevent_destroy = true
  }
}

# ---------------------------------------------------------------------------
# Enable required APIs
# ---------------------------------------------------------------------------

locals {
  apis = [
    "run.googleapis.com",
    "bigquery.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "secretmanager.googleapis.com",
    "iam.googleapis.com",
  ]
}

resource "google_project_service" "apis" {
  for_each = toset(local.apis)
  project  = google_project.this.project_id
  service  = each.value

  disable_on_destroy = false
}

# ---------------------------------------------------------------------------
# BigQuery dataset & tables
# ---------------------------------------------------------------------------

resource "google_bigquery_dataset" "analytics" {
  dataset_id  = "cc_analytics"
  project     = google_project.this.project_id
  location    = "US"
  description = "Claude Code usage analytics"

  depends_on = [google_project_service.apis["bigquery.googleapis.com"]]
}

resource "google_bigquery_table" "sessions" {
  dataset_id = google_bigquery_dataset.analytics.dataset_id
  table_id   = "sessions"
  project    = google_project.this.project_id

  schema = file("${path.module}/../bigquery/sessions_schema.json")

  time_partitioning {
    type  = "DAY"
    field = "start_time"
  }

  deletion_protection = true
}

# ---------------------------------------------------------------------------
# Artifact Registry (Docker images for API)
# ---------------------------------------------------------------------------

resource "google_artifact_registry_repository" "api" {
  repository_id = "cc-analytics-api"
  project       = google_project.this.project_id
  location      = var.region
  format        = "DOCKER"
  description   = "Docker images for CC Analytics API"

  cleanup_policies {
    id     = "keep-latest-3"
    action = "KEEP"

    most_recent_versions {
      keep_count = 3
    }
  }

  depends_on = [google_project_service.apis["artifactregistry.googleapis.com"]]
}

# ---------------------------------------------------------------------------
# Service Account for Cloud Run API
# ---------------------------------------------------------------------------

resource "google_service_account" "api" {
  account_id   = "cc-analytics-api"
  display_name = "CC Analytics API"
  project      = google_project.this.project_id
}

resource "google_project_iam_member" "api_bigquery" {
  project = google_project.this.project_id
  role    = "roles/bigquery.dataViewer"
  member  = "serviceAccount:${google_service_account.api.email}"
}

resource "google_project_iam_member" "api_bigquery_job" {
  project = google_project.this.project_id
  role    = "roles/bigquery.jobUser"
  member  = "serviceAccount:${google_service_account.api.email}"
}

# ---------------------------------------------------------------------------
# Service Account for data sync (local → BigQuery)
# ---------------------------------------------------------------------------

resource "google_service_account" "sync" {
  account_id   = "cc-analytics-sync"
  display_name = "CC Analytics Data Sync"
  project      = google_project.this.project_id
}

resource "google_project_iam_member" "sync_bigquery_editor" {
  project = google_project.this.project_id
  role    = "roles/bigquery.dataEditor"
  member  = "serviceAccount:${google_service_account.sync.email}"
}

resource "google_project_iam_member" "sync_bigquery_job" {
  project = google_project.this.project_id
  role    = "roles/bigquery.jobUser"
  member  = "serviceAccount:${google_service_account.sync.email}"
}

# ---------------------------------------------------------------------------
# Cloud Run (API server)
# ---------------------------------------------------------------------------

resource "google_cloud_run_v2_service" "api" {
  count    = var.api_image != "" ? 1 : 0
  name     = "cc-analytics-api"
  location = var.region
  project  = google_project.this.project_id

  template {
    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }

    containers {
      image = var.api_image

      resources {
        limits = {
          cpu    = "1"
          memory = "256Mi"
        }
        cpu_idle = true # CPU only during request processing (free tier)
      }

      env {
        name  = "GCP_PROJECT_ID"
        value = google_project.this.project_id
      }

      env {
        name  = "BQ_DATASET"
        value = google_bigquery_dataset.analytics.dataset_id
      }
    }

    service_account = google_service_account.api.email
  }

  depends_on = [google_project_service.apis["run.googleapis.com"]]
}

# Allow unauthenticated access to API (personal dashboard)
resource "google_cloud_run_v2_service_iam_member" "public" {
  count    = var.api_image != "" ? 1 : 0
  name     = google_cloud_run_v2_service.api[0].name
  location = var.region
  project  = google_project.this.project_id
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# ---------------------------------------------------------------------------
# Cloud Storage (SPA static hosting)
# ---------------------------------------------------------------------------

resource "google_storage_bucket" "spa" {
  name          = "${var.project_id}-spa"
  project       = google_project.this.project_id
  location      = "US"
  force_destroy = false

  uniform_bucket_level_access = true

  website {
    main_page_suffix = "index.html"
    not_found_page   = "index.html" # SPA fallback
  }

  lifecycle_rule {
    condition {
      age = 30
    }
    action {
      type = "Delete"
    }
  }
}

resource "google_storage_bucket_iam_member" "spa_public" {
  bucket = google_storage_bucket.spa.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}

# ---------------------------------------------------------------------------
# Budget alert ($2/month)
# ---------------------------------------------------------------------------

resource "google_billing_budget" "budget" {
  billing_account = var.billing_account_id
  display_name    = "CC Analytics Monthly Budget"

  budget_filter {
    projects               = ["projects/${google_project.this.number}"]
    calendar_period        = "MONTH"
  }

  amount {
    specified_amount {
      currency_code = "USD"
      units         = tostring(var.budget_amount)
      nanos         = 0
    }
  }

  threshold_rules {
    threshold_percent = 0.5 # Alert at 50%
  }

  threshold_rules {
    threshold_percent = 0.8 # Alert at 80%
  }

  threshold_rules {
    threshold_percent = 1.0 # Alert at 100%
  }
}
