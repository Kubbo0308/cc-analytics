variable "project_id" {
  description = "GCP project ID"
  type        = string
}

variable "project_name" {
  description = "Human-readable project name"
  type        = string
  default     = "CC Analytics"
}

variable "billing_account_id" {
  description = "GCP billing account ID"
  type        = string
}

variable "region" {
  description = "GCP region (must be us-central1/us-east1/us-west1 for Cloud Run free tier)"
  type        = string
  default     = "us-central1"

  validation {
    condition     = contains(["us-central1", "us-east1", "us-west1"], var.region)
    error_message = "Region must be us-central1, us-east1, or us-west1 for Cloud Run free tier."
  }
}

variable "api_image" {
  description = "Docker image for the API (Artifact Registry path)"
  type        = string
  default     = ""
}

variable "budget_amount" {
  description = "Monthly budget alert threshold in USD"
  type        = number
  default     = 2
}
