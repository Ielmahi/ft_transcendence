FROM hashicorp/vault:1.17

COPY infra/vault/config.hcl /etc/vault/config.hcl

EXPOSE 8200
CMD ["server", "-config=/etc/vault/config.hcl"]
