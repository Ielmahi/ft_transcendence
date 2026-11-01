# Read-only access to the backend's secrets, nothing else.
path "secret/data/backend" {
  capabilities = ["read"]
}
