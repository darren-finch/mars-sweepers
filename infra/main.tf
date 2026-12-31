# One Always Free machine that serves the game and runs the co-op servers, and a
# bucket that holds its settings and a second copy of every co-op world.

terraform {
  required_version = ">= 1.5"
  required_providers {
    oci = {
      source  = "oracle/oci"
      version = "~> 10.0"
    }
  }
}

provider "oci" {
  tenancy_ocid     = var.tenancy_ocid
  user_ocid        = var.user_ocid
  fingerprint      = var.fingerprint
  private_key_path = var.private_key_path
  region           = var.region
}

data "oci_identity_availability_domains" "all" {
  compartment_id = var.tenancy_ocid
}

data "oci_objectstorage_namespace" "this" {
  compartment_id = var.tenancy_ocid
}

data "oci_core_images" "ubuntu" {
  compartment_id           = var.tenancy_ocid
  operating_system         = "Canonical Ubuntu"
  operating_system_version = "24.04"
  shape                    = "VM.Standard.A1.Flex"
  sort_by                  = "TIMECREATED"
  sort_order               = "DESC"
}

# --- Network ---------------------------------------------------------------

resource "oci_core_vcn" "mars" {
  compartment_id = var.tenancy_ocid
  display_name   = "mars-sweepers"
  cidr_blocks    = ["10.0.0.0/16"]
  dns_label      = "mars"
}

resource "oci_core_internet_gateway" "mars" {
  compartment_id = var.tenancy_ocid
  vcn_id         = oci_core_vcn.mars.id
  display_name   = "mars-sweepers"
}

resource "oci_core_route_table" "mars" {
  compartment_id = var.tenancy_ocid
  vcn_id         = oci_core_vcn.mars.id
  display_name   = "mars-sweepers"
  route_rules {
    destination       = "0.0.0.0/0"
    network_entity_id = oci_core_internet_gateway.mars.id
  }
}

resource "oci_core_security_list" "mars" {
  compartment_id = var.tenancy_ocid
  vcn_id         = oci_core_vcn.mars.id
  display_name   = "mars-sweepers"
  egress_security_rules {
    destination = "0.0.0.0/0"
    protocol    = "all"
  }
  dynamic "ingress_security_rules" {
    for_each = [22, 80, 443]
    content {
      source   = "0.0.0.0/0"
      protocol = "6" # TCP
      tcp_options {
        min = ingress_security_rules.value
        max = ingress_security_rules.value
      }
    }
  }
}

resource "oci_core_subnet" "mars" {
  compartment_id    = var.tenancy_ocid
  vcn_id            = oci_core_vcn.mars.id
  display_name      = "mars-sweepers"
  cidr_block        = "10.0.1.0/24"
  dns_label         = "game"
  route_table_id    = oci_core_route_table.mars.id
  security_list_ids = [oci_core_security_list.mars.id]
}

# --- Storage ---------------------------------------------------------------

# Terraform refuses to delete a bucket with worlds in it. That is on purpose.
resource "oci_objectstorage_bucket" "mars" {
  compartment_id = var.tenancy_ocid
  namespace      = data.oci_objectstorage_namespace.this.namespace
  name           = "mars-sweepers"
  access_type    = "NoPublicAccess"
}

# A private address that lets the machine use this bucket and nothing else.
resource "oci_objectstorage_preauthrequest" "machine" {
  namespace             = data.oci_objectstorage_namespace.this.namespace
  bucket                = oci_objectstorage_bucket.mars.name
  name                  = "machine"
  access_type           = "AnyObjectReadWrite"
  bucket_listing_action = "ListObjects"
  time_expires          = "2036-01-01T00:00:00Z"

  # Oracle never reports this one back, so every apply would make a new address. The
  # machine only learns the address on its first boot, and would be locked out.
  lifecycle {
    ignore_changes = [bucket_listing_action]
  }
}

locals {
  storage_url = "https://objectstorage.${var.region}.oraclecloud.com${oci_objectstorage_preauthrequest.machine.access_uri}"
  host        = var.domain != "" ? var.domain : "${replace(oci_core_instance.mars.public_ip, ".", "-")}.sslip.io"
}

# The machine reads this every minute, so a changed setting needs no new machine.
# It holds the secret key, so the bucket is private and so is the Terraform state.
resource "oci_objectstorage_object" "settings" {
  namespace = data.oci_objectstorage_namespace.this.namespace
  bucket    = oci_objectstorage_bucket.mars.name
  object    = "settings.env"
  content   = <<-EOT
    SITE_HOST=${local.host}
    BRANCH=${var.branch}
    PROCESSES=${var.processes}
    SUPABASE_URL=${var.supabase_url}
    SUPABASE_KEY=${var.supabase_key}
    SUPABASE_SERVICE_KEY=${var.supabase_service_key}
  EOT
}

# --- Machine ---------------------------------------------------------------

resource "oci_core_instance" "mars" {
  compartment_id      = var.tenancy_ocid
  availability_domain = data.oci_identity_availability_domains.all.availability_domains[var.availability_domain - 1].name
  display_name        = "mars-sweepers"
  shape               = "VM.Standard.A1.Flex"

  shape_config {
    ocpus         = var.ocpus
    memory_in_gbs = var.memory_gb
  }

  source_details {
    source_type             = "image"
    source_id               = data.oci_core_images.ubuntu.images[0].id
    boot_volume_size_in_gbs = var.disk_gb
  }

  create_vnic_details {
    subnet_id        = oci_core_subnet.mars.id
    assign_public_ip = true
  }

  metadata = {
    ssh_authorized_keys = var.ssh_public_key
    user_data = base64encode(templatefile("${path.module}/cloud-init.yaml", {
      storage_url = local.storage_url
      repo_url    = var.repo_url
    }))
  }

  # A newer Ubuntu image or first-boot script would otherwise replace the machine,
  # and with it the address that players' single-player saves belong to.
  lifecycle {
    ignore_changes = [metadata, source_details]
  }
}

output "url" {
  value = "https://${local.host}"
}

output "ip" {
  value = oci_core_instance.mars.public_ip
}
