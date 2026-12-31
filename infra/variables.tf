# Filled in from .env by "npm run infra". See .env.example.

variable "tenancy_ocid" {
  type = string
}

variable "user_ocid" {
  type = string
}

variable "fingerprint" {
  type = string
}

variable "private_key_path" {
  type = string
}

variable "region" {
  type        = string
  description = "The tenancy's home region. Always Free machines only exist there."
}

variable "ssh_public_key" {
  type = string
}

variable "repo_url" {
  type        = string
  description = "Public Git address the machine pulls the game from."
}

variable "branch" {
  type    = string
  default = "main"
}

variable "domain" {
  type        = string
  default     = ""
  description = "Your own domain, pointed at the machine. Empty uses a free sslip.io name."
}

variable "supabase_url" {
  type = string
}

variable "supabase_key" {
  type        = string
  description = "The publishable (anon) key. It is sent to every browser, so never use the secret one."
}

variable "supabase_service_key" {
  type        = string
  sensitive   = true
  description = "The secret (service_role) key. Only the co-op servers get it, to write player profiles."
}

# Always Free gives 2 OCPUs and 12 GB in total, checked 29 December 2026.
variable "ocpus" {
  type    = number
  default = 2
}

variable "memory_gb" {
  type    = number
  default = 12
}

variable "disk_gb" {
  type    = number
  default = 50
}

variable "processes" {
  type        = number
  default     = 2
  description = "Co-op servers on the machine. Raise it freely. Lowering it hides the worlds on the last one."
  validation {
    condition     = var.processes >= 1 && var.processes <= 9
    error_message = "Choose 1 to 9. The number is the first character of an invite code."
  }
}

variable "availability_domain" {
  type        = number
  default     = 1
  description = "Try 2 or 3 if the region has them and Oracle says it is out of host capacity."
}
