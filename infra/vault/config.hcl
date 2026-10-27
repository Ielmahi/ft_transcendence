# Vault server config - single node, file storage, TLS terminated elsewhere (internal network only).
storage "file" {
  path = "/vault/file"
}

listener "tcp" {
  address     = "0.0.0.0:8200"
  tls_disable = true
}

api_addr      = "http://vault:8200"
ui            = true
disable_mlock = true
